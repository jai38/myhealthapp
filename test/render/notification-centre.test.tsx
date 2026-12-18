// Phase 8 T4: NB-01, the bell and the Notifications centre. Every state draws in light and dark, and the
// acceptance tests a render test can show run against a fake notifications API (features/dev-preview/
// notificationCentreFake.ts). Synthetic data only (Testmed A, Asha Test). Nothing here may reach an intake route.
import React from 'react';
import { StyleSheet } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { en, t } from '../../design/strings';
import { NotificationBell } from '../../design/components/Navigation/NotificationBell';
import { ApiError } from '../../services/api/client';
import { feedStore } from '../../services/notifications/feed-store';
import { CentreContainer, type CentreNav } from '../../features/notificationCentre/CentreScreen';
import { openTarget, toneFor } from '../../features/notificationCentre/centreModel';
import { NB_PREVIEW_STATES, NB_STATE_NAMES, NotificationCentrePreview } from '../../features/dev-preview/NotificationCentrePreview';
import { createFakeMedicines, fakeCourse, FAKE_TZ } from '../../features/dev-preview/medicinesFake';
import {
  NB_NOW,
  NB_ZONE,
  courseItem,
  createFakeNotifications,
  doneItem,
  failedItem,
  feedOf,
  nbItem,
  phoneItem,
  readyItem,
  recoveryItem,
  scanItem,
  type FakeNotifications,
} from '../../features/dev-preview/notificationCentreFake';
import { refreshBell } from '../../features/notificationCentre/useBell';
import { QUICK_BUTTON_HEIGHT, MENU_BUTTON_SIZE, TAP_AREA } from '../../features/notificationCentre/NotificationRow';

const THEMES: ThemeName[] = ['light', 'dark'];
// The count and the dot are decorative (the button's label carries the number), so they are hidden from the accessibility tree.
const HIDDEN = { includeHiddenElements: true } as const;
const wrap = (theme: ThemeName, node: React.ReactElement) => <ThemeProvider scheme={theme}>{node}</ThemeProvider>;
/** Pull to refresh: the scroll view's refresh control (the stand-in renders it as the first child). */
const pull = async () => {
  const control = React.Children.toArray(screen.getByTestId('nb-scroll').props.children)[0] as React.ReactElement<{ onRefresh: () => Promise<void> }>;
  await act(async () => {
    await control.props.onRefresh();
  });
};
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

const nav = () => ({ back: vi.fn(), openSettings: vi.fn(), open: vi.fn(), extendCourse: vi.fn(), notMe: vi.fn() }) satisfies CentreNav;
const medicinesWithCourse = (name = 'Testmed A 500 mg') =>
  createFakeMedicines([fakeCourse({ id: 'course-a', nameAsWritten: name, status: 'COMPLETED' as never })]);

interface Setup {
  fake: FakeNotifications;
  n: ReturnType<typeof nav>;
  meds: ReturnType<typeof createFakeMedicines>;
}

async function open(items = [readyItem(), courseItem(), phoneItem(), scanItem()], opts: { theme?: ThemeName; phone?: 'notifications_off' | 'phone_off' | null; meds?: ReturnType<typeof createFakeMedicines> } = {}): Promise<Setup> {
  const fake = createFakeNotifications(items);
  const n = nav();
  const meds = opts.meds ?? medicinesWithCourse();
  await render(
    wrap(
      opts.theme ?? 'light',
      <CentreContainer nav={n} deps={{ api: fake, medicines: meds.api, readPhoneProblem: async () => opts.phone ?? null, now: () => NB_NOW, zone: NB_ZONE }} />,
    ),
  );
  await waitFor(() => expect(screen.queryByTestId('nb-loading')).toBeNull());
  await tick();
  return { fake, n, meds };
}

beforeEach(() => {
  feedStore.clear();
});
afterEach(async () => {
  await cleanup();
  feedStore.clear();
  vi.restoreAllMocks();
});

const noIntakeCalls = (meds: ReturnType<typeof createFakeMedicines>) => expect(meds.calls.filter((c) => /ntake/.test(c.method))).toEqual([]);

describe('every NB-01 state draws, light and dark', () => {
  for (const theme of THEMES) {
    for (const state of NB_STATE_NAMES) {
      it(`${state} in ${theme}`, async () => {
        await render(<NotificationCentrePreview state={state} theme={theme} />);
        expect(screen.getByTestId(`nb-preview-${state}`)).toBeTruthy();
      });
    }
  }
});

describe('the bell on Today', () => {
  for (const theme of THEMES) {
    it(`AT-NB-08 (${theme}): 12 unfinished items show 9+ and the label says 12`, async () => {
      await render(wrap(theme, <NotificationBell testID="b" count={12} onPress={() => {}} />));
      expect(screen.getByTestId('b-badge', HIDDEN)).toHaveTextContent('9+');
      expect(screen.getByTestId('b').props.accessibilityLabel).toBe('Notifications, 12 things to sort out');
    });
  }

  it('shows 1 to 9 as the number, and the screen reader says "3 things to sort out"', async () => {
    await render(wrap('light', <NotificationBell testID="b" count={3} onPress={() => {}} />));
    expect(screen.getByTestId('b-badge', HIDDEN)).toHaveTextContent('3');
    expect(screen.getByTestId('b').props.accessibilityLabel).toBe('Notifications, 3 things to sort out');
    await cleanup();
    await render(wrap('light', <NotificationBell testID="b" count={9} onPress={() => {}} />));
    expect(screen.getByTestId('b-badge', HIDDEN)).toHaveTextContent('9');
    await cleanup();
    await render(wrap('light', <NotificationBell testID="b" count={1} onPress={() => {}} />));
    expect(screen.getByTestId('b').props.accessibilityLabel).toBe('Notifications, 1 thing to sort out');
  });

  it('a dot for unread Updates shows only when there is no count', async () => {
    await render(wrap('light', <NotificationBell testID="b" count={0} updatesDot onPress={() => {}} />));
    expect(screen.getByTestId('b-dot', HIDDEN)).toBeTruthy();
    expect(screen.queryByTestId('b-badge', HIDDEN)).toBeNull();
    await cleanup();
    await render(wrap('light', <NotificationBell testID="b" count={2} updatesDot onPress={() => {}} />));
    expect(screen.queryByTestId('b-dot', HIDDEN)).toBeNull();
    expect(screen.getByTestId('b-badge', HIDDEN)).toHaveTextContent('2');
    await cleanup();
    await render(wrap('light', <NotificationBell testID="b" count={0} onPress={() => {}} />));
    expect(screen.queryByTestId('b-dot', HIDDEN)).toBeNull();
    expect(screen.queryByTestId('b-badge', HIDDEN)).toBeNull();
  });

  it('refreshBell: the count is the server count, plus 1 for "Reminders can\'t reach you" (D12)', async () => {
    const fake = createFakeNotifications([readyItem(), courseItem(), phoneItem(), scanItem()]);
    await refreshBell({ api: fake, readPhoneProblem: async () => null, now: () => NB_NOW });
    expect(feedStore.getBell()).toEqual({ count: 3, updatesDot: false });
    await refreshBell({ api: fake, readPhoneProblem: async () => 'notifications_off', now: () => NB_NOW });
    expect(feedStore.getBell().count).toBe(4);
    const many = createFakeNotifications(Array.from({ length: 9 }, (_, i) => nbItem({ id: `m${i}`, type: 'record_ready' })));
    await refreshBell({ api: many, readPhoneProblem: async () => 'phone_off', now: () => NB_NOW });
    expect(feedStore.getBell().count).toBe(10); // the badge shows 9+
  });

  it('refreshBell: only unread Updates give a dot, and only when nothing is left to sort out', async () => {
    const fake = createFakeNotifications([scanItem()]);
    await refreshBell({ api: fake, readPhoneProblem: async () => null, now: () => NB_NOW });
    expect(feedStore.getBell()).toEqual({ count: 0, updatesDot: true });
    await refreshBell({ api: fake, readPhoneProblem: async () => 'phone_off', now: () => NB_NOW });
    expect(feedStore.getBell()).toEqual({ count: 1, updatesDot: false });
  });

  it('a failed read keeps what the bell knew and invents nothing', async () => {
    const fake = createFakeNotifications([readyItem()]);
    await refreshBell({ api: fake, readPhoneProblem: async () => null, now: () => NB_NOW });
    fake.offline = true;
    await refreshBell({ api: fake, readPhoneProblem: async () => null, now: () => NB_NOW });
    expect(feedStore.getBell().count).toBe(1);
  });
});

describe('Screen A: the two groups', () => {
  for (const theme of THEMES) {
    it(`(${theme}) header, subtitle, group lines and rows as the board shows`, async () => {
      await open(undefined, { theme });
      expect(screen.getByTestId('nb-title')).toHaveTextContent('Notifications');
      expect(screen.getByTestId('nb-subtitle')).toHaveTextContent('Things to check and updates about your account.');
      expect(screen.getByTestId('nb-settings')).toBeTruthy();
      expect(screen.getByText('NEEDS YOUR ATTENTION')).toBeTruthy();
      expect(screen.getByText('Tap to sort these out.')).toBeTruthy();
      expect(screen.getByText('UPDATES')).toBeTruthy();
      expect(screen.getByText('For your information.')).toBeTruthy();
      expect(screen.getByText('Your prescription is ready to check')).toBeTruthy();
      expect(screen.getByText('Dr. Rao · 7 Dec · 3 items to check')).toBeTruthy();
      expect(screen.getByTestId('nb-row-ready-time')).toHaveTextContent('2 h ago');
      expect(screen.getByTestId('nb-row-phone-time')).toHaveTextContent('Yesterday');
      expect(screen.getByTestId('nb-row-scan-title')).toHaveTextContent('Your scan report is saved');
    });
  }

  it('settings opens PR-05 Screen A, and back goes back', async () => {
    const { n } = await open();
    await fireEvent.press(screen.getByTestId('nb-settings'));
    expect(n.openSettings).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('nb-back'));
    expect(n.back).toHaveBeenCalledTimes(1);
  });

  it('Attention is in the order the server sent (newest first); Updates group by Today, This week, Earlier', async () => {
    await open([
      readyItem({ id: 'a1' }),
      failedItem({ id: 'a2' }),
      scanItem({ id: 'u1' }),
      nbItem({ id: 'u2', type: 'account_restored', group: 'updates', title: 'Your account was restored', createdAt: new Date(NB_NOW - 3 * 86_400_000).toISOString() }),
      nbItem({ id: 'u3', type: 'phone_changed', group: 'updates', title: 'Phone number changed', createdAt: new Date(NB_NOW - 30 * 86_400_000).toISOString() }),
    ]);
    const scroll = screen.getByTestId('nb-scroll');
    const order = within(scroll).getAllByTestId(/^nb-row-[a-z0-9-]+-title$/).map((n) => n.props.testID);
    expect(order).toEqual(['nb-row-a1-title', 'nb-row-a2-title', 'nb-row-u1-title', 'nb-row-u2-title', 'nb-row-u3-title']);
    expect(screen.getByText('TODAY')).toBeTruthy();
    expect(screen.getByText('THIS WEEK')).toBeTruthy();
    expect(screen.getByText('EARLIER')).toBeTruthy();
  });

  it('AT-NB-18: Mark All as Read sits on the first group line, not in the header, and only when something is unread', async () => {
    await open();
    const head = screen.getByTestId('nb-attention-head');
    expect(within(head).getByTestId('nb-mark-all')).toHaveTextContent('Mark All as Read');
    expect(screen.getAllByTestId('nb-mark-all')).toHaveLength(1);
    await cleanup();
    await open([readyItem({ read: true }), scanItem({ read: true })]);
    expect(screen.queryByTestId('nb-mark-all')).toBeNull();
  });

  it('with only Updates, Mark All as Read moves to the Updates line', async () => {
    await open([scanItem()]);
    expect(screen.queryByTestId('nb-attention')).toBeNull();
    expect(within(screen.getByTestId('nb-updates-head')).getByTestId('nb-mark-all')).toBeTruthy();
  });

  it('nothing needs attention: the Attention group is hidden, Updates only', async () => {
    await open([scanItem()]);
    expect(screen.queryByText('NEEDS YOUR ATTENTION')).toBeNull();
    expect(screen.getByText('UPDATES')).toBeTruthy();
  });

  it('AT-NB-07: nothing at all says You’re all caught up', async () => {
    await open([]);
    expect(screen.getByTestId('nb-empty-title')).toHaveTextContent('You’re all caught up');
    expect(screen.getByTestId('nb-empty-body')).toHaveTextContent('Things to check and account updates will appear here.');
    expect(screen.queryByTestId('nb-mark-all')).toBeNull();
  });
});

describe('the phone-side item (D12)', () => {
  it('is first in Attention when it applies, opens PR-05 Screen C, and has no menu', async () => {
    const { n, fake } = await open(undefined, { phone: 'notifications_off' });
    const titles = within(screen.getByTestId('nb-attention')).getAllByTestId(/^nb-row-[a-z0-9-]+-title$/).map((x) => x.props.testID);
    expect(titles[0]).toBe('nb-row-phone-side-title');
    expect(screen.getByText('Turn on notifications so reminders arrive')).toBeTruthy();
    expect(screen.getByText('Notifications are off for Ayoreni')).toBeTruthy();
    expect(screen.queryByTestId('nb-row-phone-side-menu')).toBeNull();
    fake.calls.length = 0;
    await fireEvent.press(screen.getByTestId('nb-row-phone-side-open'));
    expect(n.open).toHaveBeenCalledWith({ kind: 'remindersHelp' });
    // It is never stored on the server: opening it calls no notifications route.
    expect(fake.calls).toEqual([]);
  });

  it('is not shown when the phone can reach the person', async () => {
    await open(undefined, { phone: null });
    expect(screen.queryByTestId('nb-row-phone-side-title')).toBeNull();
  });

  it('the other reason names Reminders on this phone', async () => {
    await open(undefined, { phone: 'phone_off' });
    expect(screen.getByText('Turn on reminders on this phone')).toBeTruthy();
  });
});

describe('rows and where they open', () => {
  it('tapping marks the item read and opens its place', async () => {
    const { fake, n } = await open();
    expect(screen.getByTestId('nb-row-ready-unread')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('nb-row-ready-open'));
    expect(n.open).toHaveBeenCalledWith({ kind: 'review', recordId: 'rec-1' });
    await tick();
    expect(fake.calls).toContainEqual({ method: 'markRead', id: 'ready' });
    expect(screen.queryByTestId('nb-row-ready-unread')).toBeNull();
  });

  it('every `opens` value goes to its place', () => {
    const o = (opens: string, extra: object = {}) => openTarget({ opens, recordId: null, courseId: null, ...extra });
    expect(o('record_review', { recordId: 'r' })).toEqual({ kind: 'review', recordId: 'r' });
    expect(o('upload_retry', { recordId: 'r' })).toEqual({ kind: 'review', recordId: 'r' });
    expect(o('record_check', { recordId: 'r' })).toEqual({ kind: 'record', recordId: 'r' });
    expect(o('course', { courseId: 'c' })).toEqual({ kind: 'course', courseId: 'c' });
    expect(o('signed_in_phones')).toEqual({ kind: 'phones' });
    expect(o('recovery_code')).toEqual({ kind: 'recovery' });
    expect(o('medications_scheduled')).toEqual({ kind: 'medications' });
    expect(o('profile')).toEqual({ kind: 'profile' });
    expect(o('something_new')).toBeNull();
    expect(o('record_review')).toEqual({ kind: 'documents' }); // no record id: the list, not a broken screen
  });

  it('a recovery-code item opens the recovery code and a course item opens M02', async () => {
    const { n } = await open([recoveryItem(), courseItem({ actions: [] })]);
    await fireEvent.press(screen.getByTestId('nb-row-recovery-open'));
    expect(n.open).toHaveBeenLastCalledWith({ kind: 'recovery' });
    await fireEvent.press(screen.getByTestId('nb-row-course-open'));
    expect(n.open).toHaveBeenLastCalledWith({ kind: 'course', courseId: 'course-a' });
  });

  it('row sizes: quick buttons 40 pt, the ⋯ 44 pt, tap areas 48 pt', () => {
    expect(QUICK_BUTTON_HEIGHT).toBe(40);
    expect(MENU_BUTTON_SIZE).toBe(44);
    expect(TAP_AREA).toBe(48);
  });

  it('the row reads title, detail and time to a screen reader, with Unread first', async () => {
    await open();
    expect(screen.getByTestId('nb-row-ready-open').props.accessibilityLabel).toBe('Unread, Your prescription is ready to check, Dr. Rao · 7 Dec · 3 items to check, 2 h ago');
  });
});

describe('course-ended rows name the medicine from the person\'s own courses', () => {
  it('shows "Testmed A 500 mg course ended today" from courseId, in light and dark', async () => {
    for (const theme of THEMES) {
      await cleanup();
      feedStore.clear();
      await open([courseItem()], { theme });
      await waitFor(() => expect(screen.getByTestId('nb-row-course-title')).toHaveTextContent('Testmed A 500 mg course ended today'));
    }
  });

  it('keeps the dates the server wrote ("on 3 Dec")', async () => {
    await open([courseItem({ title: 'A course ended on 3 Dec' })]);
    await waitFor(() => expect(screen.getByTestId('nb-row-course-title')).toHaveTextContent('Testmed A 500 mg course ended on 3 Dec'));
  });

  it('falls back to the server text when the lookup fails', async () => {
    const meds = medicinesWithCourse();
    meds.failWith = new ApiError(500, 'X', 'x');
    await open([courseItem()], { meds });
    expect(screen.getByTestId('nb-row-course-title')).toHaveTextContent('A course ended today');
  });

  it('falls back when the course is not in the person\'s list', async () => {
    await open([courseItem({ courseId: 'gone' })]);
    expect(screen.getByTestId('nb-row-course-title')).toHaveTextContent('A course ended today');
  });

  it('never adds a name to any other item', async () => {
    await open([readyItem(), phoneItem()]);
    expect(screen.queryByText(/Testmed/)).toBeNull();
  });
});

describe('quick answers', () => {
  it('AT-NB-11: Extend opens M02 with its Extend sheet', async () => {
    const { n, fake } = await open();
    await fireEvent.press(screen.getByTestId('nb-row-course-extend'));
    expect(n.extendCourse).toHaveBeenCalledWith('course-a');
    await tick();
    // Extend itself is M02's; the centre makes no extend call and the item stays until the course is extended.
    expect(fake.calls.map((c) => c.method)).not.toContain('finishCourse');
  });

  it('AT-NB-16: I’ve Finished confirms the course finished and the item becomes Done', async () => {
    const { fake, meds } = await open();
    await fireEvent.press(screen.getByTestId('nb-row-course-finished'));
    await waitFor(() => expect(fake.calls).toContainEqual({ method: 'finishCourse', id: 'course' }));
    await waitFor(() => expect(screen.getByTestId('nb-row-course-title')).toHaveTextContent('Done ✓ · Course finished'));
    expect(screen.queryByTestId('nb-row-course-finished')).toBeNull();
    // It moved from Attention to Updates.
    expect(within(screen.getByTestId('nb-attention')).queryByTestId('nb-row-course-title')).toBeNull();
    noIntakeCalls(meds);
  });

  it('AT-NB-15: This Was Me makes the new-phone item Done', async () => {
    const { fake } = await open();
    await fireEvent.press(screen.getByTestId('nb-row-phone-this_was_me'));
    await waitFor(() => expect(fake.calls).toContainEqual({ method: 'thisWasMe', id: 'phone' }));
    await waitFor(() => expect(screen.getByTestId('nb-row-phone-title')).toHaveTextContent('Done ✓ · Phone confirmed'));
  });

  it('AT-NB-17: Not Me opens that phone\'s sign-out sheet', async () => {
    const { n, fake } = await open();
    await fireEvent.press(screen.getByTestId('nb-row-phone-not_me'));
    expect(n.notMe).toHaveBeenCalledWith('dev-7');
    await tick();
    // It does not complete the item itself: signing the phone out does, on the next read.
    expect(fake.calls.map((c) => c.method)).not.toContain('thisWasMe');
  });

  it('I’ve Finished on a stopped course says so, and nothing is marked', async () => {
    const { fake } = await open();
    fake.failNext.finishCourse = new ApiError(409, 'COURSE_NOT_ACTIVE', 'stopped');
    await fireEvent.press(screen.getByTestId('nb-row-course-finished'));
    await waitFor(() => expect(screen.getByTestId('nb-toast')).toBeTruthy());
    expect(screen.getByTestId('nb-toast-message')).toHaveTextContent(en['nb.courseStopped']);
  });

  it('a failed answer says so and puts the list right', async () => {
    const { fake } = await open();
    fake.failNext.thisWasMe = new ApiError(500, 'X', 'x');
    await fireEvent.press(screen.getByTestId('nb-row-phone-this_was_me'));
    await waitFor(() => expect(screen.getByTestId('nb-toast-message')).toHaveTextContent(en['nb.actionFailed']));
    expect(screen.getByTestId('nb-row-phone-this_was_me')).toBeTruthy();
  });
});

describe('Mark All as Read', () => {
  it('AT-NB-04: clears the dots; Attention items and the bell count stay', async () => {
    const { fake } = await open();
    const before = feedStore.getBell().count;
    expect(before).toBe(3);
    await fireEvent.press(screen.getByTestId('nb-mark-all'));
    await waitFor(() => expect(fake.calls).toContainEqual({ method: 'markAllRead' }));
    await waitFor(() => expect(screen.queryByTestId('nb-mark-all')).toBeNull());
    expect(screen.queryByTestId(/^nb-row-.*-unread$/)).toBeNull();
    expect(screen.getByTestId('nb-row-ready-title')).toBeTruthy();
    expect(screen.getByTestId('nb-row-course-title')).toBeTruthy();
    expect(screen.getByTestId('nb-row-phone-title')).toBeTruthy();
    expect(feedStore.getBell().count).toBe(3);
    expect(feedOf(fake.items).count).toBe(3);
  });
});

describe('dismiss', () => {
  it('AT-NB-05: long press on an unfinished item asks first, naming the place; Dismiss then shows Undo', async () => {
    const { fake } = await open();
    await fireEvent(screen.getByTestId('nb-row-ready-open'), 'longPress');
    expect(screen.getByTestId('nb-confirm-title')).toHaveTextContent('Dismiss?');
    expect(screen.getByTestId('nb-confirm-body')).toHaveTextContent('You can still do this from Records.');
    expect(fake.calls.map((c) => c.method)).not.toContain('dismiss');
    await fireEvent.press(screen.getByText('Dismiss', { exact: true }));
    await waitFor(() => expect(fake.calls).toContainEqual({ method: 'dismiss', id: 'ready' }));
    expect(screen.queryByTestId('nb-row-ready-title')).toBeNull();
    await waitFor(() => expect(screen.getByTestId('nb-undo')).toBeTruthy());
    expect(screen.getByText(en['nb.dismissed'])).toBeTruthy();
  });

  it('Keep leaves it', async () => {
    const { fake } = await open();
    await fireEvent(screen.getByTestId('nb-row-ready-open'), 'longPress');
    await fireEvent.press(screen.getByText('Keep'));
    expect(screen.queryByTestId('nb-confirm')).toBeNull();
    expect(screen.getByTestId('nb-row-ready-title')).toBeTruthy();
    expect(fake.calls.map((c) => c.method)).not.toContain('dismiss');
  });

  it('Undo calls undo-dismiss and the item is back', async () => {
    const { fake } = await open();
    await fireEvent(screen.getByTestId('nb-row-ready-open'), 'longPress');
    await fireEvent.press(screen.getByText('Dismiss', { exact: true }));
    await waitFor(() => expect(screen.getByTestId('nb-undo')).toBeTruthy());
    await fireEvent.press(screen.getByText(en['common.undo']));
    await waitFor(() => expect(fake.calls).toContainEqual({ method: 'undoDismiss', id: 'ready' }));
    await waitFor(() => expect(screen.getByTestId('nb-row-ready-title')).toBeTruthy());
  });

  it('names the right place for each kind', async () => {
    await open([phoneItem(), recoveryItem(), courseItem(), nbItem({ id: 'p', type: 'phone_changed', opens: 'profile' })]);
    const place = async (id: string) => {
      await fireEvent(screen.getByTestId(`nb-row-${id}-open`), 'longPress');
      const body = screen.getByTestId('nb-confirm-body').props.children;
      await fireEvent.press(screen.getByText('Keep'));
      return String(Array.isArray(body) ? body.join('') : body);
    };
    expect(await place('phone')).toContain('Privacy & Security → Signed-in phones');
    expect(await place('recovery')).toContain('Privacy & Security → Recovery code');
    expect(await place('course')).toContain('Medications');
  });

  it('AT-NB-12: the ⋯ menu dismisses without swiping, and offers Mark as Read only when unread', async () => {
    const { fake } = await open([readyItem(), scanItem({ read: true })]);
    await fireEvent.press(screen.getByTestId('nb-row-ready-menu'));
    expect(screen.getByTestId('nb-menu-read')).toBeTruthy();
    expect(screen.getByTestId('nb-menu-dismiss')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('nb-menu-cancel'));
    await fireEvent.press(screen.getByTestId('nb-row-scan-menu'));
    expect(screen.queryByTestId('nb-menu-read')).toBeNull();
    // An Update that is not unfinished dismisses at once, with no question.
    await fireEvent.press(screen.getByTestId('nb-menu-dismiss'));
    await waitFor(() => expect(fake.calls).toContainEqual({ method: 'dismiss', id: 'scan' }));
    expect(screen.queryByTestId('nb-confirm')).toBeNull();
    await waitFor(() => expect(screen.getByTestId('nb-undo')).toBeTruthy());
  });

  it('the ⋯ menu: Mark as Read marks only that item', async () => {
    const { fake } = await open();
    await fireEvent.press(screen.getByTestId('nb-row-ready-menu'));
    await fireEvent.press(screen.getByTestId('nb-menu-read'));
    await waitFor(() => expect(fake.calls).toContainEqual({ method: 'markRead', id: 'ready' }));
    expect(screen.queryByTestId('nb-row-ready-unread')).toBeNull();
    expect(screen.getByTestId('nb-row-course-unread')).toBeTruthy();
  });

  it('a failed dismiss puts the item back and says so', async () => {
    const { fake } = await open();
    fake.failNext.dismiss = new ApiError(500, 'X', 'x');
    await fireEvent(screen.getByTestId('nb-row-ready-open'), 'longPress');
    await fireEvent.press(screen.getByText('Dismiss', { exact: true }));
    await waitFor(() => expect(screen.getByTestId('nb-toast')).toBeTruthy());
    expect(screen.getByTestId('nb-row-ready-title')).toBeTruthy();
  });
});

describe('done items', () => {
  it('several done in a week fold into "N done this week", and open to small greyed rows', async () => {
    await open([readyItem(), doneItem('d1', 'Record checked', 3), doneItem('d2', 'Course extended', 2), doneItem('d3', 'Phones reviewed', 1)]);
    expect(screen.getByText('3 done this week')).toBeTruthy();
    expect(screen.getByTestId('nb-done-summary')).toHaveTextContent('Record checked · Course extended · Phones reviewed');
    expect(screen.queryByTestId('nb-row-d1-title')).toBeNull();
    await fireEvent.press(screen.getByTestId('nb-done-toggle'));
    expect(screen.getByTestId('nb-row-d1-title')).toHaveTextContent('Done ✓ · Record checked');
    expect(screen.getByTestId('nb-row-d2-title')).toHaveTextContent('Done ✓ · Course extended');
    expect(screen.queryByTestId('nb-row-d1-unread')).toBeNull();
    expect(screen.queryByTestId('nb-row-d1-extend')).toBeNull();
    await fireEvent.press(screen.getByTestId('nb-done-toggle'));
    expect(screen.queryByTestId('nb-row-d1-title')).toBeNull();
  });

  it('one done item shows as one small row, not a fold', async () => {
    await open([doneItem('d1', 'Record checked', 3)]);
    expect(screen.queryByTestId('nb-done-group')).toBeNull();
    expect(screen.getByTestId('nb-row-d1-title')).toHaveTextContent('Done ✓ · Record checked');
  });

  it('a done course item still names the medicine', async () => {
    await open([courseItem({ done: true, doneAt: new Date(NB_NOW - 3_600_000).toISOString(), doneLabel: 'Course extended', group: 'updates', actions: [], read: true })]);
    expect(screen.getByTestId('nb-row-course-title')).toHaveTextContent('Done ✓ · Course extended');
    await waitFor(() => expect(screen.getByTestId('nb-row-course-detail')).toHaveTextContent('Testmed A 500 mg course ended today'));
  });
});

describe('refresh, and offline', () => {
  it('reads on open and again on pull-to-refresh', async () => {
    const { fake } = await open();
    const lists = () => fake.calls.filter((c) => c.method === 'list').length;
    expect(lists()).toBe(1);
    fake.items.push(failedItem());
    await pull();
    expect(lists()).toBe(2);
    await waitFor(() => expect(screen.getByTestId('nb-row-failed-title')).toBeTruthy());
  });

  it('offline: the last list from memory, with "Updated 11:20 · will refresh when online"', async () => {
    feedStore.setFeed(feedOf([readyItem(), courseItem(), phoneItem(), scanItem()]), NB_NOW);
    const fake = createFakeNotifications([]);
    fake.offline = true;
    await render(
      wrap('light', <CentreContainer nav={nav()} deps={{ api: fake, medicines: medicinesWithCourse().api, readPhoneProblem: async () => null, now: () => NB_NOW + 600_000, zone: NB_ZONE }} />),
    );
    await waitFor(() => expect(screen.getByTestId('nb-updated')).toBeTruthy());
    expect(screen.getByTestId('nb-updated')).toHaveTextContent('Updated 11:20 · will refresh when online');
    expect(screen.getByTestId('nb-row-ready-title')).toBeTruthy();
    expect(screen.queryByTestId('nb-failed')).toBeNull();
    // Back online: the next read replaces it and the note goes.
    fake.offline = false;
    fake.items.splice(0, fake.items.length, readyItem());
    await pull();
    await waitFor(() => expect(screen.queryByTestId('nb-updated')).toBeNull());
  });

  it('offline with nothing cached: a calm try-again state, not an empty list', async () => {
    const fake = createFakeNotifications([]);
    fake.offline = true;
    await render(wrap('light', <CentreContainer nav={nav()} deps={{ api: fake, medicines: medicinesWithCourse().api, readPhoneProblem: async () => null, now: () => NB_NOW, zone: NB_ZONE }} />));
    await waitFor(() => expect(screen.getByTestId('nb-failed')).toBeTruthy());
    expect(screen.queryByTestId('nb-empty')).toBeNull();
  });

  it('the cached feed belongs to the signed-in person: sign-out empties it', async () => {
    feedStore.setFeed(feedOf([readyItem(), courseItem()]), NB_NOW);
    expect(feedStore.getBell().count).toBe(2);
    const { authService } = await import('../../services/auth/auth-service');
    const internals = authService as unknown as { currentSession: unknown; notifyListeners: () => void };
    internals.currentSession = { userId: 'someone-else', email: 'x@example.invalid', fullName: 'Bina Test', patientProfileId: 'p', accessToken: 't', expiresAt: 4_102_444_800 };
    internals.notifyListeners();
    expect(feedStore.getFeed()).toBeUndefined();
    expect(feedStore.getBell().count).toBe(0);
    internals.currentSession = null;
    internals.notifyListeners();
  });
});

describe('AT-NB-03: a missed or unanswered reminder is never an item', () => {
  it('a Not confirmed dose on Today adds nothing to the bell or the list', async () => {
    const meds = createFakeMedicines([fakeCourse({ id: 'course-a', nameAsWritten: 'Testmed A 500 mg' })]);
    const { fake } = await open([], { meds });
    expect(screen.getByTestId('nb-empty')).toBeTruthy();
    expect(screen.queryByText(/missed|Missed|Not confirmed|Taken/)).toBeNull();
    expect(feedStore.getBell().count).toBe(0);
    // The screen asks the notifications API and, only for names, the course list. It never reads a dose or an intake.
    expect(fake.calls.every((c) => ['list'].includes(c.method))).toBe(true);
    expect(meds.calls.map((c) => c.method).filter((m) => !/listCourses/.test(m))).toEqual([]);
    noIntakeCalls(meds);
  });

  it('every answer on the screen leaves the medicines API with no intake call', async () => {
    const { fake, meds } = await open();
    await fireEvent.press(screen.getByTestId('nb-row-phone-this_was_me'));
    await waitFor(() => expect(fake.calls.map((c) => c.method)).toContain('thisWasMe'));
    await fireEvent.press(screen.getByTestId('nb-row-course-finished'));
    await waitFor(() => expect(fake.calls.map((c) => c.method)).toContain('finishCourse'));
    await fireEvent.press(screen.getByTestId('nb-mark-all'));
    await tick();
    noIntakeCalls(meds);
    expect(meds.calls.map((c) => c.method).filter((m) => !/listCourses/.test(m))).toEqual([]);
  });
});

describe('the preview states say what the board says', () => {
  it('main: three Attention items, quick answers, a done fold and an Earlier update', async () => {
    await render(<NotificationCentrePreview state="main" />);
    expect(screen.getByTestId('nb-row-ready-title')).toBeTruthy();
    expect(screen.getByTestId('nb-row-course-title')).toHaveTextContent('Testmed A course ended today');
    expect(screen.getByTestId('nb-row-course-extend')).toHaveTextContent('Extend');
    expect(screen.getByTestId('nb-row-course-finished')).toHaveTextContent('I’ve Finished');
    expect(screen.getByTestId('nb-row-phone-this_was_me')).toHaveTextContent('This Was Me');
    expect(screen.getByTestId('nb-row-phone-not_me')).toHaveTextContent('Not Me');
    expect(screen.getByText('3 done this week')).toBeTruthy();
  });

  it('offline preview carries the stamp, undo carries the toast, dismiss carries the question', async () => {
    await render(<NotificationCentrePreview state="offline" theme="dark" />);
    expect(screen.getByTestId('nb-updated')).toHaveTextContent('Updated 11:20 · will refresh when online');
    await cleanup();
    await render(<NotificationCentrePreview state="undo" />);
    expect(screen.getByTestId('nb-undo')).toBeTruthy();
    await cleanup();
    await render(<NotificationCentrePreview state="dismiss" />);
    expect(screen.getByTestId('nb-confirm-body')).toHaveTextContent('You can still do this from Records.');
  });

  it('nine: 12 unfinished items still list in full', async () => {
    await render(<NotificationCentrePreview state="nine" />);
    expect(within(screen.getByTestId('nb-attention')).getAllByTestId(/^nb-row-many-\d+-title$/)).toHaveLength(12);
  });

  it('has a preview state for every NB-01 state', () => {
    for (const s of ['today', 'main', 'more', 'menu', 'dismiss', 'undo', 'done', 'empty', 'offline', 'updatesOnly', 'phone']) {
      expect(NB_PREVIEW_STATES[s]).toBeTypeOf('function');
    }
  });
});

describe('D3: NB-01 grouped card, quiet buttons, icon colours (A-NB-01, A-NB-02, A-NB-03)', () => {
  it('Attention items share one card, in order, with no chevron on a row', async () => {
    await render(<NotificationCentrePreview state="main" />);
    const card = screen.getByTestId('nb-attention-card');
    expect(within(card).getAllByTestId(/^nb-row-[a-z0-9-]+-title$/)).toHaveLength(3);
    expect(screen.queryByTestId('nb-row-ready-chevron')).toBeNull();
  });

  it('the quick answers are the same quiet pill: none is filled with the primary colour, each is 40 pt', async () => {
    await render(<NotificationCentrePreview state="main" />);
    const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as { backgroundColor?: string; minHeight?: number };
    const a = flat('nb-row-course-extend');
    const b = flat('nb-row-course-finished');
    expect(a.backgroundColor).toBe(b.backgroundColor);
    expect(a.minHeight).toBe(QUICK_BUTTON_HEIGHT);
    expect(flat('nb-row-phone-this_was_me').backgroundColor).toBe(flat('nb-row-phone-not_me').backgroundColor);
  });

  it('the unread dot is drawn at the left edge, inside the row', async () => {
    await render(<NotificationCentrePreview state="main" />);
    const dot = StyleSheet.flatten(screen.getByTestId('nb-row-ready-unread', HIDDEN).props.style) as { position?: string; left?: number };
    expect(dot.position).toBe('absolute');
    expect(dot.left).toBeLessThan(12);
  });

  it('the Done row folds to one check-tile row with a count, and Updates rows keep their detail line', async () => {
    await render(<NotificationCentrePreview state="main" />);
    expect(screen.getByTestId('nb-done-toggle')).toHaveTextContent(/3 done this week/);
    expect(screen.getByTestId('nb-row-scan-detail')).toHaveTextContent('City Imaging · 9 Jan');
  });

  it('icon tiles are coloured by type: amber for course ended and a new phone, blue for a record, grey for plain news, green when done', () => {
    expect(toneFor('course_ended')).toBe('amber');
    expect(toneFor('new_phone')).toBe('amber');
    expect(toneFor('record_ready')).toBe('blue');
    expect(toneFor('reading_nothing_to_check')).toBe('neutral');
    expect(toneFor('record_ready', true)).toBe('green');
  });
});

describe('strings go through t()', () => {
  it('the screen has every word it shows in the catalog', () => {
    expect(t('nb.markAll')).toBe('Mark All as Read');
    expect(t('nb.updatedAt', { time: '11:20' })).toBe('Updated 11:20 · will refresh when online');
    expect(FAKE_TZ).toBe(NB_ZONE);
  });
});
