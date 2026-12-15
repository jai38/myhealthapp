// The phone's own pieces for Save my data, all Expo-maintained: expo-file-system (download into the cache, delete)
// and expo-sharing (the Save / Share sheet). Each is imported when the person taps Save, not at launch.
import { withAyoreniOpenedUi } from '../security/app-lock';
import { freeDiskBytes } from '../storage/free-space-device';
import type { SaveDeps } from './export-save';

export function deviceSaveDeps(fetchUrl: (exportId: string) => Promise<string>): SaveDeps {
  return {
    freeBytes: freeDiskBytes,
    fetchUrl,
    async targetUri(fileName) {
      const { File, Paths } = await import('expo-file-system');
      return new File(Paths.cache, fileName).uri;
    },
    async download(url, uri) {
      const { File } = await import('expo-file-system');
      await File.downloadFileAsync(url, new File(uri), { idempotent: true });
    },
    async canShare() {
      return (await import('expo-sharing')).isAvailableAsync();
    },
    async share(uri) {
      const Sharing = await import('expo-sharing');
      // The share sheet is Ayoreni's own: leaving for it doesn't start the lock timer (D13).
      await withAyoreniOpenedUi(() => Sharing.shareAsync(uri, { mimeType: 'application/zip', UTI: 'public.zip-archive' }));
    },
    async remove(uri) {
      const { File } = await import('expo-file-system');
      const file = new File(uri);
      if (file.exists) file.delete();
    },
  };
}

/** The whole Save on this phone: `saveExport` over the phone's own pieces. `fetchUrl` asks the server for a fresh link. */
export function deviceSaver(fetchUrl: (exportId: string) => Promise<string>) {
  return async (exportId: string, sizeBytes: number | null | undefined) => (await import('./export-save')).saveExport(exportId, sizeBytes, deviceSaveDeps(fetchUrl), Date.now());
}
