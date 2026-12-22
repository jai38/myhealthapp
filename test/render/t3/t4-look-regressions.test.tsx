// T4 hardening: the dose row's spoken name (rules 14, 15: "Not confirmed" must be heard), its stacking at Large text,
// and a readable toast in dark theme. Synthetic data only.
import React from 'react';
import { StyleSheet } from 'react-native';
import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../../design/theme';
import { MedicineRow } from '../../../design/components/Glass/MedicineRow';
import { Toast } from '../../../design/components/Feedback/Toast';

const scope = globalThis as { __previewFontScale?: number };
afterEach(() => {
  delete scope.__previewFontScale;
});

const row = (
  <ThemeProvider scheme="light">
    <MedicineRow testID="row" name="Testmed A" detail="500 mg · 1 tablet · 8:00 AM" state={{ kind: 'notConfirmed', scheduledAt: new Date('2026-12-22T02:30:00Z') }} formatTime={() => '8:00 AM'} hint="Tap to update" />
  </ThemeProvider>
);

describe('T4-04 and T4-01 the dose row', () => {
  it('is read with its amount, time and status, not only the name', async () => {
    await render(row);
    expect(screen.getByTestId('row-open').props.accessibilityLabel).toMatch(/Testmed A, 500 mg · 1 tablet · 8:00 AM, .*Not confirmed/);
  });

  it('puts the status under the words at exactly 1.3', async () => {
    scope.__previewFontScale = 1.3;
    await render(row);
    const open = screen.getByTestId('row-open');
    // Stacked: the chip is a child of the words column, so the button holds only the icon and the words.
    expect(open.children).toHaveLength(2);
  });
});

describe('T4-03 the toast in dark theme', () => {
  it('is not near white behind white words', async () => {
    await render(
      <ThemeProvider scheme="dark">
        <Toast testID="toast" visible message="Copied" onHide={() => undefined} />
      </ThemeProvider>,
    );
    const bg = StyleSheet.flatten(screen.getByTestId('toast').props.style).backgroundColor as string;
    expect(bg.toUpperCase()).not.toBe('#F7FAFF');
  });
});
