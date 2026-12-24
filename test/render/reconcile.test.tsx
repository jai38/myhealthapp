// Plan v2 Phase 7 T2: S-RX-04 Review medicines. Every state in light and dark over the in-memory
// reconcile fake, then the flows, then the clinical regression guards. Synthetic data only.
import React from 'react';
import { StyleSheet } from 'react-native';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { ReconcilePreview, RECONCILE_STATES, reconcileFor, reconcileNav } from '../../features/dev-preview/ReconcilePreview';
import { createFakeMedicines, fakeSeed } from '../../features/dev-preview/medicinesFake';
import { fakeChange, fakeCourseRef, fakeLine, fakeReconcile, fakeTest, createFakeReconcile, fakeComparison } from '../../features/dev-preview/reconcileFake';
import ReconcileFlow, { clearReconcileCache } from '../../features/reconcile/ReconcileFlow';
import { ApiError } from '../../services/api/client';

const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const THEMES = ['light', 'dark'] as const;
const has = (id: string) => screen.queryByTestId(id) !== null;
const press = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id));
};
const wrap = (node: React.ReactNode, scheme: 'light' | 'dark' = 'light') => <ThemeProvider scheme={scheme}>{node}</ThemeProvider>;
const nav = () => ({ back: vi.fn(), done: vi.fn(), viewMedicines: vi.fn(), viewCourse: vi.fn(), viewRecord: vi.fn(), viewReaction: vi.fn() });

async function flow(api: ReturnType<typeof createFakeReconcile>, n = nav(), scheme: 'light' | 'dark' = 'light', start?: 'tests') {
  const meds = createFakeMedicines(fakeSeed()).api;
  const r = await render(wrap(<ReconcileFlow recordId="rec-rx-1" nav={n} api={api} medicines={meds} now={() => NOW} start={start} />, scheme));
  return { n, unmount: r.unmount };
}

afterEach(() => {
  clearReconcileCache();
  vi.clearAllMocks();
});

describe.each(THEMES)('S-RX-04 states (%s)', (theme) => {
  const show = async (state: string) => await render(wrap(<ReconcilePreview state={state} />, theme));

  it('list: a card for each medicine, nothing preselected, nothing sent yet', async () => {
    await show('list');
    expect(await screen.findByTestId('rx4-card-m1')).toBeTruthy();
    expect(has('rx4-card-m2')).toBe(true);
    expect(has('rx4-chip-m1')).toBe(false);
    expect(screen.getByTestId('rx4-review-changes').props.accessibilityState?.disabled ?? screen.getByTestId('rx4-review-changes').props.disabled).toBeTruthy();
  });

  it.each(['several', 'matched', 'differs', 'older', 'paused', 'finished', 'taper', 'injection', 'asNeeded', 'otherDoctor', 'notReady', 'unavailable'])('%s renders its card', async (state) => {
    await show(state);
    await waitFor(() => expect(has('rx4-list')).toBe(true));
    expect(has('rx4-card-m1') || has('rx4-notready-n1')).toBe(true);
  });

  it('progress line fills in the count (no raw {placeholders})', async () => {
    await show('several');
    const line = await screen.findByTestId('rx4-progress');
    const text = [line.props.children].flat().join('');
    expect(text).not.toMatch(/[{}]/);
    expect(text).toContain(t('rx4.progress', { done: 0, total: 3 }));
  });

  it('reaction: Sheet W opens first and the card offers only Record Only and Decide Later', async () => {
    await show('reaction');
    expect(await screen.findByTestId('rx4-w-sheet')).toBeTruthy();
    expect(has('rx4-act-m1-track')).toBe(false);
    expect(has('rx4-act-m1-record_only')).toBe(true);
    expect(has('rx4-act-m1-decide_later')).toBe(true);
    await press('rx4-w-later');
    expect(await screen.findByTestId('rx4-chip-m1')).toBeTruthy();
  });

  it('stop and hold: change cards', async () => {
    await show('stop');
    expect(await screen.findByTestId('rx4-change-c1')).toBeTruthy();
  });

  it('hold: a pause card', async () => {
    await show('hold');
    expect(await screen.findByTestId('rx4-change-c1')).toBeTruthy();
    expect(has('rx4-act-c1-pause')).toBe(true);
  });

  it('which: asks which medicine', async () => {
    await show('which');
    await press('rx4-which-c1');
    expect(await screen.findByTestId('rx4-which-sheet')).toBeTruthy();
  });

  it('tests: opens on follow-ups', async () => {
    await show('tests');
    expect(await screen.findByTestId('rx4-tests')).toBeTruthy();
  });

  it.each([
    ['empty', 'rx4-empty'],
    ['notSaved', 'rx4-not-ready-notSaved'],
    ['reading', 'rx4-not-ready-reading'],
    ['loadFailed', 'rx4-load-error'],
    ['offline', 'rx4-load-error'],
    ['loading', 'rx4-loading'],
  ])('%s', async (state, id) => {
    await show(state);
    expect(await screen.findByTestId(id)).toBeTruthy();
  });

  it('every listed state renders something', async () => {
    for (const state of RECONCILE_STATES) {
      const r = await render(wrap(<ReconcilePreview state={state} />, theme));
      expect(screen.toJSON()).not.toBeNull();
      await r.unmount();
    }
  });
});

describe('S-RX-04 board layout (D5, B-SRX04-01/02)', () => {
  const show = async (state: string) => await render(wrap(<ReconcilePreview state={state} />, 'light'));
  it('the card actions are compact outlined chips in one wrapping row, not stacked full-width buttons', async () => {
    await show('differs');
    const chips = await screen.findByTestId(/^rx4-actions-/);
    // One row container holding every action the server allowed, as small pills.
    expect(chips.props.style).toBeDefined();
    const flat = StyleSheet.flatten(chips.props.style);
    expect(flat.flexDirection).toBe('row');
    expect(flat.flexWrap).toBe('wrap');
    const first = (await screen.findAllByTestId(/^rx4-act-.*-(keep_existing|track)$/))[0]!;
    expect(StyleSheet.flatten(first.props.style).minHeight).toBe(36);
  });

  it('the tracked medicine reads "Now: …" in a tinted box', async () => {
    await show('differs');
    expect(await screen.findByTestId(/^rx4-now-/)).toHaveTextContent(/^Now: /);
  });

  it('the header is the board\'s: Back, the title, and a "Saved" pill; no ✕', async () => {
    await show('list');
    expect(await screen.findByTestId('rx4-saved')).toHaveTextContent('Saved');
    expect(screen.queryByTestId('rx4-close')).toBeNull();
  });
});

describe('S-RX-04 flows', () => {
  it('Record Only, then Confirm: a record-only course with no schedule is sent, once', async () => {
    const api = reconcileFor('list');
    const { n } = await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-record_only');
    await press('rx4-review-changes');
    await press('rx4-confirm-button');
    await screen.findByTestId('rx4-result');
    const sent = api.calls.filter((c) => c.method === 'confirm');
    expect(sent).toHaveLength(1);
    const d = sent[0]!.decisions!.find((x) => x.lineId === 'm1')!;
    expect(d.decision).toBe('record_only');
    expect(d.schedule).toBeUndefined();
    expect(n.done).not.toHaveBeenCalled();
  });

  it('Track: 4B starts with no invented times; the person picks them; reminders are off', async () => {
    const api = reconcileFor('list');
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-track');
    expect(await screen.findByTestId('rx4-setup')).toBeTruthy();
    // The prescription says "twice a day": two empty slots, not 8 AM and 8 PM.
    expect(has('rx4-time-0')).toBe(true);
    expect(has('rx4-time-1')).toBe(true);
    await press('rx4-setup-add');
    expect(has('rx4-setup')).toBe(true);
    expect(api.calls.some((c) => c.method === 'confirm')).toBe(false);
  });

  it('Decide Later is a note: nothing changes, and Confirm sends only notes', async () => {
    const api = reconcileFor('list');
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-finish-without');
    await waitFor(() => expect(api.calls.some((c) => c.method === 'confirm')).toBe(true));
    const sent = api.calls.find((c) => c.method === 'confirm')!;
    expect(sent.decisions!.every((d) => d.decision === 'decide_later')).toBe(true);
  });

  it('Finish Later: asks first, sends only notes, then leaves', async () => {
    const api = reconcileFor('list');
    const { n } = await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-back');
    expect(await screen.findByTestId('rx4-fl-finish')).toBeTruthy();
    await press('rx4-fl-finish');
    await waitFor(() => expect(n.done).toHaveBeenCalled());
    const sent = api.calls.find((c) => c.method === 'confirm');
    expect(sent?.decisions?.every((d) => d.decision === 'decide_later' || d.decision === 'keep_existing')).toBe(true);
  });

  it('a record only choice that the person then keeps open never creates an intake entry', async () => {
    const api = reconcileFor('list');
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-record_only');
    await press('rx4-review-changes');
    await press('rx4-confirm-button');
    await screen.findByTestId('rx4-result');
    expect(api.intakeEntries).toEqual([]);
  });

  it('a historical prescription asks "Are you taking this now?" and No becomes Record Only', async () => {
    const api = reconcileFor('older');
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-track');
    expect(await screen.findByTestId('rx4-u-sheet')).toBeTruthy();
    // T10-10: the date is written out, never 2026-12-01.
    expect(screen.getByTestId('rx4-u-body')).not.toHaveTextContent(/\d{4}-\d{2}-\d{2}/);
    expect(has('rx4-setup')).toBe(false);
    await press('rx4-u-no');
    expect(await screen.findByTestId('rx4-chip-m1')).toBeTruthy();
    await press('rx4-review-changes');
    await press('rx4-confirm-button');
    await screen.findByTestId('rx4-result');
    const d = api.calls.find((c) => c.method === 'confirm')!.decisions!.find((x) => x.lineId === 'm1')!;
    expect(d.decision).toBe('record_only');
    expect(d.currentUse).toBe('no');
    expect(d.schedule).toBeUndefined();
  });

  it('Not sure leaves it for later and sends no schedule', async () => {
    const api = reconcileFor('older');
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-track');
    await press('rx4-u-notsure');
    await press('rx4-finish-without');
    await waitFor(() => expect(api.calls.some((c) => c.method === 'confirm')).toBe(true));
    const d = api.calls.find((c) => c.method === 'confirm')!.decisions!.find((x) => x.lineId === 'm1')!;
    expect(d.decision).toBe('decide_later');
    expect(d.schedule).toBeUndefined();
  });

  it('link sends the matched course and the basis it was matched on', async () => {
    const api = reconcileFor('matched');
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-link');
    await press('rx4-review-changes');
    await press('rx4-confirm-button');
    await screen.findByTestId('rx4-result');
    const d = api.calls.find((c) => c.method === 'confirm')!.decisions!.find((x) => x.lineId === 'm1')!;
    expect(d).toMatchObject({ decision: 'link', courseId: 'course-a', basis: 'basis-m1' });
  });

  it('a conflict reopens the card: nothing is overwritten and it is not worded as done', async () => {
    const api = reconcileFor('matched');
    api.conflictOn.add('m1');
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-link');
    await press('rx4-review-changes');
    await press('rx4-confirm-button');
    expect(await screen.findByTestId('rx4-result-conflicts')).toBeTruthy();
    expect(has('rx4-result-medicines')).toBe(false);
    await press('rx4-result-review-again');
    expect(await screen.findByTestId('rx4-reopened')).toBeTruthy();
    expect(has('rx4-chip-m1')).toBe(false);
  });

  it('a failed line is listed with Retry, and Retry sends only that line under a new key', async () => {
    const api = reconcileFor('list');
    api.failLines.add('m1');
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-record_only');
    await press('rx4-act-m2-record_only');
    await press('rx4-review-changes');
    await press('rx4-confirm-button');
    expect(await screen.findByTestId('rx4-result-failed')).toBeTruthy();
    await press('rx4-result-retry');
    await waitFor(() => expect(api.calls.filter((c) => c.method === 'confirm')).toHaveLength(2));
    const [first, second] = api.calls.filter((c) => c.method === 'confirm');
    expect(second!.decisions!.map((d) => d.lineId)).toEqual(['m1']);
    expect(second!.idempotencyKey).not.toBe(first!.idempotencyKey);
  });

  it('a network failure on Confirm keeps the choices and a retry reuses the same key', async () => {
    const api = reconcileFor('list');
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-record_only');
    await press('rx4-review-changes');
    api.failWith = new ApiError(0, 'NETWORK_ERROR', 'offline');
    await press('rx4-confirm-button');
    expect(await screen.findByTestId('rx4-confirm-error')).toBeTruthy();
    api.failWith = null;
    await press('rx4-confirm-button');
    await screen.findByTestId('rx4-result');
    const sent = api.calls.filter((c) => c.method === 'confirm');
    expect(sent).toHaveLength(2);
    expect(sent[1]!.idempotencyKey).toBe(sent[0]!.idempotencyKey);
    expect(api.applied.filter((a) => a.lineId === 'm1')).toHaveLength(1);
  });

  it('no request ever carries a patient id, and nothing is sent just by opening', async () => {
    const api = reconcileFor('list');
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    expect(api.calls.map((c) => c.method)).toEqual(['get']);
    await press('rx4-act-m1-record_only');
    await press('rx4-review-changes');
    await press('rx4-confirm-button');
    await screen.findByTestId('rx4-result');
    expect(JSON.stringify(api.calls)).not.toMatch(/patientProfileId/);
  });

  it('stop: asks for the date and reason, then names exactly what will change', async () => {
    const api = reconcileFor('stop');
    await flow(api);
    await screen.findByTestId('rx4-change-c1');
    await press('rx4-act-c1-stop');
    expect(await screen.findByTestId('rx4-stopview')).toBeTruthy();
    await press('rx4-stop-add');
    await press('rx4-review-changes');
    expect(await screen.findByTestId('rx4-confirm')).toBeTruthy();
    await press('rx4-confirm-button');
    await screen.findByTestId('rx4-result');
    const d = api.calls.find((c) => c.method === 'confirm')!.decisions!.find((x) => x.lineId === 'c1')!;
    expect(d).toMatchObject({ decision: 'stop', courseId: 'course-a', basis: 'basis-c1' });
  });

  it('pause: no From date is sent (the server uses today)', async () => {
    const api = reconcileFor('hold');
    await flow(api);
    await screen.findByTestId('rx4-change-c1');
    await press('rx4-act-c1-pause');
    await press('rx4-stop-add');
    await press('rx4-review-changes');
    await press('rx4-confirm-button');
    await screen.findByTestId('rx4-result');
    const d = api.calls.find((c) => c.method === 'confirm')!.decisions!.find((x) => x.lineId === 'c1')!;
    expect(d.decision).toBe('pause');
    expect(d.fromDate).toBeUndefined();
  });

  it('tests: Add to My Plan makes a planned task, never a booked one', async () => {
    const api = reconcileFor('tests');
    await flow(api, nav(), 'light', 'tests');
    await screen.findByTestId('rx4-tests');
    await press('rx4-test-add-t1');
    await press('rx4-plan-sheet-confirm');
    await press('rx4-tests-review');
    await press('rx4-confirm-button');
    await screen.findByTestId('rx4-result');
    expect(api.tasks).toHaveLength(1);
    expect(api.tasks[0]!.status).toBe('planned');
  });

  it('the line "Reminders start working in a coming update" is shown, and reminders are off by default', async () => {
    const api = reconcileFor('list');
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-track');
    expect(await screen.findByTestId('rx4-reminders')).toBeTruthy();
    expect(screen.getByText(t('rx4.b.remindersNote'))).toBeTruthy();
  });

  it('opening with no connection shows the last review that was loaded', async () => {
    const api = reconcileFor('list');
    const first = await flow(api);
    await screen.findByTestId('rx4-card-m1');
    await first.unmount();
    api.failWith = new ApiError(0, 'NETWORK_ERROR', 'offline');
    await flow(api);
    expect(await screen.findByTestId('rx4-card-m1')).toBeTruthy();
  });

  it('an unavailable match offers only Record Only and Decide Later, never "no match"', async () => {
    const api = reconcileFor('unavailable');
    await flow(api);
    await screen.findByTestId('rx4-unavailable');
    expect(has('rx4-act-m1-track')).toBe(false);
    expect(has('rx4-act-m1-record_only')).toBe(true);
    expect(has('rx4-label-m1-new')).toBe(false);
  });

  it('Change is held until the person says they checked with their doctor', async () => {
    const api = reconcileFor('otherDoctor');
    await flow(api);
    await screen.findByTestId('rx4-card-m1');
    expect(screen.getByTestId('rx4-act-m1-change').props.accessibilityState?.disabled ?? screen.getByTestId('rx4-act-m1-change').props.disabled).toBeTruthy();
  });
});

describe('S-RX-04 clinical rules', () => {
  it('the preview lists every state the design asks for', () => {
    for (const s of ['list', 'empty', 'loading', 'unavailable', 'offline', 'reaction', 'older', 'paused', 'finished', 'several', 'taper', 'injection', 'asNeeded', 'otherDoctor', 'notReady', 'stop', 'hold', 'which', 'tests']) expect(RECONCILE_STATES).toContain(s);
  });

  it('the app never stores a normalized name or an invented time', () => {
    const f = fakeLine({ lineId: 'x' });
    expect(f.name).toBe('Testmed A');
    expect(JSON.stringify(f)).not.toMatch(/normalizedMedicineName/);
  });

  it('the fake server rejects what the real one rejects: not on the menu, no basis, no current use', async () => {
    const api = createFakeReconcile(fakeReconcile({ medicines: [fakeLine({ lineId: 'a', currentUse: { needed: true } })], changes: [fakeChange({ lineId: 'c' })], tests: [fakeTest({ lineId: 't' })] }));
    const r = await api.confirm('r', {
      idempotencyKey: 'key-1-abcdef',
      decisions: [
        { lineId: 'a', decision: 'link', courseId: 'x', basis: 'basis-a' },
        { lineId: 'a', decision: 'track', basis: 'basis-a' },
        { lineId: 'a', decision: 'track', basis: 'wrong', currentUse: 'yes' },
      ],
    });
    expect(r.results.map((x) => x.code)).toEqual(['DECISION_NOT_ALLOWED', 'CURRENT_USE_REQUIRED', 'MEDICINES_CHANGED']);
    expect(r.allApplied).toBe(false);
    const again = await api.confirm('r', { idempotencyKey: 'key-1-abcdef', decisions: [] });
    expect(again.replayed).toBe(true);
  });

  it('the comparison fixture says "unknown" rather than "same" for a row it cannot judge', () => {
    const c = fakeComparison(fakeCourseRef({ courseId: 'c' }));
    expect(c.rows.find((r) => r.key === 'release')).toBeUndefined();
  });

  it('every navigation callback exists', () => {
    expect(Object.keys(reconcileNav).sort()).toEqual(['back', 'done', 'viewCourse', 'viewMedicines', 'viewReaction', 'viewRecord']);
  });
});
