// Phase 10 T9: Personal details, Consent & permissions, the re-consent sheet, Settings groups and the Profile Edit,
// light and dark. Synthetic data only (Asha Test, @seed.ayoreni.test). Calls are faked at the client seam.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { en } from '../../design/strings';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';
import { PersonalDetailsScreen } from '../../features/personal/PersonalDetailsScreen';
import { ConsentScreen } from '../../features/settings/ConsentScreen';
import { ReconsentGate } from '../../features/consent/ReconsentGate';
import { SettingsView } from '../../features/settings/SettingsView';
import { PrivacyHome } from '../../features/security/PrivacySecurityViews';
import { ProfileTabView } from '../../features/profile/ProfileTab';
import { ReadingView } from '../../features/reading/ReadingViews';
import { DEFAULT_PREFERENCES } from '../../services/settings/preferences';
import { HEALTH_DATA_CONSENT_VERSION } from '../../features/consent/consentModel';
import { authService } from '../../services/auth/auth-service';

const noop = () => {};
const THEMES: ThemeName[] = ['light', 'dark'];
const id = (s: string) => screen.getByTestId(s);
const press = (s: string) => act(async () => fireEvent.press(id(s)));
const wrap = (theme: ThemeName, node: React.ReactElement) => <ThemeProvider scheme={theme}>{node}</ThemeProvider>;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  (authService as unknown as { currentSession: unknown }).currentSession = null;
});

const ACCOUNT = {
  phone: '+919999900001',
  profileComplete: true,
  hasRecoveryCode: true,
  fullName: 'Asha Test',
  dateOfBirth: '1992-03-14',
  gender: 'FEMALE',
  email: 'asha@seed.ayoreni.test',
  updatedAt: '2026-12-01T08:00:00.000Z',
};
const NOW = () => new Date(2026, 11, 14);

function personalClient(over: Record<string, unknown> = {}) {
  return {
    account: vi.fn().mockResolvedValue(ACCOUNT),
    patchProfile: vi.fn().mockResolvedValue({ fullName: 'Asha T Test', dateOfBirth: '1992-03-14', gender: 'FEMALE', email: 'asha@seed.ayoreni.test', updatedAt: '2026-12-14T10:00:00.000Z' }),
    ...over,
  };
}

describe('Personal details', () => {
  for (const theme of THEMES) {
    it(`draws the S03 chips, optional email and the saved values in ${theme} (AT-PR1-17)`, async () => {
      await render(wrap(theme, <PersonalDetailsScreen onBack={noop} onContactSupport={noop} client={personalClient() as never} now={NOW} />));
      expect(await screen.findByTestId('personal-name')).toHaveProp('value', 'Asha Test');
      expect(id('personal-dob')).toHaveProp('accessibilityValue', { text: '14 / 03 / 1992' });
      for (const label of [en['personal.genderMale'], en['personal.genderFemale'], en['personal.genderOther'], en['personal.genderPreferNot']]) {
        expect(screen.getByText(label)).toBeTruthy();
      }
      expect(id('personal-email')).toHaveProp('value', 'asha@seed.ayoreni.test');
      expect(screen.getByText(en['personal.emailHelp'])).toBeTruthy();
      expect(screen.queryByTestId('personal-name-note')).toBeNull();
    });
  }

  it('Other / Self-describe shows its text field', async () => {
    await render(wrap('light', <PersonalDetailsScreen onBack={noop} onContactSupport={noop} client={personalClient() as never} now={NOW} />));
    await screen.findByTestId('personal-name');
    await act(async () => fireEvent.press(screen.getByText(en['personal.genderOther'])));
    expect(id('personal-self')).toBeTruthy();
  });

  it('changing the name shows the note, and Save sends only the name with If-Match; the screen then closes', async () => {
    const client = personalClient();
    const onBack = vi.fn();
    await render(wrap('light', <PersonalDetailsScreen onBack={onBack} onContactSupport={noop} client={client as never} now={NOW} />));
    await screen.findByTestId('personal-name');
    await act(async () => fireEvent.changeText(id('personal-name'), 'Asha T Test'));
    expect(id('personal-name-note')).toHaveTextContent(en['personal.nameChangeNote']);
    await press('personal-save');
    await waitFor(() => expect(client.patchProfile).toHaveBeenCalledTimes(1));
    expect(client.patchProfile).toHaveBeenCalledWith({ fullName: 'Asha T Test' }, '2026-12-01T08:00:00.000Z');
    await waitFor(() => expect(onBack).toHaveBeenCalled());
  });

  it('AT-PR1-05: a date of birth under 18 shows the message and Contact Support, and sends nothing', async () => {
    const client = personalClient({ account: vi.fn().mockResolvedValue({ ...ACCOUNT, dateOfBirth: '2012-01-01' }) });
    const onContact = vi.fn();
    await render(wrap('dark', <PersonalDetailsScreen onBack={noop} onContactSupport={onContact} client={client as never} now={NOW} />));
    await screen.findByTestId('personal-name');
    await act(async () => fireEvent.changeText(id('personal-name'), 'Asha Q Test'));
    await press('personal-save');
    expect(await screen.findByTestId('personal-under18')).toBeTruthy();
    expect(screen.getByText(en['personal.under18'])).toBeTruthy();
    expect(client.patchProfile).not.toHaveBeenCalled();
    await press('personal-contact-support');
    expect(onContact).toHaveBeenCalledTimes(1);
  });

  it('a server 422 UNDER_18 shows the same message', async () => {
    const client = personalClient({ patchProfile: vi.fn().mockRejectedValue(new PhoneAuthError('UNDER_18', 422)) });
    await render(wrap('light', <PersonalDetailsScreen onBack={noop} onContactSupport={noop} client={client as never} now={NOW} />));
    await screen.findByTestId('personal-name');
    await act(async () => fireEvent.changeText(id('personal-name'), 'Asha Q Test'));
    await press('personal-save');
    expect(await screen.findByTestId('personal-under18')).toBeTruthy();
  });

  it('a stale If-Match shows "Updated on another device"; Refresh asks before losing the edit, then reloads', async () => {
    const account = vi.fn().mockResolvedValueOnce(ACCOUNT).mockResolvedValueOnce({ ...ACCOUNT, fullName: 'Asha Newer', updatedAt: '2026-12-10T08:00:00.000Z' });
    const client = personalClient({ account, patchProfile: vi.fn().mockRejectedValue(new PhoneAuthError('CHANGED_ELSEWHERE', 409, { updatedAt: '2026-12-10T08:00:00.000Z' })) });
    await render(wrap('light', <PersonalDetailsScreen onBack={noop} onContactSupport={noop} client={client as never} now={NOW} />));
    await screen.findByTestId('personal-name');
    await act(async () => fireEvent.changeText(id('personal-name'), 'Asha Q Test'));
    await press('personal-save');
    expect(await screen.findByText(en['edge.changedElsewhere'])).toBeTruthy();
    await press('personal-refresh');
    expect(await screen.findByText(en['edge.refreshLoseTitle'])).toBeTruthy();
    await press('personal-refresh-confirm');
    await waitFor(() => expect(id('personal-name')).toHaveProp('value', 'Asha Newer'));
    expect(screen.queryByText(en['edge.changedElsewhere'])).toBeNull();
  });

  it('a missing name shows the error and nothing is sent', async () => {
    const client = personalClient();
    await render(wrap('light', <PersonalDetailsScreen onBack={noop} onContactSupport={noop} client={client as never} now={NOW} />));
    await screen.findByTestId('personal-name');
    await act(async () => fireEvent.changeText(id('personal-name'), ''));
    await press('personal-save');
    expect(await screen.findByTestId('personal-name-error')).toBeTruthy();
    expect(client.patchProfile).not.toHaveBeenCalled();
  });
});

describe('Consent & permissions', () => {
  const ASK = {
    ...ACCOUNT,
    aiReading: { enabled: true },
    healthDataConsent: { version: HEALTH_DATA_CONSENT_VERSION, recordedAt: '2026-12-05T08:30:00.000Z' },
    termsConsent: { version: '2026-11-terms-privacy-v1', recordedAt: '2026-12-05T08:30:00.000Z' },
  };
  const perms = async () => ({ camera: 'blocked', notifications: 'granted' }) as const;
  const consentClient = (account: object = ASK, over: Record<string, unknown> = {}) => ({
    account: vi.fn().mockResolvedValue(account),
    setAiReading: vi.fn().mockResolvedValue({ enabled: false, changedAt: '2026-12-14T10:00:00.000Z' }),
    grantHealthDataConsent: vi.fn().mockResolvedValue({ version: HEALTH_DATA_CONSENT_VERSION, recordedAt: '2026-12-14T10:00:00.000Z' }),
    withdrawHealthDataConsent: vi.fn().mockResolvedValue({ purgeAfter: '2027-01-19T10:00:00.000Z' }),
    ...over,
  });

  for (const theme of THEMES) {
    it(`shows the version and date from the server, AI reading and the phone permissions in ${theme}`, async () => {
      await render(wrap(theme, <ConsentScreen showAiSwitch onBack={noop} client={consentClient() as never} readPermissions={perms} />));
      expect(await screen.findByTestId('consent-health-detail')).toHaveTextContent(`Version ${HEALTH_DATA_CONSENT_VERSION} · agreed on 5 Dec 2026`);
      expect(id('consent-terms-detail')).toHaveTextContent('Version 2026-11-terms-privacy-v1 · agreed on 5 Dec 2026');
      expect(id('consent-ai-switch').props.value).toBe(true);
      await waitFor(() => expect(id('consent-perm-camera-detail')).toHaveTextContent(en['consentPrefs.permBlocked']));
      expect(screen.getByText(en['consentPrefs.openSettings'])).toBeTruthy();
    });
  }

  it('EG-01: no AI reading record means off: the switch reads off, and the line says how to turn it on', async () => {
    await render(wrap('light', <ConsentScreen showAiSwitch onBack={noop} client={consentClient({ ...ACCOUNT, aiReading: undefined }) as never} readPermissions={perms} />));
    await screen.findByTestId('consent-ai-switch');
    expect(id('consent-ai-switch').props.value).toBe(false);
    expect(id('consent-ai-detail')).toHaveTextContent(/Scanning won’t work.*Switch it on to scan again\./);
  });

  it('has no separate AI reading switch for an adult: one consent covers it, and Withdraw is still there', async () => {
    const client = consentClient();
    await render(wrap('light', <ConsentScreen onBack={noop} client={client as never} readPermissions={perms} />));
    expect(await screen.findByTestId('consent-withdraw')).toBeTruthy();
    expect(screen.queryByTestId('consent-ai-group')).toBeNull();
    expect(screen.queryByTestId('consent-ai-switch')).toBeNull();
    expect(screen.queryByText(en['consentPrefs.aiReading'])).toBeNull();
    expect(client.setAiReading).not.toHaveBeenCalled();
    for (const key of ['srx01.aiOffLine', 'srx01.noAiLine', 'reading.offBody'] as const) expect(en[key]).not.toMatch(/Settings|turn AI reading|switch it/i);
  });

  it('400 UNKNOWN_NOTICE_VERSION on Agree Again says to update the app', async () => {
    const { PhoneAuthError } = await import('../../services/auth/phone-auth-client');
    const client = consentClient({ ...ASK, healthDataConsent: { version: '2026-06-health-data-v1', recordedAt: '2026-06-02T08:30:00.000Z' } }, { grantHealthDataConsent: vi.fn().mockRejectedValue(new PhoneAuthError('UNKNOWN_NOTICE_VERSION', 400)) });
    await render(wrap('light', <ConsentScreen onBack={noop} client={client as never} readPermissions={perms} />));
    await screen.findByTestId('consent-agree-again');
    await press('consent-agree-again');
    expect(await screen.findByTestId('consent-agree-outdated')).toHaveTextContent(/update the app/);
  });

  it('never invents a version or date when none is recorded', async () => {
    await render(wrap('light', <ConsentScreen onBack={noop} client={consentClient({ ...ACCOUNT, aiReading: { enabled: true } }) as never} readPermissions={perms} />));
    expect(await screen.findByTestId('consent-health-detail')).toHaveTextContent(en['consentPrefs.healthDataNone']);
    expect(screen.queryByText(/agreed on/)).toBeNull();
  });

  it('an older version offers Agree Again, which records the current version', async () => {
    const client = consentClient({ ...ASK, healthDataConsent: { version: '2026-06-health-data-v1', recordedAt: '2026-06-02T08:30:00.000Z' } });
    await render(wrap('light', <ConsentScreen onBack={noop} client={client as never} readPermissions={perms} />));
    expect(await screen.findByTestId('consent-health-detail')).toHaveTextContent('Version 2026-06-health-data-v1 · agreed on 2 Jun 2026');
    await press('consent-agree-again');
    expect(client.grantHealthDataConsent).toHaveBeenCalledWith(HEALTH_DATA_CONSENT_VERSION);
    await waitFor(() => expect(screen.queryByTestId('consent-agree-again')).toBeNull());
  });

  it('after Agree Again the AI switch is read again: the new consent turns it on', async () => {
    const old = { ...ASK, healthDataConsent: { version: '2026-11-health-data-v1', recordedAt: '2026-11-02T08:30:00.000Z' }, aiReading: { enabled: false } };
    const client = consentClient(old);
    await render(wrap('light', <ConsentScreen showAiSwitch onBack={noop} client={client as never} readPermissions={perms} />));
    await screen.findByTestId('consent-agree-again');
    expect(id('consent-ai-switch').props.value).toBe(false);
    client.account.mockResolvedValue({ ...old, aiReading: { enabled: true } });
    await press('consent-agree-again');
    await waitFor(() => expect(id('consent-ai-switch').props.value).toBe(true));
  });

  it('AT-PR1-10, 12: Withdraw explains first; Withdraw and Deactivate calls the server once and signs out; nothing is deleted', async () => {
    const client = consentClient();
    const onWithdrawn = vi.fn();
    await render(wrap('light', <ConsentScreen onBack={noop} onWithdrawn={onWithdrawn} client={client as never} readPermissions={perms} />));
    await screen.findByTestId('consent-withdraw');
    await press('consent-withdraw');
    expect(screen.getByText(en['consentPrefs.healthWithdrawBody'])).toBeTruthy();
    expect(client.withdrawHealthDataConsent).not.toHaveBeenCalled();
    expect(id('consent-withdraw-sheet-risk')).toHaveProp('accessibilityLabel', en['consentPrefs.withdrawAndDeactivate']);
    // EG-03: the warning about the 30 days comes before the person confirms.
    expect(en['consentPrefs.healthWithdrawBody']).toMatch(/deleted after 30 days unless you give consent again/);
    await press('consent-withdraw-sheet-risk');
    // The date from the server is shown before this phone signs out.
    expect(await screen.findByTestId('consent-withdrawn-body')).toHaveTextContent(/Your data will be deleted on 19 Jan 2027 unless you give consent again before then\./);
    expect(onWithdrawn).not.toHaveBeenCalled();
    await press('consent-withdrawn-ok');
    await waitFor(() => expect(onWithdrawn).toHaveBeenCalledTimes(1));
    expect(client.withdrawHealthDataConsent).toHaveBeenCalledTimes(1);
  });

  it('Cancel on the withdraw sheet changes nothing', async () => {
    const client = consentClient();
    await render(wrap('light', <ConsentScreen onBack={noop} client={client as never} readPermissions={perms} />));
    await screen.findByTestId('consent-withdraw');
    await press('consent-withdraw');
    await press('consent-withdraw-sheet-main');
    expect(client.withdrawHealthDataConsent).not.toHaveBeenCalled();
  });

  it('a failed withdraw says so and signs nothing out', async () => {
    const client = consentClient(ASK, { withdrawHealthDataConsent: vi.fn().mockRejectedValue(new PhoneAuthError('NETWORK', 0)) });
    const onWithdrawn = vi.fn();
    await render(wrap('light', <ConsentScreen onBack={noop} onWithdrawn={onWithdrawn} client={client as never} readPermissions={perms} />));
    await screen.findByTestId('consent-withdraw');
    await press('consent-withdraw');
    await press('consent-withdraw-sheet-risk');
    expect(await screen.findByTestId('consent-withdraw-failed')).toBeTruthy();
    expect(onWithdrawn).not.toHaveBeenCalled();
  });

  it('turning AI reading off explains first, then saves it; turning it on is one tap', async () => {
    const client = consentClient();
    await render(wrap('light', <ConsentScreen showAiSwitch onBack={noop} client={client as never} readPermissions={perms} />));
    await screen.findByTestId('consent-ai-switch');
    await act(async () => fireEvent(id('consent-ai-switch'), 'valueChange', false));
    expect(screen.getByText(en['consentPrefs.aiWithdrawBody'])).toBeTruthy();
    expect(client.setAiReading).not.toHaveBeenCalled();
    await press('consent-ai-sheet-risk');
    await waitFor(() => expect(client.setAiReading).toHaveBeenCalledWith(false));
    await waitFor(() => expect(id('consent-ai-switch').props.value).toBe(false));
    expect(id('consent-ai-detail')).toHaveTextContent('Off since 14 Dec 2026. Scanning won’t work: documents are saved without reading. One already being read is stopped.');
    client.setAiReading.mockResolvedValueOnce({ enabled: true, changedAt: '2026-12-14T11:00:00.000Z' });
    await act(async () => fireEvent(id('consent-ai-switch'), 'valueChange', true));
    await waitFor(() => expect(client.setAiReading).toHaveBeenLastCalledWith(true));
  });

  it('Open Settings goes to the phone settings', async () => {
    const open = vi.fn();
    await render(wrap('light', <ConsentScreen onBack={noop} client={consentClient() as never} readPermissions={perms} openSettings={open} />));
    await screen.findByTestId('consent-health');
    await waitFor(() => id('consent-open-settings'));
    await press('consent-open-settings');
    expect(open).toHaveBeenCalledTimes(1);
  });
});

describe('The re-consent sheet (D7)', () => {
  // The gate shows only for a signed-in phone session with the phone sign-in switch on.
  const asPhoneSession = () => {
    vi.stubEnv('EXPO_PUBLIC_PHONE_SIGN_IN', 'on');
    vi.stubEnv('EXPO_PUBLIC_APP_ENV', 'dev');
    (authService as unknown as { currentSession: unknown }).currentSession = { userId: 'u', kind: 'phone', patientProfileId: 'p', accessToken: 't', profileComplete: true, onboarding: 'done' };
  };
  const gateClient = (version: string) => ({
    account: vi.fn().mockResolvedValue({ ...ACCOUNT, healthDataConsent: { version, recordedAt: '2026-06-02T08:30:00.000Z' } }),
    grantHealthDataConsent: vi.fn().mockResolvedValue({ version: HEALTH_DATA_CONSENT_VERSION, recordedAt: 'x' }),
    withdrawHealthDataConsent: vi.fn().mockResolvedValue(undefined),
  });

  it('asks again when the server version is older; I Agree records the current version', async () => {
    asPhoneSession();
    const client = gateClient('2026-06-health-data-v1');
    await render(wrap('light', <ReconsentGate client={client as never} />));
    expect(await screen.findByTestId('reconsent-agree')).toBeTruthy();
    await press('reconsent-agree');
    expect(client.grantHealthDataConsent).toHaveBeenCalledWith(HEALTH_DATA_CONSENT_VERSION);
    await waitFor(() => expect(screen.queryByTestId('reconsent-agree')).toBeNull());
  });

  it('declining offers Withdraw and Deactivate, which withdraws once', async () => {
    asPhoneSession();
    const client = gateClient('2026-06-health-data-v1');
    const onWithdrawn = vi.fn();
    await render(wrap('dark', <ReconsentGate client={client as never} onWithdrawn={onWithdrawn} />));
    await screen.findByTestId('reconsent-decline');
    await press('reconsent-decline');
    expect(screen.getByText(en['consentPrefs.healthWithdrawBody'])).toBeTruthy();
    expect(client.withdrawHealthDataConsent).not.toHaveBeenCalled();
    await press('reconsent-withdraw');
    await waitFor(() => expect(onWithdrawn).toHaveBeenCalledTimes(1));
    expect(client.withdrawHealthDataConsent).toHaveBeenCalledTimes(1);
  });

  it('does not ask when the version is current', async () => {
    asPhoneSession();
    const client = gateClient(HEALTH_DATA_CONSENT_VERSION);
    await render(wrap('light', <ReconsentGate client={client as never} />));
    await waitFor(() => expect(client.account).toHaveBeenCalled());
    expect(screen.queryByTestId('reconsent-agree')).toBeNull();
  });
});

describe('Settings groups (PR-01 §5)', () => {
  for (const theme of THEMES) {
    it(`lists PREFERENCES, YOUR DATA and CLOSE ACCOUNT in order in ${theme}; Delete is destructive`, async () => {
      const onConsent = vi.fn();
      await render(
        wrap(theme, <SettingsView preferences={DEFAULT_PREFERENCES} onHeightUnit={noop} onWeightUnit={noop} onAppearance={noop} onUnits={noop} notifications={{ subtitle: 'Reminders on', tone: 'plain', onOpen: noop }} account={{ onConsent }} onBack={noop} />),
      );
      const labels = [en['settings.groupPreferences'], en['settings.groupYourData'], en['settings.groupCloseAccount']];
      for (const l of labels) expect(screen.getByText(l)).toBeTruthy();
      for (const key of ['settings-row-units', 'settings-row-notifications', 'settings-appearance-row', 'settings-row-download', 'settings-row-consent', 'settings-row-deactivate', 'settings-row-delete']) expect(id(key)).toBeTruthy();
      expect(id('settings-row-delete')).toHaveProp('accessibilityHint', en['settings.destructiveHint']);
      await press('settings-row-consent');
      expect(onConsent).toHaveBeenCalledTimes(1);
    });
  }

  it('an email account sees only PREFERENCES', async () => {
    await render(wrap('light', <SettingsView preferences={DEFAULT_PREFERENCES} onHeightUnit={noop} onWeightUnit={noop} onAppearance={noop} onBack={noop} />));
    expect(screen.queryByTestId('settings-group-data')).toBeNull();
    expect(screen.queryByTestId('settings-group-close')).toBeNull();
  });
});

describe('AT-PR1-15: Privacy & Security link to Your data', () => {
  it('the "Download or delete your data" row calls its handler', async () => {
    const onYourData = vi.fn();
    await render(
      wrap('light', <PrivacyHome load="ready" lockOn lockMethod="Face ID" phoneMasked="+91 ••••• 43210" recovery={{ state: 'set' }} devices={[]} now={new Date(2026, 11, 14)} onBack={noop} onLock={noop} onPhone={noop} onRecovery={noop} onPhones={noop} onYourData={onYourData} onRetry={noop} />),
    );
    await press('ps-row-data');
    expect(onYourData).toHaveBeenCalledTimes(1);
  });
});

describe('Profile header Edit', () => {
  const header = (extra: Partial<React.ComponentProps<typeof ProfileTabView>> = {}) =>
    wrap('light', <ProfileTabView initials="AT" name="Asha Test" line="34 years · Female" profile={null} contact={null} failed={false} onRetry={noop} onOpenHealth={noop} onOpenAllergies={noop} onOpenContact={noop} {...extra} />);
  it('Edit opens Personal details', async () => {
    const onEdit = vi.fn();
    await render(header({ onEdit }));
    await press('profile-edit');
    expect(onEdit).toHaveBeenCalledTimes(1);
  });
  it('without a handler Edit is not drawn', async () => {
    await render(header());
    expect(screen.queryByTestId('profile-edit')).toBeNull();
  });
});

describe('Save Without Reading with AI reading off', () => {
  it('says AI reading is off and offers no Try Again, only Save Without Reading', async () => {
    await render(wrap('light', <ReadingView phase="failed" readingOff thumb={undefined} isPdf={false} saved={false} busy={false} error={null} onBack={noop} onSaveLater={noop} onTryAgain={noop} onLeave={noop} />));
    expect(screen.getByText(en['reading.stoppedTitle'])).toBeTruthy();
    expect(screen.queryByTestId('reading-try-again')).toBeNull();
    expect(screen.getByText(en['reading.saveWithout'])).toBeTruthy();
  });
});
