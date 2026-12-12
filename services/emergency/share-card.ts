// Share Card (EM-01 §7, D15): the card as an image or a PDF, made ON THE PHONE and handed to the phone's own
// share sheet. Nothing is uploaded; there is no link and no QR code. The file is a temporary one, and it is
// deleted as soon as the share sheet is done, whether the share worked or not: nothing is cached afterwards.
// Nothing here logs: the card's words never reach a log (rule 8).
import { isOutOfSpaceError } from '../storage/free-space';

export type ShareKind = 'image' | 'pdf';
export type ShareOutcome = 'shared' | 'unavailable' | 'failed' | 'storageFull';

/** The phone's pieces, so a test can stand in for them. The real ones are in share-device.ts. */
export interface ShareDeps {
  /** The card image, drawn on screen, saved as a temporary PNG. Returns its file address. */
  captureImage(): Promise<string>;
  /** The card page, saved as a temporary PDF. Returns its file address. */
  makePdf(html: string): Promise<string>;
  canShare(): Promise<boolean>;
  /** Opens the phone's share sheet. Resolves when it closes. */
  share(uri: string, kind: ShareKind): Promise<void>;
  /** Deletes a temporary file. */
  remove(uri: string): Promise<void>;
}

export const MIME: Record<ShareKind, string> = { image: 'image/png', pdf: 'application/pdf' };

export async function shareCard(kind: ShareKind, html: string, deps: ShareDeps): Promise<ShareOutcome> {
  let uri: string | null = null;
  try {
    if (!(await deps.canShare())) return 'unavailable';
    uri = kind === 'image' ? await deps.captureImage() : await deps.makePdf(html);
    await deps.share(uri, kind);
    return 'shared';
  } catch (error) {
    // The temporary file could not be written because the phone is full (ED-01 §5).
    return isOutOfSpaceError(error) ? 'storageFull' : 'failed';
  } finally {
    // Always: a failed or cancelled share must not leave the card on the phone's disk.
    if (uri) {
      try {
        await deps.remove(uri);
      } catch {
        // Already gone: nothing left to delete.
      }
    }
  }
}
