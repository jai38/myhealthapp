// Regression tests for the December 2026 mobile security review: M5 (device transfer), M6 (cache at rest),
// M7 (web build never defaults to prod) and H5 (no debug-signed prod APK published).
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import appJson from '../app.json';

const require = createRequire(import.meta.url);

describe('M5: no app data in cloud backup or device-to-device transfer', () => {
  it('the config plugin is registered', () => {
    expect(appJson.expo.plugins).toContain('./plugins/withNoAppDataTransfer');
    expect(appJson.expo.android.allowBackup).toBe(false);
  });
  it('the extraction rules exclude every domain from both cloud-backup and device-transfer', () => {
    const { rulesXml, DOMAINS } = require('../plugins/withNoAppDataTransfer.js');
    const xml: string = rulesXml();
    for (const section of ['cloud-backup', 'device-transfer']) {
      const body = xml.split(`<${section}>`)[1].split(`</${section}>`)[0];
      for (const d of DOMAINS) expect(body).toContain(`<exclude domain="${d}" path="." />`);
    }
    expect(DOMAINS).toEqual(['root', 'file', 'database', 'sharedpref', 'external']);
    expect(xml).not.toMatch(/<include/);
  });
});

describe('M7: the web build never defaults to prod', () => {
  it('a web build with no API named fails visibly instead of reaching prod', async () => {
    const { resolveApiBaseUrl, PROD_API_URL, WEB_API_NOT_SET } = await import('../services/config/environment');
    expect(resolveApiBaseUrl({ web: true })).toBe(WEB_API_NOT_SET);
    expect(resolveApiBaseUrl({ web: true })).not.toBe(PROD_API_URL);
    expect(resolveApiBaseUrl({ web: false })).toBe(PROD_API_URL);
  });
  it('the Pages job builds for dev and refuses the prod address', () => {
    const wf = readFileSync(path.resolve(__dirname, '../.github/workflows/ci-cd.yml'), 'utf8');
    const web = wf.split('deploy-web:')[1].split('build-android-apk-dev:')[0];
    expect(web).toContain('EXPO_PUBLIC_APP_ENV: dev');
    expect(web).not.toMatch(/EXPO_PUBLIC_API_URL: https:\/\/b3tvclkxnc/);
    expect(web).toContain('*api.ayoreni.com*');
    expect(web).toContain('must not point at the prod API');
  });
});

describe('H5: no prod-pointed debug APK is published', () => {
  const wf = readFileSync(path.resolve(__dirname, '../.github/workflows/ci-cd.yml'), 'utf8');
  it('the prod APK job and its release upload are gone', () => {
    expect(wf).not.toContain('v0.2.0-aws-preview');
    expect(wf).not.toMatch(/^\s+build-android-apk:/m);
    expect(wf).not.toMatch(/gh release (upload|create) "\$\{\{ matrix/);
  });
  it('the only APK job builds the dev app and never runs on main', () => {
    expect(wf).toMatch(/build-android-apk-dev:/);
    const dev = wf.split('build-android-apk-dev:')[1];
    expect(dev).toContain("github.ref != 'refs/heads/main'");
    expect(dev).toContain('EXPO_PUBLIC_APP_ENV: dev');
  });
});

describe('M6: cached medicines and doses are encrypted at rest', () => {
  const asyncStore = new Map<string, string>();
  beforeEach(() => {
    asyncStore.clear();
    vi.resetModules();
    vi.doMock('@react-native-async-storage/async-storage', () => ({
      default: {
        getItem: async (k: string) => asyncStore.get(k) ?? null,
        setItem: async (k: string, v: string) => void asyncStore.set(k, v),
        removeItem: async (k: string) => void asyncStore.delete(k),
        getAllKeys: async () => [...asyncStore.keys()],
        multiRemove: async (ks: string[]) => ks.forEach((k) => asyncStore.delete(k)),
      },
    }));
    // The phone apps: secure hardware store on.
    vi.doMock('../services/auth/secure-storage', () => ({ usesSecureHardwareStore: () => true }));
  });

  it('seals and opens text, and a sealed value holds no plain text', async () => {
    const { sealForStorage, openFromStorage, AT_REST_PREFIX } = await import('../services/security/at-rest');
    const sealed = await sealForStorage('Testmed A 500 mg');
    expect(sealed.startsWith(AT_REST_PREFIX)).toBe(true);
    expect(sealed).not.toContain('Testmed');
    expect(await openFromStorage(sealed)).toEqual({ kind: 'decrypted', text: 'Testmed A 500 mg' });
  });

  it('T02-26: the saved Today is read back on a phone (sealed, then opened)', async () => {
    const signIn = async () =>
      (await import('../services/profile/acting-profile')).setActingProfile({ userId: 'u1', ownProfileId: 'p1', profileId: 'p1', kind: 'self', accessLevel: 'OWNER', name: null, grantId: null });
    await signIn();
    const today = { date: '2026-11-06', timeZone: 'Asia/Kolkata', hero: { taken: 0, total: 0, dueNow: 0, needsConfirming: 0, nextDose: null, allDone: false }, groups: [], compact: [] };
    const first = await import('../services/medications/today-cache-store');
    await first.saveToday({ today: today as never, at: 5, hasCourses: true });
    expect(asyncStore.get(`${first.TODAY_KEY_PREFIX}u1:p1`)).toMatch(/^enc1:/);
    expect(await first.loadToday()).toMatchObject({ at: 5, today: { date: '2026-11-06' } });
  });

  it('a tampered value or a lost key reads as unreadable, never as data', async () => {
    const mod = await import('../services/security/at-rest');
    const sealed = await mod.sealForStorage('Testmed A 500 mg');
    const flipped = sealed.slice(0, -4) + (sealed.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    expect((await mod.openFromStorage(flipped)).kind).toBe('unreadable');
    await mod.destroyCacheKey();
    expect((await mod.openFromStorage(sealed)).kind).toBe('unreadable');
  });

  it('the store saves sealed values and migrates an old plain cache on first run', async () => {
    const meds = [{ id: 'm1', patientProfileId: 'p', nameAsWritten: 'Testmed A 500 mg', normalizedMedicineName: 'Testmed A', status: 'ACTIVE', startDate: new Date().toISOString(), reminderTimes: [], createdAt: '', updatedAt: '' }];
    asyncStore.set('@myhealthapp/persisted_meds_guest', JSON.stringify(meds));
    asyncStore.set('@myhealthapp/persisted_doses_guest', JSON.stringify([]));
    const { medicationStore } = await import('../services/medications/medication-store');
    await medicationStore.init();
    await vi.waitFor(() => {
      expect(asyncStore.get('@myhealthapp/persisted_meds_guest')?.startsWith('enc1:')).toBe(true);
    });
    for (const v of asyncStore.values()) expect(v).not.toContain('Testmed');
    expect(medicationStore.getMedications()[0].nameAsWritten).toBe('Testmed A 500 mg');
  });
});
