// Phase 8 T2 (D1): "after any course or schedule change". The medicines service tells this bus when it has
// written a course, and the engine tops up. A tiny leaf module so the service does not import the engine.
type Listener = () => void;
const listeners = new Set<Listener>();

export function onCoursesChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Called by the medicines service after a course or schedule write succeeds. Never throws. */
export function notifyCoursesChanged(): void {
  for (const l of [...listeners]) {
    try {
      l();
    } catch {
      // A listener must not break a save.
    }
  }
}
