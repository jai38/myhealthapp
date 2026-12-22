// The TLS stance in the generated Android project (decision: no certificate pinning, 22 Dec 2026).
import { afterAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import appJson from '../app.json';

const require = createRequire(import.meta.url);
const plugin = require('../plugins/withNetworkSecurity.js');

const root = mkdtempSync(path.join(tmpdir(), 'netsec-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const read = (sourceSet: string) => readFileSync(path.join(root, 'app/src', sourceSet, 'res/xml', `${plugin.CONFIG_NAME}.xml`), 'utf8');

describe('Android network security config', () => {
  plugin.writeConfigFiles(root);

  it('is part of the app config', () => {
    expect(appJson.expo.plugins).toContain('./plugins/withNetworkSecurity');
  });
  it('the manifest points at it', () => {
    const manifest = plugin.applyToManifest({ manifest: { application: [{ $: {} }] } });
    expect(manifest.manifest.application[0].$['android:networkSecurityConfig']).toBe(`@xml/${plugin.CONFIG_NAME}`);
  });
  it('a shipped build allows no cleartext and trusts system certificates only', () => {
    const xml = read('main');
    expect(xml).toContain('<base-config cleartextTrafficPermitted="false">');
    expect(xml.match(/<certificates [^>]*>/g)).toEqual(['<certificates src="system" />']);
    expect(xml).not.toMatch(/src="user"|cleartextTrafficPermitted="true"|domain-config|debug-overrides|pin-set/);
  });
  it('only the debug source sets allow cleartext (Metro), and they do not trust user certificates either', () => {
    for (const sourceSet of ['debug', 'debugOptimized']) {
      expect(read(sourceSet)).toContain('cleartextTrafficPermitted="true"');
      expect(read(sourceSet)).not.toContain('src="user"');
    }
  });
});
