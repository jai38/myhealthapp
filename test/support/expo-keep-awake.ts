// TEST ONLY. Stand-in for expo-keep-awake (a native module). Counts the screens that are keeping the phone awake.
import { useEffect } from 'react';
let active = 0;
export function useKeepAwake(): void {
  useEffect(() => {
    active += 1;
    return () => {
      active -= 1;
    };
  }, []);
}
export async function activateKeepAwakeAsync(): Promise<void> {
  active += 1;
}
export async function deactivateKeepAwake(): Promise<void> {
  active -= 1;
}
export function __keepAwakeCount(): number {
  return active;
}
