// Phase 10 T12 (AT-PR1-07, AT-PR1-13): Save my data. A fresh signed link on every Save and none kept; free space
// checked before a single byte is written; the temporary file deleted after sharing and after any error. Synthetic
// data only: the "file" here is a made-up name and a made-up link.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PhoneAuthError } from '../services/auth/phone-auth-client';
import { exportFileName, saveExport, type SaveDeps } from '../services/account/export-save';
import { MIN_FREE_BYTES } from '../services/storage/free-space';

const MB = 1024 * 1024;
const NOW = Date.UTC(2026, 11, 15, 20, 0); // 16 Dec 01:30 in India

function deps(over: Partial<SaveDeps> = {}) {
  const calls: string[] = [];
  let n = 0;
  const d: SaveDeps = {
    freeBytes: vi.fn(async () => 2000 * MB),
    fetchUrl: vi.fn(async () => {
      calls.push('url');
      return `https://files.test/signed/${++n}`;
    }),
    targetUri: vi.fn(async (name: string) => `file:///cache/${name}`),
    download: vi.fn(async () => {
      calls.push('download');
    }),
    canShare: vi.fn(async () => true),
    share: vi.fn(async () => {
      calls.push('share');
    }),
    remove: vi.fn(async () => {
      calls.push('remove');
    }),
    ...over,
  };
  return { d, calls };
}

describe('saveExport: the order, the link, the temp file', () => {
  it('checks space, asks for a link, downloads into the cache, shares, then deletes the file', async () => {
    const { d, calls } = deps();
    const r = await saveExport('exp-1', 180 * MB, d, NOW);
    expect(r).toEqual({ kind: 'saved' });
    expect(calls).toEqual(['url', 'download', 'share', 'remove']);
    expect(d.freeBytes).toHaveBeenCalled();
    expect(d.download).toHaveBeenCalledWith('https://files.test/signed/1', 'file:///cache/ayoreni-export-2026-12-16.zip');
    expect(d.share).toHaveBeenCalledWith('file:///cache/ayoreni-export-2026-12-16.zip');
    expect(d.remove).toHaveBeenCalledWith('file:///cache/ayoreni-export-2026-12-16.zip');
  });

  it('asks the server for a fresh link on every Save and keeps none (rule 6)', async () => {
    const { d } = deps();
    const a = await saveExport('exp-1', 10 * MB, d, NOW);
    const b = await saveExport('exp-1', 10 * MB, d, NOW);
    expect(d.fetchUrl).toHaveBeenCalledTimes(2);
    expect(d.fetchUrl).toHaveBeenNthCalledWith(1, 'exp-1');
    expect(d.fetchUrl).toHaveBeenNthCalledWith(2, 'exp-1');
    const urls = (d.download as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(new Set(urls).size).toBe(2);
    // Neither result carries the link: nothing a screen could hold on to.
    expect(JSON.stringify([a, b])).not.toMatch(/signed|https?:/);
  });

  it('the source never writes a link to storage or a log', () => {
    for (const f of ['services/account/export-save.ts', 'services/account/export-save-device.ts', 'features/account/DownloadDataScreen.tsx', 'features/account/CloseAccountFlow.tsx']) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/AsyncStorage|SecureStore|localStorage|console\./);
    }
  });

  it('deletes the file after an error too: a failed download, a failed share, a phone that cannot share', async () => {
    for (const over of [
      { download: vi.fn(async () => { throw new Error('network dropped'); }) },
      { share: vi.fn(async () => { throw new Error('sheet failed'); }) },
      { canShare: vi.fn(async () => false) },
    ] as Partial<SaveDeps>[]) {
      const { d } = deps(over);
      const r = await saveExport('exp-1', 10 * MB, d, NOW);
      expect(r).toEqual({ kind: 'failed' });
      expect(d.remove).toHaveBeenCalledTimes(1);
      expect(d.remove).toHaveBeenCalledWith('file:///cache/ayoreni-export-2026-12-16.zip');
    }
  });

  it('a failing delete never turns a Save into a throw', async () => {
    const { d } = deps({ remove: vi.fn(async () => { throw new Error('gone already'); }) });
    await expect(saveExport('exp-1', 10 * MB, d, NOW)).resolves.toEqual({ kind: 'saved' });
  });
});

describe('Not enough space comes first (ED-01 §5)', () => {
  it('less than the file plus 50 MB free: nothing is asked, written or shared', async () => {
    const { d } = deps({ freeBytes: vi.fn(async () => 180 * MB + MIN_FREE_BYTES - 1) });
    const r = await saveExport('exp-1', 180 * MB, d, NOW);
    expect(r).toEqual({ kind: 'noSpace', neededBytes: 180 * MB });
    expect(d.fetchUrl).not.toHaveBeenCalled();
    expect(d.targetUri).not.toHaveBeenCalled();
    expect(d.download).not.toHaveBeenCalled();
    expect(d.share).not.toHaveBeenCalled();
    expect(d.remove).not.toHaveBeenCalled();
  });

  it('exactly the file plus 50 MB is enough', async () => {
    const { d } = deps({ freeBytes: vi.fn(async () => 180 * MB + MIN_FREE_BYTES) });
    expect((await saveExport('exp-1', 180 * MB, d, NOW)).kind).toBe('saved');
  });

  it('a phone that will not say its free space never blocks; the write itself is checked', async () => {
    const { d } = deps({ freeBytes: vi.fn(async () => null) });
    expect((await saveExport('exp-1', 180 * MB, d, NOW)).kind).toBe('saved');
    const full = deps({ freeBytes: vi.fn(async () => null), download: vi.fn(async () => { throw new Error('ENOSPC: no space left on device'); }) });
    expect(await saveExport('exp-1', 180 * MB, full.d, NOW)).toEqual({ kind: 'noSpace', neededBytes: 180 * MB });
    // The partial file is deleted at once.
    expect(full.d.remove).toHaveBeenCalledTimes(1);
  });
});

describe('the server refusing the link', () => {
  it('410 EXPORT_EXPIRED is expired; 409 EXPORT_NOT_READY is not ready; anything else is failed', async () => {
    const refuse = (code: ConstructorParameters<typeof PhoneAuthError>[0], status: number) => deps({ fetchUrl: vi.fn(async () => { throw new PhoneAuthError(code, status); }) });
    for (const [code, status, kind] of [
      ['EXPORT_EXPIRED', 410, 'expired'],
      ['EXPORT_NOT_READY', 409, 'notReady'],
      ['NOT_FOUND', 404, 'failed'],
      ['NETWORK', 0, 'failed'],
    ] as const) {
      const { d } = refuse(code, status);
      expect((await saveExport('exp-1', 10 * MB, d, NOW)).kind).toBe(kind);
      // Nothing was written, so there is nothing to delete.
      expect(d.download).not.toHaveBeenCalled();
      expect(d.remove).not.toHaveBeenCalled();
    }
  });
});

describe('the file name', () => {
  it('uses the India date, like the server\'s own name', () => {
    expect(exportFileName(Date.UTC(2026, 11, 15, 18, 29))).toBe('ayoreni-export-2026-12-15.zip');
    expect(exportFileName(Date.UTC(2026, 11, 15, 18, 30))).toBe('ayoreni-export-2026-12-16.zip');
  });
});

// ---- The phone's own pieces, with the file system mocked ------------------------------------------------

const fs = vi.hoisted(() => ({ exists: true, deleted: [] as string[], downloads: [] as { url: string; to: string }[], shared: [] as string[] }));
vi.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : (p as { uri: string }).uri)).join('/');
    }
    get exists() {
      return fs.exists;
    }
    delete() {
      fs.deleted.push(this.uri);
    }
    static async downloadFileAsync(url: string, to: File) {
      fs.downloads.push({ url, to: to.uri });
      return to;
    }
  }
  return { File, Paths: { cache: { uri: 'file:///cache' }, availableDiskSpace: 5000 * 1024 * 1024 } };
});
vi.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: async (uri: string) => {
    fs.shared.push(uri);
  },
}));

describe('on the phone: expo-file-system and expo-sharing', () => {
  beforeEach(() => {
    fs.exists = true;
    fs.deleted = [];
    fs.downloads = [];
    fs.shared = [];
  });

  it('downloads into the cache, opens the share sheet, then deletes the cached file', async () => {
    const { deviceSaver } = await import('../services/account/export-save-device');
    const fetchUrl = vi.fn(async () => 'https://files.test/signed/abc');
    const r = await deviceSaver(fetchUrl)('exp-1', 10 * MB);
    expect(r).toEqual({ kind: 'saved' });
    expect(fs.downloads).toHaveLength(1);
    expect(fs.downloads[0]!.to).toMatch(/^file:\/\/\/cache\/ayoreni-export-\d{4}-\d{2}-\d{2}\.zip$/);
    expect(fs.shared).toEqual([fs.downloads[0]!.to]);
    expect(fs.deleted).toEqual([fs.downloads[0]!.to]);
  });

  it('deletes the cached file when the share sheet fails', async () => {
    const Sharing = await import('expo-sharing');
    vi.spyOn(Sharing, 'shareAsync').mockRejectedValueOnce(new Error('sheet failed'));
    const { deviceSaver } = await import('../services/account/export-save-device');
    const r = await deviceSaver(async () => 'https://files.test/signed/abc')('exp-1', 10 * MB);
    expect(r).toEqual({ kind: 'failed' });
    expect(fs.deleted).toHaveLength(1);
  });
});
