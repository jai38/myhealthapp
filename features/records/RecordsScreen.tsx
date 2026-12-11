// The Records tab (Plan v2 Phase 9, D20). While Documents is the only section that works, the tab
// opens Documents (R-DOC-01, All) directly. Once a second section exists it opens R-00 Records home
// with one row per section. Tapping the Records tab again returns to the top of whichever it is.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTheme } from '../../design/theme';
import { createSessionCache } from '../../services/auth/session-cache';
import { useConnectivity } from '../../services/network/useConnectivity';
import { recordsSummaryApi, type RecordsSummary, type RecordsSummaryApi } from '../../services/records/records-summary';
import { DocumentsScreen } from '../recordsLibrary/RecordsContainers';
import { useRecordsNav } from '../recordsLibrary/useRecordsNav';
import { onTabReselect } from '../shell/tabReselect';
import { RecordsHome } from './RecordsHome';
import { RECORDS_SECTIONS, showsRecordsHome, type RecordsSection } from './sections';

// In memory, for one signed-in person; emptied on sign-out or a change of user. Nothing on disk (D18).
const summaryCache = createSessionCache<RecordsSummary>();
const CACHE_KEY = 'summary';

export interface RecordsScreenProps {
  sections?: readonly RecordsSection[];
  api?: RecordsSummaryApi;
}

export default function RecordsScreen({ sections = RECORDS_SECTIONS, api = recordsSummaryApi }: RecordsScreenProps) {
  const { color: c } = useTheme();
  const nav = useRecordsNav();
  const [topKey, setTopKey] = useState(0);
  useEffect(() => onTabReselect('records', () => setTopKey((k) => k + 1)), []);

  return (
    <View style={[styles.root, { backgroundColor: c.bg.screen }]}>
      {showsRecordsHome(sections) ? (
        <RecordsHomeScreen sections={sections} api={api} scrollToTopKey={topKey} />
      ) : (
        <DocumentsScreen nav={{ openRecord: nav.openRecord, addRecord: nav.addRecord, openReview: nav.openReview }} resetKey={topKey} />
      )}
    </View>
  );
}

/** R-00 with its data: loads the summary, keeps the last good one for offline, refreshes on focus. */
export function RecordsHomeScreen({ sections, api, scrollToTopKey }: { sections: readonly RecordsSection[]; api: RecordsSummaryApi; scrollToTopKey?: number }) {
  const nav = useRecordsNav();
  const offline = useConnectivity().status === 'offline';
  const [summary, setSummary] = useState<RecordsSummary | null>(() => summaryCache.get(CACHE_KEY) ?? null);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setFailed(false);
    try {
      const next = await api.getSummary();
      if (mine !== seq.current) return;
      summaryCache.set(CACHE_KEY, next);
      setSummary(next);
    } catch {
      // Keep what was last shown (from this phone); only an empty screen shows the failure.
      if (mine === seq.current) setFailed(true);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focused.current) void load();
      focused.current = true;
    }, [load]),
  );
  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current && !offline) void load();
    wasOffline.current = offline;
  }, [offline, load]);

  return <RecordsHome summary={summary} failed={failed} offline={offline} nav={nav} sections={sections} onRetry={() => void load()} scrollToTopKey={scrollToTopKey} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
