import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildSentryOptions,
  initCrashReporting,
  readSentryDsn,
  reportCrash,
  resetCrashReportingForTests,
  type SentryLike,
} from '../services/crash/crash-reporting';
import { scrubBreadcrumb, scrubEvent } from '../services/crash/scrub';

const DSN = 'https://abc123publickey@o1.ingest.example.invalid/42';

// Synthetic only: "Asha Test" and "Testmed A 500 mg" are the project's mock data.
const PRIVATE = [
  'Asha Test',
  'Testmed A 500 mg',
  '+919999900000',
  'asha.test@seed.ayoreni.test',
  'Bearer eyJsynthetic.token.value',
  'tok_synthetic_12345',
  'Blood test 2026',
  'patient-0001',
];

function dirtyEvent() {
  return {
    event_id: 'e1',
    timestamp: 1765800000,
    platform: 'javascript',
    level: 'error',
    release: 'com.ayoreni.app@1.0.0+7',
    environment: 'prod',
    server_name: 'Asha Test phone',
    message: 'Could not save Testmed A 500 mg for Asha Test',
    logentry: { message: 'Asha Test took Testmed A 500 mg' },
    transaction: '/medicine/patient-0001',
    exception: {
      values: [
        {
          type: 'TypeError',
          value: 'Cannot read name of Testmed A 500 mg (Asha Test)',
          mechanism: { type: 'onerror', handled: false, data: { who: 'Asha Test' } },
          stacktrace: {
            frames: [
              {
                filename: 'app:///index.bundle',
                function: 'saveMedicine',
                lineno: 10,
                colno: 4,
                in_app: true,
                vars: { name: 'Testmed A 500 mg' },
                context_line: 'const n = "Asha Test"',
              },
            ],
          },
        },
      ],
    },
    request: {
      url: 'https://api.example.invalid/api/v1/records?token=tok_synthetic_12345&q=Blood+test+2026',
      query_string: 'token=tok_synthetic_12345',
      data: { medicineName: 'Testmed A 500 mg', patient: 'Asha Test' },
      cookies: 'session=tok_synthetic_12345',
      headers: { Authorization: 'Bearer eyJsynthetic.token.value' },
    },
    extra: { screenParams: { id: 'patient-0001' }, form: { name: 'Asha Test', phone: '+919999900000' } },
    tags: { screen: 'Testmed A 500 mg' },
    user: { id: 'u_opaque_1', email: 'asha.test@seed.ayoreni.test', username: 'Asha Test', phone: '+919999900000', ip_address: '1.2.3.4' },
    contexts: {
      os: { name: 'Android', version: '15', kernel_version: 'x' },
      app: { app_version: '1.0.0', app_build: '7', app_name: 'Asha Test app' },
      device: { name: "Asha Test's phone", model: 'Pixel' },
      custom: { medicine: 'Testmed A 500 mg' },
    },
    breadcrumbs: [{ category: 'console', message: 'Asha Test Testmed A 500 mg' }],
    modules: { a: '1' },
  };
}

describe('scrubEvent', () => {
  it('removes every piece of synthetic health text, phone, email, token and URL', () => {
    const scrubbed = scrubEvent(dirtyEvent());
    const text = JSON.stringify(scrubbed);
    for (const p of PRIVATE) expect(text).not.toContain(p);
    expect(text).not.toMatch(/Authorization|query_string|cookies|screenParams|kernel_version/);
    expect(text).not.toContain('api.example.invalid');
  });

  it('keeps only type, stack, release, platform, OS, app version and an opaque user id', () => {
    const s = scrubEvent(dirtyEvent()) as Record<string, any>;
    expect(s.platform).toBe('javascript');
    expect(s.release).toBe('com.ayoreni.app@1.0.0+7');
    expect(s.exception.values[0].type).toBe('TypeError');
    expect(s.exception.values[0].value).toBeUndefined();
    expect(s.exception.values[0].stacktrace.frames[0]).toEqual({
      filename: 'app:///index.bundle',
      function: 'saveMedicine',
      lineno: 10,
      colno: 4,
      in_app: true,
    });
    expect(s.contexts).toEqual({
      os: { name: 'Android', version: '15' },
      app: { app_version: '1.0.0', app_build: '7' },
    });
    expect(s.user).toEqual({ id: 'u_opaque_1' });
    for (const k of ['request', 'extra', 'tags', 'message', 'logentry', 'transaction', 'breadcrumbs', 'server_name', 'modules']) {
      expect(s[k]).toBeUndefined();
    }
  });

  it('drops the user object when it has no opaque id', () => {
    const e = { ...dirtyEvent(), user: { email: 'asha.test@seed.ayoreni.test' } };
    expect((scrubEvent(e) as any).user).toBeUndefined();
  });

  it('drops an event that is not an object', () => {
    expect(scrubEvent('Asha Test' as unknown)).toBeNull();
  });
});

describe('scrubBreadcrumb', () => {
  it.each([
    { category: 'console', level: 'log', message: 'Asha Test Testmed A 500 mg' },
    { category: 'navigation', data: { from: '/', to: '/medicine/patient-0001' } },
    { category: 'xhr', data: { url: 'https://api.example.invalid/x?token=tok_synthetic_12345', method: 'POST' } },
    { category: 'fetch', data: { url: 'https://api.example.invalid/records' } },
    { category: 'ui.click', message: 'Save Testmed A 500 mg' },
    { category: 'sentry.event', message: 'Asha Test' },
  ])('drops $category', (b) => {
    expect(scrubBreadcrumb(b)).toBeNull();
  });

  it('keeps the app lifecycle breadcrumb with no message or data', () => {
    const out = scrubBreadcrumb({ category: 'app.lifecycle', level: 'info', timestamp: 5, message: 'Asha Test', data: { state: 'x' } });
    expect(out).toEqual({ category: 'app.lifecycle', level: 'info', timestamp: 5 });
  });
});

describe('crash reporting init', () => {
  beforeEach(() => resetCrashReportingForTests());

  function fakeSdk() {
    return { init: vi.fn(), captureException: vi.fn() } satisfies SentryLike;
  }

  it.each([undefined, '', '   '])('does nothing, and never loads the SDK, without a DSN (%j)', (raw) => {
    const loadSdk = vi.fn(fakeSdk);
    expect(initCrashReporting(raw, loadSdk)).toBe(false);
    expect(loadSdk).not.toHaveBeenCalled();
    expect(() => reportCrash(new Error('Asha Test'))).not.toThrow();
  });

  it('refuses a malformed DSN and a legacy DSN that carries a secret', () => {
    const loadSdk = vi.fn(fakeSdk);
    expect(initCrashReporting('not a dsn', loadSdk)).toBe(false);
    expect(initCrashReporting('https://pub:secretpart@o1.ingest.example.invalid/42', loadSdk)).toBe(false);
    expect(loadSdk).not.toHaveBeenCalled();
  });

  it('initialises once with the safe options when a DSN is set', () => {
    const sdk = fakeSdk();
    expect(initCrashReporting(DSN, () => sdk)).toBe(true);
    expect(initCrashReporting(DSN, () => sdk)).toBe(true);
    expect(sdk.init).toHaveBeenCalledTimes(1);
    const opts = sdk.init.mock.calls[0][0] as Record<string, unknown>;
    expect(opts).toMatchObject({
      dsn: DSN,
      sendDefaultPii: false,
      tracesSampleRate: 0,
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 0,
      attachScreenshot: false,
      attachViewHierarchy: false,
      beforeSend: scrubEvent,
      beforeBreadcrumb: scrubBreadcrumb,
    });
    reportCrash(new Error('x'));
    expect(sdk.captureException).toHaveBeenCalledTimes(1);
  });

  it('never throws when the SDK fails to load', () => {
    expect(initCrashReporting(DSN, () => { throw new Error('no native module'); })).toBe(false);
  });

  it('accepts a public-key DSN and passes the environment through', () => {
    expect(readSentryDsn(DSN)).toBe(DSN);
    expect(buildSentryOptions(DSN, 'prod').environment).toBe('prod');
  });
});

describe('no new secret in the repo or bundle', () => {
  const root = path.resolve(__dirname, '..');
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
    .split('\n')
    .filter((f) => f && !f.startsWith('node_modules/') && !f.endsWith('package-lock.json') && /\.(ts|tsx|js|json|yml|yaml|md)$/.test(f) && !f.endsWith('crash-reporting.test.ts'));

  it('has no Sentry auth token, DSN or sentryclirc in tracked files', () => {
    const offenders: string[] = [];
    for (const f of files) {
      const text = readFileSync(path.join(root, f), 'utf8');
      if (/sntrys_|sntryu_|auth\.token\s*=|https:\/\/[0-9a-f]{16,}@[^\s'"]*sentry\.io/i.test(text)) offenders.push(f);
    }
    expect(offenders).toEqual([]);
  });

  it('adds the Sentry config plugin only when a build token is in the environment, and never writes it out', () => {
    const config = require('../app.config.js') as (a: { config: any }) => any;
    const base = JSON.parse(readFileSync(path.join(root, 'app.json'), 'utf8')).expo;
    const prev = process.env.SENTRY_AUTH_TOKEN;
    try {
      delete process.env.SENTRY_AUTH_TOKEN;
      expect(JSON.stringify(config({ config: base }).plugins)).not.toContain('sentry');
      process.env.SENTRY_AUTH_TOKEN = 'synthetic-token-value';
      const withToken = config({ config: base });
      expect(JSON.stringify(withToken)).not.toContain('synthetic-token-value');
      expect(withToken.plugins).toContain('@sentry/react-native/expo');
    } finally {
      if (prev === undefined) delete process.env.SENTRY_AUTH_TOKEN;
      else process.env.SENTRY_AUTH_TOKEN = prev;
    }
  });

  it('eas.json sets no Sentry token', () => {
    expect(readFileSync(path.join(root, 'eas.json'), 'utf8')).not.toMatch(/SENTRY_AUTH_TOKEN/);
  });
});
