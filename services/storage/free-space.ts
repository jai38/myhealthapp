// Storage full (Phase 10, ED-01 §5). Pure rules, so Vitest runs them in node; the phone's free space comes
// from free-space-device.ts. Nothing here names a file or holds health data.

/** Ayoreni asks for at least this much free space before it writes a photo or a download (ED-01 §5). */
export const MIN_FREE_BYTES = 50 * 1024 * 1024;

/**
 * Is there room to write `needBytes` and still leave MIN_FREE_BYTES? An unknown amount of free space (the phone
 * would not say) never blocks: the write itself is checked too (isOutOfSpaceError).
 */
export function hasRoomFor(freeBytes: number | null | undefined, needBytes = 0): boolean {
  if (typeof freeBytes !== 'number' || !Number.isFinite(freeBytes)) return true;
  return freeBytes >= Math.max(0, needBytes) + MIN_FREE_BYTES;
}

/** Whole megabytes, rounded up, for "needs about 180 MB". */
export function megabytes(bytes: number): number {
  return Math.max(1, Math.ceil(bytes / (1024 * 1024)));
}

const OUT_OF_SPACE = /ENOSPC|no space left|not enough (?:free |disk |storage )?space|out of (?:disk |storage )?space|disk (?:is )?full|storage (?:is )?full|insufficient (?:disk |storage )?space/i;

/** True when a failed write was the phone running out of space. Reads the error's code and text only. */
export function isOutOfSpaceError(error: unknown): boolean {
  if (error === null || error === undefined) return false;
  if (typeof error === 'string') return OUT_OF_SPACE.test(error);
  if (typeof error === 'object') {
    const { code, message } = error as { code?: unknown; message?: unknown };
    if (typeof code === 'string' && OUT_OF_SPACE.test(code)) return true;
    if (typeof message === 'string' && OUT_OF_SPACE.test(message)) return true;
  }
  return false;
}

/** Download my data (Save): the file plus the margin must fit. `neededMb` is the file's size, for the message. */
export function downloadSpaceCheck(freeBytes: number | null | undefined, fileBytes: number): { ok: boolean; neededMb: number } {
  return { ok: hasRoomFor(freeBytes, fileBytes), neededMb: megabytes(fileBytes) };
}
