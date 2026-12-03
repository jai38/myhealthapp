// Phase 6: the health profile (S04), the first-time welcome (S05) and the Profile tab's health
// details are built against draft API shapes (backend issue #14) that aren't live. Until they
// are, they stay behind this dev-only switch (working agreement rule 5). Production builds can
// never turn it on.
//
//   EXPO_PUBLIC_HEALTH_PROFILE=on  with  EXPO_PUBLIC_APP_ENV=dev or local
import { readEnvInput, resolveAppEnv, type EnvInput } from './environment';

export function isHealthProfileEnabled(
  input: EnvInput & { healthProfile?: string } = { ...readEnvInput(), healthProfile: process.env.EXPO_PUBLIC_HEALTH_PROFILE },
): boolean {
  if (resolveAppEnv(input) === 'prod') return false;
  return (input.healthProfile ?? '').trim().toLowerCase() === 'on';
}
