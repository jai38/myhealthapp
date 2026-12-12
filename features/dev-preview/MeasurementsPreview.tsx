// DEV ONLY. Every state of HM-01 (Plan v2 Phase 9 T9: H1 to H4), from synthetic data (Asha Test) with no
// backend and no session. Each state runs the real screen over a fake API, so typing, Save, the check card and
// Delete with Undo all work in the preview.
// /dev/preview/measurements?state=…&theme=dark
import React, { useState } from 'react';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { createSessionCache } from '../../services/auth/session-cache';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import type { MeasurementsList, Reading, ReadingType } from '../../services/measurements/measurements-types';
import { AddReadingScreen } from '../measurements/AddReading';
import { MeasurementsScreen } from '../measurements/Measurements';
import { UnitsScreen } from '../measurements/Units';
import { ReadingEventsStore } from '../measurements/readingEvents';
import { PREVIEW_NOW, READINGS, UNITS_NONE, fakeMeasurementsApi } from './measurementsFixtures';

const noop = () => {};
const now = () => PREVIEW_NOW;
const nav = { addReading: noop, editReading: noop, openRecord: noop };

interface LiveOpts {
  readings?: readonly Reading[];
  units?: 'none';
  fail?: boolean;
  never?: boolean;
  offline?: boolean;
}

function Shell({ offline, children }: { offline?: boolean; children: React.ReactNode }) {
  return <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>{children}</ConnectivityContext.Provider>;
}

function Live({ type, readings, units, fail, never, offline }: LiveOpts & { type?: ReadingType }) {
  const [cache] = useState(() => createSessionCache<MeasurementsList>());
  const [events] = useState(() => new ReadingEventsStore());
  const [api] = useState(() => fakeMeasurementsApi(readings ?? READINGS, { units: units === 'none' ? UNITS_NONE : undefined, fail, never, now: PREVIEW_NOW }));
  return (
    <Shell offline={offline}>
      <MeasurementsScreen onBack={noop} api={api} nav={nav} cache={cache} events={events} initialType={type} now={now} />
    </Shell>
  );
}

function Add({ type, edit, units, fail }: { type?: ReadingType; edit?: string; units?: 'none'; fail?: boolean }) {
  const [events] = useState(() => new ReadingEventsStore());
  const [api] = useState(() => fakeMeasurementsApi(READINGS, { units: units === 'none' ? UNITS_NONE : undefined, fail, now: PREVIEW_NOW }));
  return (
    <Shell>
      <AddReadingScreen onClose={noop} onOpenUnits={noop} api={api} initialType={type ?? null} editId={edit} now={now} events={events} />
    </Shell>
  );
}

function UnitsLive({ units, fail }: { units?: 'none'; fail?: boolean }) {
  const [api] = useState(() => fakeMeasurementsApi(READINGS, { units: units === 'none' ? UNITS_NONE : undefined, fail, now: PREVIEW_NOW }));
  return (
    <Shell>
      <UnitsScreen onBack={noop} api={api} />
    </Shell>
  );
}

const only = (type: ReadingType) => READINGS.filter((r) => r.type === type);
const MANY: Reading[] = Array.from({ length: 12 }, (_, i) => ({
  ...only('WEIGHT')[0]!,
  id: `many-${i}`,
  value: String(70 + (i % 4) / 2),
  chart: { value: 70 + (i % 4) / 2, diastolic: null },
  takenAt: new Date(PREVIEW_NOW.getTime() - i * 9 * 86_400_000).toISOString(),
}));

export const MEASUREMENTS_STATES: Record<string, () => React.ReactElement> = {
  'h1-list': () => <Live />,
  'h1-empty': () => <Live readings={[]} />,
  'h1-loading': () => <Live never />,
  'h1-failed': () => <Live fail />,
  'h1-offline': () => <Live offline fail />,
  'h2-bp': () => <Live type="BLOOD_PRESSURE" />,
  'h2-sugar': () => <Live type="BLOOD_SUGAR" />,
  'h2-weight': () => <Live type="WEIGHT" />,
  'h2-weight-many': () => <Live type="WEIGHT" readings={MANY} />,
  'h2-one': () => <Live type="PULSE" readings={[only('PULSE')[0]!]} />,
  'h2-none': () => <Live type="WEIGHT" readings={[]} />,
  'h2-other': () => <Live type="OTHER" />,
  'h2-failed': () => <Live type="WEIGHT" fail />,
  'h3-empty': () => <Add />,
  'h3-bp': () => <Add type="BLOOD_PRESSURE" />,
  'h3-sugar': () => <Add type="BLOOD_SUGAR" />,
  'h3-weight': () => <Add type="WEIGHT" />,
  'h3-first-time': () => <Add type="BLOOD_SUGAR" units="none" />,
  'h3-edit': () => <Add edit="wt-1" />,
  'h3-failed': () => <Add type="WEIGHT" fail />,
  'h4-set': () => <UnitsLive />,
  'h4-none': () => <UnitsLive units="none" />,
  'h4-failed': () => <UnitsLive fail />,
};
export const MEASUREMENTS_STATE_NAMES = Object.keys(MEASUREMENTS_STATES);

export function MeasurementsPreview({ state, theme }: { state: string; theme: ThemeName }) {
  const render = MEASUREMENTS_STATES[state] ?? MEASUREMENTS_STATES['h1-list']!;
  return <ThemeProvider scheme={theme}>{render()}</ThemeProvider>;
}
