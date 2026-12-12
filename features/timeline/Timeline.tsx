// R-TL-01 Screen A with its data (Plan v2 Phase 9 T10). Reads `GET /medical-timeline` (a view the server builds
// from checked fields, D4) and its quick-preview route. Nothing is created, changed or deleted here (§5): a tap
// opens the item it came from. The list is kept in memory for one signed-in person (D18), so offline shows what
// was loaded. No title, date or word is logged (rule 8) and the person's id is never sent (rule 3).
// T12 (§2a): search (debounced; the server alone decides what matches, and only checked words, D6), the Condition
// filter with its counts card, and the combined "Showing … · Clear" line. Search results are never kept in the
// session cache: what a person looked for is not stored.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { createSessionCache, type SessionCache } from '../../services/auth/session-cache';
import { useConnectivity } from '../../services/network/useConnectivity';
import { conditionsApi, type ConditionsApi } from '../../services/conditions/conditions-service';
import type { ConditionList } from '../../services/conditions/conditions-types';
import { isNotFound, timelineApi, type TimelineApi } from '../../services/timeline/timeline-service';
import type { Entry, FilterType, Preview, TimelinePage, TimelineQuery } from '../../services/timeline/timeline-types';
import { DayView, PreviewSheet, TimelineView, type Load } from './TimelineViews';
import { ConditionPicker, type PickerLoad } from './ConditionFilter';
import { NO_FILTERS, anyFilter, filterKey, toggleType, yearOf, type Filters } from './timelineModel';

export const PAGE = 50;
export const SEARCH_PAUSE = 350;
const canKeep = (f: Filters): boolean => f.q === '';

export interface TimelineNav {
  openRecord: (id: string) => void;
  /** Check Now: continues verification where it stopped. */
  openReview: (id: string) => void;
  openMedicine: (courseId: string) => void;
  openCondition: (id: string) => void;
  openReaction: (id: string) => void;
  /** "N more records mention it · Review": the condition suggestions (R-CON-01 Screen C). */
  openSuggestions: () => void;
  addRecord: () => void;
}

export function useTimelineNav(): TimelineNav {
  const router = useRouter();
  return {
    openRecord: (id) => router.push({ pathname: '/records/[id]', params: { id } }),
    openReview: (id) => router.push({ pathname: '/review/[id]', params: { id } }),
    openMedicine: (id) => router.push({ pathname: '/medicine/[id]', params: { id } }),
    openCondition: (id) => router.push({ pathname: '/conditions', params: { id } }),
    openReaction: (id) => router.push({ pathname: '/allergies', params: { id } }),
    openSuggestions: () => router.push('/conditions/suggestions'),
    addRecord: () => router.push('/add-record'),
  };
}

interface Loaded {
  page: TimelinePage;
  entries: Entry[];
}
const timelineCache = createSessionCache<Loaded>();

const dedupe = (list: Entry[]): Entry[] => {
  const seen = new Set<string>();
  return list.filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));
};

const queryOf = (f: Filters, cursor?: string | null): TimelineQuery => ({
  types: f.types,
  conditionId: f.conditionId,
  needsChecking: f.needsChecking,
  q: f.q === '' ? undefined : f.q,
  limit: PAGE,
  cursor: cursor ?? null,
});

export interface TimelineScreenProps {
  onBack: () => void;
  nav: TimelineNav;
  api?: TimelineApi;
  /** The person's conditions, for the Condition picker. */
  conditions?: ConditionsApi;
  /** Pause after the last key before the server is asked (ms). */
  debounceMs?: number;
  now?: () => Date;
  cache?: SessionCache<Loaded>;
  /** "See on Timeline" from a condition: the id goes to the server as `conditionId`. */
  initialConditionId?: string | null;
  /** Test seam: called with the y the screen scrolled to. */
  onScrolledTo?: (y: number) => void;
  /** DEV preview and tests: a search or type filter already on. */
  initialFilters?: Partial<Pick<Filters, 'types' | 'q'>>;
  /** DEV preview only: what to open once the first page has loaded. */
  initialOpen?: { preview?: string; day?: string; jump?: boolean; picker?: boolean };
}

export function TimelineScreen({ onBack, nav, api = timelineApi, conditions = conditionsApi, debounceMs = SEARCH_PAUSE, now = () => new Date(), cache = timelineCache, initialConditionId = null, initialFilters, onScrolledTo, initialOpen }: TimelineScreenProps) {
  const offline = useConnectivity().status === 'offline';
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const [filters, setFilters] = useState<Filters>(() => ({ ...NO_FILTERS(initialConditionId), ...initialFilters }));
  const key = filterKey(filters);
  const [searchText, setSearchText] = useState(initialFilters?.q ?? '');
  const [page, setPage] = useState<TimelinePage | null>(() => cache.get(key)?.page ?? null);
  const [entries, setEntries] = useState<Entry[]>(() => cache.get(key)?.entries ?? []);
  const [load, setLoad] = useState<Load>(() => (cache.get(key) ? 'ready' : 'loading'));
  const [loadingMore, setLoadingMore] = useState(false);
  const seq = useRef(0);
  const moreBusy = useRef(false);

  // ---- Scrolling, and the headings a jump goes to
  const scrollRef = useRef<{ scrollTo?: (o: { x?: number; y?: number; animated?: boolean }) => void } | null>(null);
  const anchors = useRef<Record<string, number>>({});
  const pending = useRef<string | null>(null);
  const scrollToY = (y: number) => {
    scrollRef.current?.scrollTo?.({ y, animated: true });
    onScrolledTo?.(y);
  };
  const registerAnchor = (anchor: string, y: number) => {
    anchors.current[anchor] = y;
    if (pending.current === anchor) {
      pending.current = null;
      scrollToY(y);
    }
  };
  const goTo = (anchor: string) => {
    const y = anchors.current[anchor];
    if (y !== undefined) scrollToY(y);
    else pending.current = anchor;
  };

  // ---- The first page for the current filters
  const loadFirst = useCallback(
    async (f: Filters) => {
      const mine = ++seq.current;
      setLoad('loading');
      try {
        const next = await api.list(queryOf(f));
        if (!live.current || mine !== seq.current) return;
        anchors.current = {};
        const list = dedupe(next.entries);
        if (canKeep(f)) cache.set(filterKey(f), { page: next, entries: list });
        setPage(next);
        setEntries(list);
        setLoad('ready');
      } catch (e) {
        if (!live.current || mine !== seq.current) return;
        // A condition that is gone (removed, merged, not the person's) is one 404: show everything instead.
        if (f.conditionId && isNotFound(e)) {
          setFilters({ ...NO_FILTERS(), q: f.q });
          return;
        }
        setLoad('failed');
      }
    },
    [api, cache],
  );
  useEffect(() => {
    const kept = cache.get(key);
    if (kept) {
      setPage(kept.page);
      setEntries(kept.entries);
      setLoad('ready');
    } else {
      setEntries([]);
    }
    void loadFirst(filters);
    // The filters decide the key: reload when they change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      // Coming back from a record the person has just checked: show it as it is now.
      if (focused.current) void loadFirst(filters);
      focused.current = true;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loadFirst, key]),
  );
  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current && !offline) void loadFirst(filters);
    wasOffline.current = offline;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offline]);

  // ---- Keyset paging: the next page is appended, never numbered
  const fetchUntil = async (done: (list: Entry[]) => boolean): Promise<boolean> => {
    if (moreBusy.current) return false;
    moreBusy.current = true;
    setLoadingMore(true);
    const mine = seq.current;
    let acc = entries;
    let cursor = page?.nextCursor ?? null;
    try {
      while (!done(acc) && cursor) {
        const next = await api.list(queryOf(filters, cursor));
        if (!live.current || mine !== seq.current) return false;
        acc = dedupe([...acc, ...next.entries]);
        cursor = next.nextCursor;
      }
      setEntries(acc);
      setPage((p) => (p ? { ...p, nextCursor: cursor } : p));
      if (page && canKeep(filters)) cache.set(key, { page: { ...page, nextCursor: cursor }, entries: acc });
      return done(acc);
    } catch {
      if (live.current && mine === seq.current) setLoad('failed');
      return false;
    } finally {
      moreBusy.current = false;
      if (live.current) setLoadingMore(false);
    }
  };
  const loadMore = () => {
    if (load !== 'ready' || !page?.nextCursor) return;
    let first = true;
    void fetchUntil(() => {
      // One page: stop after the first request.
      const stop = !first;
      first = false;
      return stop;
    });
  };
  const retry = () => {
    if (entries.length > 0 && page?.nextCursor) {
      setLoad('ready');
      loadMore();
    } else void loadFirst(filters);
  };

  // ---- Filters, and the notice line
  const wantUnknown = useRef(false);
  const goUnknown = async () => {
    const ok = await fetchUntil((list) => list.some((e) => e.date === null) || !page?.nextCursor);
    if (ok || entries.some((e) => e.date === null)) goTo('unknown');
  };
  useEffect(() => {
    if (wantUnknown.current && load === 'ready') {
      wantUnknown.current = false;
      void goUnknown();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, entries]);

  const selectedNow = (): string[] => (!(filters.types.length || filters.needsChecking) ? ['ALL'] : [...filters.types, ...(filters.needsChecking ? ['NEEDS'] : [])]);
  const onChips = (next: string[]) => {
    const prev = selectedNow();
    const changed = [...next.filter((v) => !prev.includes(v)), ...prev.filter((v) => !next.includes(v))][0];
    if (!changed) return;
    if (changed === 'ALL') setFilters({ ...filters, types: [], needsChecking: false });
    else if (changed === 'NEEDS') setFilters({ ...filters, needsChecking: !filters.needsChecking });
    else setFilters(toggleType(filters, changed as FilterType));
  };
  const onNotice = (id: 'needsChecking' | 'noDate') => {
    if (id === 'needsChecking') {
      setFilters({ ...filters, needsChecking: true });
      return;
    }
    // "3 have no date": the group is last in the whole timeline, so it is looked for with the filters cleared.
    if (anyFilter(filters)) {
      wantUnknown.current = true;
      clearAll();
    } else void goUnknown();
  };

  // ---- Search: the server is asked after a short pause, and at once when the box is emptied
  useEffect(() => {
    const next = searchText.trim().replace(/\s+/g, ' ');
    if (next === filters.q) return;
    if (next === '') {
      setFilters((f) => ({ ...f, q: '' }));
      return;
    }
    const timer = setTimeout(() => setFilters((f) => ({ ...f, q: next })), debounceMs);
    return () => clearTimeout(timer);
    // Only typing starts the pause; a change of filters does not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText, debounceMs]);
  const clearAll = () => {
    setSearchText('');
    setFilters(NO_FILTERS());
  };

  // ---- The Condition filter
  const [pickerOpen, setPickerOpen] = useState(false);
  const [conditionList, setConditionList] = useState<ConditionList | null>(null);
  const [pickerLoad, setPickerLoad] = useState<PickerLoad>('loading');
  const loadConditions = useCallback(async () => {
    setPickerLoad('loading');
    try {
      const list = await conditions.list();
      if (!live.current) return;
      setConditionList(list);
      setPickerLoad('ready');
    } catch {
      if (live.current) setPickerLoad('failed');
    }
  }, [conditions]);
  const openPicker = () => {
    setPickerOpen(true);
    void loadConditions();
  };
  const pickCondition = (id: string | null) => {
    setPickerOpen(false);
    setFilters({ ...filters, conditionId: id });
  };
  /** Tapping a count on the card adds that type to the filter (Asthma + Visits). It never removes one. */
  const addType = (type: FilterType) => {
    if (!filters.types.includes(type)) setFilters(toggleType(filters, type));
  };

  // ---- Jump to year
  const [jumpOpen, setJumpOpen] = useState(false);
  const jump = async (year: number) => {
    setJumpOpen(false);
    const ok = await fetchUntil((list) => list.some((e) => yearOf(e.date) === year));
    if (ok || entries.some((e) => yearOf(e.date) === year)) goTo(`y${year}`);
  };

  // ---- The preview card
  const [previewOf, setPreviewOf] = useState<Entry | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewLoad, setPreviewLoad] = useState<Load>('loading');
  const previewSeq = useRef(0);
  const openPreview = useCallback(
    async (entry: Entry) => {
      const mine = ++previewSeq.current;
      setPreviewOf(entry);
      setPreview(null);
      setPreviewLoad('loading');
      try {
        const data = await api.preview(entry.id);
        if (!live.current || mine !== previewSeq.current) return;
        setPreview(data);
        setPreviewLoad('ready');
      } catch {
        if (live.current && mine === previewSeq.current) setPreviewLoad('failed');
      }
    },
    [api],
  );
  const closePreview = () => {
    previewSeq.current++;
    setPreviewOf(null);
    setPreview(null);
  };
  const openFrom = (open: { type: 'RECORD' | 'MEDICINE' | 'CONDITION' | 'REACTION'; id: string }) => {
    closePreview();
    if (open.type === 'RECORD') nav.openRecord(open.id);
    else if (open.type === 'MEDICINE') nav.openMedicine(open.id);
    else if (open.type === 'CONDITION') nav.openCondition(open.id);
    else nav.openReaction(open.id);
  };

  // ---- The day view
  const [day, setDay] = useState<string | null>(null);
  const [dayEntries, setDayEntries] = useState<Entry[]>([]);
  const [dayLoad, setDayLoad] = useState<Load>('loading');
  const daySeq = useRef(0);
  const loadDay = useCallback(
    async (d: string) => {
      const mine = ++daySeq.current;
      setDayLoad('loading');
      try {
        const result = await api.list({ date: d, limit: 100 });
        if (!live.current || mine !== daySeq.current) return;
        setDayEntries(dedupe(result.entries));
        setDayLoad('ready');
      } catch {
        if (live.current && mine === daySeq.current) setDayLoad('failed');
      }
    },
    [api],
  );
  const openDay = (d: string) => {
    setDay(d);
    setDayEntries([]);
    void loadDay(d);
  };

  const opened = useRef(false);
  useEffect(() => {
    if (!initialOpen || opened.current || load !== 'ready') return;
    opened.current = true;
    if (initialOpen.jump) setJumpOpen(true);
    if (initialOpen.picker) openPicker();
    if (initialOpen.day) openDay(initialOpen.day);
    const target = initialOpen.preview ? entries.find((e) => e.id === initialOpen.preview) : undefined;
    if (target) void openPreview(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, entries]);

  return (
    <TimelineView
      load={load}
      page={page}
      entries={entries}
      loadingMore={loadingMore}
      offline={offline}
      filters={filters}
      now={now()}
      onBack={onBack}
      onRetry={retry}
      onChips={onChips}
      onClear={clearAll}
      searchText={searchText}
      onSearchText={setSearchText}
      onOpenPicker={openPicker}
      onAddType={addType}
      onReviewMentions={nav.openSuggestions}
      onNotice={onNotice}
      onOpenEntry={(e) => void openPreview(e)}
      onOpenDay={openDay}
      onMore={loadMore}
      onAddRecord={nav.addRecord}
      jumpOpen={jumpOpen}
      onOpenJump={() => setJumpOpen(true)}
      onCloseJump={() => setJumpOpen(false)}
      onJump={(year) => void jump(year)}
      registerAnchor={registerAnchor}
      onBackToTop={() => scrollToY(0)}
      scrollRef={scrollRef}
      overlays={
        <>
          <ConditionPicker
            visible={pickerOpen}
            load={pickerLoad}
            list={conditionList}
            selectedId={filters.conditionId}
            onPick={pickCondition}
            onClose={() => setPickerOpen(false)}
            onRetry={() => void loadConditions()}
          />
          {day !== null ? (
            <DayView
              day={day}
              load={dayLoad}
              entries={dayEntries}
              onBack={() => {
                // Back returns to the timeline exactly where it was (it stayed mounted under this view).
                daySeq.current++;
                setDay(null);
              }}
              onRetry={() => void loadDay(day)}
              onOpenEntry={(e) => void openPreview(e)}
            />
          ) : null}
          <PreviewSheet
            entry={previewOf}
            preview={preview}
            load={previewLoad}
            now={now()}
            onClose={closePreview}
            onRetry={() => previewOf && void openPreview(previewOf)}
            onOpen={openFrom}
            onCheckNow={(id) => {
              closePreview();
              nav.openReview(id);
            }}
          />
        </>
      }
    />
  );
}

/** The route's screen: `conditionId` opens the timeline filtered to that condition ("See on Timeline"). */
export default function TimelineRouteScreen({ onBack }: { onBack: () => void }) {
  const nav = useTimelineNav();
  const params = useLocalSearchParams<{ conditionId?: string }>();
  return <TimelineScreen onBack={onBack} nav={nav} initialConditionId={typeof params.conditionId === 'string' && params.conditionId !== '' ? params.conditionId : null} />;
}
