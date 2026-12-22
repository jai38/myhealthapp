// T3-23: a request that never answers would leave a spinner for ever and a busy guard locked. After this long it fails
// as a network error. A caller's own signal is left in charge.
export const REQUEST_TIMEOUT_MS = 30_000;

export async function fetchWithTimeout(url: string, init: RequestInit, ms: number = REQUEST_TIMEOUT_MS): Promise<Response> {
  if (init.signal) return fetch(url, init);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}
