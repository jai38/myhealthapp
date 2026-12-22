// HM-01 H1 and H2 with their data (Plan v2 Phase 9 T9): readings by type, then one type with its chart and
// history, the reading's details, Edit, Delete with Undo, and Fix a wrong unit. Add Reading is its own
// screen (AddReading.tsx); it is opened here and Today's Quick Action opens it too.
//
// Rules: nothing is created without the person's Save (rule 10); a value is shown exactly as stored and
// never converted (D9); a DELETE waits until the Undo toast ends; no value is logged (rule 8); the
// person's id is never sent (rule 3). Lists are kept in memory for one signed-in person only, so offline
// shows what was loaded and a change of person shows nothing of the last one.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { createSessionCache, type SessionCache } from '../../services/auth/session-cache';
import { useConnectivity } from '../../services/network/useConnectivity';
import { measurementsApi, refusalOf, type MeasurementsApi } from '../../services/measurements/measurements-service';
import type { History, MeasurementsList, Range, Reading, ReadingType } from '../../services/measurements/measurements-types';
import { MeasurementTypeView, MeasurementsListView } from './MeasurementsViews';
import { DeleteDialog, FixUnitSheet } from './MeasurementsParts';
import { ReadingToastHost, useReadingEvents } from './ReadingToastHost';
import { readingEvents, type ReadingEventsStore } from './readingEvents';
import { checkLines, draftFromReading, isReadingType } from './measurementsModel';
import { LabSection, useLabNav, warmLabList } from './Lab';
import { t } from '../../design/strings';

const listCache = createSessionCache<MeasurementsList>();
const LIST_KEY = 'list';
const PAGE = 100;

export interface MeasurementsNav {
  addReading: (type?: ReadingType) => void;
  editReading: (id: string) => void;
  openRecord: (recordId: string) => void;
}

export function useMeasurementsNav(): MeasurementsNav {
  const router = useRouter();
  return {
    addReading: (type) => router.push(type ? { pathname: '/measurements/add', params: { type } } : '/measurements/add'),
    editReading: (id) => router.push({ pathname: '/measurements/add', params: { edit: id } }),
    openRecord: (id) => router.push({ pathname: '/records/[id]', params: { id } }),
  };
}

type Work = 'idle' | 'saving' | 'failed';

export interface MeasurementsScreenProps {
  onBack: () => void;
  api?: MeasurementsApi;
  nav?: MeasurementsNav;
  /** Opens one type's history directly (Health Details' weight row). Back then leaves the screen. */
  initialType?: ReadingType;
  now?: () => Date;
  cache?: SessionCache<MeasurementsList>;
  events?: ReadingEventsStore;
  /** The Lab results group (Lab.tsx), shown under the readings on H1. */
  labSection?: React.ReactNode;
}

export function MeasurementsScreen({
  onBack,
  api = measurementsApi,
  nav,
  initialType,
  now = () => new Date(),
  cache = listCache,
  events = readingEvents,
  labSection,
}: MeasurementsScreenProps) {
  const offline = useConnectivity().status === 'offline';
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const ev = useReadingEvents(events);

  const [type, setType] = useState<ReadingType | null>(initialType ?? null);
  const direct = initialType !== undefined;

  // ---- H1
  const [list, setList] = useState<MeasurementsList | null>(() => cache.get(LIST_KEY) ?? null);
  const [listFailed, setListFailed] = useState(false);
  const loadList = useCallback(async () => {
    setListFailed(false);
    try {
      const next = await api.list();
      cache.set(LIST_KEY, next);
      if (live.current) setList(next);
    } catch {
      if (live.current) setListFailed(true);
    }
  }, [api, cache]);

  // ---- H2
  const [range, setRange] = useState<Range>('3M');
  const [context, setContext] = useState<string | null>(null);
  const [chart, setChart] = useState<History | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [typeFailed, setTypeFailed] = useState(false);
  const [moreLoading, setMoreLoading] = useState(false);
  const seq = useRef(0);
  const loadType = useCallback(async () => {
    if (type === null) return;
    const mine = ++seq.current;
    setTypeFailed(false);
    const ctx = type === 'BLOOD_SUGAR' ? context : null;
    try {
      const [all, ranged] = await Promise.all([
        api.history({ type, range: 'ALL', context: ctx, limit: PAGE }),
        type === 'OTHER' ? Promise.resolve(null) : api.history({ type, range, context: ctx, limit: 500 }),
      ]);
      if (!live.current || mine !== seq.current) return;
      setHistory(all);
      setChart(ranged ?? all);
    } catch {
      if (live.current && mine === seq.current) setTypeFailed(true);
    }
  }, [api, type, range, context]);

  useEffect(() => {
    void loadList();
  }, [loadList]);
  useEffect(() => {
    if (type === null) return;
    setHistory(null);
    setChart(null);
    void loadType();
  }, [loadType, type]);

  // Reload when the person comes back from Add Reading, and when a reading was added, undone or deleted.
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focused.current) {
        void loadList();
        void loadType();
      }
      focused.current = true;
    }, [loadList, loadType]),
  );
  const lastVersion = useRef(ev.version);
  useEffect(() => {
    if (lastVersion.current === ev.version) return;
    lastVersion.current = ev.version;
    void loadList();
    void loadType();
  }, [ev.version, loadList, loadType]);

  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current && !offline) {
      void loadList();
      void loadType();
    }
    wasOffline.current = offline;
  }, [offline, loadList, loadType]);

  const loadMore = async () => {
    if (type === null || !history?.nextCursor) return;
    setMoreLoading(true);
    try {
      const next = await api.history({ type, range: 'ALL', context: type === 'BLOOD_SUGAR' ? context : null, limit: PAGE, cursor: history.nextCursor });
      if (live.current) setHistory((h) => (h ? { ...next, readings: [...h.readings, ...next.readings] } : next));
    } catch {
      if (live.current) setTypeFailed(true);
    } finally {
      if (live.current) setMoreLoading(false);
    }
  };

  // ---- A reading's details, delete, and the unit fix
  const [selected, setSelected] = useState<Reading | null>(null);
  const [deleting, setDeleting] = useState<Reading | null>(null);
  const [fixing, setFixing] = useState<Reading | null>(null);
  const [fixWork, setFixWork] = useState<Work>('idle');
  const [fixCheck, setFixCheck] = useState<{ unit: string; lines: string[]; useFromNowOn: boolean } | null>(null);

  const fixUnit = async (r: Reading, unit: string, useUnitFromNowOn: boolean, saveAnyway = false) => {
    setFixWork('saving');
    setFixCheck(null);
    try {
      await api.update(r.id, { unit, ...(useUnitFromNowOn ? { useUnitFromNowOn: true } : {}), ...(saveAnyway ? { saveAnyway: true } : {}) });
      if (!live.current) return;
      setFixing(null);
      setSelected(null);
      setFixWork('idle');
      void loadList();
      void loadType();
    } catch (e) {
      if (!live.current) return;
      const refusal = refusalOf(e);
      if (refusal.kind === 'check') {
        setFixCheck({ unit, lines: checkLines(refusal.flags, draftFromReading(r), unit), useFromNowOn: useUnitFromNowOn });
        setFixWork('idle');
      } else setFixWork('failed');
    }
  };

  // ---- Screens
  if (type === null) {
    return (
      <>
        <MeasurementsListView
          list={list}
          failed={listFailed}
          offline={offline}
          now={now()}
          onRetry={() => void loadList()}
          onBack={onBack}
          onAdd={() => nav?.addReading()}
          onOpenType={(next) => {
            setRange('3M');
            setContext(null);
            setType(next);
          }}
          labSection={labSection}
        />
        <ReadingToastHost store={events} />
      </>
    );
  }

  const leaveType = () => {
    if (direct) onBack();
    else {
      setType(null);
      setHistory(null);
      setChart(null);
    }
  };
  const firstOfType = (r: Reading | null) => r !== null && (history?.count ?? 0) === 1 && history?.readings.length === 1;
  const overlays = (
    <>
      <DeleteDialog
        visible={deleting !== null}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          events.startDelete(deleting.id, t('hm.add.deleted'));
          setDeleting(null);
          setSelected(null);
        }}
      />
      <FixUnitSheet
        key={fixing?.id ?? 'none'}
        reading={fixing}
        isFirstOfType={firstOfType(fixing)}
        work={fixWork}
        onClose={() => {
          setFixing(null);
          setFixCheck(null);
          setFixWork('idle');
        }}
        onSave={(unit, useFromNow) => fixing && void fixUnit(fixing, unit, useFromNow)}
        check={fixCheck}
        onSaveAnyway={() => fixing && fixCheck && void fixUnit(fixing, fixCheck.unit, fixCheck.useFromNowOn, true)}
      />
      <ReadingToastHost store={events} />
    </>
  );

  return (
    <MeasurementTypeView
      type={type}
      chart={chart}
      history={history}
      failed={typeFailed}
      offline={offline}
      now={now()}
      units={list?.units ?? null}
      range={range}
      onRange={setRange}
      context={context}
      onContext={setContext}
      hiddenIds={ev.hiddenIds}
      deleteFailed={ev.failed}
      onDismissDeleteFailed={() => events.clearFailure()}
      moreLoading={moreLoading}
      onMore={() => void loadMore()}
      onRetry={() => void loadType()}
      onBack={leaveType}
      onAdd={() => nav?.addReading(type)}
      onOpenReading={setSelected}
      sheet={{
        reading: selected,
        now: now(),
        onClose: () => setSelected(null),
        onEdit: (r) => {
          setSelected(null);
          nav?.editReading(r.id);
        },
        onDelete: (r) => setDeleting(r),
        onFixUnit: (r) => {
          setFixWork('idle');
          setFixing(r);
        },
        onOpenSource: (r) => {
          setSelected(null);
          if (r.sourceRecordId) nav?.openRecord(r.sourceRecordId);
        },
      }}
      overlays={overlays}
    />
  );
}

/** The route's screen: `type` opens that type's history. */
export default function MeasurementsRouteScreen({ onBack }: { onBack: () => void }) {
  const nav = useMeasurementsNav();
  const labNav = useLabNav();
  const params = useLocalSearchParams<{ type?: string }>();
  const initial = isReadingType(params.type) ? params.type : undefined;
  // Both lists are asked for together (the Lab group mounts only after the readings arrive).
  useEffect(() => {
    if (initial === undefined) warmLabList();
  }, [initial]);
  return <MeasurementsScreen onBack={onBack} nav={nav} initialType={initial} labSection={<LabSection nav={labNav} />} />;
}
