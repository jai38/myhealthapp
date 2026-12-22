// api.md (#83): the gateway in front of the API may answer 429 `{ "message": "Too Many Requests" }`: no `error`
// object and no Retry-After. The request never reached the API, so waiting and sending it again is safe, a write
// included. The API's own 429s carry `error.code` and are handed to the caller unchanged.
export const THROTTLE_DELAYS_MS = [1000, 2000, 4000];

export const THROTTLED = 'THROTTLED';

async function isGatewayThrottle(res: Response): Promise<boolean> {
  if (res.status !== 429) return false;
  try {
    const body = (await res.clone().json()) as { error?: { code?: unknown } } | null;
    return typeof body?.error?.code !== 'string';
  } catch {
    return true;
  }
}

/** Sends, and sends again after a growing wait while the gateway throttles. The last answer is returned. */
export async function retryThrottled(send: () => Promise<Response>, delays: number[] = THROTTLE_DELAYS_MS): Promise<Response> {
  let res = await send();
  for (const ms of delays) {
    if (!(await isGatewayThrottle(res))) break;
    await new Promise<void>((resolve) => setTimeout(resolve, ms));
    res = await send();
  }
  return res;
}
