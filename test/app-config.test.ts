import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import appJson from '../app.json';

const require = createRequire(import.meta.url);
const build = (env: string) => {
  const prev = process.env.EXPO_PUBLIC_APP_ENV;
  process.env.EXPO_PUBLIC_APP_ENV = env;
  try {
    return require('../app.config.js')({ config: structuredClone(appJson.expo) }) as typeof appJson.expo;
  } finally {
    if (prev === undefined) delete process.env.EXPO_PUBLIC_APP_ENV;
    else process.env.EXPO_PUBLIC_APP_ENV = prev;
  }
};

describe('Android build config (S03, S04)', () => {
  for (const env of ['', 'dev']) {
    const cfg = build(env);
    it(`app data is not auto backed up (${env || 'prod'})`, () => {
      expect(cfg.android.allowBackup).toBe(false);
    });
    it(`blocks write contacts and draw-over-apps, and keeps the picker permission-free (${env || 'prod'})`, () => {
      const blocked = (cfg.android as { blockedPermissions: string[] }).blockedPermissions;
      expect(blocked).toEqual(expect.arrayContaining(['android.permission.WRITE_CONTACTS', 'android.permission.READ_CONTACTS', 'android.permission.SYSTEM_ALERT_WINDOW']));
    });
    it(`requests no legacy storage permission, so none on API 33+ (${env || 'prod'})`, () => {
      expect(cfg.android.permissions).not.toContain('READ_EXTERNAL_STORAGE');
      expect(cfg.android.permissions).not.toContain('WRITE_EXTERNAL_STORAGE');
      expect((cfg.android as { blockedPermissions: string[] }).blockedPermissions).toContain('android.permission.READ_EXTERNAL_STORAGE');
    });
  }
  it('the camera permission text matches what happens to the photos', () => {
    const plugin = appJson.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-image-picker') as [string, { cameraPermission: string }];
    expect(plugin[1].cameraPermission).not.toMatch(/stay inside the app/i);
    expect(plugin[1].cameraPermission).toMatch(/Google Gemini/);
  });
});

describe('release bundle (S01)', () => {
  const load = (nodeEnv: string) => {
    const prev = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = nodeEnv;
    try {
      delete require.cache[require.resolve('../metro.config.js')];
      return require('../metro.config.js').resolver.blockList as RegExp | RegExp[] | undefined;
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prev;
      delete require.cache[require.resolve('../metro.config.js')];
    }
  };
  const blocks = (b: RegExp | RegExp[] | undefined, path: string) => [].concat((b ?? []) as never).some((r: RegExp) => r.test(path));
  it('a production bundle blocks app/dev routes', () => {
    const b = load('production');
    expect(blocks(b, '/repo/app/dev/gallery.tsx')).toBe(true);
    expect(blocks(b, '/repo/app/dev/preview/[tab].tsx')).toBe(true);
    expect(blocks(b, '/repo/app/(tabs)/index.tsx')).toBe(false);
  });
  it('the dev server keeps them', () => {
    expect(blocks(load('development'), '/repo/app/dev/gallery.tsx')).toBe(false);
  });
});
