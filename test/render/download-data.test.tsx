// Phase 10 T12 (AT-PR1-07, AT-PR1-13): Download my data and the delete flow's "Your file is ready". The phone's own
// prompt comes before Request and before Save; a cancelled prompt sends nothing; the genetic switch starts off and is
// sent as the server expects; every Save asks for a fresh link; the bell item is generic. Synthetic data only.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { en, t } from '../../design/strings';
import { DownloadDataScreen, type DownloadDataDeps } from '../../features/account/DownloadDataScreen';
import { familyApi } from '../../services/family/family-client';
import { CloseAccountFlow, type CloseAccountDeps } from '../../features/account/CloseAccountFlow';
import { SettingsScreen } from '../../features/settings/SettingsScreen';
import { CentreContainer, type CentreNav } from '../../features/notificationCentre/CentreScreen';
import { openTarget, dismissPlace } from '../../features/notificationCentre/centreModel';
import { feedStore } from '../../services/notifications/feed-store';
import { NB_NOW, NB_ZONE, createFakeNotifications, downloadItem } from '../../features/dev-preview/notificationCentreFake';
import { createFakeMedicines } from '../../features/dev-preview/medicinesFake';
import { NB_PREVIEW_STATES, NotificationCentrePreview } from '../../features/dev-preview/NotificationCentrePreview';
import { PROFILE_SCREEN_STATES, ProfileScreensPreview } from '../../features/dev-preview/ProfileScreensPreview';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';
import type { DataExport } from '../../services/auth/phone-auth-client';
import { saveExport, type SaveDeps, type SaveResult } from '../../services/account/export-save';

// The deletion warning is asked for while the family list is not loaded (T07-01): these accounts have no child.
beforeEach(() => {
  vi.spyOn(familyApi, 'deletionWarning').mockResolvedValue({ deletesChildProfiles: false } as Awaited<ReturnType<typeof familyApi.deletionWarning>>);
});

const THEMES: ThemeName[] = ['light', 'dark'];
const MB = 1024 * 1024;
const NOW = new Date(2026, 11, 15, 10).getTime();
const withTheme = (theme: ThemeName, node: React.ReactElement) => <ThemeProvider scheme={theme}>{node}</ThemeProvider>;
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

afterEach(async () => {
  await cleanup();
  feedStore.clear();
  vi.restoreAllMocks();
});

const exportRow = (over: Partial<DataExport> = {}): DataExport => ({
  id: 'exp-1',
  status: 'ready',
  requestedAt: '2026-12-15T04:00:00.000Z',
  readyAt: '2026-12-15T04:05:00.000Z',
  expiresAt: '2026-12-22T12:00:00.000Z',
  sizeBytes: 180 * MB,
  includeGenetic: false,
  forDeletion: false,
  ...over,
});

function setup(over: { latest?: DataExport | null; recheck?: DownloadDataDeps['recheck']; save?: DownloadDataDeps['save']; client?: Partial<DownloadDataDeps['client']> } = {}) {
  const order: string[] = [];
  const client = {
    exportEstimate: vi.fn(async () => ({ sizeBytes: 180 * MB, includesGeneticCount: 2 })),
    latestExport: vi.fn(async () => (over.latest === undefined ? null : over.latest)),
    requestExport: vi.fn(async (_g: boolean) => {
      order.push('request');
      return exportRow({ status: 'queued', readyAt: null, expiresAt: null });
    }),
    exportDownloadUrl: vi.fn(async () => 'https://files.test/signed/x'),
    ...over.client,
  };
  const recheck = vi.fn(async (reason: string) => {
    order.push('recheck');
    return (over.recheck ?? (async () => 'ok' as const))(reason);
  });
  const save = vi.fn(async (id: string, size: number | null | undefined): Promise<SaveResult> => {
    order.push('save');
    return over.save ? over.save(id, size) : { kind: 'saved' };
  });
  const deps: Partial<DownloadDataDeps> = { client: client as never, recheck, save, now: () => NOW, pollMs: 10 };
  return { deps, client, recheck, save, order };
}

const open = async (theme: ThemeName, s: ReturnType<typeof setup>, onBack = () => {}) => {
  await render(withTheme(theme, <DownloadDataScreen onBack={onBack} deps={s.deps} />));
};

describe('Download my data: the estimate, the genetic switch, Request (AT-PR1-07)', () => {
  for (const theme of THEMES) {
    it(`shows the server's estimate with "Wi-Fi recommended" and a genetic switch that starts off, in ${theme}`, async () => {
      const s = setup();
      await open(theme, s);
      expect(await screen.findByTestId('download-estimate')).toHaveTextContent('About 180 MB · Wi-Fi recommended');
      expect(screen.getByTestId('download-genetic').props.accessibilityState.checked).toBe(false);
      expect(screen.getByText(/Adds 2 genetic or restricted records/)).toBeTruthy();
      // D02: the screen says plainly what the file leaves out.
      expect(screen.getByTestId('download-left-out-text')).toHaveTextContent(/Genetic reports and other restricted records/);
      expect(s.client.requestExport).not.toHaveBeenCalled();
    });
  }

  it('Request sends includeGenetic false by default, only after the phone\'s own prompt', async () => {
    const s = setup();
    await open('light', s);
    await fireEvent.press(await screen.findByTestId('download-request'));
    await waitFor(() => expect(s.client.requestExport).toHaveBeenCalledTimes(1));
    expect(s.client.requestExport).toHaveBeenCalledWith(false);
    expect(s.recheck).toHaveBeenCalledWith(t('download.recheckRequest'));
    expect(s.order).toEqual(['recheck', 'request']);
    // The body carries nothing else from the screen: the client takes one flag and never an id.
    expect((s.client.requestExport as ReturnType<typeof vi.fn>).mock.calls[0]).toHaveLength(1);
    expect(await screen.findByTestId('download-preparing')).toBeTruthy();
  });

  it('turning the switch on sends includeGenetic true', async () => {
    const s = setup();
    await open('light', s);
    await fireEvent.press(await screen.findByTestId('download-genetic'));
    expect(screen.getByTestId('download-genetic').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('download-left-out-text')).toHaveTextContent('Nothing is left out.');
    await fireEvent.press(screen.getByTestId('download-request'));
    await waitFor(() => expect(s.client.requestExport).toHaveBeenCalledWith(true));
  });

  it('a cancelled prompt sends nothing, and says so', async () => {
    const s = setup({ recheck: async () => 'cancelled' });
    await open('light', s);
    await fireEvent.press(await screen.findByTestId('download-request'));
    expect(await screen.findByTestId('download-note')).toHaveTextContent(en['download.cancelled']);
    expect(s.client.requestExport).not.toHaveBeenCalled();
    expect(screen.queryByTestId('download-preparing')).toBeNull();
  });

  it('a phone with no screen lock says so and sends nothing', async () => {
    const s = setup({ recheck: async () => 'noLock' });
    await open('light', s);
    await fireEvent.press(await screen.findByTestId('download-request'));
    expect(await screen.findByTestId('download-note')).toHaveTextContent(en['dev.noScreenLock']);
    expect(s.client.requestExport).not.toHaveBeenCalled();
  });

  it('an estimate that did not load is left out, never guessed, and Request still works', async () => {
    const s = setup({ client: { exportEstimate: vi.fn(async () => { throw new PhoneAuthError('NETWORK', 0); }) } });
    await open('light', s);
    expect(await screen.findByTestId('download-estimate')).toHaveTextContent(en['download.estimateUnknown']);
    expect(screen.getByTestId('download-request')).toBeTruthy();
  });

  it('a file already being made is the one we wait for; the daily limit and a failure show their notes', async () => {
    const inProgress = setup({
      client: { requestExport: vi.fn(async () => { throw new PhoneAuthError('EXPORT_IN_PROGRESS', 409); }), latestExport: vi.fn().mockResolvedValueOnce(null).mockResolvedValue(exportRow({ status: 'building' })) },
    });
    await open('light', inProgress);
    await fireEvent.press(await screen.findByTestId('download-request'));
    expect(await screen.findByTestId('download-preparing')).toBeTruthy();
    await cleanup();

    const limited = setup({ client: { requestExport: vi.fn(async () => { throw new PhoneAuthError('RATE_LIMITED', 429); }) } });
    await open('light', limited);
    await fireEvent.press(await screen.findByTestId('download-request'));
    expect(await screen.findByTestId('download-note')).toHaveTextContent(en['download.requestLimit']);
    await cleanup();

    const failed = setup({ client: { requestExport: vi.fn(async () => { throw new PhoneAuthError('NETWORK', 0); }) } });
    await open('light', failed);
    await fireEvent.press(await screen.findByTestId('download-request'));
    expect(await screen.findByTestId('download-note')).toHaveTextContent(en['download.requestFailed']);
  });
});

describe('the states: preparing, ready, expired, failed, and a failed load', () => {
  it('preparing waits for the file, then shows ready with its expiry', async () => {
    const latest = vi.fn().mockResolvedValueOnce(exportRow({ status: 'queued', expiresAt: null })).mockResolvedValueOnce(exportRow({ status: 'building', expiresAt: null })).mockResolvedValue(exportRow());
    const s = setup({ client: { latestExport: latest as never } });
    await open('dark', s);
    expect(await screen.findByTestId('download-preparing')).toBeTruthy();
    expect(screen.getByText(en['download.preparing'])).toBeTruthy();
    expect(await screen.findByTestId('download-ready-title')).toHaveTextContent(en['download.readyTitle']);
    expect(screen.getByTestId('download-ready-until')).toHaveTextContent('Ready until 22 Dec 2026');
    expect(screen.getByTestId('download-save')).toBeTruthy();
  });

  it('a ready file past its expiry reads as expired, with no Save', async () => {
    const s = setup({ latest: exportRow({ expiresAt: '2026-12-14T12:00:00.000Z' }) });
    await open('light', s);
    expect(await screen.findByTestId('download-expired')).toBeTruthy();
    expect(screen.queryByTestId('download-save')).toBeNull();
    expect(screen.getByTestId('download-request')).toHaveTextContent(en['download.requestNew']);
  });

  it('failed offers Try again, which asks for a new file after the prompt', async () => {
    const s = setup({ latest: exportRow({ status: 'failed', readyAt: null, expiresAt: null }) });
    await open('light', s);
    expect(await screen.findByTestId('download-failed')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('download-request'));
    await waitFor(() => expect(s.client.requestExport).toHaveBeenCalledWith(false));
    expect(s.order).toEqual(['recheck', 'request']);
  });

  it('a load that fails says so and Retry reads again', async () => {
    const latest = vi.fn().mockRejectedValueOnce(new PhoneAuthError('NETWORK', 0)).mockResolvedValue(null);
    const s = setup({ client: { latestExport: latest as never } });
    await open('light', s);
    expect(await screen.findByTestId('download-load-failed')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('download-retry-load'));
    expect(await screen.findByTestId('download-request')).toBeTruthy();
  });
});

describe('Save: the prompt first, a fresh link each time, nothing kept (AT-PR1-07)', () => {
  it('a cancelled prompt saves nothing and asks for no link', async () => {
    const s = setup({ latest: exportRow(), recheck: async () => 'cancelled' });
    await open('light', s);
    await fireEvent.press(await screen.findByTestId('download-save'));
    expect(await screen.findByTestId('download-note')).toHaveTextContent(en['download.cancelledSave']);
    expect(s.save).not.toHaveBeenCalled();
    expect(s.client.exportDownloadUrl).not.toHaveBeenCalled();
  });

  it('the prompt runs before Save, with the export\'s own size', async () => {
    const s = setup({ latest: exportRow() });
    await open('light', s);
    await fireEvent.press(await screen.findByTestId('download-save'));
    await waitFor(() => expect(s.save).toHaveBeenCalledTimes(1));
    expect(s.recheck).toHaveBeenCalledWith(t('download.recheckSave'));
    expect(s.order).toEqual(['recheck', 'save']);
    expect(s.save).toHaveBeenCalledWith('exp-1', 180 * MB);
  });

  it('every Save asks the server for a fresh link; the screen keeps none', async () => {
    const urls = ['https://files.test/signed/1', 'https://files.test/signed/2'];
    const fetchUrl = vi.fn(async () => urls[fetchUrl.mock.calls.length - 1]!);
    const device: SaveDeps = {
      freeBytes: async () => 5000 * MB,
      fetchUrl,
      targetUri: async (n) => `file:///cache/${n}`,
      download: vi.fn(async () => {}),
      canShare: async () => true,
      share: vi.fn(async () => {}),
      remove: vi.fn(async () => {}),
    };
    const s = setup({ latest: exportRow(), save: (id, size) => saveExport(id, size, device, NOW) });
    await open('light', s);
    await fireEvent.press(await screen.findByTestId('download-save'));
    await waitFor(() => expect(device.share).toHaveBeenCalledTimes(1));
    await tick();
    await fireEvent.press(screen.getByTestId('download-save'));
    await waitFor(() => expect(device.share).toHaveBeenCalledTimes(2));
    expect(fetchUrl).toHaveBeenCalledTimes(2);
    expect((device.download as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0])).toEqual(urls);
    expect(device.remove).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/files\.test/)).toBeNull();
  });

  it('Not enough space shows before any byte is written, with Try again', async () => {
    const device: SaveDeps = {
      freeBytes: async () => 100 * MB,
      fetchUrl: vi.fn(async () => 'https://files.test/signed/1'),
      targetUri: vi.fn(async (n) => n),
      download: vi.fn(async () => {}),
      canShare: async () => true,
      share: vi.fn(async () => {}),
      remove: vi.fn(async () => {}),
    };
    const s = setup({ latest: exportRow(), save: (id, size) => saveExport(id, size, device, NOW) });
    await open('dark', s);
    await fireEvent.press(await screen.findByTestId('download-save'));
    const note = await screen.findByTestId('download-no-space');
    expect(note).toHaveTextContent(new RegExp(en['storage.notEnoughTitle']));
    expect(note).toHaveTextContent(/This file needs about 180 MB\./);
    expect(device.download).not.toHaveBeenCalled();
    expect(device.targetUri).not.toHaveBeenCalled();
    expect(device.fetchUrl).not.toHaveBeenCalled();
    expect(screen.getByTestId('download-save')).toHaveTextContent(en['storage.tryAgain']);
  });

  it('a Save that failed says nothing was kept; one that finds the file expired moves to Expired', async () => {
    const failed = setup({ latest: exportRow(), save: async () => ({ kind: 'failed' }) });
    await open('light', failed);
    await fireEvent.press(await screen.findByTestId('download-save'));
    expect(await screen.findByTestId('download-note')).toHaveTextContent(en['download.saveFailed']);
    await cleanup();

    const expired = setup({ latest: exportRow(), save: async () => ({ kind: 'expired' }) });
    await open('light', expired);
    await fireEvent.press(await screen.findByTestId('download-save'));
    expect(await screen.findByTestId('download-expired')).toBeTruthy();
  });
});

describe('Settings → Your data → Download my data', () => {
  it('the row opens the screen', async () => {
    const onDownload = vi.fn();
    await render(withTheme('light', <SettingsScreen onBack={() => {}} onConsent={() => {}} onDownload={onDownload} accountClient={{ account: vi.fn(async () => ({}) as never), cancelDeletionWaiting: vi.fn(async () => {}) }} closeDeps={{}} />));
    await fireEvent.press(screen.getByTestId('settings-row-download'));
    expect(onDownload).toHaveBeenCalledTimes(1);
  });
});

describe('the download_ready bell item: generic, and it opens this screen', () => {
  it('opens Download my data and its text holds no health data', async () => {
    expect(openTarget({ opens: 'download_data', recordId: null, courseId: null })).toEqual({ kind: 'download' });
    expect(dismissPlace({ opens: 'download_data' })).toBe(t('nb.dismiss.placeData'));
    const item = downloadItem();
    expect(item.title).toBe(en['download.notification']);
    // No counts, names or sizes: the title is the whole message.
    expect(item.detail).toBeNull();
    expect(`${item.title} ${item.detail ?? ''}`).not.toMatch(/\d|Asha|Testmed|MB|genetic/i);

    const fake = createFakeNotifications([downloadItem()]);
    const nav = { back: vi.fn(), openSettings: vi.fn(), open: vi.fn(), extendCourse: vi.fn(), notMe: vi.fn() } satisfies CentreNav;
    await render(
      withTheme(
        'dark',
        <CentreContainer nav={nav} deps={{ api: fake, medicines: createFakeMedicines([]).api, readPhoneProblem: async () => null, now: () => NB_NOW, zone: NB_ZONE }} />,
      ),
    );
    await waitFor(() => expect(screen.queryByTestId('nb-loading')).toBeNull());
    await tick();
    expect(screen.getByText(en['download.notification'])).toBeTruthy();
    await fireEvent.press(screen.getByTestId('nb-row-download-open'));
    expect(nav.open).toHaveBeenCalledWith({ kind: 'download' });
  });

  for (const theme of THEMES) {
    it(`draws in the Notifications preview in ${theme}`, async () => {
      await render(<NotificationCentrePreview state="download-ready" theme={theme} />);
      expect(screen.getByTestId('nb-preview-download-ready')).toBeTruthy();
      expect(screen.getByText(en['download.notification'])).toBeTruthy();
      expect(Object.keys(NB_PREVIEW_STATES)).toContain('download-ready');
    });
  }
});

describe('Delete: "Your file is ready" → Download / Continue Deleting (AT-PR1-13)', () => {
  function closeSetup(over: { recheck?: CloseAccountDeps['recheck']; save?: CloseAccountDeps['save'] } = {}) {
    const order: string[] = [];
    const client = {
      deactivate: vi.fn(async () => {}),
      requestDeletion: vi.fn(async () => ({ accountState: 'PENDING_DELETION' as const, purgeAfter: '2027-01-04T00:00:00.000Z' })),
      cancelDeletionWaiting: vi.fn(async () => {}),
      startDeletionExport: vi.fn(async () => {
        order.push('startExport');
        return { id: 'exp-9', status: 'queued' as const };
      }),
      latestExport: vi.fn(async () => ({ id: 'exp-9', status: 'ready' as const, sizeBytes: 90 * MB })),
    };
    const recheck = vi.fn(async (r: string) => {
      order.push('recheck');
      return (over.recheck ?? (async () => 'ok' as const))(r);
    });
    const save = vi.fn(async (id: string, size: number | null | undefined): Promise<SaveResult> => {
      order.push('save');
      return over.save ? over.save(id, size) : { kind: 'saved' };
    });
    const deps: Partial<CloseAccountDeps> = { client: client as never, recheck, save, endSession: vi.fn(async () => {}), now: () => NOW, pollMs: 10 };
    return { deps, client, recheck, save, order };
  }

  it('Download uses the same Save, after the re-check; the deletion is not scheduled; Continue Deleting still works', async () => {
    const s = closeSetup();
    await render(withTheme('light', <CloseAccountFlow request="delete" onClose={() => {}} deps={s.deps} />));
    await fireEvent.press(await screen.findByTestId('delete-intro-continue'));
    await fireEvent.press(await screen.findByTestId('delete-download'));
    await fireEvent.press(await screen.findByTestId('delete-ready-download'));
    await waitFor(() => expect(s.save).toHaveBeenCalledTimes(1));
    expect(s.save).toHaveBeenCalledWith('exp-9', 90 * MB);
    // One re-check for the whole Delete, before the offer, and before the export and the Save (the lead's order).
    expect(s.order.slice(0, 3)).toEqual(['recheck', 'startExport', 'save']);
    expect(s.client.requestDeletion).not.toHaveBeenCalled();
    await tick();
    await fireEvent.press(screen.getByTestId('delete-continue'));
    expect(await screen.findByTestId('delete-final-body')).toBeTruthy();
    expect(s.client.requestDeletion).not.toHaveBeenCalled();
  });

  it('a re-check that is cancelled before Download starts no file and saves nothing', async () => {
    const results = ['noLock', 'cancelled'] as const;
    let i = 0;
    const s = closeSetup({ recheck: async () => results[Math.min(i++, 1)]! });
    await render(withTheme('light', <CloseAccountFlow request="delete" onClose={() => {}} deps={s.deps} />));
    await fireEvent.press(await screen.findByTestId('delete-intro-continue'));
    // No screen lock: the offer says so; Download asks again and the second answer is a cancel.
    await fireEvent.press(await screen.findByTestId('delete-download'));
    await waitFor(() => expect(s.recheck).toHaveBeenCalledTimes(2));
    expect(s.client.startDeletionExport).not.toHaveBeenCalled();
    expect(s.save).not.toHaveBeenCalled();
    expect(s.client.requestDeletion).not.toHaveBeenCalled();
  });

  it('a Save that throws is a failed Save, not a screen stuck on working', async () => {
    const s = closeSetup({ save: async () => { throw new Error('module did not load'); } });
    await render(withTheme('light', <CloseAccountFlow request="delete" onClose={() => {}} deps={s.deps} />));
    await fireEvent.press(await screen.findByTestId('delete-intro-continue'));
    await fireEvent.press(await screen.findByTestId('delete-download'));
    await fireEvent.press(await screen.findByTestId('delete-ready-download'));
    expect(await screen.findByTestId('delete-note')).toHaveTextContent(en['download.saveFailed']);
    expect(screen.getByTestId('delete-continue')).toBeTruthy();
    expect(s.client.requestDeletion).not.toHaveBeenCalled();
  });

  it('a Save that finds the phone too full shows Not enough space and keeps Continue Deleting', async () => {
    const s = closeSetup({ save: async () => ({ kind: 'noSpace', neededBytes: 90 * MB }) });
    await render(withTheme('dark', <CloseAccountFlow request="delete" onClose={() => {}} deps={s.deps} />));
    await fireEvent.press(await screen.findByTestId('delete-intro-continue'));
    await fireEvent.press(await screen.findByTestId('delete-download'));
    await fireEvent.press(await screen.findByTestId('delete-ready-download'));
    expect(await screen.findByTestId('delete-no-space')).toHaveTextContent(/This file needs about 90 MB\./);
    expect(screen.getByTestId('delete-continue')).toBeTruthy();
    expect(s.client.requestDeletion).not.toHaveBeenCalled();
  });

  it('a Save that failed says so; an expired file goes back to the offer', async () => {
    const failed = closeSetup({ save: async () => ({ kind: 'failed' }) });
    await render(withTheme('light', <CloseAccountFlow request="delete" onClose={() => {}} deps={failed.deps} />));
    await fireEvent.press(await screen.findByTestId('delete-intro-continue'));
    await fireEvent.press(await screen.findByTestId('delete-download'));
    await fireEvent.press(await screen.findByTestId('delete-ready-download'));
    expect(await screen.findByTestId('delete-note')).toHaveTextContent(en['download.saveFailed']);
    await cleanup();

    const expired = closeSetup({ save: async () => ({ kind: 'expired' }) });
    await render(withTheme('light', <CloseAccountFlow request="delete" onClose={() => {}} deps={expired.deps} />));
    await fireEvent.press(await screen.findByTestId('delete-intro-continue'));
    await fireEvent.press(await screen.findByTestId('delete-download'));
    await fireEvent.press(await screen.findByTestId('delete-ready-download'));
    expect(await screen.findByTestId('delete-offer-body')).toBeTruthy();
    expect(screen.getByTestId('delete-note')).toHaveTextContent(en['delete.exportRefused']);
  });
});

describe('every Download my data state draws, light and dark', () => {
  const states = Object.keys(PROFILE_SCREEN_STATES).filter((k) => k.startsWith('dl-') || /^ca-delete-ready/.test(k));
  it('has every §10 state: none, preparing, ready, expired, failed', () => {
    expect(states).toEqual(expect.arrayContaining(['dl-none', 'dl-preparing', 'dl-ready', 'dl-expired', 'dl-failed', 'dl-ready-no-space', 'ca-delete-ready']));
  });
  for (const theme of THEMES) {
    for (const state of states) {
      it(`${state} draws in ${theme}`, async () => {
        await render(<ProfileScreensPreview state={state} theme={theme} />);
        expect(screen.getByTestId(PROFILE_SCREEN_STATES[state]!.root)).toBeTruthy();
      });
    }
  }
  it('the copy is in the catalog and holds no health data', () => {
    for (const k of Object.keys(en).filter((k) => k.startsWith('download.'))) {
      expect(t(k as keyof typeof en)).not.toBe(k);
      expect(en[k as keyof typeof en]).not.toMatch(/Asha|Testmed/);
    }
  });
});
