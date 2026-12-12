// Plan v2 Phase 3 T5: Settings (units and appearance on the phone), Health data consent and Help &
// support, drawn in light and dark. Synthetic data only. Units and appearance never reach the
// server, so these tests use the phone's own storage (the test stand-in in setup.tsx) and fake
// account calls.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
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
import { ProfileScreensPreview } from '../../features/dev-preview/ProfileScreensPreview';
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

  it('saves each choice on the phone and keeps it after a reload', async () => {
    await render(withTheme('light', <SettingsScreen onBack={noop} />));
    await act(async () => {
      fireEvent.press(screen.getByText(en['pr3.unitFtIn']));
    });
    await act(async () => {
      fireEvent.press(screen.getByText(en['s04.unit.lb']));
    });
    await act(async () => {
      fireEvent.press(screen.getByText(en['settings.appearance.dark']));
    });
    await waitFor(() => expect(currentPreferences()).toEqual({ heightUnit: 'in', weightUnit: 'lb', appearance: 'dark' }));

    // Written to the phone's storage only, and read back the same way.
    const stored = await AsyncStorage.getItem(PREFERENCES_KEY);
    expect(parsePreferences(stored)).toEqual({ heightUnit: 'in', weightUnit: 'lb', appearance: 'dark' });
    await loadPreferences();
    expect(currentPreferences()).toEqual({ heightUnit: 'in', weightUnit: 'lb', appearance: 'dark' });
  });

  it('shows the appearance note: the app stays light for now', async () => {
    await render(withTheme('light', <SettingsScreen onBack={noop} />));
    expect(screen.getByText(en['settings.appearanceNote'])).toBeTruthy();
  });

  it('shows the consent row for phone sessions and opens consent from it', async () => {
    const onConsent = vi.fn();
    await render(withTheme('dark', <SettingsView preferences={DEFAULT_PREFERENCES} onHeightUnit={noop} onWeightUnit={noop} onAppearance={noop} onConsent={onConsent} onBack={noop} />));
    expect(screen.getByText(en['settings.consentRow'])).toBeTruthy();
    fireEvent.press(screen.getByTestId('settings-row-consent'));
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

describe('Health data consent', () => {
  const account = (profileComplete: boolean) => ({ phone: '+919999900001', profileComplete, hasRecoveryCode: false });

  for (const theme of THEMES) {
    it(`says consent was recorded once sign-up is complete, in ${theme}`, async () => {
      vi.spyOn(accountSecurity, 'account').mockResolvedValue(account(true) as never);
      await render(withTheme(theme, <ConsentScreen onBack={noop} />));
      expect(await screen.findByTestId('consent-status')).toHaveTextContent(en['consent.agreed']);
    });
  }

  it('says so when sign-up is not finished', async () => {
    vi.spyOn(accountSecurity, 'account').mockResolvedValue(account(false) as never);
    await render(withTheme('light', <ConsentScreen onBack={noop} />));
    expect(await screen.findByTestId('consent-status')).toHaveTextContent(en['consent.notFinished']);
  });

  it('shows no version or date: the API does not return them yet', async () => {
    vi.spyOn(accountSecurity, 'account').mockResolvedValue(account(true) as never);
    await render(withTheme('light', <ConsentScreen onBack={noop} />));
    await screen.findByTestId('consent-status');
    expect(screen.queryByText(/2026-11-health-data/)).toBeNull();
    expect(screen.queryByText(/agreed on/i)).toBeNull();
  });

  it('a failed load shows the error and Try Again, which loads again', async () => {
    const load = vi.spyOn(accountSecurity, 'account').mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(account(true) as never);
    await render(withTheme('dark', <ConsentScreen onBack={noop} />));
    expect(await screen.findByTestId('consent-failed')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId('consent-retry'));
    });
    expect(await screen.findByTestId('consent-status')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('loading draws before the account answers', async () => {
    vi.spyOn(accountSecurity, 'account').mockReturnValue(new Promise(() => {}) as never);
    await render(withTheme('light', <ConsentView load="loading" agreed={false} onRetry={noop} onBack={noop} />));
    expect(screen.getByTestId('consent-loading')).toBeTruthy();
  });
});

describe('Help & support', () => {
  it('the support address is in the text, and the mail link is a button', async () => {
    expect(HELP_EMAIL).toBe('support@ayoreni.com');
    const onEmail = vi.fn();
    await render(withTheme('light', <HelpView onEmail={onEmail} onBack={noop} />));
    expect(screen.getByTestId('help-email')).toHaveTextContent('support@ayoreni.com');
    fireEvent.press(screen.getByTestId('help-email-link'));
    expect(onEmail).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('help-soon')).toBeNull();
  });

  it('lists the FAQ articles and the three Phase 9 articles, opens one, and Back closes it before it leaves Help (Phase 9 T11/T7, Phase 10 T8)', async () => {
    const onBack = vi.fn();
    await render(withTheme('light', <HelpView onEmail={noop} onBack={onBack} />));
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
    await render(withTheme('dark', <HelpView onEmail={noop} onBack={noop} initialArticleId="emergency-card" />));
    expect(screen.getByTestId('help-article')).toBeTruthy();
  });

  it('draws in dark too', async () => {
    await render(withTheme('dark', <HelpView onEmail={noop} onBack={noop} />));
    expect(screen.getByTestId('help-email')).toHaveTextContent('support@ayoreni.com');
  });
});

describe('Settings, consent and help previews: every state, light and dark', () => {
  const states = ['st-default', 'st-imperial', 'st-email', 'cs-agreed', 'cs-notfinished', 'cs-loading', 'cs-failed', 'hp-default'];
  const roots: Record<string, string> = { 'st-default': 'settings', 'st-imperial': 'settings', 'st-email': 'settings', 'cs-agreed': 'consent', 'cs-notfinished': 'consent', 'cs-loading': 'consent', 'cs-failed': 'consent', 'hp-default': 'help' };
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
  it('lists Settings and Help & support, and the Privacy Policy and Terms rows still open', async () => {
    await renderPreview('profile', 'signedIn');
    expect(await screen.findByTestId('profile-row-settings')).toBeTruthy();
    expect(screen.getByTestId('profile-row-help')).toBeTruthy();
    expect(screen.getByText(en['pr1.helpRow'])).toBeTruthy();
    fireEvent.press(screen.getByTestId('profile-row-privacy-policy'));
    expect(await screen.findByTestId('legal-document')).toBeTruthy();
  });
});
