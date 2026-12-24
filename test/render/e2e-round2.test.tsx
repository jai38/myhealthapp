// Round-2 re-test of the end-to-end run (24 Dec 2026): T02-26/T08-06, T11-10, DA-14, T01-06, T02-16, R2-N4, T01-17.
// R2-N2 is in dose-update.test.tsx. Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { BackBar } from '../../features/signin/SigninParts';
import { S01MobileNumber } from '../../features/signin/S01MobileNumber';
import { caretAfterEdit } from '../../features/signin/usePhoneCaret';
import { EmergencyCardView } from '../../features/emergency/EmergencyCardView';
import { LegalPrivacyView } from '../../features/legal/LegalPrivacyView';
import { accountDeletionDocument } from '../../features/legal/accountDeletion';
import { ScheduleContainer } from '../../features/medicines/ScheduleScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { emptyDraft } from '../../features/medicines/scheduleModel';
import { buildCard, freshState } from '../../features/dev-preview/emergencyFixtures';
import { createFakeMedicines } from '../../features/dev-preview/medicinesFake';

const wrap = (node: React.ReactNode) => <ThemeProvider scheme="light">{node}</ThemeProvider>;
const style = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as Record<string, unknown>;
const noop = () => {};
const s01 = (phone: string, onPhoneChange: (v: string) => void = noop) =>
  wrap(<S01MobileNumber region="IN" phone={phone} onPhoneChange={onPhoneChange} termsAccepted={false} onToggleTerms={noop} status="idle" onContinue={noop} />);

afterEach(async () => {
  await cleanup();
  delete (globalThis as { __rnWindow?: unknown }).__rnWindow;
});

describe('T11-10: the back bar title wraps', () => {
  it('takes the room beside the back circle instead of its own one-line width', async () => {
    await render(wrap(<BackBar onBack={noop} testID="cn-back" title={t('cn.headerTitle')} />));
    expect(style('cn-back-title').flex).toBe(1);
    expect(screen.getByTestId('cn-back-title').props.numberOfLines).toBeUndefined();
  });
});

describe('T01-06: the caret stays at the edit point in the phone number', () => {
  it('follows the edited digit through the regrouping', () => {
    // "98765 43210", caret after the 4th digit: Backspace, then type 1.
    expect(caretAfterEdit('98765 43210', '9875 43210', '98754 3210', { start: 4, end: 4 })).toBe(3);
    expect(caretAfterEdit('98754 3210', '987154 3210', '98715 43210', { start: 3, end: 3 })).toBe(4);
  });
  it('tells equal digits apart by where the caret was', () => {
    expect(caretAfterEdit('99999', '9999', '9999', { start: 2, end: 2 })).toBe(1);
  });
  it('leaves typing at the end, and a rewritten paste, to the platform', () => {
    expect(caretAfterEdit('98765', '987654', '98765 4')).toBeNull();
    expect(caretAfterEdit('', '+91 98765 43210', '98765 43210')).toBeNull();
  });
  it('sets the field selection after an edit inside the number, and lets go once the input reports it', async () => {
    let digits = '9876543210';
    const change = (v: string) => (digits = v.replace(/\D/g, ''));
    const view = await render(s01(digits, change));
    const field = () => screen.getByTestId('s01-number');
    await fireEvent(field(), 'selectionChange', { nativeEvent: { selection: { start: 4, end: 4 } } });
    await fireEvent.changeText(field(), '9875 43210');
    await view.rerender(s01(digits, change));
    expect(field().props.selection).toEqual({ start: 3, end: 3 });
    await fireEvent(field(), 'selectionChange', { nativeEvent: { selection: { start: 3, end: 3 } } });
    expect(field().props.selection).toBeUndefined();
  });
});

describe('R2-N4: Continue at large text', () => {
  const insideScroll = () => within(screen.getByTestId('s01-scroll')).queryByTestId('s01-continue') !== null;
  it('is part of the scrolling content at normal text, and pinned under it at 2.0', async () => {
    await render(s01(''));
    expect(insideScroll()).toBe(true);
    await cleanup();
    (globalThis as { __rnWindow?: unknown }).__rnWindow = { width: 360, height: 760, fontScale: 2 };
    await render(s01(''));
    expect(screen.getByTestId('s01-continue')).toBeTruthy();
    expect(insideScroll()).toBe(false);
  });
});

describe('T02-16: a long unbroken name wraps on the emergency card', () => {
  it('gives the name the card width and breaks inside the word', async () => {
    const card = buildCard(freshState());
    await render(
      wrap(<EmergencyCardView card={{ ...card, person: { ...card.person, name: 'Ananthapadmanabhaswamyiyer' } }} fromPhone={false} receivedAt={null} onClose={noop} onCall={noop} onEdit={noop} onReviewed={noop} reviewing={false} reviewFailed={false} onSetup={noop} onAddContact={noop} />),
    );
    expect(style('ecard-name')).toMatchObject({ alignSelf: 'stretch', overflowWrap: 'anywhere' });
  });
});

describe('DA-14: the reaction note on page 1 of adding a medicine', () => {
  it('shows under the name field as soon as the name matches a recorded reaction', async () => {
    const ask = vi.fn(async () => [{ allergyId: 'alg-1', allergenAsTyped: 'Testpen', kind: 'ALLERGY' as const, certainty: 'CONFIRMED' as const, howSureAnswered: true, mostSevere: 'SEVERE' as const }]);
    const f = createFakeMedicines();
    await render(
      wrap(<ScheduleContainer mode="add" nav={{ leave: vi.fn(), openCourse: vi.fn(), viewCourse: vi.fn(), viewReaction: vi.fn() }} api={f.api} notices={new MedicineNoticeStore()} firstName="Asha" initialDraft={{ ...emptyDraft('2026-11-06'), name: 'Testpen 250 mg' }} allergyApi={{ matchAllergies: ask }} allergyDelayMs={0} />),
    );
    expect(await screen.findByTestId('med-reaction-notice')).toBeTruthy();
    const tree = JSON.stringify(screen.toJSON());
    const at = (id: string) => tree.indexOf(`"testID":"${id}"`);
    expect(at('med-reaction-notice')).toBeGreaterThan(at('med-name'));
    expect(at('med-reaction-notice')).toBeLessThan(at('med-strength-form'));
  });
});

describe('T01-17: the account deletion information page', () => {
  it('is listed under Legal & privacy, shows the shipped text and links to Delete account', async () => {
    const onDelete = vi.fn();
    await render(wrap(<LegalPrivacyView onBack={noop} onDeleteAccount={onDelete} />));
    await fireEvent.press(screen.getByTestId('legal-doc-account-deletion'));
    const texts = accountDeletionDocument().blocks.map((b) => (b.kind === 'list' ? '' : b.text));
    expect(texts.some((x) => x.includes('deactivated for 30 days'))).toBe(true);
    for (const text of texts) expect(screen.getByText(text)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('legal-delete-account'));
    expect(onDelete).toHaveBeenCalled();
  });
  it('has no Delete account link before sign-in', async () => {
    await render(wrap(<LegalPrivacyView onBack={noop} initialDocumentId="account-deletion" />));
    expect(screen.queryByTestId('legal-delete-account')).toBeNull();
  });
});
