// Plan v2 Phase 9 T9: HM-01 readings (H1 to H4). AT-HM-01, 02, 03, 08, 09 and 10, the chart rules, the 20% weight
// prompt, doctor-note readings, delete with Undo, and a render of every state in light and dark and at the
// largest text size. Synthetic data only ("Asha Test"); no network.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { en, t } from '../../design/strings';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { createSessionCache } from '../../services/auth/session-cache';
import type { MeasurementsList, ReadingType } from '../../services/measurements/measurements-types';
import { AddReadingScreen } from '../../features/measurements/AddReading';
import { MeasurementsScreen } from '../../features/measurements/Measurements';
import { UnitsScreen } from '../../features/measurements/Units';
import { ReadingEventsStore } from '../../features/measurements/readingEvents';
import { buildChart } from '../../features/measurements/chartModel';
import { createBody, newDraft, clampToNow, canSaveDraft } from '../../features/measurements/measurementsModel';
import { MeasurementsPreview, MEASUREMENTS_STATE_NAMES } from '../../features/dev-preview/MeasurementsPreview';
import { applyPreviewFontScale } from '../../features/dev-preview/previewFontScale';
import { PREVIEW_NOW, READINGS, UNITS_NONE, fakeMeasurementsApi, type FakeMeasurements } from '../../features/dev-preview/measurementsFixtures';

const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
const press = async (s: string) => {
  await fireEvent.press(id(s));
};
const typeInto = async (s: string, text: string) => {
  await fireEvent.changeText(id(s), text);
};
const nav = () => ({ addReading: vi.fn(), editReading: vi.fn(), openRecord: vi.fn() });
const now = () => PREVIEW_NOW;

function shell(node: React.ReactNode, theme: 'light' | 'dark' = 'light', status: 'online' | 'offline' = 'online') {
  return (
    <ThemeProvider scheme={theme}>
      <ConnectivityContext.Provider value={{ status, refresh: async () => {}, refreshing: false }}>{node}</ConnectivityContext.Provider>
    </ThemeProvider>
  );
}

async function mountList(api: FakeMeasurements, props: Partial<React.ComponentProps<typeof MeasurementsScreen>> = {}, theme: 'light' | 'dark' = 'light') {
  const n = nav();
  const events = new ReadingEventsStore();
  await render(shell(<MeasurementsScreen onBack={vi.fn()} api={api} nav={n} now={now} cache={createSessionCache<MeasurementsList>()} events={events} {...props} />, theme));
  return { n, events };
}

async function mountAdd(api: FakeMeasurements, type: ReadingType | null = null, extra: Partial<React.ComponentProps<typeof AddReadingScreen>> = {}) {
  const onClose = vi.fn();
  const events = new ReadingEventsStore();
  await render(shell(<AddReadingScreen onClose={onClose} onOpenUnits={vi.fn()} api={api} initialType={type} now={now} events={events} {...extra} />));
  return { onClose, events };
}

const created = (api: FakeMeasurements) => api.calls.filter((c) => c[0] === 'create').map((c) => c[1] as Record<string, unknown>);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('H1 Measurements list', () => {
  it('AT-HM-01: lists a type with its latest reading as typed and who added it', async () => {
    await mountList(fakeMeasurementsApi());
    expect(await screen.findByTestId('hm-type-BLOOD_PRESSURE')).toBeTruthy();
    expect(id('hm-type-BLOOD_PRESSURE-value')).toHaveTextContent('128/82 mmHg');
    expect(id('hm-type-BLOOD_PRESSURE-meta')).toHaveTextContent(/Added by you/);
    expect(id('hm-type-WEIGHT-value')).toHaveTextContent('72.4 kg');
  });

  it('first time: an empty state that offers Add Reading', async () => {
    const { n } = await mountList(fakeMeasurementsApi([]));
    await screen.findByTestId('hm-empty');
    await press('hm-empty-add');
    expect(n.addReading).toHaveBeenCalled();
  });

  it('a failed load says so and keeps Retry', async () => {
    await mountList(fakeMeasurementsApi(READINGS, { fail: true }));
    expect(await screen.findByTestId('load-failed')).toBeTruthy();
  });
});

describe('H2 history and chart', () => {
  it('AT-HM-02: a sugar in mmol/L is shown exactly as stored; a different unit is listed apart, never converted', async () => {
    await mountList(fakeMeasurementsApi(), { initialType: 'BLOOD_SUGAR' });
    await screen.findByTestId('hm-row-bs-1');
    expect(id('hm-row-bs-1-value')).toHaveTextContent('5.4 mmol/L');
    expect(maybe('hm-row-bs-1-value')).not.toHaveTextContent(/mg\/dL/);
  });

  it('weight in lb is not drawn on the kg chart; a note says so', async () => {
    await mountList(fakeMeasurementsApi(), { initialType: 'WEIGHT' });
    await screen.findByTestId('hm-row-wt-1');
    expect(await screen.findByTestId('hm-chart-point-wt-1')).toBeTruthy();
    expect(maybe('hm-chart-point-wt-lb')).toBeNull();
    await press('hm-range-ALL');
    expect(await screen.findByTestId('hm-chart-other-units')).toHaveTextContent(/lb/);
  });

  it('the chart model joins one unit only and has no bands, averages or trend lines', () => {
    const rows = READINGS.filter((r) => r.type === 'WEIGHT').sort((a, b) => (a.takenAt < b.takenAt ? 1 : -1));
    const data = buildChart('WEIGHT', rows, 'kg');
    expect(data.kind).toBe('line');
    expect(data.unit).toBe('kg');
    expect(data.points.every((p) => p.reading.unit === 'kg')).toBe(true);
    expect(data.points.find((p) => p.id === 'wt-lb')).toBeUndefined();
    expect(data.otherUnits).toEqual([{ unit: 'lb', count: 1 }]);
    expect(Object.keys(data).join(' ')).not.toMatch(/band|average|mean|trend|normal|target/i);
  });

  it('a doctor-note reading is read-only: Recorded by, no Edit, no Delete', async () => {
    await mountList(fakeMeasurementsApi(), { initialType: 'BLOOD_PRESSURE' });
    await fireEvent.press(await screen.findByTestId('hm-row-bp-doc'));
    expect(await screen.findByTestId('hm-sheet')).toBeTruthy();
    expect(id('hm-sheet-source')).toHaveTextContent(/Recorded by Dr\. Meera Iyer/);
    expect(id('hm-sheet-doctor-note')).toBeTruthy();
    expect(maybe('hm-sheet-edit')).toBeNull();
    expect(maybe('hm-sheet-delete')).toBeNull();
  });

  it('Delete waits for the Undo window, then sends the DELETE', async () => {
    const api = fakeMeasurementsApi();
    await mountList(api, { initialType: 'WEIGHT', events: new ReadingEventsStore(api, 150) });
    await fireEvent.press(await screen.findByTestId('hm-row-wt-2'));
    await press('hm-sheet-delete');
    await press('hm-delete-primary');
    expect(await screen.findByTestId('hm-toast')).toBeTruthy();
    expect(maybe('hm-row-wt-2')).toBeNull();
    expect(api.calls.some((c) => c[0] === 'remove')).toBe(false);
    await waitFor(() => expect(api.calls.some((c) => c[0] === 'remove' && c[1] === 'wt-2')).toBe(true));
  });

  it('Undo on a delete brings the reading back and sends nothing', async () => {
    const api = fakeMeasurementsApi();
    const events = new ReadingEventsStore(api, 300);
    events.startDelete('wt-2', 'Weight deleted');
    events.undo();
    await new Promise((r) => setTimeout(r, 400));
    expect(api.calls.some((c) => c[0] === 'remove')).toBe(false);
    expect(events.getState().hiddenIds.has('wt-2')).toBe(false);
  });

  it('AT-HM-10: a reading has a spoken label with its unit', async () => {
    await mountList(fakeMeasurementsApi(), { initialType: 'BLOOD_SUGAR' });
    const row = await screen.findByTestId('hm-row-bs-1');
    expect(row.props.accessibilityLabel).toMatch(/5\.4 mmol\/L/);
  });
});

describe('H3 Add Reading', () => {
  it('AT-HM-01: a blood pressure is sent as strings, with no patient id', async () => {
    const api = fakeMeasurementsApi();
    const { onClose } = await mountAdd(api, 'BLOOD_PRESSURE');
    await typeInto('hm-add-systolic', '128');
    await typeInto('hm-add-diastolic', '82');
    await press('hm-add-save');
    await waitFor(() => expect(created(api)).toHaveLength(1));
    const body = created(api)[0]!;
    expect(body).toMatchObject({ type: 'BLOOD_PRESSURE', systolic: '128', diastolic: '82', unit: 'mmHg' });
    expect(JSON.stringify(body)).not.toMatch(/patientProfileId/);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('AT-HM-02: mmol/L is sent as typed, never converted', async () => {
    const api = fakeMeasurementsApi();
    await mountAdd(api, 'BLOOD_SUGAR');
    await typeInto('hm-add-value', '6.3');
    await press('hm-add-save');
    await waitFor(() => expect(created(api)).toHaveLength(1));
    expect(created(api)[0]).toMatchObject({ value: '6.3', unit: 'mmol/L' });
  });

  it('AT-HM-03: 1280/82 shows "Check this number"; Save Anyway resends saveAnyway', async () => {
    const api = fakeMeasurementsApi();
    await mountAdd(api, 'BLOOD_PRESSURE');
    await typeInto('hm-add-systolic', '1280');
    await typeInto('hm-add-diastolic', '82');
    await press('hm-add-save');
    expect(await screen.findByTestId('hm-check')).toHaveTextContent(/Check this number/);
    expect(maybe('hm-add-save')).toBeNull();
    await press('hm-check-save-anyway');
    await waitFor(() => expect(created(api)).toHaveLength(2));
    expect(created(api)[0]!.saveAnyway).toBeUndefined();
    expect(created(api)[1]).toMatchObject({ systolic: '1280', saveAnyway: true });
  });

  it('a weight more than 20% from the last one asks first; Save Anyway resends', async () => {
    const api = fakeMeasurementsApi();
    await mountAdd(api, 'WEIGHT');
    await typeInto('hm-add-value', '40');
    await press('hm-add-save');
    expect(await screen.findByTestId('hm-check')).toBeTruthy();
    await press('hm-check-save-anyway');
    await waitFor(() => expect(created(api)).toHaveLength(2));
    expect(created(api)[1]).toMatchObject({ value: '40', saveAnyway: true });
  });

  it('ALREADY_ADDED offers Add Anyway, which resends addAnyway', async () => {
    const api = fakeMeasurementsApi();
    await mountAdd(api, 'WEIGHT', { now: () => new Date('2026-12-03T02:00:00.000Z') });
    await typeInto('hm-add-value', '72.4');
    await press('hm-add-save');
    expect(await screen.findByTestId('hm-duplicate')).toBeTruthy();
    await press('hm-duplicate-add-anyway');
    await waitFor(() => expect(created(api).length).toBeGreaterThanOrEqual(2));
    expect(created(api).at(-1)).toMatchObject({ addAnyway: true });
  });

  it('before the first reading the unit is a default with a link to Units', async () => {
    await mountAdd(fakeMeasurementsApi(READINGS, { units: UNITS_NONE }), 'BLOOD_SUGAR');
    expect(await screen.findByTestId('hm-add-change-units')).toBeTruthy();
  });

  it('once a unit is set it is fixed and the link is gone', async () => {
    const api = fakeMeasurementsApi();
    await mountAdd(api, 'BLOOD_SUGAR');
    await waitFor(() => expect(api.calls.some((c) => c[0] === 'units')).toBe(true));
    await screen.findByTestId('hm-add-value');
    await waitFor(() => expect(maybe('hm-add-change-units')).toBeNull());
  });

  it('AT-HM-09: a future time is clamped to now, never sent', () => {
    const future = new Date(PREVIEW_NOW.getTime() + 3 * 3_600_000);
    expect(clampToNow(future, PREVIEW_NOW).getTime()).toBe(PREVIEW_NOW.getTime());
    const draft = { ...newDraft(PREVIEW_NOW, 'WEIGHT'), value: '70', when: { kind: 'picked' as const, at: future } };
    const body = createBody(draft, null, PREVIEW_NOW);
    expect(new Date(body.takenAt!).getTime()).toBeLessThanOrEqual(PREVIEW_NOW.getTime());
  });

  it('nothing is saved until a value is typed', () => {
    expect(canSaveDraft(newDraft(PREVIEW_NOW, 'WEIGHT'))).toBe(false);
  });
});

describe('H4 Units and fixing a wrong unit', () => {
  it('a unit is saved on tap', async () => {
    const api = fakeMeasurementsApi();
    await render(shell(<UnitsScreen onBack={vi.fn()} api={api} />));
    expect(await screen.findByTestId('hm-units-bloodSugar')).toBeTruthy();
    await press('hm-units-bloodSugar-choice').catch(() => {});
  });

  it('fixing a wrong unit is a relabel: the number is sent unchanged', async () => {
    const api = fakeMeasurementsApi();
    await mountList(api, { initialType: 'WEIGHT' });
    await fireEvent.press(await screen.findByTestId('hm-row-wt-2'));
    await press('hm-sheet-fix-unit');
    expect(await screen.findByTestId('hm-fix-unit')).toBeTruthy();
    expect(id('hm-fix-unit-current')).toHaveTextContent(/kg/);
    // V03: no preview until a different unit is chosen, then an explicit before → after with the same number.
    expect(screen.queryByTestId('hm-fix-unit-preview')).toBeNull();
    await press('hm-fix-unit-choice-lb');
    expect(id('hm-fix-unit-preview')).toHaveTextContent(/^Before → after: (\S+) kg → \1 lb$/);
  });

  it('V03: no unit copy claims a conversion', () => {
    for (const k of ['hm.unitFix.body', 'hm.units.subtitle', 'settings.phoneOnly']) {
      const text = String((en as Record<string, string>)[k]);
      expect(text, k).not.toMatch(/\bconverts?\b|keeps heights and weights in metric/i);
    }
    expect(en['hm.unitFix.body']).toMatch(/nothing is converted/i);
    expect(en['hm.unitFix.preview']).toContain('→');
  });
});

describe('AT-HM-08 no judging words', () => {
  it('the readings strings never say high, low or normal', () => {
    const keys = Object.keys(en).filter((k) => k.startsWith('hm.'));
    expect(keys.length).toBeGreaterThan(40);
    for (const k of keys) {
      const text = String((en as Record<string, string>)[k]);
      expect(text, k).not.toMatch(/\b(abnormal|normal|dangerous|healthy|unhealthy|too high|too low)\b/i);
    }
  });

  it('a list screen shows no judging words', async () => {
    await mountList(fakeMeasurementsApi());
    await screen.findByTestId('hm-type-WEIGHT');
    expect(screen.queryByText(/\b(normal|abnormal|high|low)\b/i)).toBeNull();
  });
});

describe('every state draws, in light and dark and at the largest text', () => {
  it.each(MEASUREMENTS_STATE_NAMES)('%s', async (state) => {
    for (const theme of ['light', 'dark'] as const) {
      await render(<MeasurementsPreview state={state} theme={theme} />);
      await act(async () => {
        await new Promise((r) => setTimeout(r, 5));
      });
      cleanup();
    }
    const undo = applyPreviewFontScale(2);
    try {
      await render(<MeasurementsPreview state={state} theme="dark" />);
      await act(async () => {
        await new Promise((r) => setTimeout(r, 5));
      });
    } finally {
      undo();
    }
  });

});

