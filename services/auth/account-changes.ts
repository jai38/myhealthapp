// A tiny "the account changed" signal: Personal details saved, so the Profile header (name, age, gender)
// reads the account again. Carries no data, only the fact.
type Listener = () => void;
const listeners = new Set<Listener>();

export function notifyAccountChanged(): void {
  for (const l of [...listeners]) l();
}

export function subscribeAccountChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
