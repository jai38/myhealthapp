// Plan v2 Phase 7 T3: PR-02 Allergies & Reactions in full (list, entry, add and edit, reactions, Remove
// and Restore), the information-only note in M03 (D8: it warns and never blocks), and M01 History
// "Prescribed, not started" with I Took This (no time is ever made up). Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { createHealthProfileStore, createHealthProfileApi, type HealthProfileApi } from '../../services/profile/health-profile-service';
import type { Allergy, AllergyDetail, HealthProfile, RemovedAllergy } from '../../services/profile/health-profile-types';
import { AllergiesScreen } from '../../features/profile/Allergies';
import { createFakeMedicines, fakeCourse } from '../../features/dev-preview/medicinesFake';
import { MedicineFlowPreview } from '../../features/dev-preview/MedicinesPreview';
import { MedicationsView } from '../../features/medicines/MedicationsView';
import { RecordContainer } from '../../features/medicines/RecordScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { noticeTone } from '../../features/medicines/reactionNotice';
import { ScheduleContainer } from '../../features/medicines/ScheduleScreen';
import type { AllergyMatch } from '../../services/profile/health-profile-types';
import { recordFromCourse, recordIssue } from '../../features/medicines/recordModel';
import { mergeBody, createBody, EMPTY_ENTRY, missingFields, rowLine, draftFromAllergy, patchBody } from '../../features/profile/allergyModel';

const NOW = new Date(2026, 10, 6, 10, 30);
const wrap = (node: React.ReactNode, scheme: 'light' | 'dark' = 'light') => <ThemeProvider scheme={scheme}>{node}</ThemeProvider>;
const press = async (id: string | ReturnType<typeof screen.getByTestId>) => {
  await fireEvent.press(typeof id === 'string' ? screen.getByTestId(id) : id);
};

afterEach(() => cleanup());

const PEN: Allergy = {
  id: 'alg-1', allergenAsTyped: 'Penic', matchedName: 'Penicillin', category: 'MEDICINE', kind: 'ALLERGY', certainty: 'CONFIRMED', howSureAnswered: true, source: 'ADDED_BY_YOU',
  reactions: [
    { id: 'rx-1', whatHappened: 'Swelling', severity: 'SEVERE', when: { year: 2019, month: 6 }, whatWasDone: 'TREATED_BY_DOCTOR', createdAt: '2026-11-03T00:00:00.000Z' },
    { id: 'rx-2', whatHappened: 'Rash', severity: 'MODERATE', when: { year: 2015, month: null }, whatWasDone: 'STOPPED_IT', createdAt: '2026-11-02T00:00:00.000Z' },
  ],
};
const GONE: RemovedAllergy = {
  id: 'alg-9', allergenAsTyped: 'Testprin', kind: 'ALLERGY', certainty: 'SUSPECTED', howSureAnswered: true, source: 'ADDED_BY_YOU', reactions: [],
  removedAt: '2026-12-02T08:00:00.000Z', removalReason: 'RULED_OUT',
};

function profileOf(allergies: Allergy[]): HealthProfile {
  return {
    heightCm: null, heightUnit: null, weightKg: null, weightUnit: null, bloodGroup: null,
    allergyStatus: allergies.length ? 'HAS_ALLERGIES' : null, allergies, completeness: { done: 0, total: 8, missing: [] },
  };
}

/** An in-memory server for the allergy routes, with the same refusals as the real one. */
function fakeServer(start: Allergy[] = [], removed: RemovedAllergy[] = []) {
  let active: Allergy[] = start.map((a) => ({ ...a, reactions: [...(a.reactions ?? [])] }));
  let gone: RemovedAllergy[] = [...removed];
  let n = 1;
  const api = {
    get: vi.fn(async () => profileOf(active)),
    save: vi.fn(async () => profileOf(active)),
    addAllergy: vi.fn(async (input: Record<string, any>) => {
      const same = active.find((a) => (a.matchedName ?? a.allergenAsTyped).toLowerCase() === String(input.matchedName ?? input.allergenAsTyped).toLowerCase());
      if (same) {
        if (!input.mergeIntoExisting) throw new ApiError(409, 'ALLERGY_ALREADY_LISTED', 'listed', { existingId: same.id });
        const added = (input.reactions ?? []).map((r: any, i: number) => ({ id: `rx-m${i}`, ...r, when: r.when ?? null }));
        same.reactions = [...(same.reactions ?? []), ...added];
        return same;
      }
      const a = { id: `a${n++}`, matchedName: null, category: null, howSureAnswered: true, source: 'ADDED_BY_YOU', ...input, reactions: (input.reactions ?? []).map((r: any, i: number) => ({ id: `r${i}`, ...r })) } as Allergy;
      active = [...active, a];
      return a;
    }),
    updateAllergy: vi.fn(async (id: string, input: Record<string, any>) => {
      active = active.map((x) => (x.id === id ? ({ ...x, ...input } as Allergy) : x));
      return active.find((x) => x.id === id)!;
    }),
    deleteAllergy: vi.fn(async (id: string, reason?: string | null) => {
      const a = active.find((x) => x.id === id)!;
      active = active.filter((x) => x.id !== id);
      gone = [...gone, { ...a, removedAt: '2026-12-03T08:00:00.000Z', removalReason: (reason ?? null) as RemovedAllergy['removalReason'] }];
    }),
    getAllergy: vi.fn(async (id: string): Promise<AllergyDetail> => {
      const a = active.find((x) => x.id === id);
      if (!a) throw new ApiError(404, 'NOT_FOUND', 'x');
      return { ...a, history: [{ action: 'ALLERGY_CREATED', at: '2026-11-16T08:00:00.000Z' }, { action: 'ALLERGY_UPDATED', at: '2026-12-03T08:00:00.000Z' }], medicines: server.medicines };
    }),
    listRemoved: vi.fn(async () => gone),
    restoreAllergy: vi.fn(async (id: string) => {
      const r = gone.find((x) => x.id === id)!;
      if (active.some((x) => x.allergenAsTyped === r.allergenAsTyped)) throw new ApiError(409, 'ALLERGY_ALREADY_LISTED', 'listed', { existingId: 'x' });
      gone = gone.filter((x) => x.id !== id);
      active = [...active, r];
      return r;
    }),
    addReaction: vi.fn(async (id: string, r: Record<string, any>) => {
      const a = active.find((x) => x.id === id)!;
      a.reactions = [...(a.reactions ?? []), { id: `rx-n${(a.reactions ?? []).length}`, ...r, when: r.when ?? null } as never];
      return a;
    }),
    updateReaction: vi.fn(async (id: string, rid: string, r: Record<string, any>) => {
      const a = active.find((x) => x.id === id)!;
      a.reactions = (a.reactions ?? []).map((x) => (x.id === rid ? ({ ...x, ...r } as never) : x));
      return a;
    }),
    deleteReaction: vi.fn(async (id: string, rid: string) => {
      const a = active.find((x) => x.id === id)!;
      a.reactions = (a.reactions ?? []).filter((x) => x.id !== rid);
      return a;
    }),
  };
  const server = { api, medicines: [] as AllergyDetail['medicines'], store: createHealthProfileStore(api as unknown as HealthProfileApi) };
  return server;
}

async function open(server: ReturnType<typeof fakeServer>, extra: Partial<React.ComponentProps<typeof AllergiesScreen>> = {}) {
  const onBack = vi.fn();
  const nav = { openMedicine: vi.fn(), openRecord: vi.fn() };
  await render(wrap(<AllergiesScreen onBack={onBack} store={server.store} nav={nav} now={() => NOW} scheduledLookup={async () => null} {...extra} />));
  return { onBack, nav };
}

describe('PR-02 list', () => {
  it('shows Suspected or Confirmed apart from the kind, the worst reaction, the amber marker, and Removed with Restore', async () => {
    const side: Allergy = { id: 'alg-2', allergenAsTyped: 'Testnut', kind: 'SIDE_EFFECT', certainty: 'SUSPECTED', howSureAnswered: false, reactions: [{ id: 'r', whatHappened: 'Nausea', severity: 'MILD', when: null, whatWasDone: null }] };
    const server = fakeServer([PEN, side], [GONE]);
    await open(server);
    expect(await screen.findByTestId('allergy-alg-1-certainty')).toHaveTextContent('Confirmed');
    expect(screen.getByTestId('allergy-alg-1-kind')).toHaveTextContent('Allergy');
    expect(screen.getByTestId('allergy-alg-1-subtitle')).toHaveTextContent('Swelling · Severe · 2019 · +1 more');
    expect(screen.getByTestId('allergy-alg-1-marker')).toBeTruthy();
    expect(screen.queryByTestId('allergy-alg-2-marker')).toBeNull();
    // A reaction with no date says so; it is never guessed. An unanswered "how sure" is asked for.
    expect(screen.getByTestId('allergy-alg-2-subtitle')).toHaveTextContent('Nausea · Mild · when: not sure');
    expect(screen.getByTestId('allergy-alg-2-addsure')).toBeTruthy();
    expect(screen.getByTestId('allergies-footnote')).toBeTruthy();
    expect(screen.queryByTestId('allergy-restore-alg-9')).toBeNull();
    await press('allergies-removed-toggle');
    expect(screen.getByTestId('allergy-removed-alg-9')).toHaveTextContent(/Removed 2 Dec 2026 · A doctor ruled it out/);
    await press('allergy-restore-alg-9');
    await waitFor(() => expect(server.api.restoreAllergy).toHaveBeenCalledWith('alg-9'));
    expect(await screen.findByTestId('allergy-alg-9')).toBeTruthy();
  });

  it('a name that was added again is not restored over, and the screen says so', async () => {
    const server = fakeServer([{ id: 'alg-5', allergenAsTyped: 'Testprin', kind: 'ALLERGY', certainty: 'SUSPECTED', reactions: [] }], [GONE]);
    await open(server);
    await press('allergies-removed-toggle');
    await press('allergy-restore-alg-9');
    expect(await screen.findByTestId('allergy-restore-problem-alg-9')).toHaveTextContent(/was added again/);
    expect(screen.getByTestId('allergy-removed-alg-9')).toBeTruthy();
  });
});

describe('PR-02 add and edit', () => {
  it('nothing is preselected: Save waits for the cause, the kind and how sure; the choices go as made', async () => {
    const server = fakeServer([]);
    await open(server);
    await press('allergies-add-one');
    expect(screen.getByTestId('allergy-save').props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByTestId('allergy-missing')).toHaveTextContent(/say what caused it, choose what kind, choose how sure/);
    await fireEvent.changeText(screen.getByTestId('allergy-allergen'), 'Testnut');
    await press('allergy-add-as-typed');
    await press('allergy-kind-SIDE_EFFECT');
    expect(screen.getByTestId('allergy-save').props.accessibilityState?.disabled).toBe(true);
    await press('allergy-sure-CONFIRMED');
    expect(screen.getByTestId('allergy-save').props.accessibilityState?.disabled).toBe(false);
    await press('allergy-save');
    await waitFor(() => expect(server.api.addAllergy).toHaveBeenCalledWith({ allergenAsTyped: 'Testnut', kind: 'SIDE_EFFECT', certainty: 'CONFIRMED' }));
    expect(await screen.findByTestId('allergy-a1')).toBeTruthy();
  });

  it('a reaction keeps its date empty unless given: the year check, then no "when" is sent', async () => {
    const server = fakeServer([]);
    await open(server);
    await press('allergies-add-one');
    await fireEvent.changeText(screen.getByTestId('allergy-allergen'), 'Testnut');
    await press('allergy-add-as-typed');
    await press('allergy-kind-ALLERGY');
    await press('allergy-sure-SUSPECTED');
    await press('allergy-rx-what-Rash');
    await fireEvent.changeText(screen.getByTestId('allergy-rx-year'), '2999');
    expect(screen.getByTestId('allergy-save').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(screen.getByTestId('allergy-rx-year'), '');
    await press('allergy-save');
    await waitFor(() => expect(server.api.addAllergy).toHaveBeenCalled());
    const body = server.api.addAllergy.mock.calls[0]![0] as { reactions: Array<Record<string, unknown>> };
    expect(body.reactions[0]).toMatchObject({ whatHappened: 'Rash', when: null });
  });

  it('the same name: "Add Another Reaction to It" merges without sending kind or how sure, so they are never merged', async () => {
    const server = fakeServer([PEN]);
    await open(server);
    await press('allergies-add');
    await fireEvent.changeText(screen.getByTestId('allergy-allergen'), 'Penicillin');
    await press(await screen.findByTestId('allergy-suggestion-Penicillin'));
    await press('allergy-kind-SIDE_EFFECT');
    await press('allergy-sure-SUSPECTED');
    await press('allergy-rx-what-Itching');
    await press('allergy-save');
    expect(await screen.findByTestId('allergy-listed')).toBeTruthy();
    await press('allergy-listed-merge');
    await waitFor(() => expect(server.api.addAllergy).toHaveBeenCalledTimes(2));
    const merged = server.api.addAllergy.mock.calls[1]![0] as Record<string, unknown>;
    expect(merged.mergeIntoExisting).toBe(true);
    expect(merged).not.toHaveProperty('kind');
    expect(merged).not.toHaveProperty('certainty');
    expect(await screen.findByTestId('allergy-detail')).toBeTruthy();
    expect(screen.getByTestId('allergy-detail-certainty')).toHaveTextContent('Confirmed');
  });

  it('an entry that says something different cannot be merged; the person is sent to it', async () => {
    const server = fakeServer([PEN]);
    server.api.addAllergy.mockRejectedValueOnce(new ApiError(409, 'ALLERGY_DIFFERS', 'differs', { existingId: 'alg-1' }));
    await open(server);
    await press('allergies-add');
    await fireEvent.changeText(screen.getByTestId('allergy-allergen'), 'Penicillin');
    await press(await screen.findByTestId('allergy-suggestion-Penicillin'));
    await press('allergy-kind-ALLERGY');
    await press('allergy-sure-SUSPECTED');
    await press('allergy-save');
    expect(await screen.findByTestId('allergy-listed-body')).toHaveTextContent(/./);
    expect(screen.queryByTestId('allergy-listed-merge')).toBeNull();
    await press('allergy-listed-view');
    expect(await screen.findByTestId('allergy-detail')).toBeTruthy();
  });

  it('after an Add whose name the server matched to a scheduled medicine, a notice offers View Medicine and changes nothing', async () => {
    const server = fakeServer([]);
    server.medicines = [{ courseId: 'c-9', nameAsWritten: 'Testmed A 500 mg', status: 'ACTIVE' }];
    const { nav } = await open(server, { scheduledLookup: async () => ({ name: 'Testmed A 500 mg', courseId: 'c-9' }) });
    await press('allergies-add-one');
    await fireEvent.changeText(screen.getByTestId('allergy-allergen'), 'Testmed');
    await press('allergy-add-as-typed');
    await press('allergy-kind-ALLERGY');
    await press('allergy-sure-SUSPECTED');
    await press('allergy-save');
    expect(await screen.findByTestId('allergy-scheduled-notice')).toBeTruthy();
    expect(screen.getByText(t('pr2.scheduled.title', { name: 'Testmed A 500 mg' }))).toBeTruthy();
    await press('allergy-scheduled-view');
    expect(nav.openMedicine).toHaveBeenCalledWith('c-9');
  });

  it('editing an entry that was never asked "how sure" does not assume an answer', async () => {
    const old: Allergy = { id: 'alg-7', allergenAsTyped: 'Testnut', kind: 'NOT_SURE', certainty: 'SUSPECTED', howSureAnswered: false, reactions: [] };
    const draft = draftFromAllergy(old);
    expect(draft.certainty).toBeNull();
    expect(missingFields(draft)).toEqual(['sure']);
    expect(patchBody({ ...draft, certainty: 'CONFIRMED' }).certainty).toBe('CONFIRMED');
  });

  it('Suspected and Confirmed are never merged into one word', () => {
    expect(createBody({ ...EMPTY_ENTRY, typed: 'X', kind: 'ALLERGY', certainty: 'SUSPECTED' }).certainty).toBe('SUSPECTED');
    expect(mergeBody({ ...EMPTY_ENTRY, typed: 'X', kind: 'ALLERGY', certainty: 'CONFIRMED' })).not.toHaveProperty('certainty');
    expect(rowLine({ ...PEN })).toBe('Swelling · Severe · 2019 · +1 more');
  });
});

describe('PR-02 entry, reactions and Remove', () => {
  it('shows the reactions newest first, the medicines the server matched, the history, and the source', async () => {
    const server = fakeServer([{ ...PEN, source: 'DOCUMENT', sourceRecordId: 'rec-1', howSureAnswered: false } as Allergy]);
    server.medicines = [{ courseId: 'c-1', nameAsWritten: 'Penicillin 250 mg', status: 'INACTIVE' }];
    const { nav } = await open(server);
    await press('allergy-alg-1');
    expect(await screen.findByTestId('allergy-detail')).toBeTruthy();
    const rows = screen.getAllByTestId(/^allergy-reaction-rx-/);
    expect(rows.map((r) => r.props.testID)).toEqual(['allergy-reaction-rx-1', 'allergy-reaction-rx-2']);
    expect(screen.getByTestId('allergy-medicine-c-1')).toBeTruthy();
    expect(screen.getByTestId('allergy-detail-history')).toBeTruthy();
    expect(screen.getByTestId('allergy-detail-howsure')).toBeTruthy();
    await press('allergy-detail-source-open');
    expect(nav.openRecord).toHaveBeenCalledWith('rec-1');
    await press('allergy-medicine-c-1');
    expect(nav.openMedicine).toHaveBeenCalledWith('c-1');
  });

  it('adds, edits and deletes a reaction; each call goes to its own route', async () => {
    const server = fakeServer([PEN]);
    await open(server);
    await press('allergy-alg-1');
    await press(await screen.findByTestId('allergy-detail-addreaction'));
    expect(screen.getByTestId('reaction-save').props.accessibilityState?.disabled).toBe(true);
    await press('reaction-what-Itching');
    await press('reaction-save');
    await waitFor(() => expect(server.api.addReaction).toHaveBeenCalled());
    const added = server.api.addReaction.mock.calls[0]!;
    expect(added[0]).toBe('alg-1');
    expect(added[1]).toMatchObject({ whatHappened: 'Itching', when: null });
    expect(await screen.findByTestId('allergy-detail')).toBeTruthy();

    await press('allergy-reaction-rx-2');
    await press('reaction-severity-MILD');
    await press('reaction-save');
    await waitFor(() => expect(server.api.updateReaction).toHaveBeenCalledWith('alg-1', 'rx-2', expect.objectContaining({ severity: 'MILD' })));

    await press(await screen.findByTestId('allergy-reaction-rx-2'));
    await press('reaction-delete');
    await press('reaction-delete-dialog-primary');
    await waitFor(() => expect(server.api.deleteReaction).toHaveBeenCalledWith('alg-1', 'rx-2'));
  });

  it('Remove asks for a reason, sends it, and Restore brings the entry back', async () => {
    const server = fakeServer([PEN]);
    await open(server);
    await press('allergy-alg-1');
    await press(await screen.findByTestId('allergy-detail-remove'));
    await press('allergy-remove-reason-RULED_OUT');
    await press('allergy-remove-confirm');
    await waitFor(() => expect(server.api.deleteAllergy).toHaveBeenCalledWith('alg-1', 'RULED_OUT'));
    expect(await screen.findByTestId('allergies')).toBeTruthy();
    expect(screen.queryByTestId('allergy-alg-1')).toBeNull();
    await press('allergies-removed-toggle');
    await press('allergy-restore-alg-1');
    await waitFor(() => expect(server.api.restoreAllergy).toHaveBeenCalledWith('alg-1'));
    expect(await screen.findByTestId('allergy-alg-1')).toBeTruthy();
  });

  it('opened straight on an entry, Back leaves the screen; an unknown id says it is not found', async () => {
    const server = fakeServer([PEN]);
    const { onBack } = await open(server, { initialOpenId: 'alg-1' });
    expect(await screen.findByTestId('allergy-detail')).toBeTruthy();
    await press('allergy-detail-back');
    expect(onBack).toHaveBeenCalled();
  });

  it('an unknown id opened directly says it is not found', async () => {
    await open(fakeServer([PEN]), { initialOpenId: 'nope' });
    expect(await screen.findByTestId('allergy-detail-notfound')).toBeTruthy();
  });
});

describe('M03 note tone', () => {
  const m = (kind: AllergyMatch['kind']): AllergyMatch => ({ allergyId: 'x', allergenAsTyped: 'Testnut', kind, certainty: 'SUSPECTED', howSureAnswered: true, mostSevere: null });
  it('an allergy or a not-sure entry warns in amber; a side effect only informs; no matches is silent', () => {
    expect(noticeTone([m('ALLERGY')])).toBe('caution');
    expect(noticeTone([m('NOT_SURE')])).toBe('caution');
    expect(noticeTone([m('SIDE_EFFECT')])).toBe('information');
    expect(noticeTone([])).toBeNull();
  });
});

describe('M03 asks the server for matches', () => {
  const nav = { leave: vi.fn(), openCourse: vi.fn(), viewCourse: vi.fn(), viewReaction: vi.fn() };
  const draft = async (name: string) => ({ ...(await import('../../features/medicines/scheduleModel')).emptyDraft('2026-11-06'), kind: 'medicine' as const, name });
  const mount = async (matchAllergies: (n: string) => Promise<AllergyMatch[]>) => {
    const f = createFakeMedicines();
    await render(wrap(<ScheduleContainer mode="add" nav={nav} api={f.api} notices={new MedicineNoticeStore()} now={() => NOW.getTime()} firstName="Asha" initialPage={3} initialDraft={await draft('Penicillin 250 mg')} allergyApi={{ matchAllergies }} allergyDelayMs={0} />));
  };

  it('shows the server\'s match, sends only the name, and holds Confirm & Add until the tick is given', async () => {
    const ask = vi.fn(async () => [{ allergyId: 'alg-1', allergenAsTyped: 'Penicillin', kind: 'ALLERGY' as const, certainty: 'CONFIRMED' as const, howSureAnswered: true, mostSevere: 'SEVERE' as const }]);
    await mount(ask);
    expect(await screen.findByTestId('med-reaction-notice')).toBeTruthy();
    expect(ask).toHaveBeenCalledWith('Penicillin 250 mg');
    expect(screen.getByTestId('med-m03-confirm').props.accessibilityState?.disabled).toBe(true);
    await press('med-reaction-view');
    expect(nav.viewReaction).toHaveBeenCalledWith('alg-1');
  });

  it('a failed check shows nothing extra: no note, and no "no allergy" claim; Confirm & Add stays on', async () => {
    const ask = vi.fn(async () => {
      throw new ApiError(500, 'SERVER_ERROR', 'x');
    });
    await mount(ask);
    await waitFor(() => expect(ask).toHaveBeenCalled());
    expect(screen.queryByTestId('med-reaction-notice')).toBeNull();
    expect(screen.queryByText(/no allerg|no known|safe to take/i)).toBeNull();
    expect(screen.getByTestId('med-m03-confirm').props.accessibilityState?.disabled).toBeFalsy();
  });
});

describe('M03: the reaction note and the tick (M03-OD-1 v1.1)', () => {
  // DA-14: at 360×800 the reaction note was under the next doses and a green "No similar medicine found", and Confirm
  // & Add was grey with no reason in view.
  it('DA-14: the reaction note and its tick come first on Review, the duplicate note is neutral, and the footer says why Confirm is off', async () => {
    await render(wrap(<MedicineFlowPreview state="schedule-reaction" />, 'light'));
    expect(await screen.findByTestId('med-reaction-notice')).toBeTruthy();
    const tree = JSON.stringify(screen.toJSON());
    const at = (testID: string) => tree.indexOf(`"testID":"${testID}"`);
    expect(at('med-reaction-top')).toBeGreaterThan(-1);
    expect(at('med-reaction-notice')).toBeLessThan(at('med-summary'));
    expect(at('med-reaction-tick')).toBeLessThan(at('med-summary'));
    const dup = screen.queryByTestId('med-dup-none');
    if (dup) expect(at('med-reaction-notice')).toBeLessThan(at('med-dup-none'));
    expect(screen.getByTestId('med-m03-blocked')).toHaveTextContent(/Tick .I’ve checked with my doctor or pharmacist./);
    await press('med-reaction-tick');
    await waitFor(() => expect(screen.queryByTestId('med-m03-blocked')).toBeNull());
  });

  for (const scheme of ['light', 'dark'] as const) {
    it(`${scheme}: an allergy match shows the amber note and an unticked box; Confirm & Add waits for the tick`, async () => {
      await render(wrap(<MedicineFlowPreview state="schedule-reaction" />, scheme));
      expect(await screen.findByTestId('med-reaction-notice')).toBeTruthy();
      expect(screen.getByTestId('med-reaction-tick')).toBeTruthy();
      expect(screen.getByTestId('med-m03-confirm').props.accessibilityState?.disabled).toBe(true);
      await press('med-reaction-tick');
      await waitFor(() => expect(screen.getByTestId('med-m03-confirm').props.accessibilityState?.disabled).toBeFalsy());
      await press('med-reaction-tick');
      await waitFor(() => expect(screen.getByTestId('med-m03-confirm').props.accessibilityState?.disabled).toBe(true));
    });
    it(`${scheme}: a side-effect-only match informs, with no tick, and Confirm & Add stays enabled`, async () => {
      await render(wrap(<MedicineFlowPreview state="schedule-reaction-side" />, scheme));
      expect(await screen.findByTestId('med-reaction-notice')).toBeTruthy();
      expect(screen.queryByTestId('med-reaction-tick')).toBeNull();
      expect(screen.getByTestId('med-m03-confirm').props.accessibilityState?.disabled).toBeFalsy();
    });
    it(`${scheme}: no match shows no note`, async () => {
      await render(wrap(<MedicineFlowPreview state="schedule-no-reaction" />, scheme));
      await screen.findByTestId('med-m03-confirm');
      expect(screen.queryByTestId('med-reaction-notice')).toBeNull();
    });
  }
});

describe('M01 History: Prescribed, not started, with I Took This', () => {
  const rx = fakeCourse({ id: 'c-rx', nameAsWritten: 'Testmed A 500 mg', status: 'INACTIVE', source: 'PRESCRIBED', historySection: 'prescribed_not_started' } as never);
  const base = {
    tab: 'history' as const, onTab: vi.fn(), kind: 'all' as const, onKind: vi.fn(), counts: { scheduled: 0, paused: 0, history: 1 }, courses: [rx], failed: false, offline: false,
    today: '2026-11-06', timeZone: 'Asia/Kolkata', search: null, onOpenSearch: vi.fn(), onSearchChange: vi.fn(), onCloseSearch: vi.fn(), earlierExpanded: false, onToggleEarlier: vi.fn(),
    notStartedExpanded: true, onToggleNotStarted: vi.fn(), onOpenCourse: vi.fn(), onRetry: vi.fn(), addOpen: false, onOpenAdd: vi.fn(), onCloseAdd: vi.fn(), onChoose: vi.fn(),
  };
  for (const scheme of ['light', 'dark'] as const) {
    it(`${scheme}: shows the section and the line; I Took This only opens the record screen`, async () => {
      const onTookThis = vi.fn();
      await render(wrap(<MedicationsView {...base} onTookThis={onTookThis} />, scheme));
      expect(screen.getByTestId('med-history-notstarted')).toBeTruthy();
      expect(screen.getAllByText(/From your prescription/).length).toBeGreaterThan(0);
      await press('med-tookthis-c-rx');
      expect(onTookThis).toHaveBeenCalledWith(expect.objectContaining({ id: 'c-rx' }));
    });
  }
});

describe('I Took This never invents a time', () => {
  it('the draft carries the name only; the date and how stay empty, so it cannot be saved as it is', () => {
    const d = recordFromCourse({ kind: 'medicine', nameAsWritten: 'Testmed A 500 mg', strength: '500 mg', form: null, amountPerDose: null });
    expect(d.name).toBe('Testmed A 500 mg');
    expect(d.how).toBeNull();
    expect(recordIssue(d, NOW.getTime(), 'Asia/Kolkata')).toBe('how');
  });

  it('opening the record screen from a course records nothing until the person saves', async () => {
    const f = createFakeMedicines([fakeCourse({ id: 'c-rx', nameAsWritten: 'Testmed A 500 mg', status: 'INACTIVE', source: 'PRESCRIBED' } as never)]);
    const record = vi.spyOn(f.api, 'recordMedicine');
    await render(wrap(<RecordContainer fromId="c-rx" nav={{ leave: vi.fn() } as never} api={f.api} notices={new MedicineNoticeStore()} now={() => NOW.getTime()} />));
    await waitFor(() => expect(screen.getByDisplayValue('Testmed A 500 mg')).toBeTruthy());
    expect(record).not.toHaveBeenCalled();
  });
});

describe('the match route', () => {
  it('sends only the trimmed name as a query and reads { data: { matches } }', async () => {
    const get = vi.fn(async () => ({ data: { matches: [{ allergyId: 'a1', allergenAsTyped: 'Testnut', kind: 'ALLERGY', certainty: 'SUSPECTED', howSureAnswered: false, mostSevere: null }] } }));
    const api = createHealthProfileApi({ get } as never);
    const out = await api.matchAllergies('  Testnut cream ');
    expect(get).toHaveBeenCalledWith('/patient/allergies/match?name=Testnut%20cream');
    expect(out[0]!.allergyId).toBe('a1');
  });
});

describe('Edit allergy: changed on another device (D15, AT-ED-10)', () => {
  it('a stale save shows the banner and writes nothing; Refresh asks first, since the form was changed', async () => {
    const server = fakeServer([PEN]);
    await open(server);
    await press(await screen.findByTestId(`allergy-${PEN.id}`));
    await press(await screen.findByTestId('allergy-detail-edit'));
    await screen.findByTestId('allergy-allergen');
    server.api.updateAllergy.mockRejectedValueOnce(new ApiError(409, 'CHANGED_ELSEWHERE', 'changed'));
    await press('allergy-sure-SUSPECTED');
    await press('allergy-save');
    expect(await screen.findByTestId('allergy-changed')).toBeTruthy();
    expect(server.api.updateAllergy).toHaveBeenCalledTimes(1);
    await press('allergy-refresh');
    expect(await screen.findByTestId('allergy-refresh-sheet')).toBeTruthy();
    await press('allergy-keep-editing');
    expect(screen.queryByTestId('allergy-refresh-sheet')).toBeNull();
  });
});
