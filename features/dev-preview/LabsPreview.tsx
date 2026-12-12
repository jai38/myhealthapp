// DEV ONLY. Every state of HM-01 lab results and R-DOC-02 "Add to Health Measurements" (Plan v2 Phase 9 T10), from
// synthetic data (Asha Test) with no backend and no session. Each state runs the real screen over a fake API.
// /dev/preview/labs?state=…&theme=dark
import React, { useState } from 'react';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { createSessionCache } from '../../services/auth/session-cache';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import type { LabList } from '../../services/measurements/lab-types';
import { LabSection, LabTestScreen } from '../measurements/Lab';
import { RecordVitals, type VitalItem } from '../recordsLibrary/RecordVitals';
import { LAB_BASE, TIMELINE_NOW, fakeFromRecordApi, fakeLabApi, type FakeLabOptions } from './timelineFixtures';

const noop = () => {};
const nav = { openLabTest: noop, openRecord: noop, addRecord: noop };

function Shell({ offline, children }: { offline?: boolean; children: React.ReactNode }) {
  return <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>{children}</ConnectivityContext.Provider>;
}

function Section(opts: FakeLabOptions & { offline?: boolean }) {
  const [api] = useState(() => fakeLabApi(opts));
  const [cache] = useState(() => createSessionCache<LabList>());
  return (
    <Shell offline={opts.offline}>
      <LabSection nav={nav} api={api} now={() => TIMELINE_NOW} cache={cache} />
    </Shell>
  );
}

function Test({ groupKey, ...opts }: FakeLabOptions & { groupKey: string }) {
  const [api] = useState(() => fakeLabApi(opts));
  const [cache] = useState(() => createSessionCache<LabList>());
  return (
    <Shell>
      <LabTestScreen groupKey={groupKey} onBack={noop} nav={nav} api={api} now={() => TIMELINE_NOW} cache={cache} />
    </Shell>
  );
}

export const VITALS: VitalItem[] = [
  { itemId: 'v-bp', name: 'BP', value: '128/82', unit: 'mmHg', text: 'BP 128/82 mmHg' },
  { itemId: 'v-spo2', name: 'SpO2', value: '98', unit: '%', text: 'SpO2 98 %' },
];

export const LABS_STATES: Record<string, () => React.ReactElement> = {
  'lab-list': () => <Section />,
  'lab-empty': () => <Section results={[]} />,
  'lab-loading': () => <Section never />,
  'lab-failed': () => <Section fail />,
  'lab-few': () => <Section results={LAB_BASE.slice(0, 3)} />,
  'lab-test-hba1c': () => <Test groupKey="hba1c" />,
  'lab-test-joined': () => <Test groupKey="hba1c" />,
  'lab-test-lipid': () => <Test groupKey="ldl cholesterol" />,
  'lab-test-gone': () => <Test groupKey="not-a-test" />,
  'lab-test-failed': () => <Test groupKey="hba1c" fail />,
  'vitals-list': () => (
    <Shell>
      <RecordVitals vitals={VITALS} api={fakeFromRecordApi()} now={() => TIMELINE_NOW} />
    </Shell>
  ),
};
export const LABS_STATE_NAMES = Object.keys(LABS_STATES);

export function LabsPreview({ state, theme }: { state: string; theme: ThemeName }) {
  const render = LABS_STATES[state] ?? LABS_STATES['lab-list']!;
  return <ThemeProvider scheme={theme}>{render()}</ThemeProvider>;
}
