// DEV ONLY. The real Medications tab and the M02 to M04 screens over the in-memory fake API, with
// synthetic data. `MedicinesTabPreview` is the tab inside PreviewHost; `MedicineFlowPreview` is the
// non-tab route /dev/preview/medicine?state=... for the detail, schedule and record screens.
import React, { useMemo } from 'react';
import { ApiError } from '../../services/api/client';
import { MedicationsContainer, type MedicinesNav } from '../medicines/MedicationsScreen';
import { MedicineDetailContainer, type DetailNav } from '../medicines/MedicineDetailScreen';
import { ScheduleContainer, type ScheduleNav } from '../medicines/ScheduleScreen';
import { RecordContainer, type RecordNav } from '../medicines/RecordScreen';
import { MedicineNoticeStore } from '../medicines/medicineNotice';
import type { DetailSheet } from '../medicines/DetailSheets';
import { emptyRecord } from '../medicines/recordModel';
import { createFakeMedicines, fakeCourse, fakeSeed, type FakeMedicines } from './medicinesFake';

import type { AllergyMatch } from '../../services/profile/health-profile-types';
import { emptyDraft } from '../medicines/scheduleModel';

// Synthetic recorded reactions for the M03 note states (PR-02 / D8): the note informs and never blocks.
/** The preview's stand-in for the server's name check: fixed answers for the three synthetic names. */
const PREVIEW_MATCHES: Record<string, AllergyMatch[]> = {
  'Penicillin 250 mg': [{ allergyId: 'alg-1', allergenAsTyped: 'Penicillin', kind: 'ALLERGY', certainty: 'CONFIRMED', howSureAnswered: true, mostSevere: 'SEVERE' }],
  'Testmetformin 500 mg': [{ allergyId: 'alg-2', allergenAsTyped: 'Testmetformin', kind: 'SIDE_EFFECT', certainty: 'SUSPECTED', howSureAnswered: true, mostSevere: 'MILD' }],
};
const previewAllergyApi = { matchAllergies: async (name: string) => PREVIEW_MATCHES[name] ?? [] };

const noop = () => undefined;
// 1 to 20 October 2026, as the server's GET /account/pauses lists a closed pause.
const PREVIEW_PAUSES = [{ startedAt: '2026-10-01T06:30:00.000Z', endedAt: '2026-10-20T06:30:00.000Z' }];
const listNav: MedicinesNav = { openCourse: noop, schedule: noop, record: noop, scan: noop };
const detailNav: DetailNav = { back: noop, openSchedule: noop, openRecord: noop, viewReaction: noop };
const scheduleNav: ScheduleNav = { leave: noop, openCourse: noop, viewCourse: noop, viewReaction: noop };
const recordNav: RecordNav = { leave: noop };

export const MEDICINE_TAB_STATES = ['list', 'empty', 'paused', 'history', 'loading', 'loadFailed', 'offline', 'reaction', 'accountPaused', 'accountPaused-history'] as const;

export const MEDICINE_FLOW_STATES = [
  'detail-active',
  'detail-whenNeeded',
  'detail-paused',
  'detail-stopped',
  'detail-ended',
  'detail-recorded',
  'detail-reaction',
  'detail-loading',
  'detail-failed',
  'detail-notFound',
  'detail-pause',
  'detail-stop',
  'detail-extend',
  'detail-complete',
  'detail-edit',
  'detail-amounts',
  'detail-log',
  'detail-delete',
  'schedule-1',
  'schedule-2',
  'schedule-3',
  'schedule-edit',
  'schedule-amounts',
  'schedule-new',
  'schedule-offline',
  'schedule-reaction',
  'schedule-reaction-side',
  'schedule-no-reaction',
  'schedule-loading',
  'record-empty',
  'record-offline',
  'record-once',
  'record-reaction',
  'detail-menu',
  'detail-inactive',
  'detail-start-question',
  'schedule-start',
] as const;

/** D14: Testmed F takes 1 tablet at 8:00 and ½ tablet at 9:00 PM (amounts as typed). */
export const AMOUNTS_COURSE = 'c8';
function amountsCourse() {
  return fakeCourse({
    id: AMOUNTS_COURSE,
    nameAsWritten: 'Testmed F 250 mg',
    strength: '250 mg',
    form: 'Tablet',
    amountPerDose: '1 tablet',
    schedule: {
      version: 1,
      asNeeded: false,
      times: ['08:00', '21:00'],
      days: [],
      intervalDays: null,
      everyHours: null,
      startDate: '2026-11-01',
      endDate: null,
      timeZone: 'Asia/Kolkata',
      remindersOn: false,
      amounts: { '21:00': '½ tablet' },
    },
  });
}

function seedFor(state: string): FakeMedicines {
  const seed = fakeSeed();
  if (state === 'schedule-amounts' || state === 'detail-amounts') seed.push(amountsCourse());
  if (state === 'detail-inactive' || state === 'detail-start-question' || state === 'schedule-start') seed.push(fakeCourse({ id: 'c9', nameAsWritten: 'Testmed H 500 mg', strength: '500 mg', form: 'Tablet', status: 'INACTIVE', source: 'PRESCRIBED', historySection: 'prescribed_not_started', schedule: null } as never));
  if (state === 'empty') return createFakeMedicines([]);
  if (state === 'reaction') seed[0] = { ...seed[0]!, reactionOnRecord: true };
  if (state === 'detail-reaction') seed[0] = { ...seed[0]!, reactionOnRecord: true };
  const f = createFakeMedicines(seed);
  if (state === 'loading' || state === 'detail-loading' || state === 'schedule-loading') f.hold = true;
  if (state === 'loadFailed' || state === 'offline' || state === 'detail-failed') f.failWith = new ApiError(0, 'NETWORK_ERROR', 'offline');
  return f;
}

export function MedicinesTabPreview({ state }: { state: string }) {
  const f = useMemo(() => seedFor(state), [state]);
  const notices = useMemo(() => new MedicineNoticeStore(), []);
  return (
    <MedicationsContainer
      nav={listNav}
      api={f.api}
      notices={notices}
      now={() => Date.parse('2026-11-06T10:30:00+05:30')}
      initialTab={state === 'paused' ? 'paused' : state === 'history' || state === 'accountPaused-history' ? 'history' : 'scheduled'}
      // Closed pauses are spans, never doses: the fixtures hold no dose row for these days (rules 14 and 15).
      pausesApi={async () => (state.startsWith('accountPaused') ? PREVIEW_PAUSES : [])}
    />
  );
}

const DETAIL_COURSE: Record<string, string> = {
  'detail-amounts': AMOUNTS_COURSE,
  'detail-active': 'c1',
  'detail-whenNeeded': 'c3',
  'detail-paused': 'c4',
  'detail-stopped': 'c5',
  'detail-ended': 'c6',
  'detail-recorded': 'c7',
  'detail-inactive': 'c9',
  'detail-start-question': 'c9',
};

const SHEET: Record<string, DetailSheet> = {
  'detail-pause': 'pause',
  'detail-stop': 'stop',
  'detail-extend': 'extend',
  'detail-complete': 'complete',
  'detail-edit': 'edit',
  'detail-log': 'log',
  'detail-delete': 'delete',
  'detail-start-question': 'startQuestion',
};

export function MedicineFlowPreview({ state }: { state: string }) {
  const f = useMemo(() => seedFor(state), [state]);
  const notices = useMemo(() => new MedicineNoticeStore(), []);
  const now = () => Date.parse('2026-11-06T10:30:00+05:30');
  if (state.startsWith('detail-')) {
    const id = state === 'detail-notFound' ? 'missing' : (DETAIL_COURSE[state] ?? (SHEET[state] === 'log' ? 'c3' : 'c1'));
    return <MedicineDetailContainer id={id} nav={detailNav} api={f.api} notices={notices} now={now} initialSheet={SHEET[state] ?? null} initialMenu={state === 'detail-menu'} />;
  }
  if (state.startsWith('schedule-')) {
    const page = state === 'schedule-2' ? 2 : state === 'schedule-3' ? 3 : 1;
    const reactionName = state === 'schedule-reaction' ? 'Penicillin 250 mg' : state === 'schedule-reaction-side' ? 'Testmetformin 500 mg' : state === 'schedule-no-reaction' ? 'Testmed Z 10 mg' : null;
    const mode = state === 'schedule-edit' || state === 'schedule-amounts' ? 'edit' : state === 'schedule-new' ? 'new' : state === 'schedule-start' ? 'start' : 'add';
    return (
      <ScheduleContainer
        mode={mode}
        courseId={mode === 'add' ? undefined : mode === 'start' ? 'c9' : mode === 'new' ? 'c5' : state === 'schedule-amounts' ? AMOUNTS_COURSE : 'c1'}
        nav={scheduleNav}
        api={f.api}
        notices={notices}
        now={now}
        firstName="Asha"
        initialPage={reactionName ? 3 : mode === 'add' ? page : undefined}
        allergyApi={previewAllergyApi}
        allergyDelayMs={0}
        initialDraft={reactionName ? { ...emptyDraft('2026-11-06'), kind: 'medicine', name: reactionName } : undefined}
      />
    );
  }
  const withReaction = state === 'record-reaction';
  const initial =
    state === 'record-once' || withReaction
      ? { ...emptyRecord(), kind: 'medicine' as const, name: withReaction ? 'Penicillin 250 mg' : 'Testmed Z 10 mg', how: 'once' as const, strength: '10 mg', amount: '1 tablet', takenFor: 'Sneezing' }
      : emptyRecord();
  return <RecordContainer nav={recordNav} api={f.api} notices={notices} now={now} initial={initial} firstName="Asha" allergyApi={previewAllergyApi} allergyDelayMs={0} />;
}

export { fakeCourse };
