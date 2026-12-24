// "Save without AI reading": the two ways on from Add Health Record, the "Not read" wording (never "couldn't read this"
// or Try Again), "Read this document", "Add details yourself", and Needs checking. Synthetic data only.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { CaptureFlow } from '../../features/capture/CaptureFlow';
import type { UploadApi, UploadDeps } from '../../features/capture/recordUpload';
import { DETAIL_ONE_PAGE, THREE_PAGES, fixtureHealthRecordsApi } from '../../features/dev-preview/recordsFixtures';
import { fakeReadingApi } from '../../features/dev-preview/readingFixtures';
import ReadingFlow from '../../features/reading/ReadingFlow';
import { isNotRead, isPending, rowAction, sectionView } from '../../features/reading/readingModel';
import { saveBlockedHint } from '../../features/reading/typedModel';
import { RecordDetailScreen } from '../../features/recordsLibrary/RecordsContainers';
import { PendingDeleteStore } from '../../features/recordsLibrary/pendingDelete';
import { ThemeProvider } from '../../design/theme';
import { ApiError, type ApiClient } from '../../services/api/client';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { createHealthRecordsApi, type HealthRecordDetail, type HealthRecordsApi } from '../../services/records/health-records-service';
import type { Reading } from '../../services/records/reading-types';

const id = (s: string) => screen.getByTestId(s);
const find = (s: string) => screen.findByTestId(s, {}, { timeout: 3000 });
const absent = (s: string) => expect(screen.queryByTestId(s)).toBeNull();
const press = async (s: string) => {
  await fireEvent.press(await find(s));
  await new Promise((r) => setTimeout(r, 0));
};
const wrap = (children: React.ReactNode) => (
  <ThemeProvider scheme="light">
    <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>{children}</ConnectivityContext.Provider>
  </ThemeProvider>
);

/** A record the server holds as saved-without-reading: no reading until a type is chosen, then failed with no code. */
function notReadApi() {
  const fake = fakeReadingApi('prescription');
  let reading: Reading | null = null;
  let record: HealthRecordDetail = { ...fake.snapshot().record, readingStatus: 'not_read', typeConfirmed: false, documentType: null, saved: false };
  const api: HealthRecordsApi = {
    ...fake,
    getRecord: async () => record,
    getReading: async () => reading,
    confirmType: async (rid, type) => {
      fake.calls.push(`confirmType:${type}`);
      const base = fake.snapshot().reading!;
      reading = { ...base, readingStatus: 'failed', failureCode: undefined, contentRead: false, documentType: type, typeConfirmed: true, extractedType: null, items: [], sections: {}, progress: { total: 0, checked: 0, needAttention: 0 } };
      record = { ...record, documentType: type, typeConfirmed: true, readingStatus: 'failed' };
      return reading;
    },
    readAgain: async () => {
      fake.calls.push('readAgain');
      reading = { ...fake.snapshot().reading!, readingStatus: 'reading', items: [] };
      record = { ...record, readingStatus: 'reading' };
      return reading;
    },
  };
  return { api, calls: fake.calls };
}

const nav = () => ({ back: vi.fn(), goHome: vi.fn(), openRecord: vi.fn(), openReview: vi.fn() });
const flow = (api: HealthRecordsApi, extra: { addDetails?: boolean } = {}) =>
  render(wrap(<ReadingFlow id="rec-new" nav={nav()} api={api} pollMs={3600000} {...extra} />));

const noFailureWords = () => {
  expect(screen.queryByText(/couldn’t read/i)).toBeNull();
  expect(screen.queryByText('Try Again')).toBeNull();
};

describe('createRecord', () => {
  it('sends read: false only when saving without reading', async () => {
    const post = vi.fn(async () => ({ data: { ...DETAIL_ONE_PAGE } }));
    const api = createHealthRecordsApi({ post } as unknown as ApiClient);
    await api.createRecord(['d1']);
    await api.createRecord(['d1'], { read: false });
    expect(post.mock.calls).toEqual([
      ['/records', { documentIds: ['d1'] }],
      ['/records', { documentIds: ['d1'], read: false }],
    ]);
  });
});

describe('Add Health Record: Save without AI reading', () => {
  const deps: UploadDeps = { readBytes: async () => new Uint8Array([1]), sha256: async () => 'ab'.repeat(32), put: async () => {} };
  const uploadApi = (over: Partial<UploadApi> = {}): UploadApi => {
    let n = 0;
    return {
      uploadIntent: vi.fn(async () => ({ storageKey: `documents/p/${++n}`, uploadSignedUrl: `https://files.test/${n}`, expiresInSeconds: 900 })),
      confirmUpload: vi.fn(async (i) => ({ id: `doc-${i.storageKey.split('/').pop()}` })),
      createRecord: vi.fn(async () => ({ id: 'rec-1' }) as never),
      ...over,
    };
  };
  const capture = (api: UploadApi, props: Partial<React.ComponentProps<typeof CaptureFlow>> = {}) =>
    render(
      wrap(
        <CaptureFlow name="Asha Test" pickers={{} as never} uploadDeps={deps} api={api} openSettings={() => {}} onExit={() => {}} onCreated={() => {}} initial={{ selection: THREE_PAGES }} {...props} />,
      ),
    );

  it.each([
    ['srx01-save-no-ai', 'add' as const],
    ['srx02-save-no-ai', 'review' as const],
  ])('%s uploads and creates the record with read: false, then opens it', async (button, stage) => {
    const api = uploadApi();
    const created = vi.fn();
    await capture(api, { onCreated: created, initial: { selection: THREE_PAGES, stage } });
    await press(button);
    await waitFor(() => expect(created).toHaveBeenCalledWith('rec-1'));
    expect(api.createRecord).toHaveBeenCalledWith(['doc-1', 'doc-2', 'doc-3'], { read: false });
  });

  it('Try Again keeps the choice', async () => {
    let down = true;
    const createRecord = vi.fn(async () => {
      if (down) throw new ApiError(0, 'NETWORK_ERROR', 'x');
      return { id: 'rec-1' } as never;
    });
    await capture(uploadApi({ createRecord }));
    await press('srx01-save-no-ai');
    await find('srx02-failed');
    down = false;
    await press('srx02-try-again');
    await waitFor(() => expect(createRecord).toHaveBeenCalledTimes(2));
    expect(createRecord.mock.calls[1]).toEqual([['doc-1', 'doc-2', 'doc-3'], { read: false }]);
  });

  it('is not offered when AI reading is off (Continue already saves without it)', async () => {
    await capture(uploadApi(), { loadAiReading: async () => false });
    await waitFor(() => absent('srx01-save-no-ai'));
    absent('srx01-noai-line');
  });
});

describe('the reading screen of a record that was not read', () => {
  it('says Not read, with Read this document and Add details yourself, and nothing about failing', async () => {
    const { api, calls } = notReadApi();
    await flow(api);
    await find('reading-notRead');
    expect(screen.getByText('Not read')).toBeTruthy();
    absent('reading-try-again');
    noFailureWords();
    await press('reading-read-document');
    await find('reading-reading');
    expect(calls).toContain('readAgain');
  });

  it('Add details yourself asks for the type, then opens an empty form without "couldn’t read"', async () => {
    const { api, calls } = notReadApi();
    await flow(api);
    await press('reading-add-details');
    await press('sheet-type-prescription');
    await find('check-screen');
    expect(calls).toContain('confirmType:prescription');
    expect(calls).not.toContain('readAgain');
    expect(id('check-notread')).toBeTruthy();
    expect(id('meds-add-by-hand')).toBeTruthy();
    absent('meds-unreadable');
    absent('check-progress-card');
    absent('check-save-continue');
    noFailureWords();
  });

  it('an unnamed "Other" document is not held back as unreadable', () => {
    const reading = { readingStatus: 'failed', contentRead: false, items: [] } as unknown as Reading;
    expect(saveBlockedHint('other_document', reading)).toBeNull();
    expect(sectionView({ ...reading, sections: {} }, 'medicines').kind).toBe('notRead');
  });

  it('a failed reading with a failureCode is still a failure', () => {
    expect(isNotRead({ readingStatus: 'failed' }, { readingStatus: 'failed', failureCode: 'TIMEOUT' })).toBe(false);
    expect(isNotRead({ readingStatus: 'failed' }, { readingStatus: 'failed' })).toBe(true);
    expect(isNotRead({ readingStatus: 'not_read' }, null)).toBe(true);
  });
});

describe('record detail of a record that was not read', () => {
  const detail = (record: HealthRecordDetail, reading: Reading | null, readAgain = vi.fn(async () => ({}) as never)) => {
    const n = nav();
    const api = { ...fixtureHealthRecordsApi({ detail: record }), getReading: async () => reading, readAgain };
    const view = render(
      wrap(<RecordDetailScreen id="rec-1" nav={n} api={api} store={new PendingDeleteStore({ deleteRecord: vi.fn(async () => {}) }, 5000)} onDeleted={() => {}} />),
    );
    return { view, n, readAgain };
  };
  const failedNoCode = { readingStatus: 'failed', items: [], sections: {}, outOfDate: [] } as unknown as Reading;

  it.each([
    ['not_read', { ...DETAIL_ONE_PAGE }, null],
    ['failed with no failureCode', { ...DETAIL_ONE_PAGE, readingStatus: 'failed' as const, typeConfirmed: true, documentType: 'prescription' as const }, failedNoCode],
  ])('%s: the same wording and both ways on', async (_name, record, reading) => {
    const { view, n, readAgain } = detail(record, reading);
    await view;
    await waitFor(() => expect(id('rec02-status-detail')).toHaveTextContent(/Not read\. This document hasn’t been read with AI\./));
    noFailureWords();
    await press('rec02-add-details');
    expect(n.openReview).toHaveBeenCalledWith('rec-1', { manual: true });
    expect(readAgain).not.toHaveBeenCalled();
    await press('rec02-continue');
    await waitFor(() => expect(readAgain).toHaveBeenCalledWith('rec-1', undefined));
    await waitFor(() => expect(n.openReview).toHaveBeenCalledWith('rec-1'));
  });
});

describe('Needs checking matches ?pending=true', () => {
  const record = (saved: boolean, readingStatus: 'not_read' | 'reading' | 'read' | 'failed', verificationStatus: 'unverified' | 'verified' = 'unverified') => ({
    saved,
    readingStatus,
    verificationStatus,
    typeConfirmed: false,
  });

  it('counts saved unverified records and unsaved finished readings only', () => {
    expect(isPending(record(false, 'read'))).toBe(true);
    expect(isPending(record(false, 'not_read'))).toBe(false);
    expect(isPending(record(false, 'failed'))).toBe(false);
    expect(isPending(record(false, 'reading'))).toBe(false);
    expect(isPending(record(true, 'not_read'))).toBe(true);
    expect(isPending(record(true, 'read', 'verified'))).toBe(false);
  });

  it('an unsaved record left out of it still has a way on', () => {
    expect(rowAction(record(false, 'not_read'))).toBe('open');
    expect(rowAction(record(false, 'failed'))).toBe('open');
  });
});
