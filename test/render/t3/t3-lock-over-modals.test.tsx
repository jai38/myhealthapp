// T3-17: an open sheet is its own window above the app, so it must draw the lock screen itself. Synthetic data only.
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../../design/theme';
import { Text } from '../../../design/components/Foundations/Text';
import { BottomSheet } from '../../../design/components/Containers/BottomSheet';
import { Dialog } from '../../../design/components/Containers/Dialog';
import { LockCoverContext } from '../../../design/components/Containers/LockAware';

const tree = (cover: React.ReactElement | null) => (
  <ThemeProvider scheme="light">
    <LockCoverContext.Provider value={cover}>
      <BottomSheet visible onClose={() => undefined} title="Testmed A">
        <Text>Testmed A 500 mg</Text>
      </BottomSheet>
      <Dialog visible title="Testmed B" primaryLabel="OK" onPrimary={() => undefined} onClose={() => undefined} />
    </LockCoverContext.Provider>
  </ThemeProvider>
);

describe('T3-17 the lock screen is above modals', () => {
  it('while locked, each open modal shows the lock and hides its content; unlocked shows it again', async () => {
    const { rerender } = await render(tree(<Text testID="lock">Ayoreni is locked</Text>));
    expect(screen.getAllByTestId('modal-lock-cover')).toHaveLength(2);
    expect(screen.queryByText('Testmed A 500 mg')).toBeNull();
    await rerender(tree(null));
    expect(screen.queryByTestId('modal-lock-cover')).toBeNull();
    expect(screen.getByText('Testmed A 500 mg')).toBeTruthy();
  });
});

describe('T3-19 the phone has no lock of its own any more', () => {
  it('offers to sign in again', async () => {
    const { AppLockGate } = await import('../../../features/signin/AppLockGate');
    await render(
      <ThemeProvider scheme="light">
        <AppLockGate initiallyLocked unlock={async () => false} canUnlock={async () => false}>
          <Text>inside</Text>
        </AppLockGate>
      </ThemeProvider>,
    );
    expect(await screen.findByTestId('a01-sign-in-again')).toBeTruthy();
  });
});
