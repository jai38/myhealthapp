// End-to-end run of 24 Dec 2026, second part of the batch (T08 and the app side of backend #98). Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

const disk = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (k: string) => disk.get(k) ?? null),
    setItem: vi.fn(async (k: string, v: string) => void disk.set(k, v)),
    removeItem: vi.fn(async (k: string) => void disk.delete(k)),
    getAllKeys: vi.fn(async () => [...disk.keys()]),
    multiRemove: vi.fn(async () => undefined),
  },
}));

import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { setActingProfile } from '../../services/profile/acting-profile';
import { ApiClient } from '../../services/api/client';
import { saveErrorText } from '../../services/api/save-error';
import { call } from '../../services/auth/phone-auth-client';
import { REQUEST_TIMEOUT_MS } from '../../services/api/fetchWithTimeout';
import { loadToday, saveToday, TODAY_KEY_PREFIX } from '../../services/medications/today-cache-store';
import { SettingsScreen } from '../../features/settings/SettingsScreen';
import { CloseAccountFlow } from '../../features/account/CloseAccountFlow';
import { FamilyApiProvider } from '../../features/family/FamilyApiContext';
import { createFakeFamilyApi } from '../../services/family/family-fake';
import { DownloadDataScreen } from '../../features/account/DownloadDataScreen';
import { DoseRow } from '../../features/today/TodayParts';
import HomeScreen from '../../features/today/HomeScreen';
import { SectionNote } from '../../features/reading/checkParts';
import { WhoCanSeeView } from '../../features/family/WhoCanSeeScreen';
import { FAKE_ACCESS } from '../../services/family/family-fake';
import { activityWhen } from '../../features/family/familyModel';
import type { Dose, Today } from '../../services/medicines/medicine-types';
import { z } from 'zod';

const light = (ui: React.ReactElement) => render(<ThemeProvider scheme="light">{ui}</ThemeProvider>);
const noop = () => {};
const reply = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body, headers: { get: () => null } });

afterEach(async () => {
  await cleanup();
  setActingProfile(null);
  disk.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('T08-05: account calls give up after 30 seconds', () => {
  it('ends as a network failure, which the screens offer Retry for', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn((_u: string, init: RequestInit) => new Promise((_r, reject) => init.signal!.addEventListener('abort', () => reject(new Error('aborted'))))));
    const pending = call('/auth/account', { method: 'GET', token: 'x' }, z.unknown()).catch((e: { code: string }) => e.code);
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1);
    expect(await pending).toBe('NETWORK');
  });
});

describe('T08-07 and DATE_BEFORE_BIRTH: what a refused save says', () => {
  const post = async (status: number, code: string) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(status, { error: { code, message: 'x' } })));
    await new ApiClient({ baseUrl: 'http://api.test' }).post('/measurements', {}).catch(() => {});
  };
  it('a 429 is "Too many tries", not a connection problem', async () => {
    await post(429, 'RATE_LIMITED');
    expect(saveErrorText('hm.add.saveFailed')).toBe('Too many tries — wait a moment.');
  });
  it('a date before birth says so', async () => {
    await post(400, 'DATE_BEFORE_BIRTH');
    expect(saveErrorText('con.form.saveFailed')).toBe(t('api.dateBeforeBirth'));
  });
  it('any other failure keeps the screen’s own words', async () => {
    await post(500, 'INTERNAL');
    expect(saveErrorText('hm.add.saveFailed')).toBe(t('hm.add.saveFailed'));
  });
});

describe('T08-06: the saved Today survives a restart', () => {
  const today: Today = { date: '2026-12-24', timeZone: 'Asia/Kolkata', hero: { taken: 0, total: 0, dueNow: 0, needsConfirming: 0, nextDose: null, allDone: false }, groups: [], compact: [] };
  const me = { userId: 'usr_c', ownProfileId: 'p-own', profileId: 'p-own', kind: 'self' as const, accessLevel: 'OWNER' as const, name: 'Asha Test', grantId: null };

  it('is kept per profile under persisted_, so sign-out removes it', async () => {
    setActingProfile(me);
    await saveToday({ today, at: 5, hasCourses: true });
    expect([...disk.keys()].every((k) => k.startsWith(TODAY_KEY_PREFIX) && k.startsWith('@myhealthapp/persisted_'))).toBe(true);
    expect(await loadToday()).toEqual({ today, at: 5, hasCourses: true });
    setActingProfile({ ...me, profileId: 'p-mom', kind: 'managed', accessLevel: 'FULL' });
    expect(await loadToday()).toBeNull();
  });

  it('T02-26: a cold start draws it before the network has answered', async () => {
    setActingProfile(me);
    const at = Date.parse('2026-12-24T09:00:00+05:30');
    await saveToday({ today: { ...today, hero: { ...today.hero, total: 0 } }, at, hasCourses: true });
    const getToday = vi.fn(() => new Promise<Today>(() => {}));
    await light(<HomeScreen api={{ getToday, listCourses: vi.fn(), recordIntake: vi.fn(), deleteIntake: vi.fn() } as never} now={() => at} />);
    await waitFor(() => expect(screen.getByTestId('today-hero')).toBeTruthy());
    expect(screen.queryByTestId('today-loading')).toBeNull();
    expect(getToday).toHaveBeenCalled();
  });
});

describe('T08-10: Settings shows the person’s own units', () => {
  it('reads them', async () => {
    await light(<SettingsScreen onBack={noop} onUnits={noop} unitsApi={{ units: async () => ({ weight: 'lb', bloodSugar: 'mmol/L', temperature: '°F' }) }} />);
    await waitFor(() => expect(screen.getByTestId('settings-row-units-value').props.children).toBe('lb · mmol/L · °F'));
  });
});

describe('T08-04: a ready data file', () => {
  it('also offers a new one', async () => {
    const client = { latestExport: async () => ({ id: 'e1', status: 'ready', expiresAt: '2999-01-01T00:00:00Z' }), exportEstimate: async () => ({ sizeBytes: 1000 }) };
    await light(<DownloadDataScreen onBack={noop} deps={{ client } as never} />);
    await fireEvent.press(await screen.findByTestId('download-ask-new'));
    expect(screen.getByTestId('download-request')).toBeTruthy();
  });
});

describe('#98: Reaction on record on Today', () => {
  it('tags the dose row', async () => {
    const dose = { courseId: 'c1', nameAsWritten: 'Testmed A', kind: 'medicine', strength: null, form: null, amountPerDose: null, scheduledDate: '2026-12-24', scheduledTime: '08:00', scheduledAt: '2026-12-24T02:30:00Z', displayTime: '08:00', group: 'morning', status: 'DUE_NOW', entry: null, reactionOnRecord: true } as unknown as Dose;
    await light(<DoseRow dose={dose} formatTime={() => '8:00'} onOpen={noop} testID="row" />);
    expect(screen.getByTestId('row-reaction')).toBeTruthy();
    expect(screen.getByText(t('med.flag.reaction'))).toBeTruthy();
  });
});

describe('#98: Activity rows', () => {
  it('show the server’s words and the time', async () => {
    const at = '2026-12-10T10:30:00.000Z';
    await light(<WhoCanSeeView access={{ profileId: 'p', isOwner: true, entries: FAKE_ACCESS }} activity={[{ actorId: 'a', actorName: 'Ravi Test', isYou: false, action: 'DOSE_RECORDED', label: 'recorded a dose', at }]} onChange={noop} onRemove={noop} onDecide={noop} onWithdrawInvite={noop} />);
    expect(screen.getByText('Ravi Test recorded a dose')).toBeTruthy();
    expect(screen.getByText(activityWhen(at))).toBeTruthy();
    expect(activityWhen(at)).toMatch(/10 Dec 2026, \d{1,2}:\d{2}/);
  });
});

describe('T05-01: an optional part that could not be read', () => {
  const group = { group: 'reactions', titleKey: 'reading.sec.reactions', kinds: [] } as never;
  it('offers Unable to Verify and Add, never "That’s right"', async () => {
    const onDecide = vi.fn();
    await light(<SectionNote group={group} required={false} view={{ kind: 'unreadable' }} busy={false} onDecide={onDecide} onAdd={noop} />);
    expect(screen.getByTestId('group-reactions-add-it')).toBeTruthy();
    expect(screen.queryByText(/that’s right/i)).toBeNull();
    await fireEvent.press(screen.getByTestId('group-reactions-unable-btn'));
    expect(onDecide).toHaveBeenCalledWith('reactions', 'unable');
  });
});

describe('T05-05: a page that says there are none', () => {
  it('is confirmed with "That’s right", never "couldn’t read" (the server sends found = none, backend #98)', async () => {
    const onDecide = vi.fn();
    const group = { group: 'results', titleKey: 'reading.sec.results', kinds: [], required: true } as never;
    await light(<SectionNote group={group} required copy="results" view={{ kind: 'none' }} busy={false} onDecide={onDecide} onAdd={noop} />);
    expect(screen.queryByText(/couldn’t read/i)).toBeNull();
    await fireEvent.press(screen.getByTestId('results-none-right'));
    expect(onDecide).toHaveBeenCalledWith('results', 'none');
  });
});

describe('T07-01: the child warning before deletion, on a fresh start', () => {
  it('is asked for while the family list is not loaded yet', async () => {
    const family = createFakeFamilyApi({ profiles: [] });
    const spy = vi.spyOn(family, 'deletionWarning');
    await light(
      <FamilyApiProvider api={family}>
        <CloseAccountFlow request="delete" onClose={noop} onDeletionCancelled={noop} />
      </FamilyApiProvider>,
    );
    await waitFor(() => expect(spy).toHaveBeenCalled());
  });
});
