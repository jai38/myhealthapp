// Phase 10 ED-01 §5: storage full. The 50 MB margin, how a failed write is told from any other failure, the
// Download my data check, and Share Card's outcome. AT-ED-09 at the level where it is decided. No phone.
import { describe, expect, it, vi } from 'vitest';
import {
  MIN_FREE_BYTES,
  downloadSpaceCheck,
  hasRoomFor,
  isOutOfSpaceError,
  megabytes,
} from '../services/storage/free-space';
import { shareCard, type ShareDeps } from '../services/emergency/share-card';

const MB = 1024 * 1024;

describe('the 50 MB margin', () => {
  it('is 50 MB', () => {
    expect(MIN_FREE_BYTES).toBe(50 * MB);
  });

  it('AT-ED-09: under 50 MB free, there is no room to capture', () => {
    expect(hasRoomFor(49 * MB)).toBe(false);
    expect(hasRoomFor(50 * MB)).toBe(true);
    expect(hasRoomFor(2000 * MB)).toBe(true);
    expect(hasRoomFor(0)).toBe(false);
  });

  it('a phone that will not say how much is free never blocks (the write itself is still checked)', () => {
    expect(hasRoomFor(null)).toBe(true);
    expect(hasRoomFor(undefined)).toBe(true);
    expect(hasRoomFor(Number.NaN)).toBe(true);
  });

  it('Download my data: the file plus 50 MB must fit, and the message names the file size in whole MB', () => {
    expect(downloadSpaceCheck(200 * MB, 180 * MB)).toEqual({ ok: false, neededMb: 180 });
    expect(downloadSpaceCheck(231 * MB, 180 * MB)).toEqual({ ok: true, neededMb: 180 });
    expect(downloadSpaceCheck(null, 180 * MB).ok).toBe(true);
    expect(megabytes(1)).toBe(1);
    expect(megabytes(180.2 * MB)).toBe(181);
  });
});

describe('isOutOfSpaceError', () => {
  it('knows a full phone from the codes and words the phones use', () => {
    expect(isOutOfSpaceError({ code: 'ENOSPC' })).toBe(true);
    expect(isOutOfSpaceError(new Error('ENOSPC: no space left on device, write'))).toBe(true);
    expect(isOutOfSpaceError(new Error('No space left on device'))).toBe(true);
    expect(isOutOfSpaceError(new Error('There is not enough space on the disk'))).toBe(true);
    expect(isOutOfSpaceError('Disk full')).toBe(true);
    expect(isOutOfSpaceError({ message: 'insufficient storage space' })).toBe(true);
  });

  it('does not mistake other failures for it', () => {
    expect(isOutOfSpaceError(new Error('Network request failed'))).toBe(false);
    expect(isOutOfSpaceError(new Error('Permission denied'))).toBe(false);
    expect(isOutOfSpaceError(null)).toBe(false);
    expect(isOutOfSpaceError(undefined)).toBe(false);
    expect(isOutOfSpaceError({})).toBe(false);
    expect(isOutOfSpaceError(42)).toBe(false);
  });
});

describe('Share Card on a full phone', () => {
  const deps = (over: Partial<ShareDeps> = {}): ShareDeps & { removed: string[] } => {
    const removed: string[] = [];
    return {
      removed,
      canShare: async () => true,
      captureImage: async () => 'file:///cache/card.png',
      makePdf: async () => 'file:///cache/card.pdf',
      share: async () => {},
      remove: async (uri) => void removed.push(uri),
      ...over,
    };
  };

  it('an image that cannot be written says storageFull, not a generic failure', async () => {
    const d = deps({ captureImage: async () => Promise.reject(Object.assign(new Error('write failed'), { code: 'ENOSPC' })) });
    expect(await shareCard('image', '', d)).toBe('storageFull');
  });

  it('a PDF that cannot be written says storageFull, and a half-written file is deleted at once', async () => {
    const d = deps({
      makePdf: async () => 'file:///cache/partial.pdf',
      share: async () => Promise.reject(new Error('No space left on device')),
    });
    expect(await shareCard('pdf', '<html></html>', d)).toBe('storageFull');
    expect(d.removed).toEqual(['file:///cache/partial.pdf']);
  });

  it('any other failure is still just failed, and a share still works', async () => {
    expect(await shareCard('image', '', deps({ captureImage: async () => Promise.reject(new Error('view gone')) }))).toBe('failed');
    expect(await shareCard('image', '', deps())).toBe('shared');
    expect(await shareCard('image', '', deps({ canShare: async () => false }))).toBe('unavailable');
  });
});
