// TEST ONLY. Stand-in for expo-screen-capture. Keeps one block per key, as the real module does:
// the phone is blocked while any key holds a block.
const keys = new Set<string>();
export const log: string[] = [];
export function __reset(): void {
  keys.clear();
  log.length = 0;
  switcher = false;
}
export function __isBlocked(): boolean {
  return keys.size > 0;
}
export function __heldKeys(): string[] {
  return [...keys];
}
export async function preventScreenCaptureAsync(key = 'default'): Promise<void> {
  log.push(`prevent:${key}`);
  keys.add(key);
}
export async function allowScreenCaptureAsync(key = 'default'): Promise<void> {
  log.push(`allow:${key}`);
  keys.delete(key);
}
let switcher = false;
export function __switcherBlur(): boolean {
  return switcher;
}
export async function enableAppSwitcherProtectionAsync(_intensity = 0.5): Promise<void> {
  switcher = true;
}
export async function disableAppSwitcherProtectionAsync(): Promise<void> {
  switcher = false;
}
