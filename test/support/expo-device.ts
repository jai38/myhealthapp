// TEST ONLY. Stand-in for expo-device.
export const modelName: string | null = 'Test Phone';
export const osName: string | null = 'Android';
let rooted: boolean | Error = false;
export function __setRooted(value: boolean | Error): void {
  rooted = value;
}
export async function isRootedExperimentalAsync(): Promise<boolean> {
  if (rooted instanceof Error) throw rooted;
  return rooted;
}
