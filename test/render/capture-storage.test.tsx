// ED-01 §5, AT-ED-09 on the phone side: with under 50 MB free, taking or choosing a photo stops before the camera or
// the picker opens, and a write that runs out of space is told apart from any other failure. The phone's pieces are
// stand-ins; nothing is written.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const free = { bytes: 10 * 1024 * 1024 as number | null };
vi.mock('../../services/storage/free-space-device', () => ({ freeDiskBytes: async () => free.bytes }));

const camera = vi.fn(async () => ({ canceled: true, assets: null }));
const library = vi.fn(async () => ({ canceled: true, assets: null }));
const files = vi.fn(async () => ({ canceled: true, assets: null }));
vi.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: async () => ({ granted: true }),
  getMediaLibraryPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  launchCameraAsync: (...a: unknown[]) => camera(...(a as [])),
  launchImageLibraryAsync: (...a: unknown[]) => library(...(a as [])),
}));
vi.mock('expo-document-picker', () => ({ getDocumentAsync: (...a: unknown[]) => files(...(a as [])) }));
vi.mock('expo-crypto', () => ({ digestStringAsync: async () => '', CryptoDigestAlgorithm: { SHA256: 'SHA-256' } }));
vi.mock('expo-image-manipulator', () => ({ manipulateAsync: async () => ({ uri: '' }), SaveFormat: { JPEG: 'jpeg' } }));
vi.mock('expo-file-system', () => ({ File: class { exists = false; delete() {} } }));

import { choosePhotos, takePhoto, uploadFile } from '../../features/capture/captureDevice';
import { isAyoreniOpenedUiActive } from '../../services/security/app-lock';

beforeEach(() => {
  free.bytes = 10 * 1024 * 1024;
  camera.mockClear();
  library.mockClear();
  files.mockClear();
});

describe('capture on a nearly full phone', () => {
  it('under 50 MB free: no camera, no picker, "storageFull"', async () => {
    expect(await takePhoto()).toEqual({ kind: 'storageFull' });
    expect(await choosePhotos(3)).toEqual({ kind: 'storageFull' });
    expect(await uploadFile()).toEqual({ kind: 'storageFull' });
    expect(camera).not.toHaveBeenCalled();
    expect(library).not.toHaveBeenCalled();
    expect(files).not.toHaveBeenCalled();
  });

  it('with room, the camera opens as usual', async () => {
    free.bytes = 500 * 1024 * 1024;
    expect(await takePhoto()).toEqual({ kind: 'cancelled' });
    expect(camera).toHaveBeenCalledTimes(1);
  });

  it('a phone that will not say how much is free does not block the camera', async () => {
    free.bytes = null;
    expect(await takePhoto()).toEqual({ kind: 'cancelled' });
  });

  it('a camera that fails because the phone filled up says so; any other failure still throws', async () => {
    free.bytes = 500 * 1024 * 1024;
    camera.mockRejectedValueOnce(Object.assign(new Error('write failed'), { code: 'ENOSPC' }));
    expect(await takePhoto()).toEqual({ kind: 'storageFull' });
    camera.mockRejectedValueOnce(new Error('camera unavailable'));
    await expect(takePhoto()).rejects.toThrow('camera unavailable');
  });
});

describe('the camera and the pickers are Ayoreni\'s own UI (D13, AT-PR4-11)', () => {
  it('leaving for them does not start the lock timer', async () => {
    free.bytes = 500 * 1024 * 1024;
    const seen: Record<string, boolean> = {};
    camera.mockImplementationOnce(async () => ((seen.camera = isAyoreniOpenedUiActive()), { canceled: true, assets: null }));
    library.mockImplementationOnce(async () => ((seen.photos = isAyoreniOpenedUiActive()), { canceled: true, assets: null }));
    files.mockImplementationOnce(async () => ((seen.file = isAyoreniOpenedUiActive()), { canceled: true, assets: null }));
    await takePhoto();
    await choosePhotos(2);
    await uploadFile();
    expect(seen).toEqual({ camera: true, photos: true, file: true });
  });
});
