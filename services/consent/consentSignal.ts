// T5-02: the server refuses health data with 403 CONSENT_REQUIRED after a withdrawal and Reactivate. The API client
// reports it here and the consent gate asks the person to agree again. Nothing about the request is passed on (rule 8).
export const CONSENT_REQUIRED = 'CONSENT_REQUIRED';

const listeners = new Set<() => void>();

export function onConsentRequired(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function reportConsentRequired(): void {
  for (const l of [...listeners]) l();
}
