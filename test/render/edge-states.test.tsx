// Plan v2 Phase 10 T7, ED-01 edge states: app update (§2), maintenance (§3), signed out (§4) and storage full (§5),
// Lock after (PR-04 Screen B, D13), and the foreground /app-status re-check. AT-ED-01 to 05 and 09, AT-PR4-03 and 11.
// Every state in light and dark, at the largest text where it holds words. Synthetic data only; no network.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { en, t } from '../../design/strings';
import { themes } from '../../design/tokens';
import { StyleSheet } from 'react-native';
import { MaintenanceScreen, OptionalUpdateCard, RequiredUpdateScreen } from '../../features/app-status/AppStatusScreens';
import { AppStatusGate } from '../../features/app-status/AppStatusGate';
import { useAppStatus, type AppStatusState } from '../../features/app-status/useAppStatus';
import { SignedOutNote } from '../../features/auth/SignedOutNote';
import { AuthScreen } from '../../features/auth/AuthScreen';
import { CaptureFlow } from '../../features/capture/CaptureFlow';
import type { UploadApi, UploadDeps } from '../../features/capture/recordUpload';
import { NotEnoughSpaceNote } from '../../features/system/NotEnoughSpaceNote';
import { LibraryPreview } from '../../features/dev-preview/RecordsLibraryPreview';
import { SigninPreview } from '../../features/dev-preview/SigninPreview';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { reportGateSignal } from '../../services/app-status/gateSignal';
import { applyPreviewFontScale } from '../../features/dev-preview/previewFontScale';
import { emitAppState } from './support/react-native';

const THEMES = ['light', 'dark'] as const;
const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });

afterEach(async () => {
  await cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  applyPreviewFontScale(1);
  (globalThis as { __rnWindow?: unknown }).__rnWindow = undefined;
});

const noop = () => {};
const shell = (node: React.ReactNode, theme: 'light' | 'dark') => (
  <ThemeProvider scheme={theme}>
    <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>{node}</ConnectivityContext.Provider>
  </ThemeProvider>
);

// ---- ED-01 §2 and §3: the full-screen states -----------------------------------------------------------------------------

describe.each(THEMES)('app update and maintenance screens (%s)', (theme) => {
  it('required update: the existing words, one Update button, nothing else', async () => {
    const update = vi.fn();
    await render(shell(<RequiredUpdateScreen onUpdate={update} />, theme));
    expect(screen.getByText('Update required')).toBeTruthy();
    expect(screen.getByText(en['appStatus.requiredBody'])).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Update'));
    expect(update).toHaveBeenCalledTimes(1);
    expect(flat(id('required-update-screen'))['backgroundColor']).toBe(themes[theme].color.bg.surface);
  });

  it('optional update: the card with Update and Not now', async () => {
    const update = vi.fn();
    const dismiss = vi.fn();
    await render(shell(<OptionalUpdateCard onUpdate={update} onDismiss={dismiss} />, theme));
    expect(screen.getByText('A new version is available')).toBeTruthy();
    await fireEvent.press(id('optional-update-dismiss'));
    expect(dismiss).toHaveBeenCalled();
    await fireEvent.press(id('optional-update-action'));
    expect(update).toHaveBeenCalled();
  });

  it('maintenance: Back soon with the default words and Try again, and no emergency link without a saved card', async () => {
    const retry = vi.fn();
    await render(shell(<MaintenanceScreen onRetry={retry} />, theme));
    expect(screen.getByText('Back soon')).toBeTruthy();
    expect(screen.getByText(en['appStatus.maintenanceBody'])).toBeTruthy();
    expect(screen.queryByText('Open emergency card')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Try again'));
    expect(retry).toHaveBeenCalled();
  });

  it('maintenance with the server message, and the emergency card link when a saved copy exists', async () => {
    const open = vi.fn();
    await render(shell(<MaintenanceScreen message="Back at noon." onRetry={noop} onOpenEmergencyCard={open} />, theme));
    expect(screen.getByText('Back at noon.')).toBeTruthy();
    expect(screen.queryByText(en['appStatus.maintenanceBody'])).toBeNull();
    await fireEvent.press(screen.getByLabelText('Open emergency card'));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('the states hold at the largest text', async () => {
    applyPreviewFontScale(2);
    (globalThis as { __rnWindow?: unknown }).__rnWindow = { fontScale: 2 };
    await render(shell(<MaintenanceScreen onRetry={noop} onOpenEmergencyCard={noop} />, theme));
    expect(screen.getByText('Back soon')).toBeTruthy();
    expect(screen.getByLabelText('Open emergency card')).toBeTruthy();
  });
});

// ---- The gate around the app ---------------------------------------------------------------------------------------------

const state = (over: Partial<AppStatusState> = {}): AppStatusState => ({
  decision: 'ok',
  checking: false,
  recheck: noop,
  openUpdate: noop,
  dismissOptional: noop,
  ...over,
});

describe('AppStatusGate', () => {
  const Child = () => <>{React.createElement('Marker', { testID: 'app-child' })}</>;

  it('shows the app when all is well', async () => {
    await render(shell(<AppStatusGate state={state()}><Child /></AppStatusGate>, 'light'));
    expect(id('app-child')).toBeTruthy();
  });

  it('required update replaces the app: nothing underneath is mounted', async () => {
    await render(shell(<AppStatusGate state={state({ decision: 'requiredUpdate' })}><Child /></AppStatusGate>, 'light'));
    expect(id('required-update-screen')).toBeTruthy();
    expect(maybe('app-child')).toBeNull();
  });

  it('maintenance covers the app but keeps it mounted, so Try again returns to the same screen (AT-ED-03)', async () => {
    const view = await render(shell(<AppStatusGate state={state({ decision: 'maintenance', maintenanceMessage: 'Back at noon.' })}><Child /></AppStatusGate>, 'light'));
    expect(id('maintenance-screen')).toBeTruthy();
    const hidden = { includeHiddenElements: true } as const;
    expect(screen.getByTestId('app-status-content', hidden)).toHaveProp('accessibilityElementsHidden', true);
    expect(screen.getByTestId('app-child', hidden)).toBeTruthy();
    await view.rerender(shell(<AppStatusGate state={state()}><Child /></AppStatusGate>, 'light'));
    expect(maybe('maintenance-screen')).toBeNull();
    expect(id('app-status-content')).toHaveProp('accessibilityElementsHidden', false);
  });

  it('the emergency card link shows only with a saved copy, opens the card, and the screen returns when the card is left', async () => {
    const open = vi.fn();
    const gate = (hasSaved: boolean, pathname: string) => (
      <AppStatusGate state={state({ decision: 'maintenance' })} emergency={{ hasSavedCard: async () => hasSaved, open, pathname }}>
        <Child />
      </AppStatusGate>
    );
    const view = await render(shell(gate(false, '/'), 'light'));
    await settle();
    expect(screen.queryByText('Open emergency card')).toBeNull();
    await view.rerender(shell(gate(true, '/'), 'light'));
    await waitFor(() => expect(screen.getByLabelText('Open emergency card')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Open emergency card'));
    expect(open).toHaveBeenCalledTimes(1);
    // The card is the app's own screen now: the maintenance screen steps aside.
    expect(maybe('maintenance-screen')).toBeNull();
    await view.rerender(shell(gate(true, '/emergency-card'), 'light'));
    expect(maybe('maintenance-screen')).toBeNull();
    // Closing the card brings it back.
    await view.rerender(shell(gate(true, '/'), 'light'));
    expect(id('maintenance-screen')).toBeTruthy();
  });
});

// ---- The foreground re-check and the 426 / 503 gates, as the hook decides them ------------------------------------------

describe('useAppStatus (AT-ED-01, AT-ED-02, AT-ED-03)', () => {
  const body = (over: Record<string, unknown> = {}) => ({
    ok: true,
    status: 200,
    json: async () => ({ data: { minVersion: '1.0.0', latestVersion: '1.0.0', maintenance: { active: false }, ...over } }),
  });
  let fetchMock: ReturnType<typeof vi.fn>;
  const statusCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/app-status')).length;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-12T09:00:00Z'));
    fetchMock = vi.fn(async () => body() as unknown as Response);
    global.fetch = fetchMock as never;
  });

  const mount = async () => {
    const hook = await renderHook(() => useAppStatus());
    await act(async () => { await Promise.resolve(); });
    return hook;
  };

  it('AT-ED-01: back in the foreground after 31 minutes, a higher minimum shows the Required update screen', async () => {
    const hook = await mount();
    expect(hook.result.current.decision).toBe('ok');
    expect(statusCalls()).toBe(1);

    fetchMock.mockImplementation(async () => body({ minVersion: '2.0.0', latestVersion: '2.0.0' }) as unknown as Response);
    // 5 minutes later: too soon, nothing is asked.
    vi.setSystemTime(new Date('2026-12-12T09:05:00Z'));
    await act(async () => { emitAppState('background'); emitAppState('active'); });
    expect(statusCalls()).toBe(1);
    expect(hook.result.current.decision).toBe('ok');

    vi.setSystemTime(new Date('2026-12-12T09:31:00Z'));
    await act(async () => { emitAppState('background'); emitAppState('active'); });
    await waitFor(() => expect(hook.result.current.decision).toBe('requiredUpdate'));
    expect(statusCalls()).toBe(2);
  });

  it('AT-ED-02: any API answer of 426 shows the Required update screen at once', async () => {
    const hook = await mount();
    await act(async () => reportGateSignal({ kind: 'upgradeRequired' }));
    expect(hook.result.current.decision).toBe('requiredUpdate');
  });

  it('AT-ED-03: a 503 MAINTENANCE shows Back soon with the message; Try again clears it when /app-status is quiet', async () => {
    const hook = await mount();
    await act(async () => reportGateSignal({ kind: 'maintenance', message: 'Back at noon.' }));
    expect(hook.result.current.decision).toBe('maintenance');
    expect(hook.result.current.maintenanceMessage).toBe('Back at noon.');

    // Still in maintenance: Try again keeps the screen.
    fetchMock.mockImplementation(async () => body({ maintenance: { active: true, message: 'Still working.' } }) as unknown as Response);
    await act(async () => hook.result.current.recheck());
    await waitFor(() => expect(hook.result.current.decision).toBe('maintenance'));
    expect(hook.result.current.maintenanceMessage).toBe('Still working.');

    // It clears: the person is back where they were.
    fetchMock.mockImplementation(async () => body() as unknown as Response);
    await act(async () => hook.result.current.recheck());
    await waitFor(() => expect(hook.result.current.decision).toBe('ok'));
  });

  it('while a gate is up, coming back to the app checks again at once', async () => {
    const hook = await mount();
    await act(async () => reportGateSignal({ kind: 'maintenance' }));
    const before = statusCalls();
    await act(async () => { emitAppState('background'); emitAppState('active'); });
    await waitFor(() => expect(statusCalls()).toBe(before + 1));
    expect(hook.result.current.decision).toBe('ok');
  });

  it('an unreachable /app-status never blocks and never clears a gate on a guess', async () => {
    const hook = await mount();
    await act(async () => reportGateSignal({ kind: 'maintenance' }));
    fetchMock.mockImplementation(async () => { throw new TypeError('offline'); });
    await act(async () => hook.result.current.recheck());
    await settle();
    expect(hook.result.current.decision).toBe('maintenance');
  });
});

// ---- ED-01 §4: signed out ------------------------------------------------------------------------------------------------

describe.each(THEMES)('You’ve been signed out (%s)', (theme) => {
  it('AT-ED-04: a plain note, no reason', async () => {
    await render(shell(<SignedOutNote />, theme));
    expect(screen.getByText('You’ve been signed out')).toBeTruthy();
    expect(screen.getByText(/Sign in again to continue\. Your records are safe in your account\./)).toBeTruthy();
    expect(id('session-ended-note')).toBeTruthy();
    expect(screen.queryByText(/weren’t sent|wasn’t sent/)).toBeNull();
  });

  it('when reminders were kept the note adds one line saying they still ring', async () => {
    await render(shell(<SignedOutNote remindersKept />, theme));
    expect(screen.getByText(/Medicine reminders still ring\. Sign in to record doses\./)).toBeTruthy();
    await cleanup();
    await render(shell(<SignedOutNote />, theme));
    expect(screen.queryByText(/Medicine reminders still ring/)).toBeNull();
  });

  it('AT-ED-11: with unsent updates the note says how many, by count only', async () => {
    await render(shell(<SignedOutNote unsent={2} />, theme));
    expect(screen.getByText(/2 dose updates on this phone weren’t sent\. Check Today after you sign in\./)).toBeTruthy();
    await cleanup();
    await render(shell(<SignedOutNote unsent={1} />, theme));
    expect(screen.getByText(/1 dose update on this phone wasn’t sent\./)).toBeTruthy();
  });

  it('sits at the top of the sign-in screen after expiry, and is absent after a deliberate sign-out', async () => {
    await render(shell(<AuthScreen sessionEnded unsentLost={2} />, theme));
    expect(id('session-ended-note')).toBeTruthy();
    expect(screen.getByText(/2 dose updates/)).toBeTruthy();
    await cleanup();
    await render(shell(<AuthScreen />, theme));
    expect(maybe('session-ended-note')).toBeNull();
  });

  it('holds at the largest text', async () => {
    applyPreviewFontScale(2);
    (globalThis as { __rnWindow?: unknown }).__rnWindow = { fontScale: 2 };
    await render(shell(<SignedOutNote unsent={2} />, theme));
    expect(screen.getByText('You’ve been signed out')).toBeTruthy();
  });
});

// ---- ED-01 §5: storage full ----------------------------------------------------------------------------------------------

describe.each(THEMES)('storage full (%s)', (theme) => {
  it('the capture sheet: "Your phone is full", nothing uploaded, Try again and Cancel', async () => {
    await render(<LibraryPreview state="srx01-storage-full" theme={theme} />);
    expect(screen.getByText('Your phone is full')).toBeTruthy();
    expect(screen.getByText('Free up some space on your phone, then try again. Nothing was uploaded.')).toBeTruthy();
    expect(id('srx01-storage-retry')).toBeTruthy();
    expect(id('srx01-storage-cancel')).toBeTruthy();
  });

  it('Download my data: "Not enough space on this phone" with the size, in words', async () => {
    await render(shell(<NotEnoughSpaceNote fileBytes={180 * 1024 * 1024} />, theme));
    expect(screen.getByText('Not enough space on this phone')).toBeTruthy();
    expect(screen.getByText('This file needs about 180 MB. Free up space, then try again.')).toBeTruthy();
  });

  it('holds at the largest text', async () => {
    applyPreviewFontScale(2);
    (globalThis as { __rnWindow?: unknown }).__rnWindow = { fontScale: 2 };
    await render(<LibraryPreview state="srx01-storage-full" theme={theme} />);
    expect(screen.getByText('Your phone is full')).toBeTruthy();
  });
});

describe('AT-ED-09: the capture flow with under 50 MB free', () => {
  const uploadDeps = { readBytes: vi.fn(), sha256: vi.fn(), put: vi.fn() } as unknown as UploadDeps;
  const api = { createUpload: vi.fn(), confirmUpload: vi.fn(), createRecord: vi.fn() } as unknown as UploadApi;
  const mountFlow = (pickers: React.ComponentProps<typeof CaptureFlow>['pickers']) =>
    render(shell(<CaptureFlow name="Asha Test" pickers={pickers} uploadDeps={uploadDeps} api={api} openSettings={noop} onExit={noop} onCreated={noop} />, 'light'));

  it('opening the camera shows "Your phone is full" and uploads nothing; Try again runs the same pick again; Cancel closes', async () => {
    const takePhoto = vi.fn(async () => ({ kind: 'storageFull' as const }));
    await mountFlow({ takePhoto, choosePhotos: vi.fn(), uploadFile: vi.fn() });
    expect(maybe('srx01-storage-full')).toBeNull();
    await fireEvent.press(id('srx01-camera'));
    await waitFor(() => expect(screen.getByText('Your phone is full')).toBeTruthy());
    expect(takePhoto).toHaveBeenCalledTimes(1);

    // Try again asks the phone again.
    await fireEvent.press(id('srx01-storage-retry'));
    await waitFor(() => expect(takePhoto).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByText('Your phone is full')).toBeTruthy());

    await fireEvent.press(id('srx01-storage-cancel'));
    await waitFor(() => expect(screen.queryByText('Your phone is full')).toBeNull());
    // Nothing was kept, nothing was sent.
    expect((api as unknown as { createUpload: ReturnType<typeof vi.fn> }).createUpload).not.toHaveBeenCalled();
    expect(id('srx01-continue').props.accessibilityState?.disabled).toBe(true);
  });
});

// ---- PR-04 Screen B: Lock after ------------------------------------------------------------------------------------------

describe.each(THEMES)('Lock after (%s)', (theme) => {
  const show = (name: string) => render(<SigninPreview state={name} theme={theme} />);

  it('with app lock on: Right away, After 1 minute and After 5 minutes, one chosen (a radio group)', async () => {
    await show('ps-lock-on');
    expect(id('ps-lock-after')).toBeTruthy();
    expect(screen.getByText('Lock after')).toBeTruthy();
    expect(screen.getByText('Right away')).toBeTruthy();
    expect(screen.getByText('After 1 minute')).toBeTruthy();
    expect(screen.getByText('After 5 minutes')).toBeTruthy();
    expect(id('ps-lock-after-now').props.accessibilityState?.checked).toBe(true);
    expect(id('ps-lock-after-1m').props.accessibilityState?.checked).toBe(false);
  });

  it('shows the saved choice', async () => {
    await show('ps-lock-after-5m');
    expect(id('ps-lock-after-5m').props.accessibilityState?.checked).toBe(true);
    expect(id('ps-lock-after-now').props.accessibilityState?.checked).toBe(false);
  });

  it('is hidden with app lock off, and with no screen lock on the phone', async () => {
    await show('ps-lock-off');
    expect(maybe('ps-lock-after')).toBeNull();
    await cleanup();
    await show('ps-lock-no-screen-lock');
    expect(maybe('ps-lock-after')).toBeNull();
  });
});
