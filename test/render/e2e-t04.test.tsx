// End-to-end run of 24 Dec, T04 (records and S-RX-04), with the app side of backend #103. Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import ReconcileFlow, { clearReconcileCache } from '../../features/reconcile/ReconcileFlow';
import { createFakeReconcile, fakeChange, fakeComparison, fakeCourseRef, fakeLine, fakeReconcile } from '../../features/dev-preview/reconcileFake';
import { createFakeMedicines, fakeSeed } from '../../features/dev-preview/medicinesFake';
import { buildDecisions, resultView } from '../../features/reconcile/reconcileModel';
import { RecordDetail } from '../../features/recordsLibrary/RecordDetail';
import { DETAIL_ONE_PAGE, fixtureHealthRecordsApi } from '../../features/dev-preview/recordsFixtures';
import { filterByTitle } from '../../features/recordsLibrary/recordsModel';
import { runOriginal, type OriginalDeps } from '../../services/records/original-file';
import { healthUrl } from '../../services/network/connectivity';
import { NotificationsView } from '../../features/notifications/NotificationsView';
import { ApiError } from '../../services/api/client';
import ReadingFlow from '../../features/reading/ReadingFlow';
import { sectionView } from '../../features/reading/readingModel';
import { fakeReadingApi } from '../../features/dev-preview/readingFixtures';
import type { Reading } from '../../services/records/reading-types';
import type { HealthRecordsApi } from '../../services/records/health-records-service';
import type { HealthRecord } from '../../services/records/health-records-service';

const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const noop = () => {};
const press = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id));
};
const nav = () => ({ back: vi.fn(), done: vi.fn(), viewMedicines: vi.fn(), viewCourse: vi.fn(), viewRecord: vi.fn(), viewReaction: vi.fn() });
const flow = async (api: ReturnType<typeof createFakeReconcile>) =>
  await render(<ReconcileFlow recordId="rec-rx-1" nav={nav()} api={api} medicines={createFakeMedicines(fakeSeed()).api} now={() => NOW} />);

afterEach(async () => {
  await cleanup();
  clearReconcileCache();
});

const field = (value: string) => ({ value, asWritten: value, state: 'confirmed' });
const doseLine = (lineId: string, amount: string, timing: string, combinable: boolean) =>
  fakeLine({
    lineId,
    fields: { name: field('Testmed A'), frequency: field('once a day'), amount: field(amount), timing: field(timing) },
    labels: [{ code: 'several_instructions', kind: 'status', lineIds: ['m1', 'm2'], combinable }],
  });

describe('T04-38: a locked restricted record offers nothing', () => {
  const record = { ...DETAIL_ONE_PAGE, isRestricted: true };
  const detail = (locked: boolean) => (
    <RecordDetail load="ready" record={record} locked={locked} onBack={noop} onRetry={noop} thumbs={{}} onOpenPage={noop} onRetryThumb={noop} onThumbError={noop} onOpenPdf={noop} pdfFailed={false}
      menuOpen onOpenMenu={noop} onCloseMenu={noop} onAskRename={noop} onAskDelete={noop} originalMode="share" renameOpen={false} renameValue="" renameError={null} renaming={false}
      onRenameChange={noop} onSaveRename={noop} onCancelRename={noop} deleteOpen={false} onConfirmDelete={noop} onCancelDelete={noop} />
  );
  it('has no menu button, menu or share sheet until unlocked; then the share sheet says it is restricted', async () => {
    await render(detail(true));
    for (const id of ['rec02-more', 'rec02-share', 'rec02-rename', 'rec02-delete', 'rec02-change-type', 'rec02-original-go']) expect(screen.queryByTestId(id)).toBeNull();
    await screen.rerender(detail(false));
    expect(screen.getByTestId('rec02-more')).toBeTruthy();
    expect(screen.getByTestId('rec02-original-restricted')).toHaveTextContent('This is a restricted record.');
  });
});

describe('T04-09: a part’s file that can’t be prepared yet', () => {
  it('503 RENDER_UNAVAILABLE is "try again", not a plain failure', async () => {
    const api = { pageSignedUrl: async () => { throw new ApiError(503, 'RENDER_UNAVAILABLE', 'x'); } };
    const deps = { canShare: async () => true, remove: async () => {} } as unknown as OriginalDeps;
    const record = { id: 'r', pages: DETAIL_ONE_PAGE.pages, isRestricted: false };
    expect(await runOriginal('share', record, api, deps)).toBe('preparing');
  });
});

describe('T04-29: Documents search finds the doctor and the type', () => {
  const r = { title: 'Visit', titleIsDefault: false, isRestricted: false, documentType: 'prescription', typeConfirmed: true, provider: 'Dr. Anil Rao Test' } as HealthRecord;
  it('matches provider and type name, but names nothing for a restricted record', () => {
    expect(filterByTitle([r], 'anil rao')).toHaveLength(1);
    expect(filterByTitle([r], 'prescription')).toHaveLength(1);
    expect(filterByTitle([{ ...r, isRestricted: true }], 'anil rao')).toHaveLength(0);
  });
});

describe('T04-07: the web build asks the API’s health check', () => {
  it('drops the API prefix', () => {
    expect(healthUrl('https://api.ayoreni.com/api/v1')).toBe('https://api.ayoreni.com/healthz');
    expect(healthUrl('http://localhost:4000/api/v1/')).toBe('http://localhost:4000/healthz');
  });
});

describe('T02-27: Alarms & reminders can’t be read, so Settings says to check it', () => {
  const view = (onCheckAlarms?: () => void) => (
    <NotificationsView status={{ permission: 'granted', exactAlarm: 'unknown' }} morePhones={false} thisPhoneOn ringingPhone={null} canChangePhone courses={[]} namesShown={false} previewCourse={null} confirmNames={false} toast={null}
      onBack={noop} onOpenPhoneSettings={noop} onPhoneToggle={noop} onMedicines={noop} onTest={noop} onHelp={noop} onNames={noop} onConfirmShow={noop} onConfirmKeep={noop} onHideToast={noop} onCheckAlarms={onCheckAlarms} />
  );
  it('shows the row with the way to the setting on Android 14+, and not elsewhere', async () => {
    const open = vi.fn();
    await render(view(open));
    expect(screen.getByTestId('pn-alarms')).toHaveTextContent(/Check Alarms & reminders.*can’t read this setting/);
    await press('pn-alarms');
    expect(open).toHaveBeenCalled();
    await screen.rerender(view(undefined));
    expect(screen.queryByTestId('pn-alarms')).toBeNull();
  });
});

describe('T04-15: Add to My Plan on an injection card', () => {
  it('opens the plan sheet, and Add holds the choice', async () => {
    const api = createFakeReconcile(fakeReconcile({ medicines: [fakeLine({ lineId: 'm1', labels: [{ code: 'prescribed_not_given_yet', kind: 'status' }], allowedDecisions: ['add_to_plan', 'record_only', 'decide_later'] })] }));
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-add_to_plan');
    expect(await screen.findByTestId('rx4-plan-sheet')).toBeTruthy();
    await press('rx4-plan-sheet-confirm');
    expect(screen.getByTestId('rx4-chip-m1')).toBeTruthy();
  });
});

describe('T04-14: "This is the same as…" ends in Same or Different', () => {
  const data = () => fakeReconcile({ medicines: [fakeLine({ lineId: 'm1' })] });
  const pick = async (api: ReturnType<typeof createFakeReconcile>) => {
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-sameas-btn-m1');
    const row = (await screen.findAllByTestId(/^rx4-same-pick-/))[0]!;
    await fireEvent.press(row);
    await screen.findByTestId('rx4-compare-same');
  };
  const prepared = () => {
    const api = createFakeReconcile(data());
    api.compare = async (_r, _l, courseId) => fakeComparison(fakeCourseRef({ courseId }));
    return api;
  };
  it('Same adds nothing when the server offers no link, and says so', async () => {
    await pick(prepared());
    await press('rx4-compare-same-yes');
    expect(screen.getByTestId('rx4-same-cannot-m1')).toBeTruthy();
    expect(screen.queryByTestId('rx4-act-m1-track')).toBeNull();
  });
  it('Same sends link with the picked medicine and the line’s basis when the server offers it', async () => {
    const api = createFakeReconcile(fakeReconcile({ medicines: [fakeLine({ lineId: 'm1', allowedDecisions: ['track', 'link', 'record_only', 'decide_later'] })] }));
    api.compare = async (_r, _l, courseId) => fakeComparison(fakeCourseRef({ courseId }));
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    // Nothing to link to until the person picks.
    expect(screen.queryByTestId('rx4-act-m1-link')).toBeNull();
    await press('rx4-sameas-btn-m1');
    await fireEvent.press((await screen.findAllByTestId(/^rx4-same-pick-/))[0]!);
    await screen.findByTestId('rx4-compare-same');
    await press('rx4-compare-same-yes');
    await press('rx4-review-changes');
    await press('rx4-confirm-button');
    await waitFor(() => expect(api.calls.some((c) => c.method === 'confirm')).toBe(true));
    expect(api.calls.find((c) => c.method === 'confirm')!.decisions).toEqual([expect.objectContaining({ lineId: 'm1', decision: 'link', courseId: expect.any(String), basis: 'basis-m1' })]);
  });
  it('Different puts the line back as it was', async () => {
    await pick(prepared());
    await press('rx4-compare-same-no');
    expect(screen.queryByTestId('rx4-sameas-m1')).toBeNull();
    expect(screen.getByTestId('rx4-act-m1-track')).toBeTruthy();
  });
});

describe('T04-12: one medicine on two lines', () => {
  it('keeps the old note only when the lines can’t be combined', async () => {
    await flow(createFakeReconcile(fakeReconcile({ medicines: [doseLine('m1', '1 tablet', 'morning', false), doseLine('m2', '2 tablets', 'night', false)] })));
    expect(await screen.findByTestId('rx4-several-m1')).toHaveTextContent(/isn’t available yet/);
    expect(screen.queryByTestId('rx4-act-m1-combine')).toBeNull();
  });
  it('offers one setup with each line’s amount, times left to the person, and sends withLineIds', async () => {
    const data = fakeReconcile({ medicines: [doseLine('m1', '1 tablet', 'morning', true), doseLine('m2', '2 tablets', 'night', true)] });
    await flow(createFakeReconcile(data));
    await press((await screen.findByTestId('rx4-act-m1-combine')).props.testID);
    expect(screen.getByTestId('rx4-hint-0')).toHaveTextContent('1 tablet · morning');
    expect(screen.getByTestId('rx4-hint-1')).toHaveTextContent('2 tablets · night');
    expect(screen.getByTestId('rx4-setup-add').props.accessibilityState?.disabled).toBe(true);
    const draft = { how: 'daily', times: [{ hour: 8, minute: 0 }, { hour: 21, minute: 0 }], amounts: ['1 tablet', '2 tablets'], weekdays: [], start: { year: 2026, month: 11, day: 6 }, endMode: 'untilStopped', remindersOn: false, intervalDays: 2 };
    const sent = buildDecisions(data, { m1: { decision: 'track', draft: draft as never, withLineIds: ['m2'] } }, 'Asia/Kolkata');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ lineId: 'm1', withLineIds: ['m2'], schedule: { times: ['08:00', '21:00'], amounts: { '08:00': '1 tablet', '21:00': '2 tablets' } } });
  });
});

describe('T04-04: instructions that disagree', () => {
  const data = () =>
    fakeReconcile({
      medicines: [fakeLine({ lineId: 'm1', labels: [{ code: 'instructions_disagree', kind: 'safety', lineIds: ['c1'] }], allowedDecisions: ['record_only', 'decide_later'] })],
      changes: [fakeChange({ lineId: 'c1', matchState: 'not_tracked', course: null, labels: [{ code: 'summary_says_stop', kind: 'status' }, { code: 'instructions_disagree', kind: 'safety' }], allowedDecisions: ['keep_existing', 'record_only', 'decide_later'] })],
    });
  it('says so on the medicine line; checking with the doctor then Keep Existing is sent at once and the list read again', async () => {
    const api = createFakeReconcile(data());
    await flow(api);
    expect(await screen.findByTestId('rx4-disagree-m1')).toHaveTextContent(/stop or hold/);
    await press('rx4-doctor-c1');
    await press('rx4-act-c1-keep_existing');
    await waitFor(() => expect(api.calls.filter((c) => c.method === 'get')).toHaveLength(2));
    expect(api.calls.find((c) => c.method === 'confirm')!.decisions).toEqual([expect.objectContaining({ lineId: 'c1', decision: 'keep_existing', checkedWithDoctor: true })]);
  });
  it('without the tick nothing is sent before Confirm', async () => {
    const api = createFakeReconcile(data());
    await flow(api);
    await press((await screen.findByTestId('rx4-act-c1-keep_existing')).props.testID);
    expect(api.calls.filter((c) => c.method === 'confirm')).toHaveLength(0);
  });
  it('a refused Track says why', () => {
    const d = data();
    const view = resultView(d, {}, [{ lineId: 'm1', decision: 'track', status: 'rejected', code: 'INSTRUCTIONS_DISAGREE', message: 'server words' }], '2026-11-06');
    expect(view.failed[0]!.what).toMatch(/also says to stop or hold it/);
  });
});

describe('a restricted record reads nothing, whatever its type', () => {
  const withheld = (type: 'prescription' | 'laboratory_report') => ({ readingStatus: 'read', contentRead: false, documentType: type, items: [], sections: {} }) as unknown as Reading;
  it('a section is never "there are none": it is waiting to be typed', () => {
    for (const [type, group] of [['prescription', 'medicines'], ['laboratory_report', 'results']] as const) {
      const reading = { ...withheld(type), sections: { [group]: { found: 'none' } } } as unknown as Reading;
      expect(sectionView(reading, group)).toEqual({ kind: 'notRead' });
    }
  });
  it('the flow offers Add details yourself, and no Read this document or empty result', async () => {
    const reading = { ...(await fakeReadingApi('failed').getReading('rec-new'))!, readingStatus: 'read', contentRead: false, documentType: 'prescription', typeConfirmed: true, items: [], sections: { medicines: { found: 'none' } } } as unknown as Reading;
    const record = { ...DETAIL_ONE_PAGE, isRestricted: true, documentType: 'prescription', typeConfirmed: true, readingStatus: 'read' };
    const api = { ...fixtureHealthRecordsApi(), getRecord: async () => record, getReading: async () => reading } as unknown as HealthRecordsApi;
    await render(<ReadingFlow id={record.id} nav={{ back: noop, goHome: noop, openRecord: noop, openReview: noop }} api={api} />);
    expect(await screen.findByTestId('reading-notRead')).toBeTruthy();
    expect(screen.getByText(/This is a restricted record/)).toBeTruthy();
    expect(screen.queryByTestId('reading-read')).toBeNull();
    expect(screen.queryByText(/No medicines/)).toBeNull();
    await fireEvent.press(screen.getByText('Add details yourself'));
    expect(await screen.findByTestId('check-screen')).toBeTruthy();
    expect(screen.queryByText(/No medicines/)).toBeNull();
    expect(screen.queryByTestId('check-read-document')).toBeNull();
  });
});
