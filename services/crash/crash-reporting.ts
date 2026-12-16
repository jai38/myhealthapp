/**
 * Crash reporting (Phase 11 D1). Off unless EXPO_PUBLIC_SENTRY_DSN is set at build time.
 * The DSN is a public identifier, not a secret, but it is supplied by the build (an EAS environment
 * value), never committed. Without it the SDK is not even loaded and nothing is sent.
 * Expo only inlines EXPO_PUBLIC_* values written out literally, so it is read by name below.
 */
import { resolveAppEnv } from '../config/environment';
import { scrubBreadcrumb, scrubEvent } from './scrub';

export interface SentryLike {
  init(options: Record<string, unknown>): void;
  captureException(error: unknown): void;
}

export function readSentryDsn(raw: string | undefined = process.env.EXPO_PUBLIC_SENTRY_DSN): string | null {
  const dsn = (raw ?? '').trim();
  if (!dsn) return null;
  // https://<public key>@<host>/<project id>. The old key:secret form carries a secret: refuse it.
  if (!/^https:\/\/[A-Za-z0-9]+@[A-Za-z0-9.-]+(:\d+)?\/\d+$/.test(dsn)) return null;
  return dsn;
}

export function buildSentryOptions(dsn: string, environment: string): Record<string, unknown> {
  return {
    dsn,
    environment,
    sendDefaultPii: false,
    // No tracing, no replay, no screenshots, no view hierarchy: any of them can capture what is on screen.
    tracesSampleRate: 0,
    profilesSampleRate: 0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    attachScreenshot: false,
    attachViewHierarchy: false,
    enableLogs: false,
    maxBreadcrumbs: 20,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  };
}

let sdk: SentryLike | null = null;

/**
 * Starts crash reporting when a DSN is set. `loadSdk` is injectable for tests; by default the SDK is
 * required only here, so a build with no DSN never loads it. Returns whether reporting is on.
 */
export function initCrashReporting(
  dsnRaw: string | undefined = process.env.EXPO_PUBLIC_SENTRY_DSN,
  loadSdk: () => SentryLike = () => require('@sentry/react-native') as SentryLike,
): boolean {
  const dsn = readSentryDsn(dsnRaw);
  if (!dsn || sdk) return sdk !== null;
  try {
    const loaded = loadSdk();
    loaded.init(buildSentryOptions(dsn, resolveAppEnv()));
    sdk = loaded;
  } catch {
    // Crash reporting must never stop the app starting.
    sdk = null;
  }
  return sdk !== null;
}

/** Reports an error that a boundary caught. A no-op when reporting is off. The scrubber drops its message. */
export function reportCrash(error: unknown): void {
  try {
    sdk?.captureException(error);
  } catch {
    // never throw from error handling
  }
}

export function resetCrashReportingForTests(): void {
  sdk = null;
}
