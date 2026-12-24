// api.md (#83): the gateway in front of the API may answer 429 `{ "message": "Too Many Requests" }`: no `error`
// object and no Retry-After. The request never reached the API, so waiting and sending it again is safe, a write
// included. The API's own 429s carry `error.code` and are handed to the caller unchanged.
//
// The gateway's limit refills many times a second, so a short wait is enough: 1, 2 and 4 seconds left a screen empty
// for up to 7 seconds (owner's report, 22 December 2026). Each wait is stretched by a random part (up to half as
// much again) so the requests of one screen, throttled together, do not all come back in the same instant and get
// throttled together again.
export const THROTTLE_DELAYS_MS = [250, 600, 1400];
export const THROTTLE_JITTER = 0.5;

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
export async function retryThrottled(
  send: () => Promise<Response>,
  delays: number[] = THROTTLE_DELAYS_MS,
  random: () => number = Math.random,
): Promise<Response> {
  let res = await send();
  for (const ms of delays) {
    if (!(await isGatewayThrottle(res))) break;
    const wait = Math.round(ms * (1 + THROTTLE_JITTER * random()));
    await new Promise<void>((resolve) => setTimeout(resolve, wait));
    res = await send();
  }
  return res;
}

// T08-07: whether the server's last answer was "slow down" (429). The screens' "couldn't save" lines read it, so a
// 429 is never worded as a connection problem. Any other answer clears it.
let lastThrottled = false;
export const noteThrottled = (status: number): void => {
  lastThrottled = status === 429;
  lastRefusal = null;
};
export const wasThrottled = (): boolean => lastThrottled;

// The last answer's error code, for the refusals a save line words itself (400 DATE_BEFORE_BIRTH, backend #98).
let lastRefusal: string | null = null;
export const noteRefusal = (code: string): void => {
  lastRefusal = code;
};
export const lastRefusalCode = (): string | null => lastRefusal;
