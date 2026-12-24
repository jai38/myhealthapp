// NB-01 Notifications centre (Phase 8 T4): the pure rules. No React, no clock reads (`nowMs` is a parameter), no
// network. Item text is shown as the server sends it. The one thing added is the medicine's name on a
// course-ended row, looked up on the phone from the person's own courses (see `courseTitle`). Nothing here
// writes an intake or marks a dose (rules 14 and 15), and nothing is logged.
import type { IconName } from '../../design/components/Foundations/iconNames';
import { t, type StringKey } from '../../design/strings';
import type { TodayCardReason } from '../../services/reminders/problem';
import type { Feed, NotificationItem } from '../../services/notifications/notifications-types';
import { familyRowText, isFamilyType, param } from '../family/familyModel';
import { clock, dateInZone, daysBetween, hhmmInZone, isoWeekday, shortDate, weekdayName } from '../medicines/medicineFormat';

// ---- The bell ---------------------------------------------------------------------------------------

/** The most the badge shows: 1 to 9, then "9+" (badgeText in design/components/Navigation). */
export { badgeText } from '../../design/components/Navigation/navStyle';

// ---- Where an item opens ----------------------------------------------------------------------------

export type OpenTarget =
  | { kind: 'review'; recordId: string }
  | { kind: 'record'; recordId: string }
  | { kind: 'documents' }
  | { kind: 'course'; courseId: string }
  | { kind: 'phones'; deviceId?: string }
  | { kind: 'recovery' }
  | { kind: 'medications' }
  | { kind: 'profile' }
  | { kind: 'download' }
  | { kind: 'remindersHelp' }
  | { kind: 'emergencyCard' }
  /** Phase 12: a family item. The container works out the place (it needs the profiles you manage). */
  | { kind: 'family'; item: Pick<NotificationItem, 'type' | 'opens' | 'params'> };

/**
 * The place an item opens, by the server's `opens` (api.md). A place the app does not know, or one that needs an
 * id the item does not carry, opens nothing: the tap still marks the item read.
 */
export function openTarget(item: Pick<NotificationItem, 'opens' | 'recordId' | 'courseId'> & Partial<Pick<NotificationItem, 'type' | 'params'>>): OpenTarget | null {
  switch (item.opens) {
    case 'record_review':
    case 'upload_retry':
      return item.recordId ? { kind: 'review', recordId: item.recordId } : { kind: 'documents' };
    case 'record_check':
      if (!item.recordId) return { kind: 'documents' };
      // "Finish checking your …" goes to the check screen itself (T05-15), not to the record it came from.
      return { kind: item.type === 'record_check_reminder' ? 'review' : 'record', recordId: item.recordId };
    case 'course':
      return item.courseId ? { kind: 'course', courseId: item.courseId } : { kind: 'medications' };
    case 'signed_in_phones':
      return { kind: 'phones' };
    case 'recovery_code':
      return { kind: 'recovery' };
    case 'medications_scheduled':
      return { kind: 'medications' };
    case 'profile':
      return { kind: 'profile' };
    case 'download_data':
      // `download_ready` (api.md, Phase 10 T3): Download my data. The item's text is generic and sent by the server.
      return { kind: 'download' };
    case 'emergency_card':
      // `family_emergency_shared` (api.md, B3): "Asha shared your Emergency card" opens the Emergency card.
      return { kind: 'emergencyCard' };
    default:
      return isFamilyType(item.type ?? '') || item.opens.startsWith('family_') ? { kind: 'family', item: { type: item.type ?? '', opens: item.opens, params: item.params ?? null } } : null;
  }
}

/** The right place named in "Dismiss? You can still do this from …" (NB-01 section 4). */
export function dismissPlace(item: Pick<NotificationItem, 'opens'>): string {
  const key: StringKey =
    item.opens === 'signed_in_phones'
      ? 'nb.dismiss.placePhones'
      : item.opens === 'recovery_code'
        ? 'nb.dismiss.placeRecovery'
        : item.opens === 'course' || item.opens === 'medications_scheduled'
          ? 'nb.dismiss.placeMedications'
          : item.opens === 'profile'
            ? 'nb.dismiss.placeProfile'
            : item.opens === 'download_data'
              ? 'nb.dismiss.placeData'
              : 'nb.dismiss.placeRecords';
  return t(key);
}

// ---- Icons ------------------------------------------------------------------------------------------

export function iconFor(type: string): IconName {
  switch (type) {
    case 'record_ready':
    case 'reading_nothing_to_check':
      return 'document-text-outline';
    case 'record_check_reminder':
      return 'time-outline';
    case 'reading_failed':
      return 'warning-outline';
    case 'course_ended':
      return 'medkit-outline';
    case 'download_ready':
      return 'cloud-done-outline';
    case 'new_phone':
      return 'phone-portrait-outline';
    case 'recovery_code_used':
      return 'key-outline';
    case 'schedule_back':
      return 'calendar-outline';
    case 'family_request':
    case 'family_access_removed':
    case 'family_turns_18':
    case 'family_claimed':
      return 'person-circle-outline';
    case 'family_not_confirmed':
      return 'time-outline';
    case 'account_restored':
    case 'phone_changed':
      return 'person-circle-outline';
    default:
      return 'information-circle-outline';
  }
}

/** The icon tile's colour by type (NB-01 board): amber for things that need a look, blue for records, grey for plain news. */
export type IconTone = 'blue' | 'amber' | 'neutral' | 'green';

export function toneFor(type: string, done = false): IconTone {
  if (done) return 'green';
  switch (type) {
    case 'course_ended':
    case 'new_phone':
    case 'reading_failed':
    case 'recovery_code_used':
    case 'reminders_cant_reach_you':
    case 'family_request':
    case 'family_turns_18':
    case 'family_not_confirmed':
      return 'amber';
    case 'record_ready':
    case 'record_check_reminder':
    case 'download_ready':
    case 'schedule_back':
      return 'blue';
    default:
      return 'neutral';
  }
}

// ---- Time -------------------------------------------------------------------------------------------

/** "Just now", "12 min ago", "2 h ago", "Yesterday", then "3 Dec" (NB-01 section 3). */
export function relativeTime(iso: string, nowMs: number, zone: string): string {
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return '';
  const today = dateInZone(nowMs, zone);
  const day = dateInZone(at, zone);
  const ago = nowMs - at;
  if (ago < 60_000) return t('nb.time.now');
  if (day === today && ago < 3_600_000) return t('nb.time.minutes', { n: Math.floor(ago / 60_000) });
  if (day === today) return t('nb.time.hours', { n: Math.max(1, Math.floor(ago / 3_600_000)) });
  if (daysBetween(day, today) === 1) return t('nb.time.yesterday');
  return shortDate(day, today);
}

/** "Mon" for a day in the last week, else "3 Dec": the small time on a Done row. */
export function weekdayOrDate(iso: string, nowMs: number, zone: string): string {
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return '';
  const today = dateInZone(nowMs, zone);
  const day = dateInZone(at, zone);
  const gap = daysBetween(day, today);
  if (gap === 0) return t('nb.time.today', { time: clock(hhmmInZone(at, zone)) });
  return gap > 0 && gap < 7 ? weekdayName(isoWeekday(day)) : shortDate(day, today);
}

// ---- Rows -------------------------------------------------------------------------------------------

export type QuickAction = 'extend' | 'finished' | 'this_was_me' | 'not_me' | 'allow' | 'decline';

export interface RowModel {
  /** Stable key: the server id, or "phone-side" for the phone-side item. */
  key: string;
  /** The server item, or null for the phone-side item (never stored on the server). */
  item: NotificationItem | null;
  type: string;
  icon: IconName;
  title: string;
  detail: string | null;
  /** The small time at the right; null for the phone-side item. */
  time: string | null;
  unread: boolean;
  done: boolean;
  actions: QuickAction[];
  /** Dismiss and Mark as read need a server item. */
  hasMenu: boolean;
  /** An unfinished Attention item: dismissing it asks first. */
  asksBeforeDismiss: boolean;
  /** PR-06: "For Mom": whose profile the item is about, when it is not your own. Absent when the server does not say. */
  forName?: string | null;
}

const KNOWN_ACTIONS: Record<string, QuickAction> = { extend: 'extend', finished: 'finished', this_was_me: 'this_was_me', not_me: 'not_me', allow: 'allow', decline: 'decline' };

/** Names a course-ended row from the person's own courses. Falls back to the server's text. */
export function courseTitle(item: Pick<NotificationItem, 'type' | 'title'>, name: string | null | undefined): string {
  if (item.type !== 'course_ended' || !name) return item.title;
  // The server writes "A course ended today", "… yesterday" or "… on 3 Dec". Anything else is left as sent.
  const match = /^A course ended (.+)$/.exec(item.title);
  return match ? t('nb.course.named', { name, when: match[1]! }) : item.title;
}

export interface RowContext {
  nowMs: number;
  zone: string;
  /** Course names by id, looked up on this phone. */
  courseNames: ReadonlyMap<string, string>;
  /** PF-07: profileId to the label the person gave a profile they manage ("Mom"). */
  profileLabels?: ReadonlyMap<string, string>;
}

/** PR-06 "For Ravi": the item is about another profile. Today only the "dose isn't confirmed yet" item carries that name (params.name). */
export function forNameOf(item: Pick<NotificationItem, 'type' | 'params'>, labels?: ReadonlyMap<string, string>): string | null {
  if (item.type !== 'family_not_confirmed') return null;
  const id = param(item, 'profileId');
  return (id ? labels?.get(id) : undefined) ?? param(item, 'name') ?? param(item, 'profileName');
}

export function rowOf(item: NotificationItem, ctx: RowContext): RowModel {
  // A family item names the person; the server's own text is kept when `params` has no name to build it from.
  const family = familyRowText(item, ctx.profileLabels);
  const named = family?.title ?? courseTitle(item, item.courseId ? ctx.courseNames.get(item.courseId) : null);
  const actions = item.done ? [] : item.actions.map((a) => KNOWN_ACTIONS[a]).filter((a): a is QuickAction => a !== undefined);
  if (item.done) {
    const label = item.doneLabel ?? t('nb.done.fallback');
    return {
      key: item.id,
      item,
      type: item.type,
      icon: iconFor(item.type),
      title: t('nb.done.row', { label }),
      // The row says what was done; the line under it says what it was about.
      detail: item.type === 'course_ended' ? named : (family?.detail ?? item.detail),
      time: weekdayOrDate(item.doneAt ?? item.createdAt, ctx.nowMs, ctx.zone),
      unread: false,
      done: true,
      actions: [],
      hasMenu: true,
      asksBeforeDismiss: false,
    };
  }
  return {
    key: item.id,
    item,
    type: item.type,
    icon: iconFor(item.type),
    title: named,
    detail: family ? family.detail : item.detail,
    time: relativeTime(item.createdAt, ctx.nowMs, ctx.zone),
    unread: !item.read,
    done: false,
    actions,
    hasMenu: true,
    asksBeforeDismiss: item.group === 'attention',
    forName: forNameOf(item, ctx.profileLabels),
  };
}

/** D12: the phone-side item. It opens PR-05 Screen C, has no menu and is gone when the problem is fixed. */
export function phoneRow(reason: TodayCardReason): RowModel {
  return {
    key: 'phone-side',
    item: null,
    type: 'reminders_cant_reach_you',
    icon: 'notifications-outline',
    title: t(reason === 'notifications_off' ? 'nb.phone.offTitle' : 'nb.phone.phoneTitle'),
    detail: t(reason === 'notifications_off' ? 'nb.phone.offDetail' : 'nb.phone.phoneDetail'),
    time: null,
    unread: false,
    done: false,
    actions: [],
    hasMenu: false,
    asksBeforeDismiss: false,
  };
}

// ---- The two groups ---------------------------------------------------------------------------------

export interface DoneGroup {
  kind: 'doneGroup';
  rows: RowModel[];
  /** "Prescription checked · Download saved": what was done, once each. */
  summary: string;
}
export type UpdateEntry = { kind: 'row'; row: RowModel } | DoneGroup;

export interface UpdatesModel {
  today: UpdateEntry[];
  week: UpdateEntry[];
  earlier: UpdateEntry[];
}

/** Done items finished in the last 7 days. Two or more fold into one "N done this week" row. */
export const DONE_COLLAPSE_AT = 2;

/**
 * Updates, grouped Today, This week, Earlier (NB-01 section 3). A not-done update goes by when it arrived. Done
 * items go by when they were finished: the last 7 days are folded into one row in This week, older ones sit
 * in Earlier as small rows.
 */
export function groupUpdates(items: readonly NotificationItem[], ctx: RowContext): UpdatesModel {
  const out: UpdatesModel = { today: [], week: [], earlier: [] };
  const today = dateInZone(ctx.nowMs, ctx.zone);
  const doneThisWeek: RowModel[] = [];
  for (const item of items) {
    const row = rowOf(item, ctx);
    const whenIso = item.done ? (item.doneAt ?? item.createdAt) : item.createdAt;
    const at = Date.parse(whenIso);
    const gap = Number.isFinite(at) ? daysBetween(dateInZone(at, ctx.zone), today) : 99;
    if (item.done && gap < 7) doneThisWeek.push(row);
    else if (item.done) out.earlier.push({ kind: 'row', row });
    else if (gap <= 0) out.today.push({ kind: 'row', row });
    else if (gap < 7) out.week.push({ kind: 'row', row });
    else out.earlier.push({ kind: 'row', row });
  }
  if (doneThisWeek.length >= DONE_COLLAPSE_AT) {
    const labels = [...new Set(doneThisWeek.map((r) => r.item?.doneLabel ?? t('nb.done.fallback')))];
    out.week.push({ kind: 'doneGroup', rows: doneThisWeek, summary: labels.join(' · ') });
  } else {
    for (const row of doneThisWeek) out.week.push({ kind: 'row', row });
  }
  return out;
}

export function updatesIsEmpty(m: UpdatesModel): boolean {
  return m.today.length + m.week.length + m.earlier.length === 0;
}

/** "Mark All as Read" shows only when something is unread (a Done item has no dot). */
export function anyUnread(feed: Feed | null): boolean {
  if (!feed) return false;
  return [...feed.attention, ...feed.updates].some((i) => !i.read && !i.done);
}

/** A copy of the feed with one item changed (an optimistic update), or removed when `next` is null. */
export function patchFeed(feed: Feed, id: string, next: ((i: NotificationItem) => NotificationItem) | null): Feed {
  const apply = (list: NotificationItem[]) =>
    next === null ? list.filter((i) => i.id !== id) : list.map((i) => (i.id === id ? next(i) : i));
  const attention = apply(feed.attention);
  const updates = apply(feed.updates);
  const removed = next === null && (attention.length !== feed.attention.length || updates.length !== feed.updates.length);
  return {
    ...feed,
    attention,
    updates,
    // The count follows an unfinished Attention item that is dismissed here; the next read puts the real one back.
    count: removed && feed.attention.some((i) => i.id === id) ? Math.max(0, feed.count - 1) : feed.count,
  };
}

/** Marks every item read, leaving Attention items and `count` as they are (AT-NB-04). */
export function markAllReadLocal(feed: Feed): Feed {
  const read = (i: NotificationItem): NotificationItem => ({ ...i, read: true });
  return { ...feed, unreadCount: 0, attention: feed.attention.map(read), updates: feed.updates.map(read) };
}

// ---- Swipe ------------------------------------------------------------------------------------------

/** How far a row must be dragged left before letting go dismisses it. */
export const SWIPE_DISMISS_PX = 96;

/** A drag that is mostly sideways and leftwards starts a swipe; anything else stays a scroll. */
export function startsSwipe(dx: number, dy: number): boolean {
  return dx < -12 && Math.abs(dx) > Math.abs(dy) * 1.5;
}

export function endsSwipeDismiss(dx: number): boolean {
  return dx <= -SWIPE_DISMISS_PX;
}
