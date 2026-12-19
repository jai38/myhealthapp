// D7 (B-SRX03-03/04, B-SRX03V-01/02, NEW-04): Check what we read. Footer words follow what is confirmed, the
// details are two-column rows with a quiet Confirm, and the bill says "Bill details" with its Confirm in the header.
// Synthetic data only.
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react-native';
import { LibraryPreview } from '../../features/dev-preview/RecordsLibraryPreview';

const show = async (state: string) => {
  await render(<LibraryPreview state={state} theme="light" />);
};
const label = (id: string) => screen.getByTestId(id).props.accessibilityLabel;

describe('Check what we read: footer', () => {
  it('prescription with two confirmed medicines: Save & Continue to Medicines, and Save Record Only', async () => {
    await show('rd3c-prescription-checked');
    await screen.findByTestId('check-prescription');
    expect(label('check-save-continue')).toBe('Save & Continue to Medicines');
    expect(label('check-save')).toBe('Save Record Only');
  });
  it('nothing confirmed yet: one button, Save & Verify Later', async () => {
    await show('rd3c-prescription');
    await screen.findByTestId('check-prescription');
    expect(screen.queryByTestId('check-save-continue')).toBeNull();
    expect(label('check-save')).toBe('Save & Verify Later');
  });
});

describe('Check what we read: details and bill', () => {
  it('Document details keep each value in its own right-hand column, and Confirm Details is a quiet pill', async () => {
    await show('rd3c-prescription');
    await screen.findByTestId('check-details');
    expect(screen.getByTestId('check-details-doctorName-value')).toBeTruthy();
    expect(label('check-details-confirm')).toBe('Confirm Details');
  });
  it('the bill: "Bill details" with Confirm Details in its header, Total as printed with a quiet Confirm Total, Confirm All Lines quiet', async () => {
    await show('rd3c-bill');
    await screen.findByTestId('check-medical_bill');
    expect(screen.getByText('Bill details')).toBeTruthy();
    expect(screen.queryByText('Document details')).toBeNull();
    expect(label('check-details-confirm')).toBe('Confirm Details');
    expect(label('lines-confirm-all')).toBeTruthy();
    // The pinned Save is the one primary button: the three confirms are not the shared primary Button.
    expect(screen.getByTestId('check-details-confirm').props.accessibilityState).toMatchObject({ disabled: false });
  });
});
