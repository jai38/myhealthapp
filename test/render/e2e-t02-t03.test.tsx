// End-to-end run of 24 Dec, T02 (onboarding, profile, Today, settings) and T03 (medicines and doses), with the
// items added from backend #102. Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { HealthProfileFlow } from '../../features/healthProfile/HealthProfileFlow';
import { createHealthProfileStore, type HealthProfileApi } from '../../services/profile/health-profile-service';
import type { HealthProfile } from '../../services/profile/health-profile-types';
import { MedicineDetailContainer } from '../../features/medicines/MedicineDetailScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { createFakeMedicines } from '../../features/dev-preview/medicinesFake';
import { PersonalDetailsView } from '../../features/personal/PersonalDetailsView';
import { RefusedItem } from '../../features/today/OfflineParts';
import { ReadingView } from '../../features/reading/ReadingViews';
import { S03CreateAccount } from '../../features/signin/S03CreateAccount';
import { SigninFlow, type SigninDeps } from '../../features/signin/SigninFlow';
import { MedicineRow } from '../../design/components/Glass/MedicineRow';
import { TodayQuickActionsV4 } from '../../features/today/TodayParts';
import { EMPTY_S03 } from '../../features/signin/signinModel';
import { EMPTY_S04, totalInchesText, validateS04 } from '../../features/healthProfile/healthProfileModel';
import { amountIsValid, page2Missing, emptyDraft } from '../../features/medicines/scheduleModel';
import { EMPTY_DRAFT, buildDoseUpdate, dayGroups, draftForDose, notDueYet } from '../../features/today/todayModel';
import { authGateState } from '../../features/auth/authGate';
import { ApiClient, ApiError } from '../../services/api/client';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';
import type { Dose, Today } from '../../services/medicines/medicine-types';
import { renderPreview } from './support/renderPreview';

afterEach(async () => {
  await cleanup();
});
const noop = () => {};

describe('T02-22: Continue on Create Your Account never skips the later steps', () => {
  it('a number whose profile was never finished still gets the health profile, marked before the profile counts as complete', async () => {
    const order: string[] = [];
    let session: Record<string, unknown> | null = null;
    const deps = {
      client: {
        requestCode: async () => ({ requestId: 'r', codeLength: 6, expiresInSeconds: 600, resendAfterSeconds: 30, channel: 'WHATSAPP' }),
        delivery: async () => ({ delivery: 'DELIVERED' }),
        verify: async () => ({ status: 'SIGNED_IN', isNewUser: false, profileComplete: false, accessToken: 'a', refreshToken: 'r', expiresAt: 1, deviceId: 'd' }),
        me: async () => ({ userId: 'u', patientProfileId: 'p', phone: '+919876543210', profileComplete: false }),
        saveAccount: async () => ({ profileComplete: true }),
      },
      auth: {
        signInWithPhone: async (s: Record<string, unknown>) => (session = s) as never,
        getSession: () => session as never,
        setOnboardingStep: async (s: string | null) => void order.push(`step:${s}`),
        markProfileComplete: async () => void order.push('complete'),
        finishOnboarding: async () => void order.push('finished'),
        logout: async () => {},
      },
      installId: async () => '00000000-0000-4000-8000-000000000001',
      readClipboard: async () => '123456',
    } as unknown as Partial<SigninDeps>;
    await render(<SigninFlow deps={deps} />);
    await fireEvent.changeText(screen.getByTestId('s01-number'), '9876543210');
    await fireEvent.press(screen.getByTestId('s01-terms'));
    await fireEvent.press(screen.getByTestId('s01-continue'));
    await fireEvent.press(await screen.findByTestId('s02-paste'));
    await screen.findByTestId('s03', {}, { timeout: 3000 });
    await fireEvent.changeText(screen.getByTestId('s03-name'), 'Asha Test');
    await fireEvent.press(screen.getByTestId('s03-dob'));
    await fireEvent.press(screen.getByTestId('s03-dob-sheet-confirm'));
    await fireEvent.press(screen.getByTestId('s03-gender-FEMALE'));
    await fireEvent.press(screen.getByTestId('s03-consent'));
    await fireEvent.press(screen.getByTestId('s03-continue'));
    await screen.findByTestId('s04');
    expect(order).toEqual(['step:S04', 'complete']);
  });
});

describe('T02-04: Your Health Profile does not overwrite a newer save', () => {
  it('sends the updatedAt it read, and on a refusal says so and reloads on Refresh', async () => {
    let profile = { heightCm: null, heightUnit: null, heightValue: null, weightKg: null, weightUnit: null, weightValue: null, bloodGroup: null, allergyStatus: null, allergies: [], completeness: { done: 4, total: 8, missing: ['bloodGroup'] }, updatedAt: '2026-12-01T00:00:00.000Z' } as unknown as HealthProfile;
    const api = {
      get: vi.fn(async () => profile),
      save: vi.fn(async () => {
        profile = { ...profile, bloodGroup: 'O_NEG', updatedAt: '2026-12-02T00:00:00.000Z' };
        throw new PhoneAuthError('CHANGED_ELSEWHERE' as never, 409);
      }),
    };
    const onDone = vi.fn();
    await render(<HealthProfileFlow mode="edit" store={createHealthProfileStore(api as unknown as HealthProfileApi)} onDone={onDone} onBack={noop} />);
    await screen.findByTestId('s04');
    await fireEvent.press(screen.getByTestId('s04-blood-B_POS'));
    await fireEvent.press(screen.getByTestId('s04-continue'));
    expect(await screen.findByTestId('s04-changed')).toBeTruthy();
    expect(api.save).toHaveBeenCalledWith({ bloodGroup: 'B_POS' }, '2026-12-01T00:00:00.000Z');
    expect(onDone).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('s04-refresh'));
    await fireEvent.press(await screen.findByTestId('s04-refresh-confirm'));
    await waitFor(() => expect(screen.queryByTestId('s04-changed')).toBeNull());
    expect(api.get.mock.calls.length).toBeGreaterThan(1);
  });
});

const DAY = '2026-11-06';
describe('T02-07: an Upcoming dose outside the early window', () => {
  it('a tap says Not due yet and offers no Taken', async () => {
    await renderPreview('today', 'returning');
    await screen.findByTestId('today-hero');
    await fireEvent.press(screen.getByTestId(`today-row-tm-c-${DAY}-1300-open`));
    expect(screen.getByTestId('today-not-due')).toBeTruthy();
    expect(screen.queryByTestId('dose-update')).toBeNull();
  });
  it('nothing builds a Taken body for it', () => {
    const d = { status: 'UPCOMING', entry: null, scheduledAt: '2026-11-06T13:00:00Z', scheduledDate: DAY, scheduledTime: '13:00' } as Dose;
    const now = Date.parse('2026-11-06T08:00:00Z');
    expect(notDueYet(d, now)).toBe(true);
    expect(buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'took' }, d, now)).toBeNull();
  });
});

describe('T03-01: a recorded dose can be changed', () => {
  it('from Today: the row opens it pre-filled, Save changes that entry, and Undo puts it back', async () => {
    await renderPreview('today', 'returning');
    await screen.findByTestId('today-hero');
    const row = `today-row-tm-a-${DAY}-0800`;
    await fireEvent.press(screen.getByTestId(`${row}-open`));
    await fireEvent.press(screen.getByTestId('dose-update-took'));
    await fireEvent.press(screen.getByTestId('dose-update-confirm'));
    await waitFor(() => expect(screen.getByTestId(`${row}-status`)).toHaveTextContent('Taken'));
    await fireEvent.press(screen.getByTestId(`${row}-open`));
    await fireEvent.press(screen.getByTestId('dose-update-skipped'));
    await fireEvent.press(screen.getByTestId('dose-update-confirm'));
    await waitFor(() => expect(screen.getByTestId(`${row}-status`)).toHaveTextContent('Skipped'));
    expect(screen.getByTestId('today-undo-toast')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('today-undo-toast-undo'));
    await waitFor(() => expect(screen.getByTestId(`${row}-status`)).toHaveTextContent('Taken'));
  });

  it('from the history: an entry opens Update dose and is patched, never recorded again', async () => {
    const f = createFakeMedicines();
    const { entry } = await f.api.recordIntake('c1', { status: 'taken', scheduledDate: DAY, scheduledTime: '08:00' });
    const course = { id: 'c1' };
    f.calls.length = 0;
    await render(
      <MedicineDetailContainer id={course.id} nav={{ back: noop, openSchedule: noop, openRecord: noop, viewReaction: noop }} api={f.api} notices={new MedicineNoticeStore()} now={() => Date.parse('2026-11-06T10:30:00+05:30')} />,
    );
    await screen.findByTestId('med-detail-name');
    await fireEvent.press(screen.getByTestId(`med-entry-${entry.id}`));
    await fireEvent.press(screen.getByTestId('dose-update-missed'));
    await fireEvent.press(screen.getByTestId('dose-update-confirm'));
    await waitFor(() => expect(f.calls.filter((c) => c.method === 'updateIntake')).toHaveLength(1));
    expect(f.calls.filter((c) => c.method === 'recordIntake')).toHaveLength(0);
  });

  it('the sheet starts from what was recorded', () => {
    const d = { scheduledAt: '2026-11-06T08:00:00Z', entry: { id: 'e', status: 'skipped', actualAt: null, skipReason: 'RAN_OUT' } } as Dose;
    expect(draftForDose(d)).toMatchObject({ choice: 'skipped', reason: 'RAN_OUT' });
  });
});

describe('T03-13: a taken time before the early window is not sent', () => {
  it('refuses more than 2 hours before the dose', () => {
    const d = { status: 'NOT_CONFIRMED', entry: null, scheduledAt: '2026-11-06T08:00:00Z', scheduledDate: DAY, scheduledTime: '08:00' } as Dose;
    const at = (iso: string) => buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'took', when: 'other', otherTime: new Date(iso) }, d, Date.parse('2026-11-06T12:00:00Z'));
    expect(at('2026-11-06T05:30:00Z')).toBeNull();
    expect(at('2026-11-06T06:00:00Z')).not.toBeNull();
  });
});

describe('T03-12: a refused update for a stopped medicine', () => {
  it('names the medicine and says it was stopped', async () => {
    await render(<RefusedItem id="q" name="Testmed A" time="8:00 AM" stopped onOk={noop} />);
    expect(screen.getByTestId('today-refused-q')).toHaveTextContent(/Testmed A · 8:00 AM\. This medicine was stopped/);
  });
});

describe('T03-05: an amount of zero is refused', () => {
  it('zero in any form, but not a fraction or a decimal', () => {
    for (const v of ['0', '0.0', '00', '0/2']) expect(amountIsValid(v)).toBe(false);
    for (const v of ['1', '0.5', '½', '1/2', '10']) expect(amountIsValid(v)).toBe(true);
  });
});

describe('T03-03: a medicine already being taken can start in the past', () => {
  it('is accepted for a new medicine', () => {
    const draft = { ...emptyDraft('2026-11-06'), how: 'whenNeeded' as const, start: { year: 2026, month: 11, day: 1 } };
    expect(page2Missing(draft, '2026-11-06', { pastStartAllowed: true })).toBeNull();
  });
});

describe('lows from T02', () => {
  it('T02-09 and T02-11: 5 ft 12 in is 72 in, and 771 lb is refused like the message says', () => {
    expect(totalInchesText('5', '12')).toBe('72');
    expect(validateS04({ ...EMPTY_S04, weightUnit: 'lb', weightText: '771' }).weight).toBe('s04.errorWeightLb');
    expect(validateS04({ ...EMPTY_S04, weightUnit: 'lb', weightText: '770' }).weight).toBeUndefined();
  });
  it('T02-13: Personal details Save is off until something changes', async () => {
    const saved = { fullName: 'Asha Test', dateOfBirth: { year: 1990, month: 1, day: 1 }, gender: 'FEMALE' as const, genderSelfDescription: '', email: '' };
    const view = (form: typeof saved) => (
      <PersonalDetailsView load="ready" form={form} saved={saved} onChange={noop} today={{ year: 2026, month: 12, day: 24 }} showErrors={false} work="idle" under18={false} changedElsewhere={false} refreshOpen={false} onSave={noop} onRetry={noop} onBack={noop} onContactSupport={noop} onRefresh={noop} onRefreshConfirm={noop} onKeepEditing={noop} />
    );
    await render(view(saved));
    expect(screen.getByTestId('personal-save').props.accessibilityState?.disabled).toBe(true);
    await screen.rerender(view({ ...saved, fullName: 'Asha T' }));
    expect(screen.getByTestId('personal-save').props.accessibilityState?.disabled).toBeFalsy();
  });
  it('T02-06: a 2 AM dose is under Night, not Morning', () => {
    const dose = (scheduledTime: string) => ({ scheduledDate: DAY, scheduledTime, scheduledAt: `${DAY}T${scheduledTime}:00+05:30`, status: 'UPCOMING' });
    const today = { timeZone: 'Asia/Kolkata', groups: [{ group: 'morning', doses: [dose('02:00'), dose('08:00')] }] } as unknown as Today;
    expect(dayGroups(today).map((g) => [g.part, g.doses.length])).toEqual([['night', 1], ['morning', 1]]);
  });
  it('T02-25: a long unbroken name takes the whole row, with the status under it', async () => {
    (globalThis as { __rnWindow?: { width: number } }).__rnWindow = { width: 411 };
    const row = (name: string) => <MedicineRow testID="r" name={name} detail="8:00 AM" state={{ kind: 'dueNow' }} formatTime={() => ''} onPress={noop} />;
    const under = () => screen.getByTestId('r-status').parent?.parent?.parent;
    await render(row('Testmed'));
    const beside = JSON.stringify(under()?.props.style);
    await cleanup();
    await render(row('Extendedreleasename'));
    expect(JSON.stringify(under()?.props.style)).not.toBe(beside);
    (globalThis as { __rnWindow?: unknown }).__rnWindow = undefined;
  });
});

describe('backend #102: reading stopped, and account not finished', () => {
  const view = (managed: boolean) => (
    <ReadingView phase="failed" readingOff managed={managed} thumb={undefined} isPdf={false} saved={false} busy={false} error={null} onBack={noop} onSaveLater={noop} onTryAgain={noop} onLeave={noop} />
  );
  it('says calmly why, and never says it of a child profile whose switch is just off', async () => {
    await render(view(false));
    expect(screen.getByText(/Reading stopped because you withdrew consent/)).toBeTruthy();
    await cleanup();
    await render(view(true));
    expect(screen.queryByText(/withdrew consent/)).toBeNull();
  });
  it('403 ACCOUNT_INCOMPLETE sends the person to finish their details, whichever way they signed in', async () => {
    const onAccountIncomplete = vi.fn();
    const fetch = vi.fn(async () => new Response(JSON.stringify({ error: { code: 'ACCOUNT_INCOMPLETE', message: 'x' } }), { status: 403 }));
    vi.stubGlobal('fetch', fetch);
    const client = new ApiClient({ baseUrl: 'https://api.test', getToken: async () => 't', onAccountIncomplete });
    await expect(client.get('/today')).rejects.toBeInstanceOf(ApiError);
    vi.unstubAllGlobals();
    expect(onAccountIncomplete).toHaveBeenCalled();
    expect(authGateState({ initialized: true, endReason: null, session: { onboarding: 'pending' } as never })).toBe('onboarding');
  });
  it('an email account has no number to show on S03', async () => {
    await render(<S03CreateAccount phone="" form={EMPTY_S03} onChange={noop} showErrors={false} status="idle" onContinue={noop} today={{ year: 2026, month: 12, day: 24 }} />);
    expect(screen.queryByTestId('s03-phone')).toBeNull();
  });
});

describe('T02-25: quick actions at 360 dp', () => {
  it('put the icon above the words, so no label breaks inside a word', async () => {
    const tile = () => JSON.stringify(screen.getByTestId('today-quick-add').children);
    const show = async (width: number) => {
      (globalThis as { __rnWindow?: { width: number } }).__rnWindow = { width };
      await render(<TodayQuickActionsV4 onAdd={noop} disabled={false} />);
      const out = tile().includes('"flexDirection":"row"');
      await cleanup();
      return out;
    };
    expect(await show(360)).toBe(false);
    expect(await show(430)).toBe(true);
    (globalThis as { __rnWindow?: unknown }).__rnWindow = undefined;
  });
});
