// The phone side of S-RX-01 / S-RX-02: pickers, reading bytes, hashing, the reading copy and the
// upload PUT. Maintained Expo packages only. Nothing here logs file names, sizes or contents
// (rule 8). Photos taken here are not saved to the gallery (S-RX-01 §5).
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Print from 'expo-print';
import { checkFile, readPdfFacts, type CapturedPage, type FileProblem, type Selection } from './captureModel';
import type { UploadDeps } from './stagedUpload';

let counter = 0;
const nextKey = () => `page-${Date.now().toString(36)}-${(counter++).toString(36)}`;

export type PickOutcome =
  | { kind: 'pages'; pages: CapturedPage[] }
  | { kind: 'cancelled' }
  | { kind: 'denied' }
  | { kind: 'problem'; problem: FileProblem; pages?: number };

function imageMime(uri: string, mimeType?: string | null): CapturedPage['mimeType'] {
  // The picker hands back JPEG for HEIC when quality is set (converted on the phone).
  if (mimeType === 'image/png' || /\.png$/i.test(uri)) return 'image/png';
  return 'image/jpeg';
}

function fromAssets(assets: ImagePicker.ImagePickerAsset[], source: 'camera' | 'photos'): CapturedPage[] {
  return assets.map((a) => ({
    key: nextKey(),
    uri: a.uri,
    source,
    mimeType: imageMime(a.uri, a.mimeType),
    sizeBytes: a.fileSize ?? 0,
    assetId: a.assetId ?? null,
    rotation: 0,
  }));
}

export async function takePhoto(): Promise<PickOutcome> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return { kind: 'denied' };
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9, exif: false });
  if (result.canceled) return { kind: 'cancelled' };
  return { kind: 'pages', pages: fromAssets(result.assets, 'camera') };
}

export async function choosePhotos(limit: number): Promise<PickOutcome> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted && permission.accessPrivileges !== 'limited') return { kind: 'denied' };
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: Math.max(1, limit),
    orderedSelection: true,
    quality: 0.9,
    exif: false,
  });
  if (result.canceled) return { kind: 'cancelled' };
  return { kind: 'pages', pages: fromAssets(result.assets, 'photos') };
}

export async function uploadFile(): Promise<PickOutcome> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png'], copyToCacheDirectory: true, multiple: false });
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
  const problem = checkFile({ mimeType, sizeBytes: file.size ?? 0 }, pdf);
  if (problem) return { kind: 'problem', ...problem };
  return {
    kind: 'pages',
    pages: [
      {
        key: nextKey(),
        uri: file.uri,
        source: 'file',
        mimeType: mimeType as CapturedPage['mimeType'],
        sizeBytes: file.size ?? 0,
        pdfPages: pdf?.pages,
        rotation: 0,
      },
    ],
  };
}

export async function readBytes(uri: string): Promise<Uint8Array> {
  const response = await fetch(uri);
  return new Uint8Array(await response.arrayBuffer());
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return globalThis.btoa(binary);
}

/** One page per photo, rotated as edited, fitted to an A4 page. */
export function readingCopyHtml(pages: { dataUri: string; rotation: number }[]): string {
  const body = pages
    .map(
      (p) =>
        `<div class="page"><img src="${p.dataUri}" style="transform: rotate(${p.rotation}deg);${p.rotation % 180 ? ' max-width: 277mm; max-height: 190mm;' : ''}" /></div>`,
    )
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@page { size: A4; margin: 10mm; }
body { margin: 0; }
.page { width: 190mm; height: 277mm; display: flex; align-items: center; justify-content: center; page-break-after: always; overflow: hidden; }
.page:last-child { page-break-after: auto; }
img { max-width: 190mm; max-height: 277mm; object-fit: contain; }
</style></head><body>${body}</body></html>`;
}

async function buildReadingCopy(edited: Selection): Promise<Uint8Array> {
  const first = edited.pages[0];
  // A PDF is added as it is; its rotation travels in the edits.
  if (first && first.mimeType === 'application/pdf') return readBytes(first.uri);
  const pages = await Promise.all(
    edited.pages.map(async (p) => ({ dataUri: `data:${p.mimeType};base64,${toBase64(await readBytes(p.uri))}`, rotation: p.rotation })),
  );
  const { uri } = await Print.printToFileAsync({ html: readingCopyHtml(pages) });
  return readBytes(uri);
}

export const deviceUploadDeps: UploadDeps = {
  readBytes,
  sha256: async (bytes) => toHex(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes as Uint8Array<ArrayBuffer>)),
  buildReadingCopy,
  async put(url, bytes, mimeType) {
    const response = await fetch(url, { method: 'PUT', headers: { 'Content-Type': mimeType }, body: bytes as unknown as BodyInit });
    if (!response.ok) throw new Error(`upload ${response.status}`);
  },
};
