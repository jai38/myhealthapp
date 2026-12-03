// Phase 8: the Records library (R-00 Records home, R-DOC-01 Documents, R-DOC-02 Record detail),
// the staged capture flow (S-RX-01 Add Health Record, S-RX-02 Review Your Document) and Today's
// "Records to Review" row (S06 v1.1) are built against draft API shapes (backend from-ui issue)
// that aren't live. Until they are, they stay behind this dev-only switch (working agreement
// rule 5). Production builds can never turn it on.
//
//   EXPO_PUBLIC_RECORDS_LIBRARY=on  with  EXPO_PUBLIC_APP_ENV=dev or local
import { readEnvInput, resolveAppEnv, type EnvInput } from './environment';

export function isRecordsLibraryEnabled(
  input: EnvInput & { recordsLibrary?: string } = { ...readEnvInput(), recordsLibrary: process.env.EXPO_PUBLIC_RECORDS_LIBRARY },
): boolean {
  if (resolveAppEnv(input) === 'prod') return false;
  return (input.recordsLibrary ?? '').trim().toLowerCase() === 'on';
}
