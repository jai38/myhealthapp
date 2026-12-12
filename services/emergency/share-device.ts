// The phone's own pieces for Share Card, all Expo-maintained (D22): react-native-view-shot for the image,
// expo-print for the PDF, expo-sharing for the share sheet, expo-file-system to delete the temporary file.
// Each is imported when the person taps Share, not when the app starts. No hand-written native code.
import { withAyoreniOpenedUi } from '../security/app-lock';
import { MIME, type ShareDeps, type ShareKind } from './share-card';

/** The shared image's view. Set by the Share Card flow while its offscreen image is drawn. */
export interface ImageTarget {
  current: unknown;
}

export function deviceShareDeps(target: ImageTarget): ShareDeps {
  return {
    async captureImage() {
      const { captureRef } = await import('react-native-view-shot');
      // A temporary PNG in the app's cache; deleted again by shareCard.
      return captureRef(target.current as never, { format: 'png', quality: 1, result: 'tmpfile' });
    },
    async makePdf(html) {
      const Print = await import('expo-print');
      // A4 in points. A temporary PDF in the app's cache; deleted again by shareCard.
      return (await Print.printToFileAsync({ html, width: 595, height: 842 })).uri;
    },
    async canShare() {
      return (await import('expo-sharing')).isAvailableAsync();
    },
    async share(uri: string, kind: ShareKind) {
      const Sharing = await import('expo-sharing');
      // The share sheet is Ayoreni's own: leaving for it doesn't start the lock timer (D13).
      await withAyoreniOpenedUi(() => Sharing.shareAsync(uri, { mimeType: MIME[kind], UTI: kind === 'pdf' ? 'com.adobe.pdf' : 'public.png' }));
    },
    async remove(uri) {
      const { File } = await import('expo-file-system');
      const file = new File(uri);
      if (file.exists) file.delete();
    },
  };
}
