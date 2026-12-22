import { describe, it, expect } from 'vitest';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const repo = path.resolve(__dirname, '..');
const wf = readFileSync(path.join(repo, '.github/workflows/release-android.yml'), 'utf8');
const SECRETS = ['ANDROID_UPLOAD_KEYSTORE_BASE64', 'ANDROID_UPLOAD_KEYSTORE_PASSWORD', 'ANDROID_UPLOAD_KEY_ALIAS', 'ANDROID_UPLOAD_KEY_PASSWORD'];

describe('release-android workflow', () => {
  it('is manual only, from main, and builds the prod app', () => {
    expect(wf).toMatch(/on:\s*\n\s*workflow_dispatch:/);
    expect(wf).not.toMatch(/\n\s*push:/);
    expect(wf).toContain("github.ref == 'refs/heads/main'");
    expect(wf).toContain('EXPO_PUBLIC_APP_ENV: prod');
    expect(wf).not.toContain('EXPO_PUBLIC_PHONE_SIGN_IN');
  });
  it('refuses to run when any of the four secrets is missing, and never echoes their values', () => {
    for (const s of SECRETS) {
      expect(wf).toContain(`secrets.${s}`);
      expect(wf).toContain(`Missing secret: ${s}`);
    }
    expect(wf).not.toMatch(/echo[^\n]*\$\{\{\s*secrets\./);
  });
  it('runs the legal placeholder check and keeps the AAB as a private artifact only', () => {
    expect(wf).toContain('node scripts/check-legal-placeholders.mjs');
    expect(wf).toContain('actions/upload-artifact@v4');
    expect(wf).not.toMatch(/gh release|softprops|action-gh-release|create-release/);
    expect(wf).toContain('contents: read');
  });
  it('eas.json production profile makes a bundle with a remote version source', () => {
    const eas = JSON.parse(readFileSync(path.join(repo, 'eas.json'), 'utf8'));
    expect(eas.cli.appVersionSource).toBe('remote');
    expect(eas.build.production.android.buildType).toBe('app-bundle');
    expect(eas.build.production.autoIncrement).toBe(true);
    expect(eas.build.production.env.EXPO_PUBLIC_APP_ENV).toBe('prod');
  });
});

describe('legal placeholder check', () => {
  const run = (text: string) => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'legal-'));
    mkdirSync(path.join(root, 'features/legal'), { recursive: true });
    writeFileSync(path.join(root, 'features/legal/doc.ts'), text);
    return spawnSync('node', [path.join(repo, 'scripts/check-legal-placeholders.mjs')], { env: { ...process.env, LEGAL_CHECK_ROOT: root }, encoding: 'utf8' });
  };
  it('fails when a placeholder is present', () => {
    const r = run('const a = "Who we are: [Legal entity name: to be confirmed]";');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('features/legal/doc.ts:1');
  });
  it('passes when the text is final', () => {
    expect(run('const a = "Who we are: Example Pvt Ltd.";').status).toBe(0);
  });
});
