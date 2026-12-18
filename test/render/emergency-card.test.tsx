// Plan v2 Phase 9 T13: EM-01 Screen A (the card) and Screen B (Edit Card). AT-EM-01, 07, 08, 11, 12, 13, 14, 19
// and 20 (and 15, 16, 17 as they show on the screen), plus: the card stays light, the screen stays on, every empty
// section shows the server's words, the checklist, Edit Card sends only what changed, and the offline copy.
// Synthetic data only ("Asha Test", "Testmed A", "Testnut"); no network.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Linking, StyleSheet } from 'react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { themes } from '../../design/tokens';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { createEmergencyCardStore, type EmergencyCardStore } from '../../services/emergency/emergency-card-store';
import { EditCardScreen, EmergencyCardScreen, dial } from '../../features/emergency/EmergencyCardScreen';
import { EmergencyCardView, type EmergencyCardViewProps } from '../../features/emergency/EmergencyCardView';
import { ProfileTabView } from '../../features/profile/ProfileTab';
import { EmergencyPill } from '../../features/profile/ProfileHeader';
import { EDIT_ICON } from '../../features/emergency/EditCardView';
import { EmergencyPreview, EMERGENCY_STATE_NAMES } from '../../features/dev-preview/EmergencyPreview';
import { applyPreviewFontScale } from '../../features/dev-preview/previewFontScale';
import {
  ASHA,
  CARD_NOW,
  NEW_PERSON,
  SPARSE_PERSON,
  buildCard,
  fakeAuth,
  fakeCardApi,
  fakeEditSources,
  fakeSnapshot,
  freshState,
  memoryStorage,
  type FakeCardApi,
  type FakePerson,
  type FakeState,
} from '../../features/dev-preview/emergencyFixtures';
import { ApiError } from '../../services/api/client';
import { __keepAwakeCount } from './support/expo-keep-awake-count';

const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
const press = async (s: string) => {
  await fireEvent.press(id(s));
};
const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });

afterEach(async () => {
  await cleanup();
  vi.restoreAllMocks();
  (globalThis as { __rnColorScheme?: string }).__rnColorScheme = undefined;
  (globalThis as { __rnWindow?: unknown }).__rnWindow = undefined;
});

interface Setup {
  person?: FakePerson;
  state?: Partial<FakeState>;
  fail?: boolean;
  offline?: boolean;
  savedCopy?: boolean;
  theme?: 'light' | 'dark';
}

function makeStore(setup: Setup = {}) {
  const auth = fakeAuth();
  const storage = memoryStorage();
  const snapshot = fakeSnapshot(auth, storage);
  const api = fakeCardApi({ state: freshState(setup.person ?? ASHA, setup.state), fail: setup.fail });
  const store = createEmergencyCardStore({ api, snapshot, auth, now: () => CARD_NOW });
  return { auth, storage, snapshot, api, store };
}

const shell = (node: React.ReactNode, { theme = 'light', offline = false }: { theme?: 'light' | 'dark'; offline?: boolean } = {}) => (
  <ThemeProvider scheme={theme}>
    <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>{node}</ConnectivityContext.Provider>
  </ThemeProvider>
);

async function mountCard(setup: Setup = {}) {
  const made = makeStore(setup);
  if (setup.savedCopy) await made.snapshot.write(buildCard(freshState(setup.person ?? ASHA, setup.state), CARD_NOW));
  const onClose = vi.fn();
  const onCall = vi.fn();
  const nav = { openSetup: vi.fn(), openContact: vi.fn(), openEdit: vi.fn(), openHealthDetails: vi.fn() };
  const view = await render(shell(<EmergencyCardScreen store={made.store} nav={nav} onClose={onClose} onCall={onCall} />, { theme: setup.theme, offline: setup.offline }));
  return { ...made, onClose, onCall, nav, view };
}

async function mountEdit(setup: Setup & { failLists?: boolean } = {}) {
  const made = makeStore(setup);
  await made.store.load();
  const nav = { openContact: vi.fn(), openHealthDetails: vi.fn() };
  const onBack = vi.fn();
  await render(shell(<EditCardScreen store={made.store} sources={fakeEditSources(setup.person ?? ASHA, { fail: setup.failLists })} nav={nav} onBack={onBack} />, { theme: setup.theme }));
  return { ...made, nav, onBack };
}

describe('Screen A · the card', () => {
  it('AT-EM-01: opens as a full page with the person, blood group, allergies, medicines, conditions, implants and contact, and ✕ closes it', async () => {
    const { onClose } = await mountCard();
    await screen.findByTestId('ecard-card');
    expect(id('ecard-name')).toHaveTextContent('Asha Test', { exact: false });
    expect(id('ecard-born')).toHaveTextContent('Born 12 Mar 1992 (34) · Female', { exact: false });
    expect(id('ecard-blood')).toHaveTextContent('Blood group B+', { exact: false });
    expect(id('ecard-allergy-a-pen')).toHaveProp('accessibilityLabel', 'Penicillin · Allergy · Doctor confirmed · rash, swelling · Severe');
    expect(id('ecard-medicine-c-a')).toHaveProp('accessibilityLabel', 'Testmed A · 500 mg · Every day · 8:00 AM · 8:00 PM');
    expect(id('ecard-implant-i-pace')).toHaveProp('accessibilityLabel', 'Pacemaker · Left chest · 2022 · Medtronic Azure');
    expect(id('ecard-contact')).toHaveTextContent('Ravi Test', { exact: false });
    await press('ecard-close');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('AT-EM-01: the screen stays on while the card is open, and is released when it closes', async () => {
    const before = __keepAwakeCount();
    await mountCard();
    await screen.findByTestId('ecard-card');
    expect(__keepAwakeCount()).toBe(before + 1);
    await cleanup();
    expect(__keepAwakeCount()).toBe(before);
  });

  it('never shows a serial number, a private condition, a hidden item or anything unconfirmed', async () => {
    await mountCard();
    await screen.findByTestId('ecard-card');
    expect(screen.queryByText(/SN-TEST/)).toBeNull();
    expect(screen.queryByText('Anxiety')).toBeNull(); // private
    expect(screen.queryByText('Testflutter')).toBeNull(); // Not sure, and the switch is off
  });

  it('AT-EM-15: a current when-needed medicine reads "Testmed E inhaler · As needed"', async () => {
    await mountCard();
    await screen.findByTestId('ecard-card');
    expect(id('ecard-medicine-c-e')).toHaveProp('accessibilityLabel', 'Testmed E inhaler · As needed');
  });

  it('AT-EM-16: a not-confirmed side effect reads "Ibuprofen · Side effect · Not confirmed"', async () => {
    await mountCard();
    await screen.findByTestId('ecard-card');
    expect(String(id('ecard-allergy-a-ibu').props.accessibilityLabel)).toContain('Ibuprofen · Side effect · Not confirmed');
  });

  it('AT-EM-17: a not-confirmed current condition is marked "Not confirmed"', async () => {
    await mountCard();
    await screen.findByTestId('ecard-card');
    expect(id('ecard-condition-k-migraine')).toHaveProp('accessibilityLabel', 'Migraine · Not confirmed');
    expect(id('ecard-condition-k-asthma')).toHaveProp('accessibilityLabel', 'Asthma');
  });

  it('leaves how sure out when it was never answered, instead of assuming', async () => {
    const person = { ...ASHA, allergies: [{ ...ASHA.allergies[0]!, howSure: null }] };
    await mountCard({ person });
    await screen.findByTestId('ecard-card');
    expect(id('ecard-allergy-a-pen')).toHaveProp('accessibilityLabel', 'Penicillin · Allergy · rash, swelling · Severe');
  });

  it('every empty section shows the server’s own words, never a blank', async () => {
    const { api } = makeStore({ person: SPARSE_PERSON });
    const card = buildCard(api.state);
    // The server's words win over any the app has.
    const words = { ...card, allergies: { ...card.allergies, emptyText: 'From the server: allergies' }, medicines: { ...card.medicines, emptyText: 'From the server: medicines' }, conditions: { ...card.conditions, emptyText: 'From the server: conditions' } };
    await render(shell(<EmergencyCardView {...viewProps(words)} />));
    expect(id('ecard-empty-allergies')).toHaveTextContent('From the server: allergies', { exact: false });
    expect(id('ecard-empty-medicines')).toHaveTextContent('From the server: medicines', { exact: false });
    expect(id('ecard-empty-conditions')).toHaveTextContent('From the server: conditions', { exact: false });
    expect(maybe('ecard-section-implants')).toBeNull(); // hidden when none
    expect(id('ecard-contact-empty')).toHaveTextContent('No emergency contact', { exact: false });
  });

  it('AT-EM-02: an unanswered allergy question reads "Allergies not recorded"; only "none known" reads "No known allergies"', async () => {
    await mountCard({ person: SPARSE_PERSON });
    await screen.findByTestId('ecard-card');
    expect(id('ecard-empty-allergies')).toHaveTextContent('Allergies not recorded', { exact: false });
    expect(id('ecard-empty-medicines')).toHaveTextContent('No current medicines recorded.', { exact: false });
    expect(id('ecard-empty-conditions')).toHaveTextContent('No current conditions recorded.', { exact: false });
    await cleanup();
    await mountCard({ person: { ...ASHA, allergyStatus: 'NONE_KNOWN', allergies: [] } });
    await screen.findByTestId('ecard-card');
    expect(id('ecard-empty-allergies')).toHaveTextContent('No known allergies', { exact: false });
  });

  it('AT-EM-13: Call opens the dialler with the number', async () => {
    const { onCall } = await mountCard();
    await screen.findByTestId('ecard-card');
    expect(id('ecard-call')).toHaveProp('accessibilityLabel', 'Call Ravi Test');
    await press('ecard-call');
    expect(onCall).toHaveBeenCalledWith('+919876501234');
    const open = vi.spyOn(Linking, 'openURL').mockResolvedValue(true);
    dial('+91 98765 01234');
    expect(open).toHaveBeenCalledWith('tel:+919876501234');
  });

  it('a contact with no number shows no Call button', async () => {
    await mountCard({ person: { ...ASHA, contact: { name: 'Ravi Test', relationship: 'Brother', phone: null } } });
    await screen.findByTestId('ecard-card');
    expect(maybe('ecard-call')).toBeNull();
    expect(id('ecard-contact')).toHaveTextContent('Ravi Test', { exact: false });
  });

  it('with no contact it says so and offers Add', async () => {
    const { nav } = await mountCard({ person: { ...ASHA, contact: null } });
    await screen.findByTestId('ecard-card');
    expect(id('ecard-contact-empty')).toHaveTextContent('No emergency contact', { exact: false });
    await press('ecard-contact-add');
    expect(nav.openContact).toHaveBeenCalled();
  });

  it('AT-EM-19: the footer says "Reviewed by you on 5 Dec 2026" and never "checked"', async () => {
    await mountCard();
    await screen.findByTestId('ecard-card');
    expect(id('ecard-reviewed')).toHaveTextContent('Reviewed by you on 5 Dec 2026', { exact: false });
    expect(id('ecard-info')).toHaveTextContent('Information added or confirmed by you in Ayoreni.', { exact: false });
    expect(screen.queryByText(/checked/i)).toBeNull();
  });

  it('a card that was never reviewed has no "Reviewed by you" line', async () => {
    await mountCard({ state: { reviewedAt: null, review: { reviewedAt: null, needsReview: false, reason: null } } });
    await screen.findByTestId('ecard-card');
    expect(maybe('ecard-reviewed')).toBeNull();
  });
});

describe('Review and the first-time checklist', () => {
  it('AT-EM-07: not reviewed for 6 months shows "Review your card"; It’s Correct records today and the line goes', async () => {
    const { api } = await mountCard({ state: { reviewedAt: '2026-05-20T04:00:00.000Z', review: { reviewedAt: '2026-05-20T04:00:00.000Z', needsReview: true, reason: 'OVER_6_MONTHS' } } });
    await screen.findByTestId('ecard-review');
    expect(id('ecard-review')).toHaveTextContent('Review your card', { exact: false });
    expect(id('ecard-review')).toHaveTextContent('You last reviewed it more than 6 months ago.', { exact: false });
    expect(id('ecard-reviewed')).toHaveTextContent('Reviewed by you on 20 May 2026', { exact: false });
    await press('ecard-review-correct');
    await waitFor(() => expect(maybe('ecard-review')).toBeNull());
    expect(api.calls.markReviewed).toBe(1);
    expect(id('ecard-reviewed')).toHaveTextContent('Reviewed by you on 11 Dec 2026', { exact: false });
  });

  it('a change after the review says so, and Edit Card on the line opens Edit Card; the card is still shown', async () => {
    const { nav } = await mountCard({ state: { review: { reviewedAt: '2026-12-05T04:00:00.000Z', needsReview: true, reason: 'CHANGED' } } });
    await screen.findByTestId('ecard-review');
    expect(id('ecard-review')).toHaveTextContent('Something on your card changed since you last reviewed it.', { exact: false });
    expect(id('ecard-name')).toHaveTextContent('Asha Test', { exact: false });
    await press('ecard-review-edit');
    expect(nav.openEdit).toHaveBeenCalled();
  });

  it('a failed It’s Correct says so and can be tried again', async () => {
    const made = makeStore({ state: { review: { reviewedAt: null, needsReview: true, reason: 'CHANGED' } } });
    await made.store.load();
    vi.spyOn(made.api, 'markReviewed').mockRejectedValueOnce(new Error('network'));
    await render(shell(<EmergencyCardScreen store={made.store} nav={{ openSetup: vi.fn(), openContact: vi.fn(), openEdit: vi.fn(), openHealthDetails: vi.fn() }} onClose={vi.fn()} />));
    await screen.findByTestId('ecard-review');
    await press('ecard-review-correct');
    await screen.findByTestId('ecard-review-failed');
    await press('ecard-review-correct');
    await waitFor(() => expect(maybe('ecard-review')).toBeNull());
  });

  it('the first-time checklist shows a tick or Add for each of the four, and Add goes where it lives', async () => {
    const { nav } = await mountCard({ person: NEW_PERSON, state: { reviewedAt: null, review: { reviewedAt: null, needsReview: true, reason: 'NEVER_REVIEWED' } } });
    await screen.findByTestId('ecard-checklist');
    expect(id('ecard-checklist')).toHaveTextContent('Add your health details so they’re ready in an emergency.', { exact: false });
    expect(maybe('ecard-check-MEDICINES-done')).not.toBeNull(); // a current medicine exists
    expect(maybe('ecard-check-BLOOD_GROUP-done')).toBeNull();
    for (const key of ['BLOOD_GROUP', 'ALLERGIES', 'EMERGENCY_CONTACT'] as const) {
      await press(`ecard-check-${key}-add`);
      expect(nav.openSetup).toHaveBeenLastCalledWith(key);
    }
    // The checklist comes first while it is needed: the review line waits (EM-01 §4).
    expect(maybe('ecard-review')).toBeNull();
    // The card still shows what exists.
    expect(id('ecard-medicine-c-a')).toBeTruthy();
  });

  it('the checklist is gone once all four are done', async () => {
    await mountCard();
    await screen.findByTestId('ecard-card');
    expect(maybe('ecard-checklist')).toBeNull();
  });
});

describe('Always light, and the largest text', () => {
  it('AT-EM-12: in dark mode the card stays light', async () => {
    (globalThis as { __rnColorScheme?: string }).__rnColorScheme = 'dark';
    await mountCard({ theme: 'dark' });
    await screen.findByTestId('ecard-card');
    const light = themes.light.color;
    // A plain white page (EM-01 board), with no dark card on it.
    expect(flat(id('ecard'))['backgroundColor']).toBe(light.bg.surface);
    expect(flat(id('ecard-card'))['backgroundColor']).toBeUndefined();
    expect(flat(id('ecard-name'))['color']).toBe(light.text.primary);
    expect(flat(id('ecard-name'))['color']).not.toBe(themes.dark.color.text.primary);
  });

  it('AT-EM-14: at the largest text every section is there, in card order, with headings a screen reader finds', async () => {
    applyPreviewFontScale(2);
    (globalThis as { __rnWindow?: unknown }).__rnWindow = { fontScale: 2 };
    await mountCard();
    await screen.findByTestId('ecard-card');
    const order = ['ecard-header', 'ecard-section-allergies', 'ecard-section-medicines', 'ecard-section-conditions', 'ecard-section-implants', 'ecard-section-contact', 'ecard-footer'];
    const ids: string[] = [];
    const walk = (node: { children?: unknown[]; props?: { testID?: string } }) => {
      if (node.props?.testID && order.includes(node.props.testID)) ids.push(node.props.testID);
      (node.children ?? []).forEach((c) => typeof c === 'object' && c !== null && walk(c as never));
    };
    walk(screen.getByTestId('ecard-card') as never);
    expect(ids).toEqual(order);
    for (const s of ['allergies', 'medicines', 'conditions', 'implants', 'contact']) {
      const heading = within(id(`ecard-section-${s}`)).getAllByRole('header')[0]!;
      expect(heading).toBeTruthy();
    }
    // Large, not capped at the usual 1.6: the card is for reading at a glance.
    expect(id('ecard-name')).toHaveProp('maxFontSizeMultiplier', 2);
    // Nothing is cut to one line.
    expect(id('ecard-medicine-c-a').props.numberOfLines).toBeUndefined();
    applyPreviewFontScale(1);
  });
});

describe('Offline: the phone’s copy (D18)', () => {
  it('AT-EM-11: with no signal the card opens from the phone’s copy and says when it was updated', async () => {
    const { api } = await mountCard({ offline: true, fail: true, savedCopy: true });
    await screen.findByTestId('ecard-card');
    expect(id('ecard-phone-note')).toHaveTextContent('Updated on this phone 11 Dec, 11:20 AM', { exact: false });
    expect(id('ecard-name')).toHaveTextContent('Asha Test', { exact: false });
    expect(id('ecard-call')).toBeTruthy(); // the dialler needs no data
    // Offline no request is made, and nothing that needs the server is offered.
    expect(api.calls.get).toBe(0);
    expect(maybe('ecard-edit')).toBeNull();
    expect(maybe('ecard-review')).toBeNull();
  });

  it('a server that cannot be reached falls back to the copy too', async () => {
    const { api } = await mountCard({ fail: true, savedCopy: true });
    await screen.findByTestId('ecard-phone-note');
    expect(api.calls.get).toBe(1);
    expect(id('ecard-blood')).toHaveTextContent('Blood group B+', { exact: false });
  });

  it('a card opened while online is the live card, with no phone note, and Edit Card', async () => {
    await mountCard();
    await screen.findByTestId('ecard-card');
    expect(maybe('ecard-phone-note')).toBeNull();
    expect(id('ecard-edit')).toBeTruthy();
  });

  it('with no copy and no signal it says so plainly, with Retry and a way out', async () => {
    const { onClose } = await mountCard({ offline: true, fail: true });
    await screen.findByTestId('ecard-load-failed');
    expect(id('ecard-offline-none')).toHaveTextContent('isn’t saved on this phone yet', { exact: false });
    expect(id('ecard-retry')).toBeTruthy();
    await press('ecard-unavailable-close');
    expect(onClose).toHaveBeenCalled();
  });

  it('the copy of the card is what the server last sent: Edit Card choices are in it', async () => {
    const made = makeStore();
    await made.store.load();
    await made.store.saveSettings({ hiddenCourseIds: ['c-h'] });
    const copy = await made.snapshot.read();
    expect(copy?.card.medicines.items.map((m) => m.id)).toEqual(['c-a', 'c-e']);
  });
});

describe('Screen B · Edit Card', () => {
  it('AT-EM-20: each row’s icon matches its type', async () => {
    await mountEdit();
    await screen.findByTestId('ecard-edit-row-medicine-c-a');
    expect(id('ecard-edit-icon-gender')).toHaveProp('name', EDIT_ICON.gender);
    expect(id('ecard-edit-icon-allergies')).toHaveProp('name', EDIT_ICON.allergies);
    expect(id('ecard-edit-icon-medicine-c-a')).toHaveProp('name', 'medical-outline');
    expect(id('ecard-edit-icon-condition-k-asthma')).toHaveProp('name', 'clipboard-outline');
    expect(id('ecard-edit-icon-implant-i-pace')).toHaveProp('name', 'hardware-chip-outline');
    expect(id('ecard-edit-icon-gender')).toHaveProp('name', 'person-outline');
    expect(id('ecard-edit-icon-allergies')).toHaveProp('name', 'shield-half-outline');
  });

  it('lists each current medicine, condition and implant with a switch, built from the lists the app has', async () => {
    await mountEdit();
    await screen.findByTestId('ecard-edit-row-medicine-c-a');
    expect(id('ecard-edit-sub-medicine-c-a')).toHaveTextContent('500 mg · Every day · 8:00 AM · 8:00 PM', { exact: false });
    expect(id('ecard-edit-sub-medicine-c-e')).toHaveTextContent('As needed', { exact: false });
    expect(id('ecard-edit-row-medicine-c-a')).toHaveProp('accessibilityState', expect.objectContaining({ checked: true }));
    expect(id('ecard-edit-sub-condition-k-migraine')).toHaveTextContent('Not confirmed', { exact: false });
    expect(id('ecard-edit-sub-implant-i-pace')).toHaveTextContent('Left chest · 2022', { exact: false });
    // Allergies always show: a line, no switch.
    expect(id('ecard-edit-allergies')).toHaveTextContent('Allergies always show, for your safety.', { exact: false });
    expect(maybe('ecard-edit-row-allergies')).toBeNull();
  });

  it('AT-EM-03: a private condition is greyed "Private — not on card" and cannot be switched on', async () => {
    const { api } = await mountEdit();
    await screen.findByTestId('ecard-edit-row-condition-k-anxiety');
    expect(id('ecard-edit-sub-condition-k-anxiety')).toHaveTextContent('Private — not on card', { exact: false });
    expect(id('ecard-edit-row-condition-k-anxiety')).toHaveProp('accessibilityState', expect.objectContaining({ checked: false, disabled: true }));
    await press('ecard-edit-row-condition-k-anxiety');
    expect(api.calls.saveSettings).toEqual([]);
  });

  it('AT-EM-04: Not sure conditions are listed only while "Also show conditions marked Not sure" is on', async () => {
    const { api } = await mountEdit();
    await screen.findByTestId('ecard-edit-row-not-sure');
    expect(maybe('ecard-edit-row-condition-k-notsure')).toBeNull();
    await press('ecard-edit-row-not-sure');
    await screen.findByTestId('ecard-edit-row-condition-k-notsure');
    expect(api.calls.saveSettings).toEqual([{ includeNotSureConditions: true }]);
    expect(id('ecard-edit-sub-condition-k-notsure')).toHaveTextContent('Not sure', { exact: false });
  });

  it('PUT sends only the key that changed: the gender switch sends showGender and nothing else', async () => {
    const { api, store } = await mountEdit();
    await screen.findByTestId('ecard-edit-row-gender');
    await press('ecard-edit-row-gender');
    await waitFor(() => expect(store.get().card?.person.gender).toBeNull());
    expect(api.calls.saveSettings).toEqual([{ showGender: false }]);
  });

  it('AT-EM-08: turning a medicine off asks first; Cancel keeps it, Hide removes it from the card and the phone’s copy', async () => {
    const { api, store, snapshot } = await mountEdit();
    await screen.findByTestId('ecard-edit-row-medicine-c-h');
    await press('ecard-edit-row-medicine-c-h');
    expect(id('ecard-hide-dialog')).toBeTruthy();
    expect(screen.getByText('Emergency staff won’t see this medicine. Hide it?')).toBeTruthy();
    // Cancel: nothing sent.
    await fireEvent.press(screen.getByText(t('ecard.edit.hideCancel')));
    expect(api.calls.saveSettings).toEqual([]);
    // Hide: only the medicines list is sent, the whole list.
    await press('ecard-edit-row-medicine-c-h');
    await fireEvent.press(screen.getByText(t('ecard.edit.hide')));
    await waitFor(() => expect(api.calls.saveSettings).toEqual([{ hiddenCourseIds: ['c-h'] }]));
    await waitFor(() => expect(store.get().card?.medicines.items.map((m) => m.id)).toEqual(['c-a', 'c-e']));
    expect((await snapshot.read())?.card.medicines.items.map((m) => m.id)).toEqual(['c-a', 'c-e']);
    // Showing it again needs no question.
    await press('ecard-edit-row-medicine-c-h');
    await waitFor(() => expect(api.calls.saveSettings).toEqual([{ hiddenCourseIds: ['c-h'] }, { hiddenCourseIds: [] }]));
  });

  it('a condition and an implant switch send their own key only', async () => {
    const { api } = await mountEdit();
    await screen.findByTestId('ecard-edit-row-condition-k-t2d');
    await press('ecard-edit-row-condition-k-t2d');
    await waitFor(() => expect(api.calls.saveSettings).toHaveLength(1));
    await press('ecard-edit-row-implant-i-knee');
    await waitFor(() => expect(api.calls.saveSettings).toHaveLength(2));
    expect(api.calls.saveSettings).toEqual([{ hiddenConditionIds: ['k-t2d'] }, { hiddenImplantIds: ['i-knee'] }]);
  });

  it('a refused choice says so and changes nothing on screen', async () => {
    const { api, store } = await mountEdit();
    await screen.findByTestId('ecard-edit-row-gender');
    vi.spyOn(api, 'saveSettings').mockRejectedValueOnce(new Error('network'));
    await press('ecard-edit-row-gender');
    await screen.findByTestId('ecard-edit-save-failed');
    expect(store.get().card?.settings.showGender).toBe(true);
    expect(id('ecard-edit-row-gender')).toHaveProp('accessibilityState', expect.objectContaining({ checked: true }));
  });

  it('It’s Correct records "Reviewed by you today"', async () => {
    const { api } = await mountEdit({ state: { review: { reviewedAt: '2026-05-20T04:00:00.000Z', needsReview: true, reason: 'OVER_6_MONTHS' } } });
    await screen.findByTestId('ecard-edit-correct');
    await press('ecard-edit-correct');
    await screen.findByTestId('ecard-edit-reviewed');
    expect(id('ecard-edit-reviewed')).toHaveTextContent('Reviewed by you today', { exact: false });
    expect(api.calls.markReviewed).toBe(1);
  });

  it('a list that cannot load says so with Retry, and the rest still works', async () => {
    await mountEdit({ failLists: true });
    await screen.findByTestId('ecard-edit-medicines-empty-failed');
    expect(id('ecard-edit-row-gender')).toBeTruthy();
  });

  it('links to where blood group, the contact and implants live', async () => {
    const { nav } = await mountEdit();
    await screen.findByTestId('ecard-edit-link-blood');
    await press('ecard-edit-link-blood');
    await press('ecard-edit-link-contact');
    await press('ecard-edit-health-details');
    expect(nav.openHealthDetails).toHaveBeenCalledTimes(2);
    expect(nav.openContact).toHaveBeenCalledTimes(1);
  });
});

describe('every preview state renders, light and dark', () => {
  for (const theme of ['light', 'dark'] as const) {
    for (const state of EMERGENCY_STATE_NAMES) {
      it(`${state} (${theme})`, async () => {
        await render(<EmergencyPreview state={state} theme={theme} />);
        await settle();
        // Something real is on screen: the card, Edit Card, the plain "not available" page, or (Phase 9 T14)
        // Medical ID, Share Card, the shared image or the emergency contact screen with Pick from contacts.
        const any = ['ecard', 'ecard-edit-screen', 'ecard-unavailable', 'medid', 'share-sheet', 'share-image', 'emergency-contact'].some((s) => maybe(s) !== null);
        expect(any).toBe(true);
        if (state.startsWith('card-') && maybe('ecard')) expect(flat(id('ecard'))['backgroundColor']).toBe(themes.light.color.bg.surface);
      });
    }
  }
});

function viewProps(card: ReturnType<typeof buildCard>, over: Partial<EmergencyCardViewProps> = {}): EmergencyCardViewProps {
  return { card, fromPhone: false, receivedAt: null, onClose: vi.fn(), onCall: vi.fn(), onEdit: vi.fn(), onReviewed: vi.fn(), reviewing: false, reviewFailed: false, onSetup: vi.fn(), onAddContact: vi.fn(), ...over };
}

describe('The small ✚ Emergency pill at the top right of the Profile title row (B-PR01-02)', () => {
  it('AT-EM-01: tapping it opens the card', async () => {
    const open = vi.fn();
    await render(
      <ThemeProvider scheme="light">
        <EmergencyPill onPress={open} />
      </ThemeProvider>,
    );
    expect(id('profile-emergency')).toHaveProp('accessibilityLabel', 'Open your emergency card');
    expect(id('profile-emergency')).toHaveTextContent('Emergency');
    await press('profile-emergency');
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('is no longer drawn inside the header card', async () => {
    await render(
      <ThemeProvider scheme="light">
        <ProfileTabView initials="AT" name="Asha Test" line="34 years · Female" profile={null} contact={null} failed={false} onRetry={vi.fn()} onOpenHealth={vi.fn()} onOpenAllergies={vi.fn()} onOpenContact={vi.fn()} onEdit={vi.fn()} />
      </ThemeProvider>,
    );
    expect(maybe('profile-emergency')).toBeNull();
    expect(id('profile-edit')).toBeTruthy();
  });
});

describe('Edit Card: changed on another device (D15, AT-ED-10)', () => {
  it.each(['light', 'dark'] as const)('a stale card choice shows the banner and keeps the screen as it was (%s)', async (theme) => {
    const { api, store } = await mountEdit({ theme });
    await screen.findByTestId('ecard-edit-row-gender');
    vi.spyOn(api, 'saveSettings').mockRejectedValueOnce(new ApiError(409, 'CHANGED_ELSEWHERE', 'changed'));
    await press('ecard-edit-row-gender');
    await screen.findByTestId('ecard-changed');
    expect(store.get().card?.settings.showGender).toBe(true);
    expect(maybe('ecard-edit-save-failed')).toBeNull();
    await press('ecard-refresh');
    await waitFor(() => expect(maybe('ecard-changed')).toBeNull());
  });
});
