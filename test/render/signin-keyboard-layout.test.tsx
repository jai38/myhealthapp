// Owner test on a Samsung phone: with the number keyboard open the six code boxes on S02 collapsed to a
// line, a tall band sat under "Recover your account", and S01 had a big gap above Continue with its
// sub-copy left-aligned under a centred headline. These guard the layout contract (the look is checked
// with scripts/screens.mjs). Synthetic number only.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { S01MobileNumber } from '../../features/signin/S01MobileNumber';
import { S02Code, CODE_BOX_HEIGHT } from '../../features/signin/S02Code';
import { A02Enter } from '../../features/signin/SecurityScreens';

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as Record<string, unknown>;

async function renderS02() {
  await render(
    <S02Code
      region="IN" phone="9876543210" channel="WHATSAPP" smsAvailable={false} code="" onCodeChange={vi.fn()} onPaste={vi.fn()}
      status={{ kind: 'idle' }} resendSecondsLeft={30} onResend={vi.fn()} onVerify={vi.fn()} onBack={vi.fn()} onChangeNumber={vi.fn()}
      copy={{ footerLink: { label: 'Recover your account', testID: 's02-recover', onPress: vi.fn() } }}
    />,
  );
}

describe('S02 code row under the keyboard', () => {
  it('keeps every box at full size: fixed height, never shrinks', async () => {
    await renderS02();
    for (let i = 0; i < 6; i++) {
      const box = flat(`s02-box-${i}`);
      expect(box.flexShrink).toBe(0);
      expect(box.height).toBe(CODE_BOX_HEIGHT);
    }
    expect(CODE_BOX_HEIGHT).toBeGreaterThanOrEqual(56);
  });
  it('puts Verify and Recover inside the scroll, after the code, so the keyboard can never cover them for good', async () => {
    await renderS02();
    const footer = within(screen.getByTestId('s02-footer'));
    expect(footer.getByTestId('s02-verify')).toBeTruthy();
    expect(footer.getByTestId('s02-recover')).toBeTruthy();
    // The scrolling content grows only as far as its children: no flexGrow / flex 1 filler.
    const scroll = screen.getByTestId('s02-scroll');
    // Regression (device check 50963028102): pinned below the scroll, Verify sat behind the number keyboard.
    expect(within(scroll).getByTestId('s02-footer')).toBeTruthy();
    const content = StyleSheet.flatten(scroll.props.contentContainerStyle) as Record<string, unknown>;
    expect(content.flexGrow).toBeUndefined();
    expect(content.flex).toBeUndefined();
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
  });
});

describe('A02 enter under the keyboard', () => {
  it('keeps Continue inside the scroll', async () => {
    await render(<A02Enter value="" error={null} submitting={false} onChange={vi.fn()} onSubmit={vi.fn()} onNoCode={vi.fn()} onBack={vi.fn()} />);
    expect(within(screen.getByTestId('a02-enter-scroll')).getByTestId('a02-enter-footer')).toBeTruthy();
  });
});

describe('S01 composition', () => {
  const props = {
    region: 'IN' as const, phone: '', onPhoneChange: vi.fn(), termsAccepted: false, onToggleTerms: vi.fn(),
    status: 'idle' as const, onContinue: vi.fn(),
  };
  it('puts Continue right after the card inside the scroll content, with no flex:1 spacer between them', async () => {
    await render(<S01MobileNumber {...props} />);
    const scroll = screen.getByTestId('s01-scroll');
    const content = StyleSheet.flatten(scroll.props.contentContainerStyle) as Record<string, unknown>;
    expect(content.flexGrow).toBeUndefined();
    expect(within(screen.getByTestId('s01-footer')).getByTestId('s01-continue')).toBeTruthy();
    // The footer is inside the scroll view (not pinned below it) and nothing in between stretches.
    expect(within(scroll).getByTestId('s01-footer')).toBeTruthy();
    expect(flat('s01-footer').flex).toBeUndefined();
    expect(flat('s01-footer').flexGrow).toBeUndefined();
  });
  it('centres the sub-copy like the headline', async () => {
    await render(<S01MobileNumber {...props} />);
    const lead = screen.getByText('Keep your medical records, medications and health history in one place.');
    expect((StyleSheet.flatten(lead.props.style) as Record<string, unknown>).textAlign).toBe('center');
  });
});
