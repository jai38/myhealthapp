// DA-17 (rule 13): uncertain AI values are flagged field by field on the item card, not by one generic chip. A value
// the reading was unsure of (the server's `unclear`, or a "?" in what was read) and a key value not read at all each
// get their own amber line; a clean card stays "Needs check". Synthetic data only.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { ItemCard } from '../../features/reading/checkParts';
import { fieldFlags, isUnsure, itemChip, itemSubtitle } from '../../features/reading/readingModel';
import type { ReadingField, ReadingItem } from '../../services/records/reading-types';

const field = (key: string, readValue: string | null, extra: Partial<ReadingField> = {}): ReadingField => ({
  key, asWritten: readValue, readValue, userValue: null, value: readValue, source: readValue === null ? 'read' : 'read', unclear: false, history: [], ...extra,
});

const medicine = (fields: ReadingField[], state: ReadingItem['state'] = 'needs_check'): ReadingItem =>
  ({ id: 'm4', group: 'medicines', kind: 'medicine', position: 4, sourcePage: 1, crop: null, asWritten: 'Tab Test..ol 6?5 mg 0-0-1 (HS)', state, origin: 'read', fields }) as ReadingItem;

const clean = medicine([field('medicineName', 'Testmed A'), field('strength', '500 mg'), field('amount', '1'), field('frequency', '1-0-1')]);
const doubtful = medicine([
  field('medicineName', 'Test.old', { unclear: true }),
  field('strength', '675 mg', { asWritten: '6?5 mg' }),
  field('amount', null),
  field('frequency', '0-0-1'),
]);

const wrap = (n: React.ReactNode) => <ThemeProvider scheme="light">{n}</ThemeProvider>;

describe('DA-17: per-field doubt in the model', () => {
  it('unclear, unable or a "?" in what was read is unsure; a typed or absent value is settled', () => {
    expect(isUnsure(field('strength', '675 mg', { asWritten: '6?5 mg' }))).toBe(true);
    expect(isUnsure(field('strength', '5 mg', { unclear: true }))).toBe(true);
    expect(isUnsure(field('strength', null, { source: 'unable' }))).toBe(true);
    expect(isUnsure(field('strength', '500 mg'))).toBe(false);
    expect(isUnsure(field('strength', '675 mg', { asWritten: '6?5 mg', source: 'edited', userValue: '625 mg', value: '625 mg' }))).toBe(false);
    expect(isUnsure(field('strength', null, { source: 'not_on_document' }))).toBe(false);
  });

  it('flags each key field on its own: unsure name and strength, amount not read; how often is clean', () => {
    expect(fieldFlags(doubtful)).toEqual([
      { key: 'medicineName', flag: 'unsure', value: 'Test.old' },
      { key: 'strength', flag: 'unsure', value: '675 mg' },
      { key: 'amount', flag: 'notRead', value: null },
    ]);
    expect(fieldFlags(clean)).toEqual([]);
    expect(fieldFlags({ ...doubtful, state: 'confirmed' })).toEqual([]);
  });

  it('a card with doubt is "Needs attention", and an unsure strength is never shown as a clean value in its subtitle', () => {
    expect(itemChip(doubtful)).toBe('needsAttention');
    expect(itemChip(clean)).toBe('needsCheck');
    expect(itemSubtitle(doubtful)).not.toContain('675 mg');
    expect(itemSubtitle(doubtful)).toContain('Strength unclear');
  });
});

describe('DA-17: the item card', () => {
  it('shows "Unsure — check this" on each unsure field and "Not read — check this" on a missing one', async () => {
    await render(wrap(<ItemCard item={doubtful} onOpen={vi.fn()} />));
    expect(screen.getByTestId('item-m4-flag-medicineName')).toHaveTextContent('Medicine: Test.old · Unsure — check this');
    expect(screen.getByTestId('item-m4-flag-strength')).toHaveTextContent('Strength: 675 mg · Unsure — check this');
    expect(screen.getByTestId('item-m4-flag-amount')).toHaveTextContent('Amount each time: Not read — check this');
    expect(screen.queryByTestId('item-m4-flag-frequency')).toBeNull();
    expect(screen.getByTestId('item-m4-chip')).toHaveTextContent('Needs attention');
  });

  it('a clean card has no flag lines and keeps "Needs check"', async () => {
    await render(wrap(<ItemCard item={clean} onOpen={vi.fn()} />));
    expect(screen.queryByTestId('item-m4-flags')).toBeNull();
    expect(screen.getByTestId('item-m4-chip')).toHaveTextContent('Needs check');
  });
});
