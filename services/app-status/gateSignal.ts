// Phase 10 D11 and ED-01 §2, §3. Any API answer of 426 `UPGRADE_REQUIRED` or 503 `MAINTENANCE` tells the
// whole app to show its gate screen at once, whichever screen made the call. The API client reports it here;
// useAppStatus listens. Pure and native-free, so Vitest runs it in node. Nothing but a kind and the
// server's own maintenance message travels through it (no health data).

export type GateSignal = { kind: 'upgradeRequired' } | { kind: 'maintenance'; message?: string };

/** The gate an API answer asks for, or null for any other answer. */
export function gateSignalFor(status: number, code: string | undefined, message?: string): GateSignal | null {
  if (status === 426) return { kind: 'upgradeRequired' };
  if (status === 503 && code === 'MAINTENANCE') {
    const text = typeof message === 'string' ? message.trim() : '';
    return { kind: 'maintenance', ...(text !== '' ? { message: text } : {}) };
  }
  return null;
}

type Listener = (signal: GateSignal) => void;
const listeners = new Set<Listener>();

export function subscribeGateSignal(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function reportGateSignal(signal: GateSignal): void {
  for (const listener of listeners) listener(signal);
}

export const ACCOUNT_INACTIVE = 'ACCOUNT_INACTIVE';

/** The error code in a response body, or undefined. Reads a clone, so the response stays usable. */
export async function responseCode(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.clone().json()) as { error?: { code?: unknown } } | null;
    return typeof body?.error?.code === 'string' ? body.error.code : undefined;
  } catch {
    return undefined;
  }
}
