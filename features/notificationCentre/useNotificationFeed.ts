// The Notifications screen's data (Phase 8 T4): the feed, the phone-side item, the course names, and every
// answer a person can give. The feed is kept in the memory cache so a screen opened offline shows the last list.
// Every change is one explicit tap. Nothing here writes an intake or marks a dose (rules 14 and 15), and
// no item text, name or id is logged (rule 8).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import { courseNames as courseNameStore, feedStore } from '../../services/notifications/feed-store';
import { notificationsApi, type NotificationsApi } from '../../services/notifications/notifications-client';
import type { Feed, NotificationItem } from '../../services/notifications/notifications-types';
import type { TodayCardReason } from '../../services/reminders/problem';
import { deviceTimeZone } from '../medicines/medicineFormat';
import { dismissPlace, markAllReadLocal, patchFeed, type RowContext } from './centreModel';
import { createPhoneProblemReader, type PhoneProblemReader } from './phoneProblem';

export type FeedLoad = 'loading' | 'ready' | 'failed';
export interface ConfirmDismiss {
  id: string;
  place: string;
}
export interface UndoState {
  id: string;
}

export interface FeedDeps {
  api?: NotificationsApi;
  medicines?: Pick<MedicinesApi, 'listCourses'>;
  readPhoneProblem?: PhoneProblemReader;
  now?: () => number;
  zone?: string;
}

/** Looks up the names of the courses that ended, once each. A lookup that fails leaves the server text. */
async function lookUpCourseNames(medicines: Pick<MedicinesApi, 'listCourses'>, ids: string[]): Promise<void> {
  const missing = ids.filter((id) => courseNameStore.get(id) === undefined);
  if (missing.length === 0) return;
  // A course that ended as planned is in History; one that was extended since is Scheduled again.
  for (const tab of ['history', 'scheduled'] as const) {
    try {
      const list = await medicines.listCourses(tab, 'all');
      for (const c of list.courses) {
        if (missing.includes(c.id) && c.nameAsWritten) courseNameStore.set(c.id, c.nameAsWritten);
      }
    } catch {
      // Falls back to the server's text.
    }
  }
}

/** The course names already looked up for the course-ended items in a feed. */
function namesFor(feed: Feed | null): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  for (const i of [...(feed?.attention ?? []), ...(feed?.updates ?? [])]) {
    const name = i.type === 'course_ended' && i.courseId ? courseNameStore.get(i.courseId) : undefined;
    if (i.courseId && name) out.set(i.courseId, name);
  }
  return out;
}

export function useNotificationFeed(deps: FeedDeps = {}) {
  const api = deps.api ?? notificationsApi;
  const medicines = deps.medicines ?? medicinesApi;
  const nowFn = deps.now ?? Date.now;
  const zone = deps.zone ?? deviceTimeZone();
  const readPhone = useMemo<PhoneProblemReader>(() => deps.readPhoneProblem ?? createPhoneProblemReader(medicines), [deps.readPhoneProblem, medicines]);

  const cached = feedStore.getFeed();
  const [feed, setFeed] = useState<Feed | null>(cached?.feed ?? null);
  const [load, setLoad] = useState<FeedLoad>(cached ? 'ready' : 'loading');
  // Set when the latest refresh failed and an older list is on screen: "Updated 11:20 · will refresh when online".
  const [staleAt, setStaleAt] = useState<number | null>(null);
  const [phoneProblem, setPhoneProblem] = useState<TodayCardReason | null>(feedStore.getPhoneProblem());
  const [names, setNames] = useState<ReadonlyMap<string, string>>(() => namesFor(cached?.feed ?? null));
  const [confirm, setConfirm] = useState<ConfirmDismiss | null>(null);
  const [undo, setUndo] = useState<UndoState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(nowFn);
  const alive = useRef(true);
  const seq = useRef(0);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const resolveNames = useCallback(
    async (f: Feed) => {
      const ids = [...f.attention, ...f.updates].filter((i) => i.type === 'course_ended' && i.courseId).map((i) => i.courseId as string);
      if (ids.length === 0) return;
      await lookUpCourseNames(medicines, ids);
      if (!alive.current) return;
      setNames(namesFor(f));
    },
    [medicines],
  );

  const refresh = useCallback(async (): Promise<void> => {
    const mine = ++seq.current;
    setNowMs(nowFn());
    void readPhone().then((reason) => {
      feedStore.setPhoneProblem(reason);
      if (alive.current && mine === seq.current) setPhoneProblem(reason);
    });
    try {
      const next = await api.list();
      if (!alive.current || mine !== seq.current) return;
      feedStore.setFeed(next, nowFn());
      setFeed(next);
      setLoad('ready');
      setStaleAt(null);
      void resolveNames(next);
    } catch {
      if (!alive.current || mine !== seq.current) return;
      const last = feedStore.getFeed();
      if (last) {
        setFeed(last.feed);
        setLoad('ready');
        setStaleAt(last.at);
        void resolveNames(last.feed);
      } else {
        setLoad('failed');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, readPhone, resolveNames]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const change = useCallback((fn: (f: Feed) => Feed) => {
    setFeed((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      feedStore.setFeed(next, feedStore.getFeed()?.at ?? Date.now());
      return next;
    });
  }, []);

  const fail = useCallback(() => {
    if (alive.current) setToast(t('nb.actionFailed'));
  }, []);

  const markRead = useCallback(
    (item: NotificationItem) => {
      if (item.read) return;
      change((f) => ({ ...patchFeed(f, item.id, (i) => ({ ...i, read: true })), unreadCount: Math.max(0, f.unreadCount - (item.done ? 0 : 1)) }));
      // A read that fails is put right by the next refresh; the person has already moved on.
      void api.markRead(item.id).catch(() => void refresh());
    },
    [api, change, refresh],
  );

  const markAll = useCallback(async () => {
    change(markAllReadLocal);
    try {
      await api.markAllRead();
    } catch {
      fail();
      void refresh();
    }
  }, [api, change, fail, refresh]);

  const dismissNow = useCallback(
    async (item: NotificationItem) => {
      const before = feed;
      change((f) => patchFeed(f, item.id, null));
      setConfirm(null);
      try {
        await api.dismiss(item.id);
        if (alive.current) setUndo({ id: item.id });
      } catch {
        if (before) change(() => before);
        fail();
      }
    },
    [api, change, fail, feed],
  );

  /** An unfinished Attention item asks first, naming the right place; anything else goes at once. */
  const askDismiss = useCallback(
    (item: NotificationItem) => {
      if (item.group === 'attention' && !item.done) setConfirm({ id: item.id, place: dismissPlace(item) });
      else void dismissNow(item);
    },
    [dismissNow],
  );

  const confirmDismiss = useCallback(() => {
    const target = confirm;
    const item = target ? [...(feed?.attention ?? []), ...(feed?.updates ?? [])].find((i) => i.id === target.id) : undefined;
    setConfirm(null);
    if (item) void dismissNow(item);
  }, [confirm, dismissNow, feed]);

  const undoDismiss = useCallback(async () => {
    const target = undo;
    setUndo(null);
    if (!target) return;
    try {
      await api.undoDismiss(target.id);
    } catch {
      fail();
    }
    await refresh();
  }, [api, fail, refresh, undo]);

  const thisWasMe = useCallback(
    async (item: NotificationItem) => {
      setBusyId(item.id);
      try {
        await api.thisWasMe(item.id);
      } catch {
        fail();
      }
      if (alive.current) setBusyId(null);
      await refresh();
    },
    [api, fail, refresh],
  );

  const finishCourse = useCallback(
    async (item: NotificationItem) => {
      setBusyId(item.id);
      try {
        await api.finishCourse(item.id);
      } catch (e) {
        if (alive.current) setToast(e instanceof ApiError && e.code === 'COURSE_NOT_ACTIVE' ? t('nb.courseStopped') : t('nb.actionFailed'));
      }
      if (alive.current) setBusyId(null);
      await refresh();
    },
    [api, refresh],
  );

  const ctx: RowContext = useMemo(() => ({ nowMs, zone, courseNames: names }), [nowMs, zone, names]);

  return {
    load,
    feed,
    staleAt,
    phoneProblem,
    ctx,
    confirm,
    undo,
    toast,
    busyId,
    refresh,
    markRead,
    markAll,
    askDismiss,
    confirmDismiss,
    cancelConfirm: () => setConfirm(null),
    undoDismiss,
    clearUndo: () => setUndo(null),
    thisWasMe,
    finishCourse,
    clearToast: () => setToast(null),
  };
}
