// HM-01 lab results with their data (Plan v2 Phase 9 T10): the group on H1 and the lab test screen. Reads
// `GET /measurements/lab`, which lists only checked result items (D10); this never adds an unchecked one and
// never edits a result. "Same test as…" and "Separate Tests" are the person's own links. The list is kept in
// memory for one signed-in person (D18), so offline shows what was loaded. No value, unit, name or date is
// logged (rule 8); the person's id is never sent (rule 3).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { createSessionCache, type SessionCache } from '../../services/auth/session-cache';
import { useConnectivity } from '../../services/network/useConnectivity';
import { labApi, labRefusalOf, type LabApi } from '../../services/measurements/lab-service';
import type { LabList } from '../../services/measurements/lab-types';
import { LabSectionView, LabTestView, type LabTestViewProps } from './LabViews';

const labCache = createSessionCache<LabList>();
const KEY = 'lab';

/**
 * Asks for the lab list as the Measurements screen opens. The Lab group is drawn only once the readings list has
 * arrived, so without this its request started after that one finished: two waits in a row for one screen.
 * The group's own load then shares this answer (shared-read.ts).
 */
export function warmLabList(api: LabApi = labApi, cache: SessionCache<LabList> = labCache): void {
  void api
    .list()
    .then((list) => cache.set(KEY, list))
    .catch(() => undefined);
}

export interface LabNav {
  openLabTest: (groupKey: string) => void;
  openRecord: (recordId: string) => void;
  addRecord: () => void;
}

export function useLabNav(): LabNav {
  const router = useRouter();
  return {
    openLabTest: (key) => router.push({ pathname: '/measurements/lab', params: { key } }),
    openRecord: (id) => router.push({ pathname: '/records/[id]', params: { id } }),
    addRecord: () => router.push('/add-record'),
  };
}

/** One lab list for a screen: loads, keeps the last good one, reloads when the person comes back. */
function useLabList(api: LabApi, cache: SessionCache<LabList>) {
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const [list, setListState] = useState<LabList | null>(() => cache.get(KEY) ?? null);
  const [failed, setFailed] = useState(false);
  const setList = useCallback(
    (next: LabList) => {
      cache.set(KEY, next);
      if (live.current) setListState(next);
    },
    [cache],
  );
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setList(await api.list());
    } catch {
      if (live.current) setFailed(true);
    }
  }, [api, setList]);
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
  const offline = useConnectivity().status === 'offline';
  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current && !offline) void load();
    wasOffline.current = offline;
  }, [offline, load]);
  return { list, failed, load, setList, offline, live };
}

export interface LabSectionProps {
  nav: LabNav;
  api?: LabApi;
  now?: () => Date;
  cache?: SessionCache<LabList>;
}

/** The Lab results group on H1 (the `labSection` slot of the Measurements list). */
export function LabSection({ nav, api = labApi, now = () => new Date(), cache = labCache }: LabSectionProps) {
  const { list, failed, load } = useLabList(api, cache);
  const [hiddenShown, setHiddenShown] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  return (
    <LabSectionView
      list={list}
      failed={failed}
      now={now()}
      onRetry={() => void load()}
      onOpenTest={nav.openLabTest}
      onAddRecord={nav.addRecord}
      hiddenShown={hiddenShown}
      onToggleHidden={() => setHiddenShown((v) => !v)}
      expanded={expanded}
      onToggleExpanded={() => setExpanded((v) => !v)}
      query={query}
      onQuery={setQuery}
      openPanels={open}
      onTogglePanel={toggle}
    />
  );
}

export interface LabTestScreenProps {
  groupKey: string;
  onBack: () => void;
  nav: Pick<LabNav, 'openRecord'>;
  api?: LabApi;
  now?: () => Date;
  cache?: SessionCache<LabList>;
}

/** One test: its results by date, each with its own printed name, lab, range and flag. */
export function LabTestScreen({ groupKey, onBack, nav, api = labApi, now = () => new Date(), cache = labCache }: LabTestScreenProps) {
  const { list, failed, load, setList, offline, live } = useLabList(api, cache);
  const [work, setWork] = useState<LabTestViewProps['work']>('idle');
  const [notice, setNotice] = useState<LabTestViewProps['notice']>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);

  const join = async () => {
    if (!chosen || work === 'working') return;
    setWork('working');
    setNotice(null);
    try {
      // The picked test joins into this one, so this screen's key stays the test on screen.
      const next = await api.join(chosen, groupKey);
      if (!live.current) return;
      setList(next);
      setJoinOpen(false);
      setChosen(null);
      setNotice('joined');
    } catch {
      if (live.current) setNotice('joinFailed');
    } finally {
      if (live.current) setWork('idle');
    }
  };

  const separate = async () => {
    if (work === 'working') return;
    setWork('working');
    setNotice(null);
    try {
      const next = await api.separate(groupKey);
      if (!live.current) return;
      setList(next);
      setNotice('separated');
    } catch (e) {
      if (!live.current) return;
      // Nothing was joined any more (409): reload so the screen shows what is true.
      if (labRefusalOf(e) === 'notJoined') void load();
      else setNotice('separateFailed');
    } finally {
      if (live.current) setWork('idle');
    }
  };

  return (
    <LabTestView
      list={list}
      groupKey={groupKey}
      failed={failed}
      offline={offline && list !== null}
      now={now()}
      onRetry={() => void load()}
      onBack={onBack}
      onOpenRecord={nav.openRecord}
      onAskJoin={() => {
        setChosen(null);
        setJoinOpen(true);
      }}
      onSeparate={() => void separate()}
      work={work}
      notice={notice}
      join={{ open: joinOpen, chosen, onChoose: setChosen, onConfirm: () => void join(), onClose: () => setJoinOpen(false) }}
    />
  );
}

/** The route's screen: `key` is the test's group key. */
export default function LabTestRouteScreen({ onBack }: { onBack: () => void }) {
  const nav = useLabNav();
  const params = useLocalSearchParams<{ key?: string }>();
  const key = typeof params.key === 'string' ? params.key : '';
  return <LabTestScreen groupKey={key} onBack={onBack} nav={nav} />;
}
