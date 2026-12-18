// Plan v2 Phase 3 T5: Settings (units and appearance on the phone), Health data consent and Help &
// support, drawn in light and dark. Synthetic data only. Units and appearance never reach the
// server, so these tests use the phone's own storage (the test stand-in in setup.tsx) and fake
// account calls.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, within, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { en, t } from '../../design/strings';
import { accountSecurity } from '../../services/auth/account-security-client';
import { HELP_ARTICLES } from '../../features/help/helpArticles';
import { HELP_EMAIL } from '../../services/config/support';
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_KEY,
  currentPreferences,
  loadPreferences,
  parsePreferences,
  updatePreferences,
  type Preferences,
} from '../../services/settings/preferences';
import type { HealthProfile } from '../../services/profile/health-profile-types';
import { formFromProfile } from '../../features/healthProfile/healthProfileModel';
import { heightFormFrom } from '../../features/profile/profileModel';
import { SettingsScreen } from '../../features/settings/SettingsScreen';
import { SettingsView } from '../../features/settings/SettingsView';
import { ConsentScreen } from '../../features/settings/ConsentScreen';
import { ConsentView } from '../../features/settings/ConsentView';
import { HelpView } from '../../features/settings/HelpView';
import { PROFILE_SCREEN_STATES, ProfileScreensPreview } from '../../features/dev-preview/ProfileScreensPreview';
import { renderPreview } from './support/renderPreview';

const noop = () => {};
const THEMES: ThemeName[] = ['light', 'dark'];

beforeEach(async () => {
  await AsyncStorage.clear();
  await loadPreferences();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const withTheme = (theme: ThemeName, node: React.ReactElement) => <ThemeProvider scheme={theme}>{node}</ThemeProvider>;

describe('Settings: units and appearance stay on the phone (D2)', () => {
  for (const theme of THEMES) {
    it(`starts on metric and system and draws in ${theme}`, async () => {
      await render(withTheme(theme, <SettingsScreen onBack={noop} />));
      expect(screen.getByTestId('settings')).toBeTruthy();
      expect(screen.getByText(en['settings.title'])).toBeTruthy();
      expect(currentPreferences()).toEqual(DEFAULT_PREFERENCES);
      // The consent row is for phone sessions only; this one has no phone session.
      expect(screen.queryByTestId('settings-row-consent')).toBeNull();
    });
  }

  it('Appearance is a row with its value; the choice is saved on the phone and kept after a reload', async () => {
    await render(withTheme('light', <SettingsScreen onBack={noop} />));
    expect(screen.getByTestId('settings-appearance-row-value')).toHaveTextContent(en['settings.appearanceSamePhone']);
    // The height and weight switches moved out of Settings (weight to Units, height to the Health Details sheet).
    expect(screen.queryByText(en['pr3.unitFtIn'])).toBeNull();
    await fireEvent.press(screen.getByTestId('settings-appearance-row'));
    await act(async () => {
      fireEvent.press(await screen.findByTestId('settings-appearance-dark'));
    });
    await waitFor(() => expect(currentPreferences()).toEqual({ ...DEFAULT_PREFERENCES, appearance: 'dark' }));

    // Written to the phone's storage only, and read back the same way.
    const stored = await AsyncStorage.getItem(PREFERENCES_KEY);
    expect(parsePreferences(stored)).toEqual({ ...DEFAULT_PREFERENCES, appearance: 'dark' });
    await loadPreferences();
    expect(currentPreferences()).toEqual({ ...DEFAULT_PREFERENCES, appearance: 'dark' });
  });

  it('shows YOUR DATA and CLOSE ACCOUNT for phone sessions and opens consent from its row', async () => {
    const onConsent = vi.fn();
    await render(withTheme('dark', <SettingsView preferences={DEFAULT_PREFERENCES} onAppearance={noop} account={{ onConsent }} onBack={noop} />));
    expect(screen.getByText(en['settings.consentPermissions'])).toBeTruthy();
    expect(screen.getByText(en['settings.downloadMyData'])).toBeTruthy();
    await fireEvent.press(screen.getByTestId('settings-row-consent'));
    expect(onConsent).toHaveBeenCalledTimes(1);
  });
});

describe('Units chosen in Settings start the S04 and Health Details switches', () => {
  const IN_LB: Preferences = { heightUnit: 'in', weightUnit: 'lb', appearance: 'system' };
  const SAVED_CM: HealthProfile = {
    heightCm: 162, heightUnit: 'cm', heightValue: 162, weightKg: 58, weightUnit: 'kg', weightValue: 58,
    bloodGroup: null, allergyStatus: null, allergies: [], completeness: { done: 0, total: 8, missing: [] },
  } as HealthProfile;

  it('S04 starts on the chosen units when nothing is saved', async () => {
    const form = formFromProfile(null, IN_LB);
    expect(form.heightUnit).toBe('in');
    expect(form.weightUnit).toBe('lb');
  });

  it('a saved profile keeps the unit it was entered in', async () => {
    const form = formFromProfile(SAVED_CM, IN_LB);
    expect(form.heightUnit).toBe('cm');
    expect(form.weightUnit).toBe('kg');
  });

  it('Health Details starts its height on the chosen unit when nothing is saved', async () => {
    expect(heightFormFrom(null, IN_LB).unit).toBe('ftin');
    expect(heightFormFrom(null, DEFAULT_PREFERENCES).unit).toBe('cm');
    expect(heightFormFrom(SAVED_CM, IN_LB).unit).toBe('cm');
  });

  it('defaults to metric when the stored value is unreadable', async () => {
    expect(parsePreferences('{not json')).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences('null')).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences(JSON.stringify({ heightUnit: 'ft', weightUnit: 'stone', appearance: 'pink' }))).toEqual(DEFAULT_PREFERENCES);
  });

  it('a failed save still applies for this session', async () => {
    const setItem = vi.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
    await updatePreferences({ weightUnit: 'lb' });
    expect(setItem).toHaveBeenCalled();
    expect(currentPreferences().weightUnit).toBe('lb');
  });
});

describe('Consent & permissions screen loads the account', () => {
  const account = (extra: object = {}) => ({ phone: '+919999900001', profileComplete: true, hasRecoveryCode: false, ...extra });
  const perms = async () => ({ camera: 'granted', notifications: 'blocked' }) as const;
  const client = (a: object) => ({ account: vi.fn().mockResolvedValue(a), setAiReading: vi.fn(), grantHealthDataConsent: vi.fn(), withdrawHealthDataConsent: vi.fn() }) as never;

  for (const theme of THEMES) {
    it(`shows the version and date exactly as the server gives them, in ${theme}`, async () => {
      const a = account({ healthDataConsent: { version: '2026-11-health-data-v1', recordedAt: '2026-12-05T08:30:00.000Z' } });
      await render(withTheme(theme, <ConsentScreen onBack={noop} client={client(a)} readPermissions={perms} />));
      expect(await screen.findByTestId('consent-health-detail')).toHaveTextContent('Version 2026-11-health-data-v1 · agreed on 5 Dec 2026');
    });
  }

  it('a failed load shows the error and Try Again, which loads again', async () => {
    const c = { account: vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(account()), setAiReading: vi.fn(), grantHealthDataConsent: vi.fn(), withdrawHealthDataConsent: vi.fn() } as never;
    await render(withTheme('dark', <ConsentScreen onBack={noop} client={c} readPermissions={perms} />));
    expect(await screen.findByTestId('consent-failed')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId('consent-retry'));
    });
    expect(await screen.findByTestId('consent-health')).toBeTruthy();
  });
});

describe('Help & support', () => {
  it('the support address is in the text, and the mail link is a button', async () => {
    expect(HELP_EMAIL).toBe('support@ayoreni.com');
    const onContact = vi.fn();
    const onReport = vi.fn();
    await render(withTheme('light', <HelpView onContactSupport={onContact} onReportProblem={onReport} supportReference="AYR-7K2Q9M" onBack={noop} />));
    expect(screen.getByTestId('help-email')).toHaveTextContent('support@ayoreni.com');
    expect(screen.getByTestId('help-reference')).toHaveTextContent('Your reference AYR-7K2Q9M');
    await fireEvent.press(screen.getByTestId('help-contact-support'));
    await fireEvent.press(screen.getByTestId('help-report-problem'));
    expect(onContact).toHaveBeenCalledTimes(1);
    expect(onReport).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('help-soon')).toBeNull();
  });

  it('lists the FAQ articles and the three Phase 9 articles, opens one, and Back closes it before it leaves Help (Phase 9 T11/T7, Phase 10 T8)', async () => {
    const onBack = vi.fn();
    await render(withTheme('light', <HelpView onContactSupport={noop} onReportProblem={noop} onBack={onBack} />));
    expect(HELP_ARTICLES).toHaveLength(12);
    expect(HELP_ARTICLES.slice(-3).map((a) => a.id)).toEqual(['emergency-card', 'medical-conditions', 'medical-timeline']);
    for (const a of HELP_ARTICLES) expect(screen.getByTestId(`help-article-${a.id}`)).toHaveProp('accessibilityLabel', a.title);

    await fireEvent.press(screen.getByTestId('help-article-medical-conditions'));
    const article = HELP_ARTICLES.find((a) => a.id === 'medical-conditions')!;
    expect(screen.getByTestId('help-article')).toBeTruthy();
    // Every heading, paragraph and list item of the article is on the screen, as written.
    for (const block of article.blocks) {
      if (block.kind === 'list') for (const item of block.items) expect(screen.getByText(item)).toBeTruthy();
      else expect(screen.getByText(block.text)).toBeTruthy();
    }
    await fireEvent.press(screen.getByTestId('help-article-back'));
    expect(onBack).not.toHaveBeenCalled();
    expect(screen.getByTestId('help-articles')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('help-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('draws the articles in dark too', async () => {
    await render(withTheme('dark', <HelpView onContactSupport={noop} onReportProblem={noop} onBack={noop} initialArticleId="emergency-card" />));
    expect(screen.getByTestId('help-article')).toBeTruthy();
  });

  it('draws in dark too', async () => {
    await render(withTheme('dark', <HelpView onContactSupport={noop} onReportProblem={noop} onBack={noop} />));
    expect(screen.getByTestId('help-email')).toHaveTextContent('support@ayoreni.com');
  });
});

describe('Settings, consent and help previews: every state, light and dark', () => {
  const states = Object.keys(PROFILE_SCREEN_STATES).filter((k) => /^(st|cs|rc|pd|hp)-/.test(k));
  const roots = Object.fromEntries(states.map((k) => [k, PROFILE_SCREEN_STATES[k]!.root])) as Record<string, string>;
  for (const theme of THEMES) {
    for (const state of states) {
      it(`${state} draws in ${theme}`, async () => {
        await render(<ProfileScreensPreview state={state} theme={theme} />);
        expect(screen.getByTestId(roots[state]!)).toBeTruthy();
      });
    }
  }
});

// Last: renderPreview resets the module registry, which must not affect the tests above.
describe('Profile tab: the new rows and the Legal rows', () => {
  it('lists Settings and Help & support, one Legal & privacy row (no Privacy Policy or Terms rows), and a Sign Out link', async () => {
    await renderPreview('profile', 'signedIn');
    expect(await screen.findByTestId('profile-row-settings')).toBeTruthy();
    expect(screen.getByTestId('profile-row-settings-subtitle')).toHaveTextContent(en['pr1.settingsSubtitle']);
    expect(screen.getByTestId('profile-row-help')).toBeTruthy();
    expect(screen.getByText(en['pr1.helpRow'])).toBeTruthy();
    expect(screen.getByText(en['pr1.legalRow'])).toBeTruthy();
    expect(screen.queryByTestId('profile-row-privacy-policy')).toBeNull();
    expect(screen.queryByTestId('profile-row-terms')).toBeNull();
    // Privacy & Security and Settings are one card under ACCOUNT.
    const group = within(screen.getByTestId('profile-account-group'));
    expect(group.getByTestId('profile-row-settings')).toBeTruthy();
  });
});
