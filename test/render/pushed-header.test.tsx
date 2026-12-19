// D7 NEW-03: every pushed Records and Profile screen uses the one-row header: glass back circle and title on one row.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react-native';
import { Text } from 'react-native';
import { ThemeProvider } from '../../design/theme';
import { DetailLayout } from '../../features/profile/ProfileParts';

const flat = (style: unknown): Record<string, unknown> => Object.assign({}, ...[style].flat(5).filter(Boolean));

describe('DetailLayout header', () => {
  it('puts the back circle, the title and the action in one row, with the lead under it', async () => {
    await render(
      <ThemeProvider scheme="light">
        <DetailLayout testID="dl" title="Allergies" lead="Lead line" onBack={vi.fn()} action={<Text testID="dl-action">+ Add</Text>}>
          <Text>body</Text>
        </DetailLayout>
      </ThemeProvider>,
    );
    const row = screen.getByTestId('dl-back').parent as never;
    expect(flat((row as { props: { style?: unknown } }).props.style).flexDirection).toBe('row');
    const inRow = within(row);
    expect(inRow.getByTestId('dl-back')).toBeTruthy();
    expect(inRow.getByTestId('dl-action')).toBeTruthy();
    expect(inRow.getByText('Allergies')).toBeTruthy();
    expect(inRow.queryByText('Lead line')).toBeNull();
    expect(screen.getByText('Lead line')).toBeTruthy();
  });
});
