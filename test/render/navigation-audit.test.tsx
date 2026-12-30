// Navigation audit of 30 Dec 2026 (ayoreni-docs docs/testing/e2e-2026-12/navigation/bugs.md) and the owner's phone
// feedback: one test per finding. Synthetic data only.
import React from 'react';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as expoRouter from 'expo-router';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { RouterTabBar, tabTap } from '../../features/shell/RouterTabBar';
import { onTabReselect } from '../../features/shell/tabReselect';
import { isFrontTab, sceneStyleFor } from '../../features/shell/sceneStyle';
import { rootFirstReset } from '../../features/shell/tabStackLayout';
import { TabsLeaveHost, toTabs } from '../../features/shell/tabsNav';
import { isStepBack } from '../../features/shell/useSubviewBack';
import { setUnsaved } from '../../services/profile/unsaved-changes';
import { LegalPrivacyView } from '../../features/legal/LegalPrivacyView';
import { renderPreview } from './support/renderPreview';

const ROOT = join(__dirname, '..', '..');
const light = (node: React.ReactElement) => render(<ThemeProvider scheme="light">{node}</ThemeProvider>);
const TAB_STATE = { index: 1, routes: [{ key: 'a', name: '(today)' }, { key: 'b', name: '(records)', params: { screen: 'documents', params: { filter: 'pending' } } }, { key: 'c', name: '(medications)' }, { key: 'd', name: '(profile)' }] };

afterEach(async () => {
  setUnsaved('test-form', false);
  vi.restoreAllMocks();
  await cleanup();
});

// ---- NAV-01 -----------------------------------------------------------------------------------------

describe('NAV-01: Notification settings no longer freezes', () => {
  it('re-renders with a new reload arrow do not run the reload again (the loop that froze the page)', async () => {
    // Focus effects re-run when their callback changes, as React Navigation's do while the screen is focused.
    vi.spyOn(expoRouter, 'useFocusEffect').mockImplementation((cb: () => void) => React.useEffect(() => cb(), [cb]));
    const { useReloadOnFocus } = await import('../../features/notifications/NotificationsScreen');
    let reloads = 0;
    function Screen() {
      const [n, setN] = React.useState(0);
      useReloadOnFocus(() => {
        reloads += 1;
        setN((x) => x + 1);
      });
      return n < 0 ? null : null;
    }
    const view = await render(<Screen />);
    for (let i = 0; i < 3; i++) await view.rerender(<Screen />);
    expect(reloads).toBe(0);
  });

  it('the focus reload does not depend on the callback, so a new arrow each render cannot loop it', () => {
    const src = readFileSync(join(ROOT, 'features/notifications/NotificationsScreen.tsx'), 'utf8');
    const hook = src.slice(src.indexOf('export function useReloadOnFocus'), src.indexOf('// ---- Screen A'));
    expect(hook).toMatch(/latest\.current = reload/);
    expect(hook).toMatch(/\}, \[\]\),/);
    expect(hook).not.toMatch(/\[reload\]/);
  });
});

// ---- NAV-02, NAV-06 ---------------------------------------------------------------------------------

describe('NAV-02: a full-screen page opens a tab\'s screen inside the one copy of the tabs', () => {
  it('toTabs goes back to the tabs already there (dismissTo), never push or replace', () => {
    const dismissTo = vi.spyOn(expoRouter.router, 'dismissTo');
    const push = vi.spyOn(expoRouter.router, 'push');
    toTabs('/medications');
    expect(dismissTo).toHaveBeenCalledWith('/medications');
    expect(push).not.toHaveBeenCalled();
  });

  it('a detour from a form with typed words asks first; Keep editing stays, Discard goes', async () => {
    const dismissTo = vi.spyOn(expoRouter.router, 'dismissTo');
    await light(<TabsLeaveHost />);
    setUnsaved('test-form', true);
    await act(async () => toTabs('/units', { askIfUnsaved: true }));
    expect(await screen.findByText(t('form.discard.title'))).toBeTruthy();
    expect(dismissTo).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText(t('form.discard.keep')));
    expect(dismissTo).not.toHaveBeenCalled();
    await act(async () => toTabs('/units', { askIfUnsaved: true }));
    await fireEvent.press(await screen.findByText(t('form.discard.confirm')));
    expect(dismissTo).toHaveBeenCalledWith('/units');
  });

  // The full-screen pages (root stack) and the navigation they use. None may push or replace to a tab's screen.
  const TAB_PATH = /router\.(push|replace|navigate)\(\s*(\{\s*pathname:\s*)?'\/(records|documents|timeline|conditions|measurements|medications|medicine\/\[id\]|profile|allergies|consent|download-data|emergency-contact|health-details|help|implants|legal|notifications|privacy-security|settings|units|notification-centre|medicine-reminders|reminders-help)?'/;
  const FULL_SCREEN_FILES = [
    'features/reading/useReadingNav.ts',
    'features/emergency/EmergencyCardScreen.tsx',
    'features/measurements/AddReading.tsx',
    'app/reconcile/[id].tsx',
    'features/medicines/ScheduleScreen.tsx',
    'features/medicines/RecordScreen.tsx',
    'features/family/familyNav.ts',
    'app/_layout.tsx',
    'app/emergency-card.tsx',
  ];
  it.each(FULL_SCREEN_FILES)('%s opens tab screens only through toTabs', (file) => {
    const lines = readFileSync(join(ROOT, file), 'utf8').split('\n').filter((l) => TAB_PATH.test(l));
    expect(lines).toEqual([]);
  });
});

describe('NAV-06: View Medicines after reconcile goes to Medications', () => {
  it('uses /medications, and no code links to /medicines', () => {
    const route = readFileSync(join(ROOT, 'app/reconcile/[id].tsx'), 'utf8');
    expect(route).toMatch(/viewMedicines: \(\) => toTabs\('\/medications'\)/);
    const files = (dir: string): string[] =>
      readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));
    const offenders = [...files('app'), ...files('features')].filter((f) => /['"]\/medicines['"]/.test(readFileSync(join(ROOT, f), 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('a path the app does not have shows the app\'s own not-found page with a way to Today', async () => {
    const { default: NotFound } = await import('../../app/+not-found');
    await light(<NotFound />);
    expect(screen.getByTestId('not-found')).toHaveTextContent(new RegExp(t('nav.notFound.title').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    expect(screen.getByText(t('nav.notFound.home'))).toBeTruthy();
  });
});

// ---- NAV-03, NAV-09, NAV-10 -------------------------------------------------------------------------

describe('NAV-03: tapping the tab you are on returns to its first screen', () => {
  it('the tap on the active tab never navigates (old params opened the pushed screen again)', () => {
    expect(tabTap('records', 'records')).toEqual({ kind: 'reselect' });
    expect(tabTap('profile', 'records')).toEqual({ kind: 'switch', routeName: '(profile)' });
  });

  it('active tab: tabPress (the stack pops to top) and reselect, no navigate; another tab: navigate by name only', async () => {
    const navigation = { emit: vi.fn(() => ({ defaultPrevented: false })), navigate: vi.fn() };
    const heard = vi.fn();
    const off = onTabReselect('records', heard);
    await light(<RouterTabBar state={TAB_STATE} navigation={navigation} />);
    await fireEvent.press(screen.getByTestId('tab-bar-records'));
    expect(navigation.emit).toHaveBeenCalledWith({ type: 'tabPress', target: 'b', canPreventDefault: true });
    expect(navigation.navigate).not.toHaveBeenCalled();
    expect(heard).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('tab-bar-profile'));
    expect(navigation.navigate).toHaveBeenCalledWith('(profile)');
    expect(navigation.navigate.mock.calls[0]).toHaveLength(1);
    off();
  });
});

describe('NAV-03: a link from another tab opens the tab\'s stack with its first screen under the linked one', () => {
  it('Documents opened from Today gets Records home under it, so Back and the tab tap return there', () => {
    const state = { key: 'stack-records', index: 0, routeNames: ['records', 'documents'], routes: [{ name: 'documents', key: 'documents-1', params: { filter: 'pending' } }] };
    const reset = rootFirstReset(state, 'records');
    expect(reset).toMatchObject({ type: 'RESET', target: 'stack-records' });
    const payload = reset!.payload as typeof state;
    expect(payload.index).toBe(1);
    expect(payload.routes.map((r) => r.name)).toEqual(['records', 'documents']);
    expect(payload.routes[1]).toEqual(state.routes[0]);
  });

  it('a stack that already starts at its first screen is left alone', () => {
    expect(rootFirstReset({ key: 's', index: 1, routeNames: ['records', 'documents'], routes: [{ name: 'records', key: 'r' }, { name: 'documents', key: 'd' }] }, 'records')).toBeNull();
  });

  it('every tab stack uses it', () => {
    for (const group of ['(today)', '(records)', '(medications)', '(profile)']) {
      expect(readFileSync(join(ROOT, 'app/(tabs)', group, '_layout.tsx'), 'utf8')).toMatch(/layout=\{navigatorLayout\}/);
    }
  });
});

describe('NAV-09: a tab tap asks before closing a form with typed words', () => {
  it('Keep editing stays; Discard then goes', async () => {
    const navigation = { emit: vi.fn(() => ({ defaultPrevented: false })), navigate: vi.fn() };
    await light(<RouterTabBar state={TAB_STATE} navigation={navigation} />);
    setUnsaved('test-form', true);
    await fireEvent.press(screen.getByTestId('tab-bar-records'));
    expect(await screen.findByTestId('tab-discard')).toBeTruthy();
    expect(navigation.emit).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText(t('form.discard.keep')));
    expect(navigation.emit).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('tab-bar-today'));
    await fireEvent.press(await screen.findByText(t('form.discard.confirm')));
    expect(navigation.navigate).toHaveBeenCalledWith('(today)');
  });
});

describe('NAV-10: tapping Medications while on it returns to its first view', () => {
  it('History goes back to Scheduled', async () => {
    await renderPreview('medicines', 'history');
    await waitFor(() => expect(screen.getByTestId('med-tabs-history').props.accessibilityState?.selected).toBe(true));
    // renderPreview loads fresh app modules: announce through the same copy the screen listens to.
    const fresh = await import('../../features/shell/tabReselect');
    await act(async () => fresh.emitTabReselect('medicines'));
    await waitFor(() => expect(screen.getByTestId('med-tabs-scheduled').props.accessibilityState?.selected).toBe(true));
  });
});

// ---- NAV-04 -----------------------------------------------------------------------------------------

describe('NAV-04: the tab in front is read from the tab navigator itself', () => {
  it('a full-screen page over the tabs does not hide the tab in front', () => {
    const state = { index: 0, routes: [{ key: 'today' }, { key: 'profile' }] };
    expect(isFrontTab(state, 'today')).toBe(true);
    expect(isFrontTab(state, 'profile')).toBe(false);
    expect(sceneStyleFor('android', isFrontTab(state, 'today'))).not.toHaveProperty('display');
    expect(sceneStyleFor('web', isFrontTab(state, 'profile'))).toMatchObject({ display: 'none' });
  });

  it('the tab layout no longer reads navigation.isFocused()', () => {
    const src = readFileSync(join(ROOT, 'app/(tabs)/_layout.tsx'), 'utf8');
    expect(src).not.toMatch(/sceneStyleFor\(Platform\.OS, navigation\.isFocused/);
    expect(src).toMatch(/isFrontTab\(navigation\.getState\(\), route\.key\)/);
  });
});

// ---- NAV-08, NAV-12 ---------------------------------------------------------------------------------

describe('NAV-08: Back closes an inner view, not the whole screen', () => {
  it('only a step back is stopped; going to the first screen or another tab is not', () => {
    expect(isStepBack('GO_BACK')).toBe(true);
    expect(isStepBack('POP')).toBe(true);
    expect(isStepBack('POP_TO_TOP')).toBe(false);
    expect(isStepBack('NAVIGATE')).toBe(false);
  });

  it('Legal: a document opened from the list stops the step back and returns to the list; the iOS swipe is off', async () => {
    type Listener = (e: { preventDefault: () => void; data?: { action?: { type?: string } } }) => void;
    const listeners: Listener[] = [];
    const nav = { addListener: vi.fn((_: string, cb: Listener) => { listeners.push(cb); return () => listeners.splice(listeners.indexOf(cb), 1); }), setOptions: vi.fn() };
    vi.spyOn(expoRouter, 'useNavigation').mockReturnValue(nav as never);
    const onBack = vi.fn();
    await light(<LegalPrivacyView onBack={onBack} />);
    expect(listeners).toHaveLength(0);
    await fireEvent.press(screen.getByTestId('legal-doc-terms-of-use'));
    await screen.findByTestId('legal-document');
    expect(nav.setOptions).toHaveBeenCalledWith({ gestureEnabled: false });
    const preventDefault = vi.fn();
    await act(async () => listeners.at(-1)!({ preventDefault, data: { action: { type: 'GO_BACK' } } }));
    expect(preventDefault).toHaveBeenCalled();
    expect(await screen.findByTestId('legal-privacy')).toBeTruthy();
    expect(onBack).not.toHaveBeenCalled();
  });

  it.each([
    ['features/security/PrivacySecurityFlow.tsx'],
    ['features/security/ChangeNumberFlow.tsx'],
    ['features/conditions/Conditions.tsx'],
    ['features/profile/Allergies.tsx'],
    ['features/profile/Implants.tsx'],
    ['features/legal/LegalPrivacyView.tsx'],
  ])('%s keeps its inner views on Back', (file) => {
    expect(readFileSync(join(ROOT, file), 'utf8')).toMatch(/useSubviewBack\(/);
  });
});

describe('NAV-12: a document opened first closes the whole view on Back', () => {
  it('back from the consent notice (opened from S03) closes it in one step', async () => {
    const onBack = vi.fn();
    await light(<LegalPrivacyView onBack={onBack} initialDocumentId="health-data-consent" />);
    await fireEvent.press(screen.getByTestId('legal-document-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('legal-privacy')).toBeNull();
  });
});
