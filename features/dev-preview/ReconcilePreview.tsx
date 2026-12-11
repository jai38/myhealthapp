// Dev-only previews of S-RX-04 Review medicines, over the in-memory reconcile fake (synthetic data:
// "Asha Test", "Testmed A 500 mg"). Each state is one server answer; the sheets and the later
// screens (setup, tests, confirm, result) are reached by tapping, as a person would.
import React, { useMemo } from 'react';
import { ApiError } from '../../services/api/client';
import ReconcileFlow from '../reconcile/ReconcileFlow';
import { createFakeMedicines, fakeSeed } from './medicinesFake';
import {
  createFakeReconcile,
  fakeChange,
  fakeComparison,
  fakeCourseRef,
  fakeLine,
  fakeReconcile,
  fakeTest,
  type FakeReconcile,
} from './reconcileFake';

export const RECONCILE_STATES = [
  'list',
  'several',
  'several-doses',
  'empty',
  'loading',
  'loadFailed',
  'offline',
  'unavailable',
  'matched',
  'differs',
  'older',
  'paused',
  'finished',
  'taper',
  'injection',
  'asNeeded',
  'otherDoctor',
  'reaction',
  'notReady',
  'stop',
  'hold',
  'which',
  'tests',
  'notSaved',
  'reading',
] as const;
export type ReconcileState = (typeof RECONCILE_STATES)[number];

const A = fakeCourseRef({ courseId: 'course-a' });

/** The server's answer for one preview state. */
export function reconcileFor(state: string): FakeReconcile {
  const f = createFakeReconcile();
  const tests = [fakeTest({ lineId: 't1' })];
  const set = (over: Record<string, unknown>) => {
    f.data = fakeReconcile(over);
  };
  const lbl = (code: string, kind: 'safety' | 'status' = 'status', extra: Record<string, unknown> = {}) => ({ code, kind, ...extra });
  switch (state) {
    case 'several':
      set({
        medicines: [
          fakeLine({ lineId: 'm1', name: 'Testmed A' }),
          fakeLine({ lineId: 'm2', name: 'Testmed B', fields: { name: { value: 'Testmed B', asWritten: 'Testmed B', state: 'confirmed' }, strength: { value: '250 mg', asWritten: '250 mg', state: 'confirmed' } } }),
          fakeLine({ lineId: 'm3', name: 'Testmed C' }),
        ],
        tests,
      });
      break;
    case 'several-doses':
      // D14: the prescription's amount differs by time. The words are shown as written; nothing is split or guessed.
      set({
        medicines: [
          fakeLine({
            lineId: 'm1',
            fields: {
              name: { value: 'Testmed A', asWritten: 'Testmed A', state: 'confirmed' },
              strength: { value: '500 mg', asWritten: '500 mg', state: 'confirmed' },
              form: { value: 'tablet', asWritten: 'tablet', state: 'confirmed' },
              amount: { value: '1 tablet morning, ½ tablet night', asWritten: '1 tablet morning, ½ tablet night', state: 'confirmed' },
              frequency: { value: 'twice a day', asWritten: 'twice a day', state: 'confirmed' },
              timing: { value: 'morning and night', asWritten: 'morning and night', state: 'confirmed' },
              duration: { value: '5 days', asWritten: '5 days', state: 'confirmed' },
            },
          }),
        ],
      });
      break;
    case 'empty':
      set({});
      break;
    case 'unavailable':
      set({ matching: { state: 'unavailable', retryable: true }, medicines: [fakeLine({ lineId: 'm1', labels: [lbl('matching_unavailable', 'safety')], allowedDecisions: ['record_only', 'decide_later'] })] });
      break;
    case 'matched':
      set({
        medicines: [
          fakeLine({
            lineId: 'm1',
            labels: [lbl('already_tracked', 'status', { courseId: 'course-a' })],
            allowedDecisions: ['link', 'keep_existing', 'record_only', 'decide_later'],
            matches: [A],
            comparison: fakeComparison(A),
          }),
        ],
      });
      break;
    case 'differs':
      set({
        medicines: [
          fakeLine({
            lineId: 'm1',
            labels: [lbl('already_tracked', 'status', { courseId: 'course-a' }), lbl('dose_different')],
            allowedDecisions: ['change', 'keep_existing', 'record_only', 'decide_later'],
            matches: [A],
            comparison: fakeComparison(A, { rows: [{ key: 'strength', state: 'different' }, { key: 'form', state: 'same' }], differences: ['strength'] }),
          }),
        ],
      });
      break;
    case 'older':
      set({ medicines: [fakeLine({ lineId: 'm1', labels: [lbl('older_prescription')], currentUse: { needed: true }, allowedDecisions: ['track', 'record_only', 'decide_later'] })], documentDate: '2026-06-01' });
      break;
    case 'paused': {
      const p = fakeCourseRef({ courseId: 'course-p', status: 'PAUSED', pausedOn: '2026-10-20', pauseReason: 'Felt dizzy' });
      set({ medicines: [fakeLine({ lineId: 'm1', labels: [lbl('paused_earlier', 'status', { courseId: 'course-p', pausedOn: '2026-10-20' })], matches: [p], comparison: fakeComparison(p), allowedDecisions: ['restart', 'new_course', 'record_only', 'decide_later'] })] });
      break;
    }
    case 'finished': {
      const s = fakeCourseRef({ courseId: 'course-s', status: 'COMPLETED', completedOn: '2026-10-10' });
      set({ medicines: [fakeLine({ lineId: 'm1', labels: [lbl('stopped_or_completed_earlier', 'status', { courseId: 'course-s' })], matches: [s], comparison: fakeComparison(s), allowedDecisions: ['restart', 'new_course', 'record_only', 'decide_later'] })] });
      break;
    }
    case 'taper':
      set({ medicines: [fakeLine({ lineId: 'm1', labels: [lbl('changing_dose', 'safety')], allowedDecisions: ['record_only', 'decide_later'] })] });
      break;
    case 'several_instructions':
      set({ medicines: [fakeLine({ lineId: 'm1', labels: [lbl('several_instructions')] })] });
      break;
    case 'injection':
      set({ medicines: [fakeLine({ lineId: 'm1', name: 'Testmed Inj', fields: { name: { value: 'Testmed Inj', asWritten: 'Testmed Inj', state: 'confirmed' }, form: { value: 'injection', asWritten: 'injection', state: 'confirmed' } }, allowedDecisions: ['add_to_plan', 'record_only', 'decide_later'] })] });
      break;
    case 'asNeeded':
      set({ medicines: [fakeLine({ lineId: 'm1', asNeeded: true, labels: [lbl('as_needed')] })] });
      break;
    case 'otherDoctor': {
      set({
        medicines: [
          fakeLine({
            lineId: 'm1',
            labels: [lbl('already_tracked', 'status', { courseId: 'course-a' }), lbl('different_instructions_other_doctor', 'safety')],
            requires: { checkedWithDoctor: true },
            allowedDecisions: ['change', 'keep_existing', 'record_only', 'decide_later'],
            matches: [A],
            comparison: fakeComparison(A, { rows: [{ key: 'frequency', state: 'different' }] }),
          }),
        ],
      });
      break;
    }
    case 'reaction':
      set({
        medicines: [
          fakeLine({
            lineId: 'm1',
            labels: [lbl('reaction_on_record', 'safety')],
            allowedDecisions: ['record_only', 'decide_later'],
            reaction: { trackAvailable: false, entries: [{ allergyId: 'al-1', allergenAsTyped: 'Testmed A', kind: 'MEDICINE', certainty: 'SUSPECTED', howSureAnswered: true, mostSevere: 'MODERATE', reactions: [{ whatHappened: 'Rash', severity: 'MODERATE', whenYear: 2024, whenMonth: 3 }] }] },
          }),
        ],
      });
      break;
    case 'notReady':
      set({
        medicines: [fakeLine({ lineId: 'm1' })],
        notReady: [fakeLine({ lineId: 'n1', name: 'Testmed D', ready: false, reasons: [{ code: 'unclear', field: 'strength', message: 'The strength was not clear' }], allowedDecisions: ['decide_later'], labels: [] })],
      });
      break;
    case 'stop':
      set({ changes: [fakeChange({ lineId: 'c1' })], medicines: [] });
      break;
    case 'hold':
      set({ changes: [fakeChange({ lineId: 'c1', action: 'hold', instruction: 'Hold Testmed A', labels: [{ code: 'summary_says_hold', kind: 'safety' }], allowedDecisions: ['pause', 'keep_existing', 'record_only', 'decide_later'] })] });
      break;
    case 'which':
      set({
        changes: [
          fakeChange({
            lineId: 'c1',
            matchState: 'ask',
            course: null,
            candidates: [A, fakeCourseRef({ courseId: 'course-b', nameAsWritten: 'Testmed A', strength: '250 mg' })],
          }),
        ],
      });
      break;
    case 'tests':
      set({ tests: [fakeTest({ lineId: 't1' }), fakeTest({ lineId: 't2', kind: 'followup', title: 'See Dr Test again', timing: 'in 1 month' })] });
      break;
    case 'notSaved':
      set({ ready: false, reason: 'record_not_saved' });
      break;
    case 'reading':
      set({ ready: false, reason: 'reading_not_ready' });
      break;
    default:
      set({ medicines: [fakeLine({ lineId: 'm1' }), fakeLine({ lineId: 'm2', name: 'Testmed B' })], tests });
  }
  if (state === 'loading') f.hold = true;
  if (state === 'loadFailed') f.failWith = new ApiError(500, 'INTERNAL', 'failed');
  if (state === 'offline') f.failWith = new ApiError(0, 'NETWORK_ERROR', 'offline');
  // The medicine the "same as" picker and the comparison use.
  f.comparisons['m1:course-a'] = fakeComparison(A);
  return f;
}

export const reconcileNav = {
  back: () => {},
  done: () => {},
  viewMedicines: () => {},
  viewCourse: () => {},
  viewRecord: () => {},
  viewReaction: () => {},
};

export function ReconcilePreview({ state }: { state: string }) {
  const f = useMemo(() => reconcileFor(state), [state]);
  const meds = useMemo(() => createFakeMedicines(fakeSeed()).api, []);
  return <ReconcileFlow recordId="rec-rx-1" nav={reconcileNav} api={f} medicines={meds} now={() => Date.parse('2026-11-06T10:30:00+05:30')} start={state === 'tests' ? 'tests' : undefined} />;
}
