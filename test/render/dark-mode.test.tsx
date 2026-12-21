// Plan v2 Phase 10 T7, D19 and D20: dark mode for real, and one header role per year row.
// Every converted part renders in light and dark and carries none of the light theme's colours in dark; Appearance
// Dark applies with the phone in light; the emergency card stays light; the Medical Timeline year row has exactly
// one header role. Synthetic data only; no network.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { ThemeProvider, useTheme } from '../../design/theme';
import { themes } from '../../design/tokens';
import { Button } from '../../design/components/Actions/Button';
import { IconButton } from '../../design/components/Actions/IconButton';
import { LinkRow } from '../../design/components/Actions/LinkRow';
import { Accordion } from '../../design/components/Containers/Accordion';
import { Card } from '../../design/components/Containers/Card';
import { IconTile } from '../../design/components/Containers/IconTile';
import { ListGroup } from '../../design/components/Containers/ListGroup';
import { ListRow } from '../../design/components/Containers/ListRow';
import { Stepper } from '../../design/components/Containers/Stepper';
import { Divider } from '../../design/components/Foundations/Divider';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { EmptyState } from '../../design/components/Feedback/EmptyState';
import { OfflineBanner } from '../../design/components/Feedback/OfflineBanner';
import { ProgressBar } from '../../design/components/Feedback/ProgressBar';
import { Checkbox } from '../../design/components/Inputs/Checkbox';
import { Radio } from '../../design/components/Inputs/Radio';
import { Switch } from '../../design/components/Inputs/Switch';
import { TextField } from '../../design/components/Inputs/TextField';
import { StatusPill } from '../../design/components/Trust/StatusPill';
import { GuestProfileCard } from '../../features/account/AccountProfileCard';
import { AuthModal } from '../../features/auth/AuthModal';
import { AuthScreen } from '../../features/auth/AuthScreen';
import { RestoringScreen } from '../../features/auth/RestoringScreen';
import { LegalPrivacyView } from '../../features/legal/LegalPrivacyView';
import { ConnectivityBanner } from '../../features/system/ConnectivityBanner';
import { AppearanceThemeProvider, schemeForAppearance } from '../../features/system/AppearanceTheme';
import { MaintenanceScreen, OptionalUpdateCard, RequiredUpdateScreen } from '../../features/app-status/AppStatusScreens';
import { PreviewHost } from '../../features/dev-preview/PreviewHost';
import { TimelinePreview } from '../../features/dev-preview/TimelinePreview';
import { EmergencyPreview } from '../../features/dev-preview/EmergencyPreview';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { updatePreferences, DEFAULT_PREFERENCES } from '../../services/settings/preferences';
import { en } from '../../design/strings';

const noop = () => {};
const THEMES = ['light', 'dark'] as const;
const COLOR_VALUE = /^(#[0-9a-f]{6}|rgba?\([^)]*\))$/i;

afterEach(async () => {
  await cleanup();
  (globalThis as { __rnColorScheme?: string }).__rnColorScheme = undefined;
  await updatePreferences({ ...DEFAULT_PREFERENCES });
});

/** Every colour a rendered tree paints: style colours and colour props such as an icon's. */
function paintedColors(node: unknown, out: Set<string> = new Set()): Set<string> {
  if (Array.isArray(node)) {
    for (const n of node) paintedColors(n, out);
    return out;
  }
  if (!node || typeof node !== 'object') return out;
  const n = node as { props?: Record<string, unknown>; children?: unknown };
  const props = n.props ?? {};
  const style = StyleSheet.flatten(props.style as never) as Record<string, unknown> | undefined;
  for (const value of Object.values(style ?? {})) if (typeof value === 'string' && COLOR_VALUE.test(value)) out.add(value.toLowerCase());
  for (const [key, value] of Object.entries(props)) {
    if (key === 'style') continue;
    if (typeof value === 'string' && COLOR_VALUE.test(value)) out.add(value.toLowerCase());
    if (value && typeof value === 'object' && /Color$/.test(key)) for (const v of Object.values(value)) if (typeof v === 'string' && COLOR_VALUE.test(v)) out.add(v.toLowerCase());
  }
  paintedColors(n.children, out);
  return out;
}

/** The colours only the light theme has: the values that are in no part of the dark theme. */
function lightOnlyColors(): Set<string> {
  const flatten = (o: unknown): string[] => (typeof o === 'string' ? [o.toLowerCase()] : o && typeof o === 'object' ? Object.values(o).flatMap(flatten) : []);
  const dark = new Set(flatten(themes.dark.color));
  return new Set(flatten(themes.light.color).filter((c) => !dark.has(c)));
}

const online = { status: 'online' as const, refresh: async () => {}, refreshing: false };
const offline = { status: 'offline' as const, refresh: async () => {}, refreshing: false };

const PARTS: Record<string, () => React.ReactElement> = {
  'Button, every variant': () => (
    <>
      <Button label="Primary" onPress={noop} />
      <Button label="Secondary" variant="secondary" onPress={noop} />
      <Button label="Text" variant="text" onPress={noop} />
      <Button label="Danger" variant="danger" onPress={noop} />
      <Button label="Off" disabled onPress={noop} />
    </>
  ),
  'IconButton, LinkRow': () => (
    <>
      <IconButton icon="close" accessibilityLabel="Close" onPress={noop} />
      <LinkRow label="A link" onPress={noop} />
    </>
  ),
  'TextField, Checkbox, Radio, Switch': () => (
    <>
      <TextField label="Name" value="Asha Test" onChangeText={noop} />
      <TextField label="Name" value="" onChangeText={noop} error="Required" />
      <TextField label="Name" value="" onChangeText={noop} disabled />
      <Checkbox label="Tick" checked={false} onChange={noop} />
      <Checkbox label="Ticked" checked onChange={noop} />
      <Radio label="Option" selected={false} onSelect={noop} />
      <Radio label="Chosen" selected onSelect={noop} />
      <Switch label="On" value onValueChange={noop} />
    </>
  ),
  'Card, ListGroup, ListRow, IconTile, Divider, Stepper, Accordion': () => (
    <>
      <Card><Text>Inside</Text></Card>
      <Card variant="hero"><Text>Hero</Text></Card>
      <ListGroup header="Header" footer="Footer"><ListRow title="Row" subtitle="Sub" onPress={noop} /><ListRow title="Row 2" /></ListGroup>
      <IconTile icon="medkit-outline" tone="teal" />
      <Divider />
      <Stepper steps={['One', 'Two', 'Three']} current={1} />
      <Accordion title="More" initiallyOpen><Text>Body</Text></Accordion>
    </>
  ),
  'EmptyState, OfflineBanner, ProgressBar, StatusPill, Icon tones': () => (
    <>
      <EmptyState icon="cloud-offline-outline" title="Nothing" body="Here" action={{ label: 'Go', onPress: noop }} secondaryAction={{ label: 'Other', onPress: noop }} />
      <OfflineBanner onRetry={noop} />
      <ProgressBar progress={0.4} label="Half" />
      <StatusPill display={{ labelKey: 'status.taken', tone: 'success', variant: 'filled', icon: 'checkmark' } as never} />
      <Icon name="warning-outline" tone="danger" />
      <Icon name="information-circle-outline" tone="info" />
    </>
  ),
  'GuestProfileCard': () => <GuestProfileCard onSignIn={noop} />,
  'RestoringScreen': () => <RestoringScreen />,
  'AuthScreen': () => <AuthScreen sessionEnded unsentLost={2} />,
  'AuthModal': () => <AuthModal visible onClose={noop} initialMode="signup" />,
  'LegalPrivacyView (list with the updated notice)': () => <LegalPrivacyView onBack={noop} showUpdatedNotice />,
  'LegalPrivacyView (document)': () => <LegalPrivacyView onBack={noop} initialDocumentId="privacy-policy" />,
  'ConnectivityBanner (offline)': () => (
    <ConnectivityContext.Provider value={offline}>
      <ConnectivityBanner hidden={false} />
    </ConnectivityContext.Provider>
  ),
  'RequiredUpdateScreen': () => <RequiredUpdateScreen onUpdate={noop} />,
  'MaintenanceScreen': () => <MaintenanceScreen onRetry={noop} onOpenEmergencyCard={noop} />,
  'OptionalUpdateCard': () => <OptionalUpdateCard onUpdate={noop} onDismiss={noop} />,
};

describe('D19: every converted part renders light and dark', () => {
  const lightOnly = lightOnlyColors();
  it('has light-only colours to look for', () => expect(lightOnly.size).toBeGreaterThan(10));

  describe.each(Object.keys(PARTS))('%s', (name) => {
    it.each(THEMES)('renders in %s', async (theme) => {
      await render(
        <ThemeProvider scheme={theme}>
          <ConnectivityContext.Provider value={online}>{PARTS[name]!()}</ConnectivityContext.Provider>
        </ThemeProvider>,
      );
      const painted = paintedColors(screen.toJSON());
      expect(painted.size).toBeGreaterThan(0);
      if (theme === 'dark') {
        // Nothing in dark is painted with a colour that only the light theme has.
        expect([...painted].filter((c) => lightOnly.has(c))).toEqual([]);
      }
    });
  });

  it('the dark theme paints dark surfaces where light painted light ones', async () => {
    await render(<ThemeProvider scheme="dark"><RestoringScreen /></ThemeProvider>);
    expect(StyleSheet.flatten(screen.getByTestId('restoring-screen').props.style as never)).toMatchObject({ backgroundColor: themes.dark.color.bg.surface });
    await cleanup();
    await render(<ThemeProvider scheme="light"><RestoringScreen /></ThemeProvider>);
    expect(StyleSheet.flatten(screen.getByTestId('restoring-screen').props.style as never)).toMatchObject({ backgroundColor: themes.light.color.bg.surface });
  });

  it('the dev preview host, the profile tab, follows the pinned theme', async () => {
    for (const theme of THEMES) {
      await render(<PreviewHost screen="profile" state="signedIn" fontScale={1} theme={theme} />);
      await screen.findByTestId('preview-profile-signedIn');
      const painted = paintedColors(screen.toJSON());
      if (theme === 'dark') expect([...painted].filter((c) => lightOnly.has(c))).toEqual([]);
      await cleanup();
    }
  });
});

// ---- Appearance ------------------------------------------------------------------------------------------------------------

function Probe() {
  const { name } = useTheme();
  return <Text testID="theme-name">{name}</Text>;
}

describe('D19: the Appearance setting', () => {
  const themeNow = () => screen.getByTestId('theme-name').props.children as string;
  const phone = (scheme: 'light' | 'dark') => ((globalThis as { __rnColorScheme?: string }).__rnColorScheme = scheme);

  it('System follows the phone', async () => {
    phone('dark');
    await render(<AppearanceThemeProvider><Probe /></AppearanceThemeProvider>);
    expect(themeNow()).toBe('dark');
    await cleanup();
    phone('light');
    await render(<AppearanceThemeProvider><Probe /></AppearanceThemeProvider>);
    expect(themeNow()).toBe('light');
  });

  it('Dark applies with the phone in light, and Light with the phone in dark', async () => {
    await updatePreferences({ appearance: 'dark' });
    phone('light');
    await render(<AppearanceThemeProvider><Probe /></AppearanceThemeProvider>);
    expect(themeNow()).toBe('dark');
    await cleanup();
    await updatePreferences({ appearance: 'light' });
    phone('dark');
    await render(<AppearanceThemeProvider><Probe /></AppearanceThemeProvider>);
    expect(themeNow()).toBe('light');
  });

  it('changing the setting applies at once, with no restart', async () => {
    phone('light');
    await render(<AppearanceThemeProvider><Probe /></AppearanceThemeProvider>);
    expect(themeNow()).toBe('light');
    await act(async () => { await updatePreferences({ appearance: 'dark' }); });
    expect(themeNow()).toBe('dark');
    await act(async () => { await updatePreferences({ appearance: 'system' }); });
    expect(themeNow()).toBe('light');
  });

  it('the app root no longer pins a theme, and the pin choices map to schemes', () => {
    expect(schemeForAppearance('system')).toBeUndefined();
    expect(schemeForAppearance('dark')).toBe('dark');
    expect(schemeForAppearance('light')).toBe('light');
  });

  it('the emergency card stays light with Appearance Dark and the phone in dark', async () => {
    await updatePreferences({ appearance: 'dark' });
    phone('dark');
    await render(
      <AppearanceThemeProvider>
        <EmergencyPreview state={'ecard-full' as never} theme="dark" />
      </AppearanceThemeProvider>,
    );
    // The page itself is the light surface (EM-01: content straight on a white page).
    const page = await screen.findByTestId('ecard');
    expect(StyleSheet.flatten(page.props.style as never)).toMatchObject({ backgroundColor: themes.light.color.bg.surface });
  });
});

// ---- D20: one header role per year row ---------------------------------------------------------------------------------------

describe('D20: the Medical Timeline year heading', () => {
  it('the design Text still makes a heading variant a header, unless the caller says what it is', async () => {
    await render(
      <>
        <Text variant="title2" testID="plain">2025</Text>
        <Text variant="title2" accessibilityRole="text" testID="as-text">2025</Text>
        <Text variant="body" testID="body">2025</Text>
      </>,
    );
    expect(screen.getByTestId('plain')).toHaveProp('accessibilityRole', 'header');
    expect(screen.getByTestId('as-text')).toHaveProp('accessibilityRole', 'text');
    expect(screen.getByTestId('body').props.accessibilityRole).toBeUndefined();
  });

  it.each(THEMES)('each year row has exactly one header role, the labelled Pressable (%s)', async (theme) => {
    await render(<TimelinePreview state="tla-list" theme={theme} />);
    const years = screen.queryAllByTestId(/^tl-year-\d{4}$/);
    expect(years.length).toBeGreaterThan(0);
    for (const row of years) {
      const roles = headerRoles(row);
      expect(roles).toHaveLength(1);
    }
    const heading = screen.getAllByTestId(/^tl-year-\d{4}-heading$/)[0]!;
    expect(heading).toHaveProp('accessibilityRole', 'header');
    expect(String(heading.props.accessibilityLabel)).toMatch(/\d{4}/);
  });
});

/** Every element under a node whose accessibilityRole is header (as the screen reader and the web build see it). */
function headerRoles(root: { props: Record<string, unknown>; children?: unknown }): unknown[] {
  const found: unknown[] = [];
  const walk = (n: unknown) => {
    if (!n || typeof n !== 'object') return;
    const node = n as { props?: Record<string, unknown>; children?: unknown };
    if (node.props && (node.props.accessibilityRole === 'header' || node.props.role === 'heading')) found.push(n);
    const kids = node.children;
    if (Array.isArray(kids)) kids.forEach(walk);
  };
  walk(root);
  return found;
}
