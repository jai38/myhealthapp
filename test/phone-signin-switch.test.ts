// Phase 5: phone sign-in stays off in production and by default (working agreement rule 5).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { isPhoneSignInEnabled } from '../services/config/phoneSignIn';
import { __forTests, getInstallId } from '../services/auth/install-id';

describe('phone sign-in switch', () => {
  it('is always on in production, whatever the flag says', () => {
    expect(isPhoneSignInEnabled({})).toBe(true);
    expect(isPhoneSignInEnabled({ appEnv: 'prod' })).toBe(true);
    expect(isPhoneSignInEnabled({ appEnv: 'prod', phoneSignIn: 'off' })).toBe(true);
    expect(isPhoneSignInEnabled({ appEnv: '', phoneSignIn: 'off' })).toBe(true);
    expect(isPhoneSignInEnabled({ appEnv: 'staging', phoneSignIn: 'no' })).toBe(true);
  });

  it('in dev or local, email sign-in stays unless the flag is "on"', () => {
    expect(isPhoneSignInEnabled({ appEnv: 'dev' })).toBe(false);
    expect(isPhoneSignInEnabled({ appEnv: 'dev', phoneSignIn: 'on' })).toBe(true);
    expect(isPhoneSignInEnabled({ appEnv: 'local', phoneSignIn: ' ON ' })).toBe(true);
    expect(isPhoneSignInEnabled({ appEnv: 'dev', phoneSignIn: 'yes' })).toBe(false);
  });

  it('the root layout shows email sign-in only when phone sign-in is off (never in prod)', () => {
    const layout = readFileSync(path.resolve(__dirname, '../app/_layout.tsx'), 'utf8');
    expect(layout).toMatch(/phoneSignIn\s*=\s*isPhoneSignInEnabled\(\)\s*\|\|\s*gate === 'onboarding'/);
    expect(layout).toMatch(/phoneSignIn \? \(\s*<SigninFlow[\s\S]*\) : \(\s*<AuthScreen/);
  });
});

describe('install id', () => {
  it('is a v4 UUID, made once and kept', async () => {
    __forTests.reset();
    const a = await getInstallId();
    __forTests.reset();
    const b = await getInstallId();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(b).toBe(a);
    expect(__forTests.uuidV4()).not.toBe(__forTests.uuidV4());
  });
});
