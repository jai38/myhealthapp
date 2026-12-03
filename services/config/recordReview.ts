// Phase 9 E1: prescription review after upload (S-RX-03 v1.0 Confirm & Verify, S-RX-04 Medicine
// decisions with v1.1 stop/hold, S-RX-05 Summary). Built against draft API shapes (backend from-ui
// issue) that aren't live, so it stays behind this dev-only switch (working agreement rule 5).
// It needs the records library switch too: it continues S-RX-02. Production can never turn it on,
// and until the written gate (Phase 9 task 1) no real document is read.
//
//   EXPO_PUBLIC_RECORD_REVIEW=on  with  EXPO_PUBLIC_RECORDS_LIBRARY=on  and  EXPO_PUBLIC_APP_ENV=dev or local
import { readEnvInput, resolveAppEnv, type EnvInput } from './environment';
import { isRecordsLibraryEnabled } from './recordsLibrary';

export function isRecordReviewEnabled(
  input: EnvInput & { recordsLibrary?: string; recordReview?: string } = {
    ...readEnvInput(),
    recordsLibrary: process.env.EXPO_PUBLIC_RECORDS_LIBRARY,
    recordReview: process.env.EXPO_PUBLIC_RECORD_REVIEW,
  },
): boolean {
  if (resolveAppEnv(input) === 'prod') return false;
  if (!isRecordsLibraryEnabled(input)) return false;
  return (input.recordReview ?? '').trim().toLowerCase() === 'on';
}
