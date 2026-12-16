/**
 * Crash-report scrubbing (Phase 11 D1). Allow-list based: every event and breadcrumb is rebuilt from
 * the few fields that cannot hold health data, so a field Sentry adds later is dropped by default.
 *
 * Kept: exception type, stack frames (file, function, line, column), release, platform, OS name and
 * version, app version, and an opaque user id if one is ever set (none is set today).
 * Dropped: exception messages, log messages, request and response data, URLs and query strings,
 * headers, cookies, screen names and params, tags, extra, every context outside the allow-list,
 * console / navigation / network / tap breadcrumbs, server and device names.
 */

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === 'number' ? v : undefined);

function pick(src: unknown, keys: readonly string[]): Json | undefined {
  if (!isObject(src)) return undefined;
  const out: Json = {};
  for (const k of keys) {
    const v = src[k];
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

function scrubFrame(frame: unknown): Json | null {
  if (!isObject(frame)) return null;
  const out: Json = {};
  // A frame's file path and function name are code, not data. `vars`, `pre_context`, `context_line`
  // and `post_context` can carry source or runtime values, so they are not copied.
  for (const k of ['filename', 'function', 'module', 'lineno', 'colno'] as const) {
    const v = frame[k];
    if (typeof v === 'string' || typeof v === 'number') out[k] = v;
  }
  if (typeof frame.in_app === 'boolean') out.in_app = frame.in_app;
  return out;
}

function scrubException(exception: unknown): Json | undefined {
  if (!isObject(exception) || !Array.isArray(exception.values)) return undefined;
  const values = exception.values.filter(isObject).map((ex) => {
    const out: Json = { type: str(ex.type) ?? 'Error' };
    // `value` is the error message: it can hold anything the code interpolated, so it is dropped.
    const mechanism = pick(ex.mechanism, ['type', 'handled']);
    if (mechanism) out.mechanism = mechanism;
    if (isObject(ex.stacktrace) && Array.isArray(ex.stacktrace.frames)) {
      out.stacktrace = {
        frames: ex.stacktrace.frames.map(scrubFrame).filter((f): f is Json => f !== null),
      };
    }
    return out;
  });
  return { values };
}

function scrubContexts(contexts: unknown): Json | undefined {
  if (!isObject(contexts)) return undefined;
  const out: Json = {};
  const os = pick(contexts.os, ['name', 'version']);
  if (os) out.os = os;
  const app = pick(contexts.app, ['app_version', 'app_build']);
  if (app) out.app = app;
  return Object.keys(out).length ? out : undefined;
}

/** The only user field that survives is an opaque id. Email, phone, username and IP are dropped. */
function scrubUser(user: unknown): Json | undefined {
  if (!isObject(user)) return undefined;
  const id = str(user.id);
  return id ? { id } : undefined;
}

export function scrubEvent<T>(event: T): T | null {
  if (!isObject(event)) return null;
  const out: Json = {};
  const event_id = str(event.event_id);
  if (event_id) out.event_id = event_id;
  const timestamp = num(event.timestamp);
  if (timestamp !== undefined) out.timestamp = timestamp;
  for (const k of ['platform', 'level', 'release', 'dist', 'environment'] as const) {
    const v = str(event[k]);
    if (v) out[k] = v;
  }
  const sdk = pick(event.sdk, ['name', 'version']);
  if (sdk) out.sdk = sdk;
  const exception = scrubException(event.exception);
  if (exception) out.exception = exception;
  const contexts = scrubContexts(event.contexts);
  if (contexts) out.contexts = contexts;
  const user = scrubUser(event.user);
  if (user) out.user = user;
  // Everything else is intentionally absent: message, logentry, request, breadcrumbs, extra, tags,
  // transaction (a screen name), server_name, modules, fingerprint, spans, attachments.
  return out as T;
}

// Only the app-lifecycle breadcrumb is kept, and only its category, level and time.
const KEPT_BREADCRUMB_CATEGORIES = new Set(['app.lifecycle']);

export function scrubBreadcrumb<T>(breadcrumb: T): T | null {
  if (!isObject(breadcrumb)) return null;
  const category = str(breadcrumb.category);
  if (!category || !KEPT_BREADCRUMB_CATEGORIES.has(category)) return null;
  const out: Json = { category };
  const level = str(breadcrumb.level);
  if (level) out.level = level;
  const timestamp = num(breadcrumb.timestamp);
  if (timestamp !== undefined) out.timestamp = timestamp;
  return out as T;
}
