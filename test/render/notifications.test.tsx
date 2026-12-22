// Phase 8 T3: PR-05 Screens A to C, the Today card and the record-checking reminder, drawn in light and dark
// from every §6 state, plus the AT-PR5 tests a render test can show. Synthetic data only. Nothing here may call
// an intake route: the fake medicines API logs every call and the tests check it.
import React from 'react';
import { Pressable, Text } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { en, t } from '../../design/strings';
import { NOTIFICATION_STATE_NAMES, NotificationsPreview, PREVIEW_COURSES } from '../../features/dev-preview/NotificationsPreview';
import { createFakeMedicines, fakeCourse, FAKE_TZ } from '../../features/dev-preview/medicinesFake';
import {
  MedicineRemindersContainer,
  NotificationsContainer,
  ReminderHelpContainer,
  type NotificationsNav,
} from '../../features/notifications/NotificationsScreen';
import { ReminderLine, useFinishReminder } from '../../features/notifications/FinishReminder';
import { TodayReminderCardView, useTodayReminderCard } from '../../features/notifications/TodayReminderCard';
import { MedicineDetailContainer } from '../../features/medicines/MedicineDetailScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { SettingsScreen } from '../../features/settings/SettingsScreen';
import { setDeviceRemindersSource } from '../../services/reminders/device';
import { setNotificationsModuleForTesting } from '../../services/reminders/native';
import { resetPermissionAskedForTesting } from '../../services/reminders/permission';
import { resetShowMedicineNames } from '../../services/reminders/settings';
import { TODAY_CARD_DISMISS_KEY } from '../../services/reminders/dismissal';
import { setCheckReminderSink } from '../../services/reminders/checkReminder';
import { fakeNotifications } from '../reminders/support';

const THEMES: ThemeName[] = ['light', 'dark'];
const wrap = (theme: ThemeName, node: React.ReactElement) => <ThemeProvider scheme={theme}>{node}</ThemeProvider>;
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const nav = (): NotificationsNav => ({ back: vi.fn(), openMedicines: vi.fn(), openHelp: vi.fn(), openMedicine: vi.fn(), addMedicine: vi.fn(), checkSchedule: vi.fn() });
const sched = (over: object = {}) => ({
  version: 1, asNeeded: false, times: ['08:00', '20:00'], days: [], intervalDays: null, everyHours: null,
  startDate: '2026-11-01', endDate: null, timeZone: FAKE_TZ, remindersOn: false, ...over,
});
const seed = () => [
  fakeCourse({ id: 'a', nameAsWritten: 'Testmed A 500 mg', strength: '500 mg', schedule: sched({ remindersOn: true }) as never }),
  fakeCourse({ id: 'b', nameAsWritten: 'Testmed B', schedule: sched() as never }),
  fakeCourse({ id: 'c', nameAsWritten: 'Testmed C', schedule: sched({ times: ['06:00', '12:00'], everyHours: { hours: 6, from: '06:00', to: '12:00' } }) as never }),
  fakeCourse({ id: 'p', nameAsWritten: 'Testmed P paused', status: 'PAUSED', schedule: sched() as never }),
];
const noIntakeCalls = (f: ReturnType<typeof createFakeMedicines>) => expect(f.calls.filter((c) => /ntake/.test(c.method))).toEqual([]);

let n: ReturnType<typeof fakeNotifications>;
beforeEach(async () => {
  await AsyncStorage.clear();
  await resetPermissionAskedForTesting();
  await resetShowMedicineNames();
  setDeviceRemindersSource(null);
  setCheckReminderSink(null);
  n = fakeNotifications();
  setNotificationsModuleForTesting(n.mod);
});
afterEach(() => {
  cleanup();
  setNotificationsModuleForTesting(null);
  setDeviceRemindersSource(null);
  vi.restoreAllMocks();
});

describe('every PR-05 state draws, light and dark (§6)', () => {
  for (const theme of THEMES) {
    for (const state of NOTIFICATION_STATE_NAMES) {
      it(`${state} in ${theme}`, async () => {
        await render(<NotificationsPreview state={state} theme={theme} />);
        expect(screen.getByTestId(`notifications-preview-${state}`)).toBeTruthy();
      });
    }
  }
});

describe('Screen A states', () => {
  const show = async (state: string, theme: ThemeName = 'light') => render(<NotificationsPreview state={state} theme={theme} />);

  it('all well: no problem card, the rows, the footnotes and the Always on account row', async () => {
    await show('main');
    expect(screen.queryByTestId('pn-problem')).toBeNull();
    expect(screen.getByTestId('pn-medicines-subtitle')).toHaveTextContent('On for 3 of 5 medicines');
    expect(screen.getByTestId('pn-test')).toBeTruthy();
    expect(screen.getByTestId('pn-help')).toBeTruthy();
    // One phone too: this switch is where the person turns reminders off.
    expect(screen.getByTestId('pn-phone-switch').props.value).toBe(true);
    expect(screen.getByTestId('pn-account-always')).toHaveTextContent('Always on');
    expect(screen.queryByTestId('pn-account-switch')).toBeNull();
    expect(screen.getByText(en['pn.foot.sound'])).toBeTruthy();
    expect(screen.getByText(en['pn.foot.marketing'])).toBeTruthy();
  });

  it('AT-PR5-01: notifications off shows the amber card, hides the test row', async () => {
    await show('blocked');
    expect(screen.getByTestId('pn-problem-title')).toHaveTextContent('Reminders can’t reach you');
    expect(screen.getByTestId('pn-problem-action')).toHaveTextContent('Open Phone Settings');
    expect(screen.queryByTestId('pn-test')).toBeNull();
    expect(screen.getByTestId('pn-help')).toBeTruthy();
  });

  it('AT-PR5-10: alarms not allowed says Reminders may arrive late', async () => {
    await show('late', 'dark');
    expect(screen.getByTestId('pn-problem-title')).toHaveTextContent('Reminders may arrive late on this phone');
    expect(screen.getByTestId('pn-problem-body')).toHaveTextContent('Allow Ayoreni to set alarms and reminders.');
  });

  it('AT-PR5-18: a second phone names the phone that rings; medicine reminders stay usable', async () => {
    await show('second');
    expect(screen.getByTestId('pn-phone-switch-detail')).toHaveTextContent('Reminders ring on iPhone 15');
    expect(screen.getByTestId('pn-phone-switch').props.value).toBe(false);
    expect(screen.getByTestId('pn-medicines')).toBeTruthy();
    expect(screen.getByTestId('pn-test').props.accessibilityState.disabled).toBe(true);
  });

  it('AT-PR5-03 and AT-PR5-11: names off by default, generic preview, "Show medicine names, off"', async () => {
    await show('main');
    expect(screen.getByTestId('pn-preview-title')).toHaveTextContent('Time for your medicine');
    expect(screen.getByTestId('pn-preview-body')).toHaveTextContent('Open Ayoreni to see which ones');
    const sw = screen.getByTestId('pn-names-switch');
    expect(sw.props.accessibilityLabel).toBe('Show medicine names');
    expect(sw.props.accessibilityState.checked).toBe(false);
    expect(screen.getByTestId('pn-names-switch-detail')).toHaveTextContent('Off');
    expect(screen.getByText('Your phone’s own preview settings also apply.')).toBeTruthy();
  });

  it('names on: the preview shows the Medications name and strength', async () => {
    await show('nameson');
    expect(screen.getByTestId('pn-preview-title')).toHaveTextContent('Time for Testmed A 500 mg');
    expect(screen.queryByTestId('pn-preview-body')).toBeNull();
  });

  it('the show-names confirm mentions the watch, with Show Names and Keep Hidden', async () => {
    await show('namesconfirm');
    expect(screen.getByText('Show medicine names on the lock screen?')).toBeTruthy();
    expect(screen.getByText(/or your watch/)).toBeTruthy();
    expect(screen.getByTestId('pn-names-confirm-risk')).toHaveTextContent('Show Names');
    expect(screen.getByTestId('pn-names-confirm-main')).toHaveTextContent('Keep Hidden');
  });

  it('test sent toast, and the Settings row when blocked is amber', async () => {
    await show('testsent');
    expect(screen.getByTestId('pn-toast-message')).toHaveTextContent('Test sent. Check your notifications.');
    await screen.unmount();
    await show('settingsrow');
    expect(screen.getByTestId('settings-row-notifications-subtitle')).toHaveTextContent('Off for Ayoreni on this phone');
  });
});

describe('Screen A container', () => {
  it('AT-PR5-02: turning names on asks first; Keep Hidden leaves them off; Show Names turns them on', async () => {
    const f = createFakeMedicines(seed());
    await render(wrap('light', <NotificationsContainer nav={nav()} api={f.api} />));
    await waitFor(() => expect(screen.getByTestId('pn-medicines-subtitle')).toHaveTextContent('On for 1 of 3 medicines'));
    await fireEvent(screen.getByTestId('pn-names-switch'), 'valueChange', true);
    expect(screen.getByTestId('pn-names-confirm')).toBeTruthy();
    expect(screen.getByTestId('pn-names-switch').props.value).toBe(false);
    await fireEvent.press(screen.getByTestId('pn-names-confirm-main'));
    expect(screen.getByTestId('pn-names-switch').props.value).toBe(false);
    await fireEvent(screen.getByTestId('pn-names-switch'), 'valueChange', true);
    await fireEvent.press(screen.getByTestId('pn-names-confirm-risk'));
    await waitFor(() => expect(screen.getByTestId('pn-names-switch').props.value).toBe(true));
    expect(screen.getByTestId('pn-preview-title')).toHaveTextContent('Time for Testmed A 500 mg');
    // Turning it off needs no confirm.
    await fireEvent(screen.getByTestId('pn-names-switch'), 'valueChange', false);
    await waitFor(() => expect(screen.getByTestId('pn-names-switch').props.value).toBe(false));
    noIntakeCalls(f);
  });

  it('AT-PR5-07 and AT-PR5-17: Send a Test Reminder schedules one in about 5 s, shows a toast and changes no dose', async () => {
    const f = createFakeMedicines(seed());
    await render(wrap('light', <NotificationsContainer nav={nav()} api={f.api} />));
    await waitFor(() => expect(screen.getByTestId('pn-medicines-subtitle')).toHaveTextContent(/On for 1 of 3/));
    await fireEvent.press(screen.getByTestId('pn-test'));
    await waitFor(() => expect(screen.getByTestId('pn-toast-message')).toHaveTextContent('Test sent. Check your notifications.'));
    const reqs = [...n.store.values()];
    expect(reqs).toHaveLength(1);
    expect(reqs[0]!.content.title).toBe('Time for your medicine (test)');
    expect(reqs[0]!.trigger).toMatchObject({ seconds: 5 });
    // The foreground handler shows a banner while Ayoreni is open.
    const shown = await (n.mod.setNotificationHandler.mock.calls[0]![0] as { handleNotification: () => Promise<{ shouldShowBanner: boolean }> }).handleNotification();
    expect(shown.shouldShowBanner).toBe(true);
    noIntakeCalls(f);
    expect(f.calls.filter((c) => /edit|create|pause|stop|complete|extend/.test(c.method))).toEqual([]);
  });

  it('AT-PR5-01: with notifications blocked the card shows and the test row is gone', async () => {
    n.setStatus('denied');
    n.mod.getPermissionsAsync.mockImplementation(async () => ({ status: 'denied', canAskAgain: false }));
    await render(wrap('light', <NotificationsContainer nav={nav()} api={createFakeMedicines(seed()).api} />));
    await screen.findByTestId('pn-problem');
    expect(screen.queryByTestId('pn-test')).toBeNull();
  });

  it('AT-PR5-12: a second phone shows the row, and the switch writes the server setting', async () => {
    const setOn = vi.fn(async () => undefined);
    setDeviceRemindersSource({ isOn: async () => false, setOn, phonesSignedIn: async () => 2, ringingPhoneName: async () => 'iPhone 15' });
    await render(wrap('light', <NotificationsContainer nav={nav()} api={createFakeMedicines(seed()).api} />));
    await waitFor(() => expect(screen.getByTestId('pn-phone-switch-detail')).toHaveTextContent('Reminders ring on iPhone 15'));
    await fireEvent(screen.getByTestId('pn-phone-switch'), 'valueChange', true);
    await waitFor(() => expect(setOn).toHaveBeenCalledWith(true));
  });

  it('the row is not shown with one phone', async () => {
    setDeviceRemindersSource({ isOn: async () => true, phonesSignedIn: async () => 1 });
    await render(wrap('light', <NotificationsContainer nav={nav()} api={createFakeMedicines(seed()).api} />));
    await tick();
    expect(screen.queryByTestId('pn-phone-switch')).toBeNull();
  });

  it('Settings shows the Notifications row with the names variant and opens Screen A', async () => {
    const open = vi.fn();
    await render(wrap('light', <SettingsScreen onBack={() => {}} onNotifications={open} />));
    await waitFor(() => expect(screen.getByTestId('settings-row-notifications-subtitle')).toHaveTextContent('Medicine names hidden on lock screen'));
    await fireEvent.press(screen.getByTestId('settings-row-notifications'));
    expect(open).toHaveBeenCalled();
  });
});

describe('Screen B', () => {
  const show = async (f = createFakeMedicines(seed()), theme: ThemeName = 'light') => {
    const nv = nav();
    await render(wrap(theme, <MedicineRemindersContainer nav={nv} api={f.api} />));
    await screen.findByTestId('pn-b-list');
    return { f, nv };
  };

  it('AT-PR5-05: lists active scheduled medicines only, with times and the every-few-hours line', async () => {
    const { nv } = await show();
    expect(screen.getByTestId('pn-b-row-a')).toBeTruthy();
    expect(screen.getByTestId('pn-b-times-a')).toHaveTextContent('8:00 AM · 8:00 PM');
    expect(screen.queryByTestId('pn-b-row-p')).toBeNull();
    expect(screen.getByTestId('pn-b-times-c')).toHaveTextContent('Every 6 hours');
    expect(screen.getByTestId('pn-b-every-c')).toHaveTextContent(/Every dose/);
    await fireEvent.press(screen.getByTestId('pn-b-change-c'));
    expect(nv.openMedicine).toHaveBeenCalledWith('c');
    await fireEvent.press(screen.getByTestId('pn-b-open-a'));
    expect(nv.openMedicine).toHaveBeenCalledWith('a');
    expect(screen.getByTestId('pn-b-foot')).toHaveTextContent(/Tap a medicine to change its times/);
  });

  it('turning a switch on writes remindersOn through PATCH /reminders (no schedule edit), asks permission once, writes no intake', async () => {
    n.setStatus('undetermined');
    let asked = 0;
    n.mod.getPermissionsAsync.mockImplementation(async () => ({ status: asked ? 'granted' : 'undetermined', canAskAgain: true }));
    n.mod.requestPermissionsAsync.mockImplementation(async () => {
      asked++;
      return { status: 'granted', canAskAgain: true };
    });
    const { f } = await show();
    await fireEvent(screen.getByTestId('pn-b-switch-b'), 'valueChange', true);
    await waitFor(() => expect(screen.getByTestId('pn-b-switch-b').props.value).toBe(true));
    expect(f.calls.filter((c) => c.method === 'setReminders' && c.id === 'b')).toHaveLength(1);
    expect(f.calls.filter((c) => c.method === 'editSchedule')).toHaveLength(0);
    expect(f.courses.find((c) => c.id === 'b')!.schedule).toMatchObject({ remindersOn: true, times: ['08:00', '20:00'] });
    expect(n.mod.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    await fireEvent(screen.getByTestId('pn-b-switch-c'), 'valueChange', true);
    await waitFor(() => expect(screen.getByTestId('pn-b-switch-c').props.value).toBe(true));
    expect(n.mod.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    noIntakeCalls(f);
  });

  it('AT-PR5-04: turning one off writes it off, with no confirm, and nothing else changes', async () => {
    const { f } = await show();
    await fireEvent(screen.getByTestId('pn-b-switch-a'), 'valueChange', false);
    await waitFor(() => expect(screen.getByTestId('pn-b-switch-a').props.value).toBe(false));
    expect(f.courses.find((c) => c.id === 'a')!.schedule?.remindersOn).toBe(false);
    expect(f.courses.find((c) => c.id === 'a')!.status).toBe('ACTIVE');
    expect(f.calls.filter((c) => c.method === 'setReminders')).toHaveLength(1);
    expect(f.calls.filter((c) => c.method === 'editSchedule')).toHaveLength(0);
    noIntakeCalls(f);
  });

  it('a declined permission keeps the choice and says the reminder cannot ring yet', async () => {
    n.setStatus('undetermined');
    n.mod.getPermissionsAsync.mockImplementation(async () => ({ status: 'undetermined', canAskAgain: true }));
    n.mod.requestPermissionsAsync.mockImplementation(async () => ({ status: 'denied', canAskAgain: false }));
    await show();
    await fireEvent(screen.getByTestId('pn-b-switch-b'), 'valueChange', true);
    await screen.findByTestId('pn-b-notice');
    expect(screen.getByTestId('pn-b-switch-b').props.value).toBe(true);
    expect(screen.getByTestId('pn-b-notice')).toHaveTextContent(/Notifications are off for Ayoreni/);
  });

  it('a failed save leaves the switch as it was and says so', async () => {
    const f = createFakeMedicines(seed());
    await show(f);
    f.failWith = new Error('network');
    await fireEvent(screen.getByTestId('pn-b-switch-b'), 'valueChange', true);
    await screen.findByTestId('pn-b-notice');
    expect(screen.getByTestId('pn-b-notice')).toHaveTextContent(/didn’t save/);
    expect(screen.getByTestId('pn-b-switch-b').props.value).toBe(false);
  });

  it('empty: the sentence and Add Medicine', async () => {
    const f = createFakeMedicines([]);
    const nv = nav();
    await render(wrap('dark', <MedicineRemindersContainer nav={nv} api={f.api} />));
    await screen.findByTestId('pn-b-empty');
    expect(screen.getByTestId('pn-b-empty-text')).toHaveTextContent('No medicines with a schedule yet.');
    await fireEvent.press(screen.getByTestId('pn-b-add'));
    expect(nv.addMedicine).toHaveBeenCalled();
  });

  it('after reactivation: every switch is off with the "Your schedule is back" note and Check Schedule', async () => {
    await render(<NotificationsPreview state="reactivated" />);
    expect(screen.getByText('Your schedule is back')).toBeTruthy();
    expect(screen.getByTestId('pn-b-check')).toHaveTextContent('Check Schedule');
    for (const c of PREVIEW_COURSES) expect(screen.getByTestId(`pn-b-switch-${c.id}`).props.value).toBe(false);
  });
});

describe('Screen C', () => {
  it('failing checks first; passing checks last; the test button when notifications can arrive', async () => {
    await render(<NotificationsPreview state="help-android" />);
    const order = screen.getAllByTestId(/^pn-c-(notifications|alarms|battery|focus|phone)$/).map((e) => e.props.testID);
    expect(order).toEqual(['pn-c-alarms', 'pn-c-battery', 'pn-c-notifications']);
    expect(screen.getByTestId('pn-c-alarms-title')).toHaveTextContent('Alarms & reminders not allowed');
    expect(screen.getByTestId('pn-c-test')).toBeTruthy();
  });

  it('iPhone variant: Focus guidance with Open Phone Settings', async () => {
    await render(<NotificationsPreview state="help-iphone" theme="dark" />);
    expect(screen.getByTestId('pn-c-focus-body')).toHaveTextContent(/Time Sensitive/);
    expect(screen.queryByTestId('pn-c-alarms')).toBeNull();
    expect(screen.getByTestId('pn-c-focus-action')).toHaveTextContent('Open Phone Settings');
  });

  it('blocked notifications hide the test button; a second phone that is off offers Turn On', async () => {
    await render(<NotificationsPreview state="help-android-failing" />);
    expect(screen.queryByTestId('pn-c-test')).toBeNull();
    expect(screen.getByTestId('pn-c-phone-action')).toHaveTextContent('Turn On');
  });

  it('the maker battery steps are plain text with no link (no article route yet)', async () => {
    await render(<NotificationsPreview state="help-android" />);
    expect(screen.getByTestId('pn-c-battery-body')).toBeTruthy();
    expect(screen.queryByTestId('pn-c-battery-action')).toBeNull();
  });

  it('container: Turn On sets this phone on; the test sends a (test) notification', async () => {
    const setOn = vi.fn(async () => undefined);
    setDeviceRemindersSource({ isOn: async () => false, setOn, phonesSignedIn: async () => 2, ringingPhoneName: async () => 'iPhone 15' });
    await render(wrap('light', <ReminderHelpContainer nav={nav()} api={createFakeMedicines(seed()).api} />));
    const turnOn = await screen.findByTestId('pn-c-phone-action');
    await fireEvent.press(turnOn);
    await waitFor(() => expect(setOn).toHaveBeenCalledWith(true));
    await fireEvent.press(screen.getByTestId('pn-c-test'));
    await waitFor(() => expect([...n.store.values()].some((r) => String(r.content.title).endsWith('(test)'))).toBe(true));
  });
});

describe('Today card (D12, AT-PR5-15)', () => {
  it('shows the words and both buttons, in light and dark', async () => {
    for (const theme of THEMES) {
      const fix = vi.fn();
      const later = vi.fn();
      await render(wrap(theme, <TodayReminderCardView reason="notifications_off" onFix={fix} onNotNow={later} />));
      expect(screen.getByTestId('today-reminders-card-title')).toHaveTextContent('Reminders can’t reach you');
      expect(screen.getByTestId('today-reminders-card-body')).toHaveTextContent('Notifications are off for Ayoreni on this phone.');
      await fireEvent.press(screen.getByTestId('today-reminders-card-action'));
      await fireEvent.press(screen.getByTestId('today-reminders-card-secondary'));
      expect(fix).toHaveBeenCalledTimes(1);
      expect(later).toHaveBeenCalledTimes(1);
      await screen.unmount();
    }
  });

  function Probe({ api }: { api: ReturnType<typeof createFakeMedicines>['api'] }) {
    const { reason, dismiss } = useTodayReminderCard(api, () => 1_000);
    return reason ? <TodayReminderCardView reason={reason} onFix={() => {}} onNotNow={() => void dismiss()} /> : null;
  }

  it('shows when reminders are on and notifications are blocked; Not Now hides it for 7 days and changes no dose', async () => {
    n.mod.getPermissionsAsync.mockImplementation(async () => ({ status: 'denied', canAskAgain: false }));
    const f = createFakeMedicines(seed());
    await render(wrap('light', <Probe api={f.api} />));
    await screen.findByTestId('today-reminders-card');
    await fireEvent.press(screen.getByTestId('today-reminders-card-secondary'));
    await waitFor(() => expect(screen.queryByTestId('today-reminders-card')).toBeNull());
    expect(await AsyncStorage.getItem(TODAY_CARD_DISMISS_KEY)).toBe('1000');
    noIntakeCalls(f);
    await screen.unmount();
    await render(wrap('light', <Probe api={f.api} />));
    await tick();
    expect(screen.queryByTestId('today-reminders-card')).toBeNull();
  });

  it('does not show when no medicine has reminders on, or when notifications work', async () => {
    n.mod.getPermissionsAsync.mockImplementation(async () => ({ status: 'denied', canAskAgain: false }));
    const off = createFakeMedicines(seed().map((c) => ({ ...c, schedule: { ...c.schedule!, remindersOn: false } })));
    await render(wrap('light', <Probe api={off.api} />));
    await tick();
    expect(screen.queryByTestId('today-reminders-card')).toBeNull();
    await screen.unmount();
    n.mod.getPermissionsAsync.mockImplementation(async () => ({ status: 'granted', canAskAgain: true }));
    await render(wrap('light', <Probe api={createFakeMedicines(seed()).api} />));
    await tick();
    expect(screen.queryByTestId('today-reminders-card')).toBeNull();
  });
});

describe('M02 reminder switch (D5, D6)', () => {
  const open = async (f: ReturnType<typeof createFakeMedicines>, id = 'a') => {
    await render(
      wrap(
        'light',
        <MedicineDetailContainer
          id={id}
          nav={{ back: vi.fn(), openSchedule: vi.fn(), openRecord: vi.fn(), viewReaction: vi.fn() }}
          api={f.api}
          notices={new MedicineNoticeStore()}
          now={() => Date.parse('2026-11-06T10:30:00+05:30')}
        />,
      ),
    );
    await screen.findByTestId('med-detail-reminders-switch');
  };

  it('writes remindersOn through the schedule edit and never an intake', async () => {
    const f = createFakeMedicines(seed());
    await open(f, 'b');
    expect(screen.getByTestId('med-detail-reminders-switch').props.value).toBe(false);
    await fireEvent(screen.getByTestId('med-detail-reminders-switch'), 'valueChange', true);
    await waitFor(() => expect(f.courses.find((c) => c.id === 'b')!.schedule?.remindersOn).toBe(true));
    await waitFor(() => expect(screen.getByTestId('med-detail-reminders-switch').props.value).toBe(true));
    noIntakeCalls(f);
  });

  it('every-few-hours: "Every dose · Change" opens the choice and writes everyHoursReminder', async () => {
    const f = createFakeMedicines(seed());
    const edit = vi.spyOn(f.api, 'setReminders');
    const put = vi.spyOn(f.api, 'editSchedule');
    await open(f, 'c');
    expect(screen.getByTestId('med-detail-every')).toHaveTextContent(/Every dose/);
    await fireEvent.press(screen.getByTestId('med-detail-every-change'));
    await fireEvent.press(screen.getByTestId('med-detail-every-first_dose'));
    await waitFor(() => expect(edit).toHaveBeenCalledTimes(1));
    expect(edit.mock.calls[0]![1]).toEqual({ everyHoursReminder: 'first_dose' });
    expect(put).not.toHaveBeenCalled();
    noIntakeCalls(f);
  });

  it('a paused medicine has no switch', async () => {
    const f = createFakeMedicines(seed());
    await render(
      wrap('light', <MedicineDetailContainer id="p" nav={{ back: vi.fn(), openSchedule: vi.fn(), openRecord: vi.fn(), viewReaction: vi.fn() }} api={f.api} notices={new MedicineNoticeStore()} now={() => Date.parse('2026-11-06T10:30:00+05:30')} />),
    );
    await screen.findByTestId('med-detail-reminders');
    expect(screen.queryByTestId('med-detail-reminders-switch')).toBeNull();
  });
});

// The one-time sheet (RX-VER-14, D5). The harness is the screen's own wiring: a Remind Me button, the reminder line and the sheet.
function ReminderHarness({ recordId, serverAt, now }: { recordId: string; serverAt?: string | null; now?: () => number }) {
  const r = useFinishReminder({ recordId, serverAt, now });
  return (
    <>
      <Pressable testID="remind-open" onPress={r.openSheet}>
        <Text>Remind Me</Text>
      </Pressable>
      <ReminderLine reminder={r} />
      {r.sheet}
    </>
  );
}

describe('record-checking reminder (D13, one-time sheet)', () => {
  const NOW_MS = new Date(2026, 10, 6, 10, 30).getTime();

  it('is off by default; the sheet offers Tomorrow, In 3 days, In 1 week, Choose a date and Don\'t Remind Me; Set Reminder schedules one generic notification', async () => {
    const put = vi.fn(async (_id: string, _at: string): Promise<void> => undefined);
    setCheckReminderSink({ put, remove: vi.fn(async () => undefined) });
    await render(wrap('light', <ReminderHarness recordId="rec-1" now={() => NOW_MS} />));
    expect(screen.queryByTestId('rec-reminder-line')).toBeNull();
    await fireEvent.press(screen.getByTestId('remind-open'));
    for (const choice of ['tomorrow', 'in3', 'week', 'date']) expect(await screen.findByTestId(`remind-${choice}`)).toBeTruthy();
    expect(screen.getByTestId('remind-dont')).toBeTruthy();
    expect(screen.getByTestId('remind-time')).toHaveTextContent('9:00 AM');
    await fireEvent.press(screen.getByTestId('remind-in3'));
    await fireEvent.press(screen.getByTestId('remind-set'));
    await screen.findByTestId('rec-reminder-line');
    // 6 Nov + 3 days, 9:00 AM.
    expect(screen.getByTestId('rec-reminder-line')).toHaveTextContent(/Reminder · .*9 Nov, 9:00 AM/);
    expect(put).toHaveBeenCalledTimes(1);
    expect(new Date(put.mock.calls[0]![1]).getTime()).toBe(new Date(2026, 10, 9, 9, 0).getTime());
    const req = n.store.get('ayo-chk-rec-1')!;
    expect(req.content.title).toBe('You have a record to finish checking');
    // Remove: nothing is left on the phone.
    await fireEvent.press(screen.getByTestId('rec-reminder-remove'));
    await waitFor(() => expect(screen.queryByTestId('rec-reminder-line')).toBeNull());
    expect(n.store.size).toBe(0);
  });

  it('Change replaces the reminder: still one', async () => {
    await render(wrap('light', <ReminderHarness recordId="rec-4" now={() => NOW_MS} />));
    await fireEvent.press(screen.getByTestId('remind-open'));
    await fireEvent.press(await screen.findByTestId('remind-week'));
    await fireEvent.press(screen.getByTestId('remind-set'));
    await screen.findByTestId('rec-reminder-line');
    await fireEvent.press(screen.getByTestId('rec-reminder-change'));
    await fireEvent.press(await screen.findByTestId('remind-tomorrow'));
    await fireEvent.press(screen.getByTestId('remind-set'));
    await waitFor(() => expect(screen.getByTestId('rec-reminder-line')).toHaveTextContent(/7 Nov, 9:00 AM/));
    expect(n.store.size).toBe(1);
  });

  it('Don\'t Remind Me sets nothing', async () => {
    await render(wrap('light', <ReminderHarness recordId="rec-5" now={() => NOW_MS} />));
    await fireEvent.press(screen.getByTestId('remind-open'));
    await fireEvent.press(await screen.findByTestId('remind-dont'));
    expect(n.store.size).toBe(0);
    expect(screen.queryByTestId('rec-reminder-line')).toBeNull();
  });

  it('restores a reminder the server holds for this record', async () => {
    const at = new Date(Date.now() + 86_400_000).toISOString();
    await render(wrap('dark', <ReminderHarness recordId="rec-2" serverAt={at} />));
    await screen.findByTestId('rec-reminder-line');
    expect(n.store.has('ayo-chk-rec-2')).toBe(true);
  });

  it('notifications off: says so with Open Settings; Keep Anyway keeps only the server time and schedules nothing on the phone', async () => {
    n.mod.getPermissionsAsync.mockImplementation(async () => ({ status: 'denied', canAskAgain: false }));
    const put = vi.fn(async () => undefined);
    setCheckReminderSink({ put, remove: vi.fn(async () => undefined) });
    await render(wrap('light', <ReminderHarness recordId="rec-3" now={() => NOW_MS} />));
    await fireEvent.press(screen.getByTestId('remind-open'));
    await fireEvent.press(await screen.findByTestId('remind-set'));
    expect(await screen.findByTestId('remind-off')).toHaveTextContent(/Notifications are off for Ayoreni, so this reminder can’t be delivered\./);
    expect(n.store.size).toBe(0);
    expect(put).not.toHaveBeenCalled();
    expect(screen.getByTestId('remind-open-settings')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('remind-keep'));
    await screen.findByTestId('rec-reminder-line');
    expect(put).toHaveBeenCalledTimes(1);
    expect(n.store.size).toBe(0);
  });
});

