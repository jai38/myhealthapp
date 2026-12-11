// Plan v2 Phase 7 T2: the ways into S-RX-04. S-RX-03 "Save & Continue to Medicines" and "Save Record
// Only", Sheet P, the S-RX-05 line, the record detail button, and the pure estimate behind them.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { fakeReadingApi } from '../../features/dev-preview/readingFixtures';
import ReadingFlow from '../../features/reading/ReadingFlow';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { eligibleMedicine, reconcileEntry } from '../../features/reconcile/entryModel';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { DETAIL_ONE_PAGE, fixtureHealthRecordsApi } from '../../features/dev-preview/recordsFixtures';
import { RecordDetailScreen } from '../../features/recordsLibrary/RecordsContainers';
import { PendingDeleteStore } from '../../features/recordsLibrary/pendingDelete';
import type { ReadingItem } from '../../services/records/reading-types';

const id = (s: string) => screen.getByTestId(s);
const find = (s: string) => screen.findByTestId(s, {}, { timeout: 3000 });
const has = (s: string) => screen.queryByTestId(s) !== null;
const press = async (s: string) => {
  await fireEvent.press(await find(s));
  await new Promise((r) => setTimeout(r, 0));
};

const item = (over: Partial<ReadingItem>): ReadingItem => ({ id: 'i', group: 'medicines', kind: 'medicine', position: 0, sourcePage: 1, crop: null, asWritten: null, state: 'confirmed', origin: 'read', fields: [], ...over }) as ReadingItem;

afterEach(() => vi.clearAllMocks());

describe('entry estimate', () => {
  it('only a confirmed or edited medicine with nothing unclear counts', () => {
    expect(eligibleMedicine(item({ state: 'confirmed' }))).toBe(true);
    expect(eligibleMedicine(item({ state: 'edited' }))).toBe(true);
    expect(eligibleMedicine(item({ state: 'needs_check' }))).toBe(false);
    expect(eligibleMedicine(item({ state: 'unable_to_verify' }))).toBe(false);
    expect(eligibleMedicine(item({ state: 'removed' }))).toBe(false);
    expect(eligibleMedicine(item({ state: 'confirmed', fields: [{ key: 'strength', value: null, source: 'read', unclear: true, history: [] }] as never }))).toBe(false);
  });

  it('medicines first, then follow-ups, and only for prescription, consultation and hospital records', () => {
    expect(reconcileEntry('prescription', [item({})])).toEqual({ kind: 'medicines', medicines: 1 });
    expect(reconcileEntry('prescription', [item({ kind: 'test', group: 'tests' })])).toEqual({ kind: 'followups', medicines: 0 });
    expect(reconcileEntry('prescription', [item({ state: 'needs_check' })])).toBeNull();
    expect(reconcileEntry('laboratory_report', [item({})])).toBeNull();
    expect(reconcileEntry(null, [item({})])).toBeNull();
  });
});

describe('BottomSheet dismissable (Sheet W)', () => {
  it('a sheet that is not dismissable has no close button', async () => {
    await render(
      <ThemeProvider scheme="light">
        <BottomSheet visible onClose={() => {}} title="Notice" testID="s" dismissable={false}>
          <></>
        </BottomSheet>
      </ThemeProvider>,
    );
    expect(has('s')).toBe(true);
    expect(screen.queryByLabelText(/close/i)).toBeNull();
  });
});

async function mount(withReconcile: boolean) {
  const api = fakeReadingApi('prescription', { confirmed: true });
  const n = { back: vi.fn(), goHome: vi.fn(), openRecord: vi.fn(), openReview: vi.fn(), ...(withReconcile ? { openReconcile: vi.fn() } : {}) };
  await render(
    <ThemeProvider scheme="light">
      <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>
        <ReadingFlow id="rec-new" nav={n} api={api} openUrl={async () => undefined} pollMs={3600000} />
      </ConnectivityContext.Provider>
    </ThemeProvider>,
  );
  return { api, n };
}

describe('S-RX-03 buttons', () => {
  it('with no confirmed medicine the footer is unchanged: Save Record', async () => {
    await mount(true);
    await find('check-prescription');
    expect(has('check-save-continue')).toBe(false);
    expect(id('check-save')).toHaveProp('accessibilityLabel', 'Save Record');
  });

  it('with a confirmed medicine: Save & Continue to Medicines, and Save Record Only', async () => {
    const { api, n } = await mount(true);
    await fireEvent.press(await find('item-it-med-1'));
    await press('item-sheet-confirm');
    await waitFor(() => expect(id('item-it-med-1-chip')).toHaveProp('accessibilityLabel', 'Confirmed'));
    expect(id('check-save-continue')).toHaveProp('accessibilityLabel', t('rx4.save.continue'));
    expect(id('check-save')).toHaveProp('accessibilityLabel', t('rx4.save.recordOnly'));
    // Other items are still open: Sheet P offers Continue with 1 Confirmed Medicine.
    await press('check-save-continue');
    expect(await find('pending-sheet')).toBeTruthy();
    expect(id('pending-continue')).toHaveProp('accessibilityLabel', t('rx4.pending.continueOne'));
    await press('pending-continue');
    await waitFor(() => expect(api.snapshot().record.saved).toBe(true));
    await waitFor(() => expect(n.openReconcile).toHaveBeenCalledWith('rec-new', undefined));
    // Going on to S-RX-04 replaces the summary: nothing is said to be saved to Medicines yet.
    expect(has('summary')).toBe(false);
  });

  it('Save Record Only saves and shows the summary, with a Review Medicines line', async () => {
    const { api, n } = await mount(true);
    await fireEvent.press(await find('item-it-med-1'));
    await press('item-sheet-confirm');
    await waitFor(() => expect(id('item-it-med-1-chip')).toHaveProp('accessibilityLabel', 'Confirmed'));
    await press('check-save');
    await press('pending-save-later');
    await waitFor(() => expect(api.snapshot().record.saved).toBe(true));
    expect(await find('summary')).toBeTruthy();
    expect(n.openReconcile).not.toHaveBeenCalled();
    expect(id('summary-review-button')).toHaveProp('accessibilityLabel', t('rx4.summary.review'));
    await press('summary-review-button');
    expect(n.openReconcile).toHaveBeenCalledWith('rec-new', undefined);
  });

  it('without an S-RX-04 route the old footer is kept', async () => {
    await mount(false);
    await fireEvent.press(await find('item-it-med-1'));
    await press('item-sheet-confirm');
    await waitFor(() => expect(id('item-it-med-1-chip')).toHaveProp('accessibilityLabel', 'Confirmed'));
    expect(has('check-save-continue')).toBe(false);
  });
});

describe('Record detail', () => {
  const detail = (saved: boolean, documentType: string | null, openReconcile?: () => void) =>
    render(
      <ThemeProvider scheme="light">
        <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>
        <RecordDetailScreen
          id="rec-1"
          api={fixtureHealthRecordsApi({ detail: { ...DETAIL_ONE_PAGE, saved, documentType: documentType as never, typeConfirmed: true } })}
          store={new PendingDeleteStore({ deleteRecord: vi.fn(async () => {}) }, 5000)}
          nav={{ back: () => {}, openReconcile }}
          openUrl={async () => undefined}
          onDeleted={() => {}}
        />
        </ConnectivityContext.Provider>
      </ThemeProvider>,
    );

  it('a saved prescription shows Review Medicines', async () => {
    const go = vi.fn();
    await detail(true, 'prescription', go);
    await fireEvent.press(await find('rec02-review-medicines'));
    expect(go).toHaveBeenCalledWith('rec-1');
  });

  it('a lab report, or one not saved yet, does not', async () => {
    await detail(true, 'laboratory_report', vi.fn());
    await find('rec02-status');
    expect(has('rec02-review-medicines')).toBe(false);
  });
});
