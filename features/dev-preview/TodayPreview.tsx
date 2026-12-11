// DEV ONLY. The real Today screen (S06, S07) over the in-memory medicines API, with synthetic data
// and a fixed clock of 10:30 on 6 November 2026 (Asia/Kolkata).
import React, { useMemo } from 'react';
import HomeScreen from '../today/HomeScreen';
import { FAKE_NOW_ISO } from './medicinesFake';
import { todayFake } from './todayFixtures';

const NOW = Date.parse(FAKE_NOW_ISO);
const now = () => NOW;

export function TodayStatePreview({ state }: { state: string }) {
  const f = useMemo(() => todayFake(state), [state]);
  return <HomeScreen api={f.api} now={now} />;
}
