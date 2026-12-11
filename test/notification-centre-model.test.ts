// Phase 8 T4: the pure rules of NB-01 (times, grouping, done fold, swipe, optimistic changes).
import { describe, expect, it } from 'vitest';
import {
  DONE_COLLAPSE_AT,
  SWIPE_DISMISS_PX,
  anyUnread,
  courseTitle,
  endsSwipeDismiss,
  groupUpdates,
  markAllReadLocal,
  patchFeed,
  phoneRow,
  relativeTime,
  rowOf,
  startsSwipe,
  weekdayOrDate,
} from '../features/notificationCentre/centreModel';
import { bellStateOf } from '../services/notifications/feed-store';
import { NB_NOW, NB_ZONE, accountItem, courseItem, doneItem, feedOf, nbItem, phoneItem, readyItem, scanItem } from '../features/dev-preview/notificationCentreFake';

const ago = (ms: number) => new Date(NB_NOW - ms).toISOString();
const H = 3_600_000;
const D = 24 * H;
const ctx = { nowMs: NB_NOW, zone: NB_ZONE, courseNames: new Map<string, string>() };

describe('relativeTime', () => {
  it('says Just now, minutes, hours, Yesterday, then the date', () => {
    expect(relativeTime(ago(10_000), NB_NOW, NB_ZONE)).toBe('Just now');
    expect(relativeTime(ago(12 * 60_000), NB_NOW, NB_ZONE)).toBe('12 min ago');
    expect(relativeTime(ago(2 * H), NB_NOW, NB_ZONE)).toBe('2 h ago');
    expect(relativeTime(ago(D + H), NB_NOW, NB_ZONE)).toBe('Yesterday');
    expect(relativeTime(ago(8 * D), NB_NOW, NB_ZONE)).toBe('3 Dec');
    expect(relativeTime('not a date', NB_NOW, NB_ZONE)).toBe('');
  });

  it('weekdayOrDate: a weekday inside the week, the date outside it', () => {
    expect(weekdayOrDate(ago(2 * D), NB_NOW, NB_ZONE)).toBe('Wed');
    expect(weekdayOrDate(ago(10 * D), NB_NOW, NB_ZONE)).toBe('1 Dec');
    expect(weekdayOrDate(ago(H), NB_NOW, NB_ZONE)).toBe('Today, 10:20 AM');
  });
});

describe('courseTitle', () => {
  const server = { type: 'course_ended', title: 'A course ended today' };
  it('names the medicine in the server\'s own sentence', () => {
    expect(courseTitle(server, 'Testmed A')).toBe('Testmed A course ended today');
    expect(courseTitle({ ...server, title: 'A course ended on 3 Dec' }, 'Testmed A')).toBe('Testmed A course ended on 3 Dec');
  });
  it('falls back to the server text with no name, another type, or another sentence', () => {
    expect(courseTitle(server, null)).toBe('A course ended today');
    expect(courseTitle(server, undefined)).toBe('A course ended today');
    expect(courseTitle({ type: 'record_ready', title: 'A course ended today' }, 'Testmed A')).toBe('A course ended today');
    expect(courseTitle({ ...server, title: 'Something else' }, 'Testmed A')).toBe('Something else');
  });
});

describe('rowOf', () => {
  it('unknown quick answers are dropped, a Done row has none', () => {
    const row = rowOf(courseItem({ actions: ['extend', 'finished', 'explode'] }), ctx);
    expect(row.actions).toEqual(['extend', 'finished']);
    const done = rowOf(courseItem({ done: true, doneAt: ago(H), doneLabel: 'Course extended', group: 'updates' }), ctx);
    expect(done.actions).toEqual([]);
    expect(done.title).toBe('Done ✓ · Course extended');
    expect(done.unread).toBe(false);
  });
  it('an unknown type still gets an icon and a row', () => {
    const row = rowOf(nbItem({ type: 'from_the_future', title: 'Hello' }), ctx);
    expect(row.icon).toBe('information-circle-outline');
    expect(row.title).toBe('Hello');
  });
  it('only an unfinished Attention item asks before it is dismissed', () => {
    expect(rowOf(readyItem(), ctx).asksBeforeDismiss).toBe(true);
    expect(rowOf(scanItem(), ctx).asksBeforeDismiss).toBe(false);
  });
  it('the phone-side item has no server item, no menu and no time', () => {
    const r = phoneRow('notifications_off');
    expect(r.item).toBeNull();
    expect(r.hasMenu).toBe(false);
    expect(r.time).toBeNull();
    expect(phoneRow('phone_off').title).not.toBe(r.title);
  });
});

describe('groupUpdates', () => {
  it('sorts by when it arrived: Today, This week, Earlier', () => {
    const m = groupUpdates([scanItem({ createdAt: ago(H) }), accountItem({ id: 'w', createdAt: ago(3 * D) }), accountItem({ id: 'e', createdAt: ago(20 * D) })], ctx);
    expect(m.today.map((e) => (e.kind === 'row' ? e.row.key : ''))).toEqual(['scan']);
    expect(m.week.map((e) => (e.kind === 'row' ? e.row.key : ''))).toEqual(['w']);
    expect(m.earlier.map((e) => (e.kind === 'row' ? e.row.key : ''))).toEqual(['e']);
  });

  it(`${DONE_COLLAPSE_AT} or more Done in the last week fold into one row; one stays a row; older stay in Earlier`, () => {
    const folded = groupUpdates([doneItem('a', 'Record checked', 1), doneItem('b', 'Course extended', 2), doneItem('c', 'Record checked', 3)], ctx);
    expect(folded.week).toHaveLength(1);
    const entry = folded.week[0]!;
    expect(entry.kind).toBe('doneGroup');
    if (entry.kind === 'doneGroup') {
      expect(entry.rows).toHaveLength(3);
      expect(entry.summary).toBe('Record checked · Course extended'); // each once
    }
    const single = groupUpdates([doneItem('a', 'Record checked', 1)], ctx);
    expect(single.week[0]!.kind).toBe('row');
    const old = groupUpdates([doneItem('a', 'Record checked', 9), doneItem('b', 'Record checked', 12)], ctx);
    expect(old.week).toEqual([]);
    expect(old.earlier).toHaveLength(2);
    expect(old.earlier.every((e) => e.kind === 'row')).toBe(true);
  });

  it('a Done item is grouped by when it was finished, not when it arrived', () => {
    const m = groupUpdates([doneItem('a', 'Record checked', 1, { createdAt: ago(40 * D) })], ctx);
    expect(m.week).toHaveLength(1);
    expect(m.earlier).toHaveLength(0);
  });
});

describe('unread and optimistic changes', () => {
  const feed = feedOf([readyItem(), courseItem({ read: true }), scanItem(), doneItem('d', 'Record checked', 1)]);
  it('a Done item has no dot, so it never makes Mark All as Read appear', () => {
    expect(anyUnread(feedOf([doneItem('d', 'Record checked', 1, { read: false })]))).toBe(false);
    expect(anyUnread(feed)).toBe(true);
    expect(anyUnread(null)).toBe(false);
  });
  it('AT-NB-04: marking all read keeps every Attention item and the count', () => {
    const next = markAllReadLocal(feed);
    expect(next.attention).toHaveLength(feed.attention.length);
    expect(next.count).toBe(feed.count);
    expect(anyUnread(next)).toBe(false);
  });
  it('dismissing an unfinished Attention item lowers the count; an Update does not', () => {
    expect(patchFeed(feed, 'ready', null).count).toBe(feed.count - 1);
    expect(patchFeed(feed, 'scan', null).count).toBe(feed.count);
    expect(patchFeed(feed, 'nope', null).count).toBe(feed.count);
  });
});

describe('the bell (D11, D12)', () => {
  it('count is the server count plus 1 for the phone-side item; the dot only with no count', () => {
    expect(bellStateOf(null, null)).toEqual({ count: 0, updatesDot: false });
    expect(bellStateOf(feedOf([readyItem(), phoneItem()]), null)).toEqual({ count: 2, updatesDot: false });
    expect(bellStateOf(feedOf([readyItem()]), 'phone_off')).toEqual({ count: 2, updatesDot: false });
    expect(bellStateOf(feedOf([scanItem()]), null)).toEqual({ count: 0, updatesDot: true });
    expect(bellStateOf(feedOf([scanItem()]), 'notifications_off')).toEqual({ count: 1, updatesDot: false });
    expect(bellStateOf(feedOf([scanItem({ read: true })]), null)).toEqual({ count: 0, updatesDot: false });
  });
});

describe('swipe left', () => {
  it('starts only for a mostly sideways, leftward drag', () => {
    expect(startsSwipe(-30, 4)).toBe(true);
    expect(startsSwipe(-30, 30)).toBe(false); // a scroll
    expect(startsSwipe(30, 0)).toBe(false); // rightward
    expect(startsSwipe(-5, 0)).toBe(false); // a tap that wobbled
  });
  it('dismisses only past the threshold', () => {
    expect(endsSwipeDismiss(-SWIPE_DISMISS_PX)).toBe(true);
    expect(endsSwipeDismiss(-SWIPE_DISMISS_PX + 1)).toBe(false);
    expect(endsSwipeDismiss(40)).toBe(false);
  });
});
