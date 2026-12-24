// S-RX-01 Add Health Record (Plan v2 Phase 4 T2): every state in the R01 canvas, light and dark,
// then the flow over a fake API: pick, discard, upload with progress, Try Again, offline.
// Synthetic data only ("Asha Test"); nothing touches a network, a camera or the photo library.
import type { CapturedPage } from '../../features/capture/captureModel';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LibraryPreview } from '../../features/dev-preview/RecordsLibraryPreview';
import { CaptureFlow } from '../../features/capture/CaptureFlow';
import type { UploadApi, UploadDeps } from '../../features/capture/recordUpload';
import { ONE_PDF, THREE_PAGES } from '../../features/dev-preview/recordsFixtures';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { ApiError } from '../../services/api/client';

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

  it('D01: with pages added, names Google Gemini for reading', async () => {
    await show('srx01-pages');
    expect(id('srx01-ai-line')).toHaveTextContent(/Read with AI: the pages are sent to Google Gemini to read them\./);
  });

  // DA-01: the API reads every new record while AI reading is on, so there is no per-document "Save without AI". Until
  // it exists, Add Health Record neither offers nor promises one.
  it('DA-01: promises no "Save without AI" choice that does not exist', async () => {
    await show('srx01-pages');
    expect(screen.queryByTestId('srx01-noai-line')).toBeNull();
    expect(screen.queryByText(/Save without AI/)).toBeNull();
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
    // V02: before the first capture and while pages are held, the screen says they are kept on this screen only.
    expect(id('srx01-keep-note')).toHaveTextContent(/kept on this screen only until they’re uploaded/);
  });

  it('offline, pages kept: the note and Continue still work', async () => {
    await show('srx01-offline');
    expect(id('srx01-offline')).toHaveTextContent(/You’re offline\. You can add pages now\. They stay on this screen only\..*we’ll upload them when you’re back online\./);
    expect(id('srx01-continue').props.accessibilityState?.disabled).not.toBe(true);
  });

  it('back with pages: the discard question', async () => {
    await show('srx01-discard');
    expect(screen.getByText('Discard 3 pages?')).toBeTruthy();
    expect(screen.getByText('These pages are only on this screen. If you leave now, they’re lost and can’t be brought back.')).toBeTruthy();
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

describe.each(THEMES)('S-RX-02 Review Your Document states (%s)', (theme) => {
  const show = (state: string) => render(<LibraryPreview state={state} theme={theme} />);

  it('ready: "1 of 3", For line, tools, a numbered strip with Add Page, the hint and Continue', async () => {
    await show('srx02-ready');
    expect(id('srx02-position')).toHaveTextContent('1 of 3');
    expect(id('srx02-for')).toHaveTextContent(/For: You · Asha Test/);
    for (const tool of ['rotate', 'crop', 'retake', 'remove']) expect(id(`srx02-${tool}`)).toBeTruthy();
    for (const n of [1, 2, 3]) expect(id(`srx02-thumb-${n}`)).toBeTruthy();
    expect(id('srx02-add-page')).toBeTruthy();
    expect(id('srx02-hint')).toHaveTextContent('Check every page is clear and in the right order.');
    expect(id('srx02-continue')).toHaveProp('accessibilityLabel', 'Continue');
    absent('srx02-flag');
  });

  it('flagged: the amber note and a dot on the thumbnail; Continue still works', async () => {
    await show('srx02-flagged');
    expect(id('srx02-flag')).toHaveTextContent(/It looks blurry or too dark\. Retake it, or continue\./);
    expect(id('srx02-thumb-2-dot')).toBeTruthy();
    expect(id('srx02-continue').props.accessibilityState?.disabled).not.toBe(true);
  });

  it('uploading: progress in the button area, Stop, tools off', async () => {
    await show('srx02-uploading');
    expect(id('srx02-uploading')).toHaveTextContent(/Uploading 2 of 3…/);
    expect(id('srx02-stop')).toBeTruthy();
    expect(id('srx02-rotate').props.accessibilityState?.disabled).toBe(true);
  });

  it('PDF: no page tools and no strip, the hint says it is added as it is', async () => {
    await show('srx02-pdf');
    for (const tool of ['rotate', 'crop', 'retake', 'remove']) absent(`srx02-${tool}`);
    absent('srx02-strip');
    expect(id('srx02-hint')).toHaveTextContent(/A PDF is added as it is/);
  });

  it('duplicate, remove, failed, offline and crop', async () => {
    await show('srx02-duplicate');
    expect(id('srx02-dup-card')).toHaveTextContent(/Dated 12 Oct 2026 · 2 pages/);
    expect(id('srx02-dup-view')).toBeTruthy();
    await screen.unmount();
    await show('srx02-remove');
    expect(screen.getByText('Remove page 2?')).toBeTruthy();
    expect(screen.getByText('It won’t be part of this record.')).toBeTruthy();
    await screen.unmount();
    await show('srx02-failed');
    expect(id('srx02-failed')).toHaveTextContent(/Upload didn’t finish/);
    expect(id('srx02-try-again')).toBeTruthy();
    await screen.unmount();
    await show('srx02-offline');
    expect(id('srx02-offline')).toHaveTextContent(/we’ll upload when you’re back online\. If you leave or close it first, they’re lost\./);
    expect(id('srx02-continue')).toHaveProp('accessibilityLabel', 'Continue When Online');
    await screen.unmount();
    await show('srx02-crop');
    expect(id('srx02-crop-view')).toBeTruthy();
    expect(id('srx02-crop-done')).toBeTruthy();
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
  const fakeApi = (over: Partial<UploadApi> = {}): UploadApi => {
    let n = 0;
    return {
      uploadIntent: vi.fn(async () => ({ storageKey: `documents/p/${++n}`, uploadSignedUrl: `https://files.test/${n}`, expiresInSeconds: 900 })),
      confirmUpload: vi.fn(async (i) => ({ id: `doc-${i.storageKey.split("/").pop()}` })),
      createRecord: vi.fn(async () => ({ id: 'rec-1' }) as never),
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
    await flow({ api, onCreated: created, initial: { selection: THREE_PAGES, stage: 'review' } });
    await fireEvent.press(id('srx02-continue'));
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
    await flow({ api, onCreated: created, initial: { selection: THREE_PAGES, stage: 'review' } });
    await fireEvent.press(id('srx02-continue'));
    await screen.findByTestId('srx02-failed');
    expect(id('srx02-failed')).toHaveTextContent(/Upload didn’t finish/);
    down = false;
    await fireEvent.press(id('srx02-try-again'));
    await waitFor(() => expect(created).toHaveBeenCalledWith('rec-2'));
    // The pages that had already uploaded weren't sent again.
    expect(api.uploadIntent).toHaveBeenCalledTimes(3);
  });

  it('a server refusal says a page was not accepted', async () => {
    const api = fakeApi({ createRecord: vi.fn(async () => { throw new ApiError(400, 'TOO_MANY_PAGES', 'x'); }) });
    await flow({ api, initial: { selection: THREE_PAGES, stage: 'review' } });
    await fireEvent.press(id('srx02-continue'));
    await screen.findByTestId('srx02-failed');
    expect(id('srx02-failed')).toHaveTextContent(/We couldn’t accept a page/);
  });

  it('offline: Continue waits, keeps the pages, and uploads when the connection returns', async () => {
    const created = vi.fn();
    const api = fakeApi();
    const ui = (offline: boolean) => (
      <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>
        <CaptureFlow name="Asha Test" pickers={pickers()} uploadDeps={deps} api={api} openSettings={() => {}} onExit={() => {}} onCreated={created} initial={{ selection: THREE_PAGES, stage: 'review' }} />
      </ConnectivityContext.Provider>
    );
    const { rerender } = await render(ui(true));
    expect(id('srx02-offline')).toBeTruthy();
    await fireEvent.press(id('srx02-continue'));
    expect(id('srx02-cancel-waiting')).toBeTruthy();
    expect(api.uploadIntent).not.toHaveBeenCalled();
    await rerender(ui(false));
    await waitFor(() => expect(created).toHaveBeenCalledWith('rec-1'));
  });

  it('S-RX-01 Continue opens Review Your Document first: nothing is uploaded yet', async () => {
    const api = fakeApi();
    await flow({ api, initial: { selection: THREE_PAGES } });
    await fireEvent.press(id('srx01-continue'));
    expect(id('srx02')).toBeTruthy();
    expect(id('srx02-position')).toHaveTextContent('1 of 3');
    expect(api.uploadIntent).not.toHaveBeenCalled();
    // Back returns to S-RX-01 with the pages kept.
    await fireEvent.press(id('srx02-back'));
    expect(id('srx01-count')).toHaveTextContent(/3 pages/);
  });

  it('Remove asks first, keeps the last page, and Undo brings the page back', async () => {
    await flow({ initial: { selection: THREE_PAGES, stage: 'review' } });
    await fireEvent.press(id('srx02-thumb-2'));
    await fireEvent.press(id('srx02-remove'));
    expect(screen.getByText('Remove page 2?')).toBeTruthy();
    await fireEvent.press(id('srx02-remove-go'));
    expect(id('srx02-position')).toHaveTextContent(/of 2/);
    await fireEvent.press(id('srx02-undo-undo'));
    expect(id('srx02-position')).toHaveTextContent(/of 3/);
  });

  it('the only page cannot be removed', async () => {
    await flow({ initial: { selection: { pages: [THREE_PAGES.pages[0]!] }, stage: 'review' } });
    expect(id('srx02-remove').props.accessibilityState?.disabled).toBe(true);
  });

  it('Rotate edits a copy, never the picked file, and Undo restores the page', async () => {
    const rotate = vi.fn(async (page: CapturedPage) => ({ ...page, uri: 'file:///edited.jpg', originalUri: page.uri }));
    const editors = { rotate, crop: vi.fn(), reset: vi.fn() } as never;
    const uploadedUris: string[] = [];
    const read = { ...deps, readBytes: async (uri: string) => { uploadedUris.push(uri); return new Uint8Array([1]); } };
    await flow({ editors, uploadDeps: read, initial: { selection: THREE_PAGES, stage: 'review' } });
    await fireEvent.press(id('srx02-rotate'));
    await waitFor(() => expect(rotate).toHaveBeenCalledTimes(1));
    expect(rotate.mock.calls[0]![0].uri).toBe(THREE_PAGES.pages[0]!.uri);
    await fireEvent.press(await screen.findByTestId('srx02-undo-undo'));
    await fireEvent.press(id('srx02-continue'));
    await waitFor(() => expect(uploadedUris).toHaveLength(3));
    // After Undo the upload reads the page as it was picked.
    expect(uploadedUris[0]).toBe(THREE_PAGES.pages[0]!.uri);
  });

  it('a flagged page says so but never blocks Continue', async () => {
    const small = { pages: THREE_PAGES.pages.map((p) => ({ ...p, width: 1200, height: 1600, sizeBytes: 50_000 })) };
    await flow({ initial: { selection: small, stage: 'review' } });
    expect(id('srx02-flag')).toHaveTextContent(/This page may be hard to read/);
    expect(id('srx02-continue').props.accessibilityState?.disabled).not.toBe(true);
  });

  it('Stop during an upload asks, then nothing more is sent and the pages stay', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const api = fakeApi({ confirmUpload: vi.fn(async (i) => { await gate; return { id: `doc-${i.storageKey.split("/").pop()}` }; }) });
    await flow({ api, initial: { selection: THREE_PAGES, stage: 'review' } });
    await fireEvent.press(id('srx02-continue'));
    await screen.findByTestId('srx02-uploading');
    await fireEvent.press(id('srx02-stop'));
    expect(screen.getByText('Stop uploading?')).toBeTruthy();
    await fireEvent.press(id('srx02-stop-dialog-secondary'));
    release();
    await waitFor(() => expect(id('srx02-continue')).toBeTruthy());
    expect(api.createRecord).not.toHaveBeenCalled();
    expect(api.uploadIntent).toHaveBeenCalledTimes(1);
    expect(id('srx02-position')).toHaveTextContent(/of 3/);
  });

  it('an exact copy of a saved record asks first; View Saved Record opens it and drops the new upload', async () => {
    const created = vi.fn();
    const deleteRecord = vi.fn(async () => {});
    const api = { ...fakeApi(), deleteRecord };
    const copy = { recordId: 'rec-old', title: 'Prescription', dated: '12 Oct 2026', pages: '2 pages', saved: '14 Oct 2026' };
    await flow({ api, onCreated: created, checkExactCopy: async () => copy, initial: { selection: THREE_PAGES, stage: 'review' } });
    await fireEvent.press(id('srx02-continue'));
    await screen.findByTestId('srx02-dup-card');
    expect(id('srx02-dup-card')).toHaveTextContent(/Prescription/);
    expect(created).not.toHaveBeenCalled();
    await fireEvent.press(id('srx02-dup-view'));
    expect(created).toHaveBeenCalledWith('rec-old');
    expect(deleteRecord).toHaveBeenCalledWith('rec-1');
  });

  it('the server\'s duplicateOf on confirm-upload opens the sheet by itself; an untitled record shows its type, never the upload date', async () => {
    const created = vi.fn();
    const deleteRecord = vi.fn(async () => {});
    const duplicateOf = { recordId: 'rec-old', title: 'Health record · 10 Dec 2026', documentType: 'prescription' as const, documentDate: null, savedAt: '2026-12-10T09:00:00Z', pageCount: 2 };
    const base = fakeApi();
    const api = { ...base, deleteRecord, confirmUpload: vi.fn(async (i: { storageKey: string }) => ({ id: `doc-${i.storageKey}`, ...(i.storageKey.endsWith('/2') ? { duplicateOf } : {}) })) };
    await flow({ api, onCreated: created, initial: { selection: THREE_PAGES, stage: 'review' } });
    await fireEvent.press(id('srx02-continue'));
    await screen.findByTestId('srx02-dup-card');
    expect(id('srx02-dup-card')).toHaveTextContent(/Prescription/);
    expect(id('srx02-dup-card')).toHaveTextContent(/No date · 2 pages/);
    expect(id('srx02-dup-card')).toHaveTextContent(/Saved on 10 Dec 2026/);
    expect(screen.queryByText(/Health record · 10 Dec/)).toBeNull();
    // Nothing was blocked: the record was made, and Save as a Separate Record keeps uploading with it.
    expect(base.createRecord).toHaveBeenCalledTimes(1);
    expect(created).not.toHaveBeenCalled();
    await fireEvent.press(id('srx02-dup-separate'));
    expect(created).toHaveBeenCalledWith('rec-1');
    expect(deleteRecord).not.toHaveBeenCalled();
  });

  it('no duplicateOf: no sheet, the record opens', async () => {
    const created = vi.fn();
    await flow({ onCreated: created, initial: { selection: THREE_PAGES, stage: 'review' } });
    await fireEvent.press(id('srx02-continue'));
    await waitFor(() => expect(created).toHaveBeenCalledWith('rec-1'));
    absent('srx02-dup-card');
  });

  it('Save as a Separate Record carries on with the new upload; no check means no sheet', async () => {
    const created = vi.fn();
    const copy = { recordId: 'rec-old', title: 'Prescription', dated: null, pages: '1 page', saved: '14 Oct 2026' };
    await flow({ onCreated: created, checkExactCopy: async () => copy, initial: { selection: THREE_PAGES, stage: 'review' } });
    await fireEvent.press(id('srx02-continue'));
    await screen.findByTestId('srx02-dup-separate');
    expect(id('srx02-dup-card')).toHaveTextContent(/No date/);
    await fireEvent.press(id('srx02-dup-separate'));
    expect(created).toHaveBeenCalledWith('rec-1');
  });
});
