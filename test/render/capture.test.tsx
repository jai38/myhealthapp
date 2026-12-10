// S-RX-01 Add Health Record (Plan v2 Phase 4 T2): every state in the R01 canvas, light and dark,
// then the flow over a fake API: pick, discard, upload with progress, Try Again, offline.
// Synthetic data only ("Asha Test"); nothing touches a network, a camera or the photo library.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LibraryPreview } from '../../features/dev-preview/RecordsLibraryPreview';
import { CaptureFlow } from '../../features/capture/CaptureFlow';
import type { UploadDeps } from '../../features/capture/recordUpload';
import { ONE_PDF, THREE_PAGES } from '../../features/dev-preview/recordsFixtures';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { ApiError } from '../../services/api/client';
import type { HealthRecordsApi } from '../../services/records/health-records-service';

const THEMES = ['light', 'dark'] as const;
const id = (s: string) => screen.getByTestId(s);
const absent = (s: string) => expect(screen.queryByTestId(s)).toBeNull();

describe.each(THEMES)('S-RX-01 states (%s)', (theme) => {
  const show = (state: string) => render(<LibraryPreview state={state} theme={theme} />);

  it('empty: For line, intro, three options, Continue off, no strip', async () => {
    await show('srx01-empty');
    expect(id('srx01-for')).toHaveTextContent(/For: You · Asha Test/);
    expect(screen.getByText('Scan or upload a medical document')).toBeTruthy();
    for (const o of ['srx01-camera', 'srx01-photos', 'srx01-file']) expect(id(o)).toBeTruthy();
    expect(id('srx01-continue').props.accessibilityState?.disabled).toBe(true);
    absent('srx01-selected');
  });

  it('3 photos: numbered thumbnails with source and remove, Add Page, Continue on', async () => {
    await show('srx01-pages');
    expect(id('srx01-count')).toHaveTextContent(/3 pages/);
    expect(id('srx01-page-1')).toHaveProp('accessibilityLabel', 'Page 1 of 3, from camera');
    expect(id('srx01-page-2')).toHaveProp('accessibilityLabel', 'Page 2 of 3, from photos');
    expect(id('srx01-remove-3')).toBeTruthy();
    expect(id('srx01-add-page')).toBeTruthy();
    expect(id('srx01-continue').props.accessibilityState?.disabled).not.toBe(true);
  });

  it('10 photos: Add Page is off and the limit is said', async () => {
    await show('srx01-ten');
    expect(id('srx01-add-page').props.accessibilityState?.disabled).toBe(true);
    expect(id('srx01-limit')).toHaveTextContent(/Up to 10 pages per record/);
  });

  it('PDF: one file with its pages, photo options hidden, remove and choose another', async () => {
    await show('srx01-pdf');
    expect(id('srx01-count')).toHaveTextContent(/1 file · 4 pages/);
    expect(id('srx01-pdf')).toHaveTextContent(/Prescription-12-Oct\.pdf/);
    expect(id('srx01-pdf')).toHaveTextContent(/4 pages · 1\.4 MB/);
    expect(id('srx01-pdf-note')).toHaveTextContent(/A PDF is added as it is\. To add photos instead, remove the file\./);
    expect(id('srx01-choose-different')).toBeTruthy();
    expect(id('srx01-remove-file')).toBeTruthy();
    absent('srx01-options');
    absent('srx01-add-page');
  });

  it('preparing: placeholder tile, "Preparing pages…", Continue off', async () => {
    await show('srx01-preparing');
    expect(id('srx01-count')).toHaveTextContent(/Preparing pages…/);
    expect(id('srx01-skeleton')).toBeTruthy();
    expect(id('srx01-continue').props.accessibilityState?.disabled).toBe(true);
  });

  it('camera access off: the row says so with a Settings button; other options stay on', async () => {
    await show('srx01-camera-off');
    expect(id('srx01-camera')).toHaveProp('accessibilityLabel', 'Take Photo. Camera access is off');
    expect(id('srx01-camera-settings')).toBeTruthy();
    expect(id('srx01-photos').props.accessibilityState?.disabled).not.toBe(true);
    expect(id('srx01-file').props.accessibilityState?.disabled).not.toBe(true);
  });

  it('photo access off: the same pattern on the photos row', async () => {
    await show('srx01-photos-off');
    expect(id('srx01-photos-settings')).toBeTruthy();
    expect(id('srx01-camera').props.accessibilityState?.disabled).not.toBe(true);
  });

  it('file too large: the title and the way out, nothing added', async () => {
    await show('srx01-too-large');
    expect(id('srx01-message')).toHaveTextContent(/This file is over 15 MB/);
    expect(id('srx01-message')).toHaveTextContent(/Try a smaller file, or take photos of the pages instead\./);
    absent('srx01-selected');
  });

  it('already added: a plain note over the kept pages', async () => {
    await show('srx01-already-added');
    expect(id('srx01-message')).toHaveTextContent(/Already added/);
    expect(id('srx01-count')).toHaveTextContent(/3 pages/);
  });

  it('offline, pages kept: the note and Continue still work', async () => {
    await show('srx01-offline');
    expect(id('srx01-offline')).toHaveTextContent(/You’re offline\. You can add pages now\. We’ll upload them when you’re back online\./);
    expect(id('srx01-continue').props.accessibilityState?.disabled).not.toBe(true);
  });

  it('back with pages: the discard question', async () => {
    await show('srx01-discard');
    expect(screen.getByText('Discard 3 pages?')).toBeTruthy();
    expect(screen.getByText('The photos you took for this record won’t be kept.')).toBeTruthy();
    expect(id('srx01-discard-confirm')).toBeTruthy();
    expect(id('srx01-keep')).toBeTruthy();
  });

  it('tips sheet and Add Page sheet', async () => {
    await show('srx01-tips');
    expect(screen.getByText('Lay the page on a flat surface.')).toBeTruthy();
    await screen.unmount();
    await show('srx01-add-sheet');
    expect(id('srx01-sheet-camera')).toBeTruthy();
    expect(id('srx01-sheet-photos')).toBeTruthy();
    absent('srx01-sheet-file');
  });

  it('upload: progress by page, then saving; failure and rejection each offer Try Again; waiting offers Cancel', async () => {
    await show('srx01-uploading');
    expect(id('srx01-progress-caption')).toHaveTextContent(/Uploading page 2 of 3…/);
    absent('srx01-continue');
    await screen.unmount();
    await show('srx01-saving');
    expect(id('srx01-progress-caption')).toHaveTextContent(/Saving your record…/);
    await screen.unmount();
    await show('srx01-failed');
    expect(id('srx01-failed')).toHaveTextContent(/Upload didn’t finish/);
    expect(id('srx01-try-again')).toBeTruthy();
    await screen.unmount();
    await show('srx01-rejected');
    expect(id('srx01-failed')).toHaveTextContent(/We couldn’t accept a page/);
    expect(id('srx01-try-again')).toBeTruthy();
    await screen.unmount();
    await show('srx01-waiting');
    expect(id('srx01-waiting')).toHaveTextContent(/Waiting for a connection/);
    expect(id('srx01-cancel-waiting')).toBeTruthy();
  });
});

describe('S-RX-01 flow', () => {
  const deps: UploadDeps = {
    readBytes: async () => new Uint8Array([1]),
    sha256: async () => 'ab'.repeat(32),
    put: async () => {},
  };
  const pickers = (over: Record<string, unknown> = {}) =>
    ({
      takePhoto: vi.fn(async () => ({ kind: 'cancelled' as const })),
      choosePhotos: vi.fn(async () => ({ kind: 'pages' as const, pages: THREE_PAGES.pages })),
      uploadFile: vi.fn(async () => ({ kind: 'cancelled' as const })),
      ...over,
    }) as never;
  const fakeApi = (over: Partial<HealthRecordsApi> = {}): HealthRecordsApi => {
    let n = 0;
    return {
      uploadIntent: vi.fn(async () => ({ storageKey: `documents/p/${++n}`, uploadSignedUrl: `https://files.test/${n}`, expiresInSeconds: 900 })),
      confirmUpload: vi.fn(async (i) => `doc-${i.storageKey.split('/').pop()}`),
      createRecord: vi.fn(async () => ({ id: 'rec-1' }) as never),
      getRecord: vi.fn(),
      ...over,
    };
  };
  const flow = (props: Partial<React.ComponentProps<typeof CaptureFlow>> = {}, offline = false) =>
    render(
      <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>
        <CaptureFlow name="Asha Test" pickers={pickers()} uploadDeps={deps} api={fakeApi()} openSettings={() => {}} onExit={() => {}} onCreated={() => {}} {...props} />
      </ConnectivityContext.Provider>,
    );

  it('keeps Continue off until a page is picked, then lists the pages', async () => {
    await flow();
    expect(id('srx01-continue').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(id('srx01-photos'));
    await screen.findByTestId('srx01-page-3');
    expect(id('srx01-count')).toHaveTextContent(/3 pages/);
    expect(id('srx01-continue').props.accessibilityState?.disabled).not.toBe(true);
  });

  it('says "Already added" when the same photo comes twice', async () => {
    await flow();
    await fireEvent.press(id('srx01-photos'));
    await screen.findByTestId('srx01-page-3');
    await fireEvent.press(id('srx01-add-page'));
    await fireEvent.press(id('srx01-sheet-photos'));
    await waitFor(() => expect(id('srx01-message')).toHaveTextContent(/Already added/));
    expect(id('srx01-count')).toHaveTextContent(/3 pages/);
  });

  it('shows camera-off when the permission is refused, and adds nothing', async () => {
    await flow({ pickers: pickers({ takePhoto: vi.fn(async () => ({ kind: 'denied' as const })) }) });
    await fireEvent.press(id('srx01-camera'));
    await screen.findByTestId('srx01-camera-settings');
    absent('srx01-selected');
  });

  it('shows the too-large note for a big file', async () => {
    await flow({ pickers: pickers({ uploadFile: vi.fn(async () => ({ kind: 'problem' as const, problem: 'tooLarge' as const })) }) });
    await fireEvent.press(id('srx01-file'));
    await waitFor(() => expect(id('srx01-message')).toHaveTextContent(/This file is over 15 MB/));
  });

  it('a PDF stands alone: photo rows disappear until it is removed', async () => {
    await flow({ pickers: pickers({ uploadFile: vi.fn(async () => ({ kind: 'pages' as const, pages: ONE_PDF.pages })) }) });
    await fireEvent.press(id('srx01-file'));
    await screen.findByTestId('srx01-pdf');
    absent('srx01-options');
    await fireEvent.press(id('srx01-remove-file'));
    await screen.findByTestId('srx01-options');
  });

  it('asks before discarding, and Keep Editing keeps the pages', async () => {
    const exit = vi.fn();
    const removeCopies = vi.fn();
    await flow({ onExit: exit, removeCopies, initial: { selection: THREE_PAGES } });
    await fireEvent.press(id('srx01-back'));
    expect(screen.getByText('Discard 3 pages?')).toBeTruthy();
    expect(exit).not.toHaveBeenCalled();
    await fireEvent.press(id('srx01-keep'));
    expect(id('srx01-count')).toHaveTextContent(/3 pages/);
    await fireEvent.press(id('srx01-back'));
    await fireEvent.press(id('srx01-discard-confirm'));
    expect(exit).toHaveBeenCalled();
    expect(removeCopies).toHaveBeenCalled();
  });

  it('Continue uploads every page, creates the record and opens it', async () => {
    const created = vi.fn();
    const api = fakeApi();
    await flow({ api, onCreated: created, initial: { selection: THREE_PAGES } });
    await fireEvent.press(id('srx01-continue'));
    await waitFor(() => expect(created).toHaveBeenCalledWith('rec-1'));
    expect(api.createRecord).toHaveBeenCalledWith(['doc-1', 'doc-2', 'doc-3']);
  });

  it('a network failure keeps the pages and Try Again finishes it', async () => {
    const created = vi.fn();
    let down = true;
    const api = fakeApi({
      createRecord: vi.fn(async () => {
        if (down) throw new ApiError(0, 'NETWORK_ERROR', 'x');
        return { id: 'rec-2' } as never;
      }),
    });
    await flow({ api, onCreated: created, initial: { selection: THREE_PAGES } });
    await fireEvent.press(id('srx01-continue'));
    await screen.findByTestId('srx01-failed');
    expect(id('srx01-failed')).toHaveTextContent(/Upload didn’t finish/);
    down = false;
    await fireEvent.press(id('srx01-try-again'));
    await waitFor(() => expect(created).toHaveBeenCalledWith('rec-2'));
    // The pages that had already uploaded weren't sent again.
    expect(api.uploadIntent).toHaveBeenCalledTimes(3);
  });

  it('a server refusal says a page was not accepted', async () => {
    const api = fakeApi({ createRecord: vi.fn(async () => { throw new ApiError(400, 'TOO_MANY_PAGES', 'x'); }) });
    await flow({ api, initial: { selection: THREE_PAGES } });
    await fireEvent.press(id('srx01-continue'));
    await screen.findByTestId('srx01-failed');
    expect(id('srx01-failed')).toHaveTextContent(/We couldn’t accept a page/);
  });

  it('offline: Continue waits, keeps the pages, and uploads when the connection returns', async () => {
    const created = vi.fn();
    const api = fakeApi();
    const ui = (offline: boolean) => (
      <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>
        <CaptureFlow name="Asha Test" pickers={pickers()} uploadDeps={deps} api={api} openSettings={() => {}} onExit={() => {}} onCreated={created} initial={{ selection: THREE_PAGES }} />
      </ConnectivityContext.Provider>
    );
    const { rerender } = await render(ui(true));
    expect(id('srx01-offline')).toBeTruthy();
    await fireEvent.press(id('srx01-continue'));
    expect(id('srx01-waiting')).toBeTruthy();
    expect(api.uploadIntent).not.toHaveBeenCalled();
    await rerender(ui(false));
    await waitFor(() => expect(created).toHaveBeenCalledWith('rec-1'));
  });
});

describe('new record placeholder (until R-DOC-02)', () => {
  it('shows the title and says the record has not been read yet', async () => {
    const { NewRecordPlaceholder } = await import('../../features/capture/NewRecordPlaceholder');
    const api = { getRecord: vi.fn(async () => ({ id: 'r1', title: 'Health record · 10 Dec 2026', pageCount: 3 }) as never) } as unknown as HealthRecordsApi;
    await render(<NewRecordPlaceholder id="r1" api={api} onBack={() => {}} />);
    expect(await screen.findByTestId('record-placeholder-title')).toHaveTextContent(/Health record · 10 Dec 2026/);
    expect(screen.getByText('Not read yet')).toBeTruthy();
  });
});
