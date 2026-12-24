// The phone side of S-RX-01: pickers, HEIC to JPEG, reading bytes, hashing and the upload PUT.
// Maintained Expo packages only. Nothing here logs file names, sizes or contents (rule 8).
//
// Photos taken here stay inside the app: the picker's camera hands back a file in the app's own
// cache and writes nothing to the gallery or photo library (Phase 4 D4). Those cache copies are
// deleted when the person discards or the record is made (`removeLocalCopies`).
import { fetchWithTimeout } from '../../services/api/fetchWithTimeout';
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { withAyoreniOpenedUi } from '../../services/security/app-lock';
import { freeDiskBytes } from '../../services/storage/free-space-device';
import { hasRoomFor, isOutOfSpaceError } from '../../services/storage/free-space';
import { MAX_BYTES, checkFile, readPdfFacts, type CapturedPage, type FileProblem } from './captureModel';
import { putHeaders, UploadPutError, type UploadDeps } from './recordUpload';

let counter = 0;
const nextKey = () => `page-${Date.now().toString(36)}-${(counter++).toString(36)}`;

export type PickOutcome =
  | { kind: 'pages'; pages: CapturedPage[] }
  /** The phone has too little space to write the photo (ED-01 §5). Nothing was kept or uploaded. */
  | { kind: 'storageFull' }
  | { kind: 'cancelled' }
  | { kind: 'denied' }
  | { kind: 'problem'; problem: FileProblem; pages?: number };

const UPLOAD_TIMEOUT_MS = 180_000;

export async function readBytes(uri: string): Promise<Uint8Array> {
  const response = await fetch(uri);
  return new Uint8Array(await response.arrayBuffer());
}

const isHeic = (asset: { uri: string; mimeType?: string | null; fileName?: string | null }) =>
  /hei[cf]/i.test(asset.mimeType ?? '') || /\.hei[cf]$/i.test(asset.fileName ?? '') || /\.hei[cf]$/i.test(asset.uri);

async function toJpeg(uri: string, resizeWidth?: number, compress = 0.9): Promise<string> {
  const context = ImageManipulator.ImageManipulator.manipulate(uri);
  if (resizeWidth) context.resize({ width: resizeWidth });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress });
  return saved.uri;
}

/**
 * One picked or captured photo as a page. A HEIC photo is converted to JPEG on the phone; a
 * photo over 15 MB is shrunk once. Returns null when it still can't fit (reported as too large).
 */
async function pageFromAsset(asset: ImagePicker.ImagePickerAsset, source: 'camera' | 'photos'): Promise<CapturedPage | null> {
  let uri = asset.uri;
  let mimeType: CapturedPage['mimeType'] = asset.mimeType === 'image/png' || /\.png$/i.test(uri) ? 'image/png' : 'image/jpeg';
  if (isHeic(asset)) {
    uri = await toJpeg(uri);
    mimeType = 'image/jpeg';
  }
  let sizeBytes = (await readBytes(uri)).byteLength;
  if (sizeBytes > MAX_BYTES) {
    uri = await toJpeg(uri, 3000, 0.8);
    mimeType = 'image/jpeg';
    sizeBytes = (await readBytes(uri)).byteLength;
    if (sizeBytes > MAX_BYTES) return null;
  }
  return { key: nextKey(), uri, source, mimeType, sizeBytes, assetId: asset.assetId ?? null, width: asset.width, height: asset.height };
}

async function fromAssets(assets: ImagePicker.ImagePickerAsset[], source: 'camera' | 'photos'): Promise<PickOutcome> {
  const pages: CapturedPage[] = [];
  try {
    for (const asset of assets) {
      const page = await pageFromAsset(asset, source);
      if (!page) return { kind: 'problem', problem: 'tooLarge' };
      pages.push(page);
    }
  } catch (error) {
    // The phone ran out of space while writing a page: say so, and keep nothing half-written (ED-01 §5).
    if (isOutOfSpaceError(error)) {
      removeLocalCopies(pages);
      return { kind: 'storageFull' };
    }
    throw error;
  }
  return { kind: 'pages', pages };
}

/** Less than 50 MB free before a photo is taken or chosen: stop before anything is written. */
async function lowOnSpace(): Promise<boolean> {
  return !hasRoomFor(await freeDiskBytes());
}

export async function takePhoto(): Promise<PickOutcome> {
  if (await lowOnSpace()) return { kind: 'storageFull' };
  // The camera and its permission prompt are Ayoreni's own: leaving for them doesn't start the lock timer (D13).
  const permission = await withAyoreniOpenedUi(() => ImagePicker.requestCameraPermissionsAsync());
  if (!permission.granted) return { kind: 'denied' };
  let result: ImagePicker.ImagePickerResult;
  try {
    result = await withAyoreniOpenedUi(() => ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9, exif: false }));
  } catch (error) {
    if (isOutOfSpaceError(error)) return { kind: 'storageFull' };
    throw error;
  }
  if (result.canceled) return { kind: 'cancelled' };
  return fromAssets(result.assets, 'camera');
}

export async function choosePhotos(limit: number): Promise<PickOutcome> {
  // The system photo picker needs no library permission on current Android and iOS; this only
  // reports a refusal when the person has switched photo access off for the app.
  if (await lowOnSpace()) return { kind: 'storageFull' };
  const permission = await ImagePicker.getMediaLibraryPermissionsAsync();
  if (!permission.granted && !permission.canAskAgain && permission.accessPrivileges !== 'limited') return { kind: 'denied' };
  const result = await withAyoreniOpenedUi(() =>
    ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: Math.max(1, limit),
      orderedSelection: true,
      quality: 0.9,
      exif: false,
    }),
  );
  if (result.canceled) return { kind: 'cancelled' };
  return fromAssets(result.assets, 'photos');
}

export async function uploadFile(): Promise<PickOutcome> {
  if (await lowOnSpace()) return { kind: 'storageFull' };
  const result = await withAyoreniOpenedUi(() =>
    DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/jpeg', 'image/png'],
      copyToCacheDirectory: true,
      multiple: false,
    }),
  );
  if (result.canceled || !result.assets?.[0]) return { kind: 'cancelled' };
  const file = result.assets[0];
  const mimeType = file.mimeType ?? (/\.pdf$/i.test(file.name) ? 'application/pdf' : null);
  let pdf = null;
  if (mimeType === 'application/pdf') {
    try {
      pdf = readPdfFacts(await readBytes(file.uri));
    } catch {
      pdf = null;
    }
  }
  const sizeBytes = file.size ?? (await readBytes(file.uri).then((b) => b.byteLength).catch(() => 0));
  const problem = checkFile({ mimeType, sizeBytes }, pdf);
  if (problem) return { kind: 'problem', ...problem };
  return {
    kind: 'pages',
    pages: [
      {
        key: nextKey(),
        uri: file.uri,
        source: 'file',
        mimeType: mimeType as CapturedPage['mimeType'],
        sizeBytes,
        pdfPages: pdf?.pages,
        name: file.name,
      },
    ],
  };
}

/** Deletes the app's own copies (camera shots, converted photos, picked files). Best effort. */
export function removeLocalCopies(pages: readonly CapturedPage[]): void {
  for (const page of pages) {
    try {
      if (page.uri.startsWith('file://')) new File(page.uri).delete();
    } catch {
      // Already gone or not ours to delete: nothing to do.
    }
  }
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

export const deviceUploadDeps: UploadDeps = {
  readBytes,
  sha256: async (bytes) => toHex(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes as Uint8Array<ArrayBuffer>)),
  async put(url, bytes, mimeType, headers) {
    // A longer limit than a normal call: a large page on a slow line (T08-05).
    const response = await fetchWithTimeout(url, { method: 'PUT', headers: putHeaders(mimeType, headers), body: bytes as unknown as BodyInit }, UPLOAD_TIMEOUT_MS);
    if (!response.ok) throw new UploadPutError(response.status);
  },
};
