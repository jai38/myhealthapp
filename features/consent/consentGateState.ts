// Whether the consent sheet (ReconsentGate) has the screen. "Allow reminders" is a full screen too, and two of them at
// once cover each other, so for someone signed in it waits until consent is known not to be needed: consent first.
export type ConsentGateState = 'unknown' | 'asking' | 'clear';

let state: ConsentGateState = 'unknown';
const listeners = new Set<() => void>();

export const consentGateState = (): ConsentGateState => state;

export function setConsentGateState(next: ConsentGateState): void {
  if (next === state) return;
  state = next;
  listeners.forEach((listener) => listener());
}

export function subscribeConsentGate(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
