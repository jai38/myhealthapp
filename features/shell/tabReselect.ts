// Tapping the tab you are already on (R-00 v1.1, R00-OD-5: "Tapping Records again returns to the
// landing"). The tab bar announces it here and the screen that is the tab's landing listens, so
// no screen needs the navigator. Pure and in memory.
import type { TabKey } from '../../design/components/Navigation/navStyle';

type Listener = () => void;
const listeners = new Map<TabKey, Set<Listener>>();

export function onTabReselect(key: TabKey, listener: Listener): () => void {
  const set = listeners.get(key) ?? new Set<Listener>();
  set.add(listener);
  listeners.set(key, set);
  return () => {
    set.delete(listener);
  };
}

export function emitTabReselect(key: TabKey): void {
  for (const listener of [...(listeners.get(key) ?? [])]) listener();
}
