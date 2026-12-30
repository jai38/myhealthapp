// M01 container: loads the tab from GET /courses, keeps the filter, tab and search, and sends each
// row and Add choice to its route. Writes nothing. Nothing here logs medicine names (rule 8).
import { onTabReselect } from '../shell/tabReselect';
import { profilePauses } from '../../services/account/pauses';
import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { UndoToast } from '../../design/components/Actions/UndoToast';
import { Toast } from '../../design/components/Feedback/Toast';
import { t } from '../../design/strings';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import type { Course, CourseList, CourseTab, KindFilter } from '../../services/medicines/medicine-types';
import { authService } from '../../services/auth/auth-service';
import type { AccountPause } from '../../services/auth/phone-auth-client';
import { courseListCache } from '../../services/medicines/course-list-cache';
import { useConnectivity } from '../../services/network/useConnectivity';
import { deviceTimeZone } from './medicineFormat';
import { todayFor } from './medicineModel';
import { MedicationsView, type AddChoice } from './MedicationsView';
import { medicineNotice, type MedicineNoticeStore } from './medicineNotice';
import { pauseLines } from '../account/closeAccountModel';
import { systemNow } from '../../services/time/system-now';

export interface MedicinesNav {
  openCourse: (id: string) => void;
  schedule: () => void;
  record: (fromId?: string) => void;
  scan: () => void;
}

export function useMedicinesNav(): MedicinesNav {
  const router = useRouter();
  return {
    openCourse: (id) => router.push({ pathname: '/medicine/[id]', params: { id } }),
    schedule: () => router.push('/medicine/schedule'),
    record: (fromId) => (fromId ? router.push({ pathname: '/medicine/record', params: { from: fromId } }) : router.push('/medicine/record')),
    scan: () => router.push('/add-record'),
  };
}

// What the last successful load showed, per tab and filter: the "saved on this phone" list while
// offline. Kept in memory for this app run only, and only for the signed-in person (session-cache.ts).
const lastLists = courseListCache;

export function clearMedicineListCache(): void {
  lastLists.clear();
}

function useNotice(store: MedicineNoticeStore) {
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}

export function MedicationsContainer({
  nav,
  api = medicinesApi,
  notices = medicineNotice,
  now = systemNow,
  initialTab = 'scheduled',
  pausesApi = () => profilePauses(),
}: {
  nav: MedicinesNav;
  api?: Pick<MedicinesApi, 'listCourses' | 'deleteCourse'>;
  notices?: MedicineNoticeStore;
  now?: () => number;
  initialTab?: CourseTab;
  /** GET /account/pauses: the closed pauses, for the "Account paused" line (D5). Display only, never a dose. */
  pausesApi?: () => Promise<AccountPause[]>;
}) {
  const offline = useConnectivity().status === 'offline';
  const timeZone = deviceTimeZone();
  const [tab, setTab] = useState<CourseTab>(initialTab);
  const [kind, setKind] = useState<KindFilter>('all');
  // The list last loaded for this tab (by this screen, or by Today) is drawn at once and refreshed behind it.
  const [list, setList] = useState<CourseList | null>(() => lastLists.get(initialTab, 'all'));
  const [counts, setCounts] = useState<CourseList['counts'] | null>(() => lastLists.get(initialTab, 'all')?.counts ?? null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState<string | null>(null);
  const [earlierExpanded, setEarlierExpanded] = useState(false);
  const [notStartedExpanded, setNotStartedExpanded] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [nowMs, setNowMs] = useState(now);
  const [pauses, setPauses] = useState<AccountPause[]>([]);
  // NAV-10: tapping Medications while on it returns to its first view: the Scheduled list, all kinds, no search.
  useEffect(
    () =>
      onTabReselect('medicines', () => {
        setTab('scheduled');
        setKind('all');
        setSearch(null);
        setAddOpen(false);
      }),
    [],
  );
  const seq = useRef(0);
  const notice = useNotice(notices);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setFailed(false);
    setNowMs(now());
    try {
      const res = await api.listCourses(tab, kind);
      if (mine !== seq.current) return;
      lastLists.set(tab, kind, res);
      setList(res);
      setCounts(res.counts);
      // The last paused medicine was resumed or stopped while on Paused: back to Scheduled.
      if (tab === 'paused' && res.counts.paused === 0) setTab('scheduled');
    } catch {
      if (mine !== seq.current) return;
      const saved = lastLists.get(tab, kind);
      if (saved) {
        setList(saved);
        setCounts(saved.counts);
      }
      setFailed(true);
    }
  }, [api, tab, kind, now]);

  useEffect(() => {
    setList(lastLists.get(tab, kind));
    void load();
    // `load` changes with the tab and the kind, which is when this runs.
  }, [load]);

  // The spans the account was paused (D5). A failed read shows no line: it never invents one.
  useEffect(() => {
    let alive = true;
    pausesApi()
      .then((rows) => alive && setPauses(rows))
      .catch(() => {});
    return () => {
      alive = false;
    };
    // Once per opening of the tab; the spans only change when the person comes back from a pause.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Another person signed in, or the session ended: the last person's list must not stay on screen.
  const userRef = useRef<string | null>(authService.getSession()?.userId ?? null);
  useEffect(
    () =>
      authService.subscribe((session) => {
        const id = session?.userId ?? null;
        if (id === userRef.current) return;
        userRef.current = id;
        seq.current++;
        setList(null);
        setCounts(null);
        setFailed(false);
        if (id !== null) void load();
      }),
    [load],
  );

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

  // A change made elsewhere (M02, M03, M04) leaves a notice; the list is stale then.
  const lastNotice = useRef(notice);
  useEffect(() => {
    if (notice && notice !== lastNotice.current) void load();
    lastNotice.current = notice;
  }, [notice, load]);

  const choose = (choice: AddChoice) => {
    setAddOpen(false);
    if (choice === 'scan') nav.scan();
    else if (choice === 'schedule') nav.schedule();
    else nav.record();
  };

  const showing = offline && !list ? lastLists.get(tab, kind) : list;

  return (
    <>
      <MedicationsView
        tab={tab}
        onTab={(next) => {
          setTab(next);
          setSearch(null);
        }}
        kind={kind}
        onKind={setKind}
        counts={counts ?? showing?.counts ?? null}
        courses={showing ? showing.courses : null}
        failed={failed}
        offline={offline}
        today={todayFor(nowMs, timeZone)}
        pauseLines={pauseLines(pauses, nowMs)}
        timeZone={timeZone}
        search={search}
        onOpenSearch={() => setSearch('')}
        onSearchChange={setSearch}
        onCloseSearch={() => setSearch(null)}
        earlierExpanded={earlierExpanded}
        onToggleEarlier={() => setEarlierExpanded((v) => !v)}
        notStartedExpanded={notStartedExpanded}
        onToggleNotStarted={() => setNotStartedExpanded((v) => !v)}
        onOpenCourse={(c: Course) => nav.openCourse(c.id)}
        onTookThis={(c: Course) => nav.record(c.id)}
        onRetry={() => void load()}
        addOpen={addOpen}
        onOpenAdd={() => setAddOpen(true)}
        onCloseAdd={() => setAddOpen(false)}
        onChoose={choose}
      />
      {notice?.undoCourseId ? (
        <UndoToast
          testID="med-notice"
          visible
          message={notice.message}
          onUndo={() => {
            const id = notice.undoCourseId as string;
            notices.set(null);
            void api
              .deleteCourse(id)
              .then(() => load())
              .catch(() => notices.set({ message: t('med.m04.undoFailed') }));
          }}
          onDismiss={() => notices.set(null)}
        />
      ) : notice ? (
        <Toast testID="med-notice" visible message={notice.message} onHide={() => notices.set(null)} />
      ) : null}
    </>
  );
}

// The tab route.
export default function MedicationsScreen() {
  const nav = useMedicinesNav();
  return <MedicationsContainer nav={nav} />;
}
