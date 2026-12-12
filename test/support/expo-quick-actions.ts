// TEST ONLY. Stand-in for expo-quick-actions (a native module that cannot load in Node).
export type Action = { id: string; title: string; icon?: string | null; subtitle?: string | null; params?: Record<string, unknown> | null };
export const initial: Action | undefined = undefined;
export async function setItems(): Promise<void> {}
export async function isSupported(): Promise<boolean> {
  return true;
}
export function addListener(): { remove: () => void } {
  return { remove: () => {} };
}
