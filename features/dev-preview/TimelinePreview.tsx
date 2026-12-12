// DEV ONLY. Every state of R-TL-01 Screen A (Plan v2 Phase 9 T10), from synthetic data (Asha Test) with no backend
// and no session. Each state runs the real screen over a fake API, so filters, the notice line, the preview card,
// the day view and Jump to year all work in the preview.
// /dev/preview/timeline?state=…&theme=dark
import React, { useState } from 'react';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { createSessionCache } from '../../services/auth/session-cache';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { TimelineScreen, type TimelineScreenProps } from '../timeline/Timeline';
import { fakeConditionsApi } from './conditionsFixtures';
import { ENTRIES, FIFTEEN_YEARS, TIMELINE_NOW, fakeTimelineApi, type FakeTimelineOptions } from './timelineFixtures';

const noop = () => {};
const nav = { openRecord: noop, openReview: noop, openMedicine: noop, openCondition: noop, openReaction: noop, openSuggestions: noop, addRecord: noop };

function Live({ offline, initial, props, ...opts }: FakeTimelineOptions & { offline?: boolean; initial?: Partial<TimelineScreenProps>; props?: Partial<TimelineScreenProps> }) {
  const [api] = useState(() => fakeTimelineApi(opts));
  const [conditions] = useState(() => fakeConditionsApi());
  const [cache] = useState(() => createSessionCache<never>());
  return (
    <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>
      <TimelineScreen onBack={noop} nav={nav} api={api} conditions={conditions} debounceMs={0} cache={cache as never} now={() => TIMELINE_NOW} {...initial} {...props} />
    </ConnectivityContext.Provider>
  );
}

export const TIMELINE_STATES: Record<string, () => React.ReactElement> = {
  'tla-list': () => <Live />,
  'tla-empty': () => <Live entries={[]} />,
  'tla-loading': () => <Live never />,
  'tla-failed': () => <Live fail />,
  'tla-offline': () => <Live offline />,
  'tla-only-unknown': () => <Live entries={ENTRIES.filter((e) => e.date === null)} />,
  'tla-fifteen-years': () => <Live entries={FIFTEEN_YEARS} pageSize={50} />,
  'tla-jump': () => <Live entries={FIFTEEN_YEARS} initial={{ initialOpen: { jump: true } }} />,
  'tla-condition': () => <Live initial={{ initialConditionId: 'asthma' }} />,
  // T12: search, the Condition filter and the combined line.
  'tlc-search-results': () => <Live initial={{ initialFilters: { q: 'apollo' } }} />,
  'tlc-search-empty': () => <Live initial={{ initialFilters: { q: 'zzz' } }} />,
  'tlc-condition-card': () => <Live cards={{ 'con-3': { name: 'Asthma', certainty: 'CONFIRMED', includesNotChecked: 2, moreRecordsMention: 2, counts: { visits: 6, hospitalStays: 2, medicines: 4, tests: 3, vaccinations: 1, prescriptions: 2, otherDocuments: 1 } } }} initial={{ initialConditionId: 'con-3' }} />,
  'tlc-condition-private': () => <Live cards={{ 'con-4': { name: 'Migraine', isPrivate: true, certainty: 'SUSPECTED', since: null, counts: { visits: 1, hospitalStays: 0, medicines: 0, tests: 0, vaccinations: 0, prescriptions: 0, otherDocuments: 0 } } }} initial={{ initialConditionId: 'con-4' }} />,
  'tlc-condition-combined': () => <Live cards={{ 'con-3': { name: 'Asthma' } }} initial={{ initialConditionId: 'con-3', initialFilters: { types: ['VISITS'], q: 'dr' } }} />,
  'tlc-picker': () => <Live initial={{ initialOpen: { picker: true } }} />,
  'tlb-preview-checked': () => <Live initial={{ initialOpen: { preview: 'r_visit-dec' } }} />,
  'tlb-preview-unchecked': () => <Live initial={{ initialOpen: { preview: 'r_unchecked' } }} />,
  'tlb-preview-partial': () => <Live initial={{ initialOpen: { preview: 'r_visit-oct' } }} />,
  'tlb-preview-lab': () => <Live initial={{ initialOpen: { preview: 'r_lab-feb' } }} />,
  'tlb-preview-medicine': () => <Live initial={{ initialOpen: { preview: 'c_pause-a' } }} />,
  'tlb-preview-failed': () => <Live failPreview initial={{ initialOpen: { preview: 'r_visit-dec' } }} />,
  'tlb-day': () => <Live initial={{ initialOpen: { day: '2026-11-18' } }} />,
};
export const TIMELINE_STATE_NAMES = Object.keys(TIMELINE_STATES);

export function TimelinePreview({ state, theme }: { state: string; theme: ThemeName }) {
  const render = TIMELINE_STATES[state] ?? TIMELINE_STATES['tla-list']!;
  return <ThemeProvider scheme={theme}>{render()}</ThemeProvider>;
}
