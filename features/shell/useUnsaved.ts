// T3-21: tells "Switch back" that a form holds something not saved yet. A flag only, never what was typed (rule 8).
import { useEffect, useId } from 'react';
import { setUnsaved } from '../../services/profile/unsaved-changes';

export function useUnsaved(on: boolean): void {
  const id = useId();
  useEffect(() => {
    setUnsaved(id, on);
    return () => setUnsaved(id, false);
  }, [id, on]);
}
