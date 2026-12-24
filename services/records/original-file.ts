// R-DOC-02 §7: Share Original and Save to Files. Only the original file leaves the app, after the person's
// confirmation. Each page's link is asked for fresh, used once for the download into the cache and dropped; the
// temporary file is deleted in `finally`, whatever happened (rules 5 and 6). Nothing here logs a name, a size or a
// link (rule 8). The phone's own pieces are Expo-maintained: expo-file-system and expo-sharing.
import type { HealthRecordDetail, HealthRecordsApi } from './health-records-service';
import { withAyoreniOpenedUi } from '../security/app-lock';

/** 'preparing': the server could not make the part's own file just now (503 RENDER_UNAVAILABLE); try again. */
export type OriginalResult = 'done' | 'cancelled' | 'unavailable' | 'preparing' | 'failed';

export interface OriginalDeps {
  /** A temporary path in the cache directory, with the right extension for the type. */
  cacheUri: (name: string) => Promise<string>;
  download: (url: string, uri: string) => Promise<void>;
  canShare: () => Promise<boolean>;
  /** The phone's share sheet. Resolves when it closes. */
  share: (uri: string, mimeType: string) => Promise<void>;
  /** The phone's folder picker, then a copy of the file into it. 'cancelled' when the person backs out. */
  saveToFolder: (uri: string, name: string, mimeType: string) => Promise<'saved' | 'cancelled'>;
  remove: (uri: string) => Promise<void>;
}

const EXTENSION: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

/** "ayoreni-record-page-1.jpg": no title, type or date in a file name that leaves the app (rule 8). */
export function originalFileName(mimeType: string, page: number): string {
  return `ayoreni-record-page-${page}.${EXTENSION[mimeType] ?? 'bin'}`;
}

/** One file per page, in order: the PDF as it is, or each photo. */
export async function runOriginal(
  mode: 'share' | 'save',
  record: Pick<HealthRecordDetail, 'id' | 'pages' | 'isRestricted'>,
  api: Pick<HealthRecordsApi, 'pageSignedUrl'>,
  deps: OriginalDeps,
): Promise<OriginalResult> {
  // Save to Files is not offered for a restricted record (§7); the menu hides it and this refuses too.
  if (mode === 'save' && record.isRestricted) return 'unavailable';
  if (mode === 'share' && !(await deps.canShare().catch(() => false))) return 'unavailable';
  for (const [i, page] of record.pages.entries()) {
    let uri: string | null = null;
    try {
      const link = await api.pageSignedUrl(record.id, page.id, mode);
      const mime = link.mimeType || page.mimeType;
      uri = await deps.cacheUri(originalFileName(mime, i + 1));
      await deps.download(link.signedUrl, uri);
      if (mode === 'share') await deps.share(uri, mime);
      else {
        const out = await deps.saveToFolder(uri, originalFileName(mime, i + 1), mime);
        if (out === 'cancelled') return 'cancelled';
      }
    } catch (e) {
      if ((e as { code?: unknown } | null)?.code === 'RENDER_UNAVAILABLE') return 'preparing';
      return 'failed';
    } finally {
      if (uri) await deps.remove(uri).catch(() => {});
    }
  }
  return 'done';
}

export const deviceOriginalDeps: OriginalDeps = {
  async cacheUri(name) {
    const { File, Paths } = await import('expo-file-system');
    return new File(Paths.cache, name).uri;
  },
  async download(url, uri) {
    const { File } = await import('expo-file-system');
    await File.downloadFileAsync(url, new File(uri), { idempotent: true });
  },
  async canShare() {
    return (await import('expo-sharing')).isAvailableAsync();
  },
  async share(uri, mimeType) {
    const Sharing = await import('expo-sharing');
    // The share sheet is Ayoreni's own: leaving for it doesn't start the lock timer.
    await withAyoreniOpenedUi(() => Sharing.shareAsync(uri, { mimeType }));
  },
  async saveToFolder(uri, name, mimeType) {
    const { Directory, File } = await import('expo-file-system');
    let dir;
    try {
      dir = await withAyoreniOpenedUi(() => Directory.pickDirectoryAsync());
    } catch {
      return 'cancelled';
    }
    const target = dir.createFile(name.replace(/\.[^.]+$/, ''), mimeType);
    target.write(await new File(uri).bytes());
    return 'saved';
  },
  async remove(uri) {
    const { File } = await import('expo-file-system');
    const file = new File(uri);
    if (file.exists) file.delete();
  },
};
