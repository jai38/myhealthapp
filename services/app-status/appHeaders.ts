// What every request tells the server about this build (Phase 10 D11): `X-App-Version: x.y.z` and
// `X-App-Platform: ios | android | web`. The server answers 426 when the version is below its minimum.
// No native imports here, so Vitest runs it in node; the phone registers the real values at launch
// (registerAppHeaders.ts). Nothing about the person goes in a header.
import { isValidVersion } from './appStatus';

export type AppHeaders = Record<string, string>;

const PLATFORMS = new Set(['ios', 'android', 'web']);

/** `X-App-Version` (padded to x.y.z) and `X-App-Platform`. A value that is missing or unusable is left out. */
export function buildAppHeaders(version: string | null | undefined, os: string | null | undefined): AppHeaders {
  const headers: AppHeaders = {};
  if (isValidVersion(version)) {
    const [major = '0', minor = '0', patch = '0'] = version.trim().split('.');
    headers['X-App-Version'] = `${major}.${minor}.${patch}`;
  }
  if (typeof os === 'string' && PLATFORMS.has(os)) headers['X-App-Platform'] = os;
  return headers;
}

let provider: () => AppHeaders = () => ({});

/** The app root sets this once, before any request. */
export function setAppHeaderProvider(next: () => AppHeaders): void {
  provider = next;
}

export function appHeaders(): AppHeaders {
  try {
    return provider();
  } catch {
    return {};
  }
}
