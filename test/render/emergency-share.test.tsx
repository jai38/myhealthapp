// Plan v2 Phase 9 T14: EM-01 Screen C (Medical ID), Share Card and Pick from contacts, as screens.
// AT-EM-09 (iPhone guide, Copy per field, toast), AT-EM-10 (Share as an image), AT-EM-18 (contact left off),
// AT-EM-21 (Android guide), in light and dark; the Copy text never holds a hidden, private or switched-off item;
// the picker reads one contact. Synthetic data only ("Asha Test", "Testmed"); no network, no phone.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { createEmergencyCardStore } from '../../services/emergency/emergency-card-store';
import type { ShareDeps } from '../../services/emergency/share-card';
import { createEmergencyContactStore, type EmergencyContactApi } from '../../services/profile/emergency-contact-service';
import { EmergencyCardScreen } from '../../features/emergency/EmergencyCardScreen';
import { MedicalIdScreen } from '../../features/emergency/MedicalId';
import { EmergencyContactScreen } from '../../features/profile/EmergencyContact';
import { EmergencyPreview, EMERGENCY_STATE_NAMES } from '../../features/dev-preview/EmergencyPreview';
import { ASHA, CARD_NOW, buildCard, fakeAuth, fakeCardApi, fakeSnapshot, freshState, type FakeState } from '../../features/dev-preview/emergencyFixtures';

const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
// The shared image is drawn off screen and hidden from screen readers, so it is looked up as hidden.
const HIDDEN = { includeHiddenElements: true } as const;
const img = (s: string) => screen.getByTestId(s, HIDDEN);
const maybeImg = (s: string) => screen.queryByTestId(s, HIDDEN);
const press = async (s: string) => {
  await fireEvent.press(id(s));
};
const THEMES = ['light', 'dark'] as const;

afterEach(async () => {
  await cleanup();
  vi.restoreAllMocks();
});

function makeStore(state: Partial<FakeState> = {}) {
  const auth = fakeAuth();
  const api = fakeCardApi({ state: freshState(ASHA, state), now: () => CARD_NOW });
  return createEmergencyCardStore({ api, snapshot: fakeSnapshot(auth), auth, now: () => CARD_NOW });
}
const shell = (node: React.ReactNode, theme: 'light' | 'dark' = 'light') => (
  <ThemeProvider scheme={theme}>
    <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>{node}</ConnectivityContext.Provider>
  </ThemeProvider>
);

// ---- Screen C ---------------------------------------------------------------------------------------------------

async function mountMedId(opts: { platform?: 'ios' | 'android'; theme?: 'light' | 'dark'; state?: Partial<FakeState>; clipboard?: (t: string) => Promise<unknown> } = {}) {
  const store = makeStore(opts.state);
  const writes: string[] = [];
  const writeClipboard = opts.clipboard ?? (async (text: string) => void writes.push(text));
  const openSettings = vi.fn(async () => {});
  const onBack = vi.fn();
  await render(shell(<MedicalIdScreen store={store} initialPlatform={opts.platform ?? 'ios'} writeClipboard={writeClipboard} openSettings={openSettings} onBack={onBack} />, opts.theme));
  await screen.findByTestId('medid-field-allergies');
  return { writes, openSettings, onBack };
}

describe.each(THEMES)('Screen C · Medical ID (%s)', (theme) => {
  it('AT-EM-09: the iPhone guide has the steps, the warning and a Copy per Medical ID field; Copy writes that field and shows the toast', async () => {
    const { writes } = await mountMedId({ theme });
    expect(id('medid-steps-ios')).toHaveTextContent('Health app → your picture → Medical ID → Edit → turn on Show When Locked', { exact: false });
    expect(id('medid-note')).toHaveTextContent('Medical ID can be seen by anyone who picks up your phone, even when it’s locked.', { exact: false });
    for (const [key, label] of [['conditions', 'Medical Conditions'], ['allergies', 'Allergies & Reactions'], ['medications', 'Medications'], ['bloodType', 'Blood Type'], ['notes', 'Medical Notes']] as const) {
      expect(within(id(`medid-field-${key}`)).getByText(label)).toBeTruthy();
      expect(id(`medid-copy-${key}`)).toBeTruthy();
    }
    expect(id('medid-open')).toHaveProp('accessibilityLabel', 'Open Health App');
    expect(maybe('medid-toast')).toBeNull();
    await press('medid-copy-allergies');
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toBe('Penicillin · Allergy · Doctor confirmed · rash, swelling · Severe\nIbuprofen · Side effect · Not confirmed · stomach upset');
    expect(await screen.findByTestId('medid-toast')).toBeTruthy();
    expect(id('medid-toast-message')).toHaveTextContent('Copied. Paste it into Medical ID.', { exact: false });
    // The warning that it now sits on the clipboard is in the toast, and always on the page.
    expect(id('medid-toast-message')).toHaveTextContent('clipboard', { exact: false });
    expect(id('medid-clipboard-warning')).toHaveTextContent('clipboard', { exact: false });
  });

  it('AT-EM-21: the Android guide has "Settings → Safety & emergency → Medical information", the note and a Copy per field', async () => {
    const { writes, openSettings } = await mountMedId({ platform: 'android', theme });
    expect(id('medid-steps-android')).toHaveTextContent('Settings → Safety & emergency → Medical information', { exact: false });
    expect(id('medid-steps-android')).toHaveTextContent('Steps differ by phone.', { exact: false });
    for (const [key, label] of [['conditions', 'Medical conditions'], ['allergies', 'Allergies'], ['medications', 'Medications'], ['bloodType', 'Blood type'], ['notes', 'Medical notes']] as const) {
      expect(within(id(`medid-field-${key}`)).getByText(label)).toBeTruthy();
    }
    expect(id('medid-open')).toHaveProp('accessibilityLabel', 'Open Settings');
    await press('medid-copy-bloodType');
    await waitFor(() => expect(writes).toEqual(['B+']));
    await press('medid-open');
    expect(openSettings).toHaveBeenCalledWith('android');
  });
});

describe('Screen C · what Copy writes', () => {
  it('switching between the two phones swaps the guide and the field names', async () => {
    await mountMedId();
    await press('medid-platform-android');
    expect(maybe('medid-steps-android')).toBeTruthy();
    expect(maybe('medid-steps-ios')).toBeNull();
    expect(within(id('medid-field-allergies')).getByText('Allergies')).toBeTruthy();
  });

  it('REGRESSION (D15): no field shows or copies a hidden medicine, a private condition, a switched-off Not sure condition or a hidden implant', async () => {
    const { writes } = await mountMedId({ state: { settings: { showGender: true, includeNotSureConditions: false, hiddenCourseIds: ['c-h'], hiddenConditionIds: [], hiddenImplantIds: ['i-knee'] } } });
    for (const key of ['conditions', 'allergies', 'medications', 'bloodType', 'notes']) await press(`medid-copy-${key}`);
    await waitFor(() => expect(writes).toHaveLength(5));
    const all = writes.join('\n');
    for (const gone of [/Testmed H/, /Anxiety/, /Testflutter/, /Knee replacement/, /SN-TEST/]) {
      expect(all).not.toMatch(gone);
      expect(screen.queryByText(gone)).toBeNull();
    }
    expect(all).toContain('Testmed A');
  });

  it('a Not sure condition is copied only while its switch is on', async () => {
    const { writes } = await mountMedId({ state: { settings: { showGender: true, includeNotSureConditions: true, hiddenCourseIds: [], hiddenConditionIds: [], hiddenImplantIds: [] } } });
    await press('medid-copy-conditions');
    await waitFor(() => expect(writes[0]).toContain('Testflutter · Not sure'));
  });

  it('a field with nothing to copy says so and has Copy off; the clipboard is never written by merely opening the screen', async () => {
    const { writes } = await mountMedId({ state: { person: { ...ASHA, bloodGroup: null } } });
    expect(writes).toEqual([]);
    expect(id('medid-text-bloodType')).toHaveTextContent('Nothing on your card to copy here.', { exact: false });
    expect(id('medid-copy-bloodType')).toHaveProp('accessibilityState', expect.objectContaining({ disabled: true }));
  });

  it('a clipboard that will not write shows an error and no toast', async () => {
    await mountMedId({ clipboard: async () => { throw new Error('no'); } });
    await press('medid-copy-medications');
    expect(await screen.findByTestId('medid-copy-failed')).toBeTruthy();
    expect(maybe('medid-toast')).toBeNull();
  });
});

// ---- Share Card -------------------------------------------------------------------------------------------------

function fakeDeps(spy: { calls: string[]; seen: Record<string, boolean>; failShare?: boolean; failWith?: Error; unavailable?: boolean; html?: string[] }): ShareDeps {
  return {
    canShare: async () => !spy.unavailable,
    captureImage: async () => {
      // What is drawn at the moment of capture is what is shared.
      spy.seen.contact = !!screen.queryByTestId('share-image-contact', HIDDEN);
      spy.seen.image = !!screen.queryByTestId('share-image', HIDDEN);
      spy.calls.push('capture');
      return 'file:///cache/card.png';
    },
    makePdf: async (html) => {
      spy.html?.push(html);
      spy.calls.push('pdf');
      return 'file:///cache/card.pdf';
    },
    share: async (_uri, kind) => {
      if (spy.failWith) throw spy.failWith;
      if (spy.failShare) throw new Error('closed');
      spy.calls.push(`share:${kind}`);
    },
    remove: async (uri) => void spy.calls.push(`remove:${uri.split('/').pop()}`),
  };
}

async function mountCardWithShare(over: { theme?: 'light' | 'dark'; state?: Partial<FakeState>; spy?: Partial<Parameters<typeof fakeDeps>[0]> } = {}) {
  const spy = { calls: [] as string[], seen: {} as Record<string, boolean>, html: [] as string[], ...over.spy };
  const store = makeStore(over.state);
  const nav = { openSetup: vi.fn(), openContact: vi.fn(), openEdit: vi.fn(), openHealthDetails: vi.fn(), openMedicalId: vi.fn() };
  await render(shell(<EmergencyCardScreen store={store} nav={nav} onClose={() => {}} shareProps={{ makeDeps: () => fakeDeps(spy), now: () => CARD_NOW, timeZone: 'Asia/Kolkata' }} />, over.theme));
  await screen.findByTestId('ecard-card');
  return { spy, nav };
}

describe('the card’s buttons', () => {
  it('has Share Card with the keep-a-copy line, and Add to Phone’s Medical ID opens Screen C', async () => {
    const { nav } = await mountCardWithShare();
    expect(id('ecard-share')).toBeTruthy();
    expect(id('ecard-keep-copy')).toHaveTextContent('To keep a copy, use Share Card → Save Image.', { exact: false });
    await press('ecard-medical-id');
    expect(nav.openMedicalId).toHaveBeenCalled();
  });
});

describe.each(THEMES)('Share Card (%s)', (theme) => {
  it('AT-EM-10: asks image or PDF, then the confirm with both ticks on; Share makes the image on the phone, shares it and deletes the file', async () => {
    const { spy } = await mountCardWithShare({ theme });
    await press('ecard-share');
    expect(await screen.findByTestId('share-sheet')).toBeTruthy();
    expect(id('share-how-image')).toHaveProp('accessibilityLabel', 'As an image');
    expect(id('share-how-pdf')).toHaveProp('accessibilityLabel', 'As a PDF');
    await press('share-how-image');
    // D02: both start off. The preview says so, and the image holds neither.
    expect(id('share-tick-contact')).toHaveProp('accessibilityState', expect.objectContaining({ checked: false }));
    expect(id('share-tick-dob')).toHaveProp('accessibilityState', expect.objectContaining({ checked: false }));
    expect(id('share-preview-contact')).toHaveTextContent('Emergency contact: not included');
    expect(id('share-preview-dob')).toHaveTextContent('Date of birth: not included');
    expect(maybeImg('share-image-born')).toBeNull();
    expect(maybeImg('share-image-contact')).toBeNull();
    await press('share-tick-contact');
    await press('share-tick-dob');
    expect(id('share-confirm-text')).toHaveTextContent('This image shows your health details. Anyone you send it to can keep and forward it. It includes your emergency contact’s number.', { exact: false });
    expect(id('share-preview-contact')).toHaveTextContent('Ravi Test', { exact: false });
    expect(id('share-preview-dob')).toHaveTextContent('Born 12 Mar 1992', { exact: false });
    expect(img('share-image-contact')).toBeTruthy();
    // The image: logo area, title, source line and date, drawn light whatever the theme.
    expect(img('share-image-title')).toHaveTextContent('Emergency card', { exact: false });
    expect(img('share-image-footer')).toHaveTextContent('Information added or confirmed by Asha Test. Made on 11 Dec 2026 with Ayoreni.', { exact: false });
    expect(img('share-image-born')).toHaveTextContent('Born 12 Mar 1992 (34)', { exact: false });
    await press('share-go');
    await waitFor(() => expect(spy.calls).toEqual(['capture', 'share:image', 'remove:card.png']));
    await waitFor(() => expect(maybe('share-sheet')).toBeNull());
  });

  it('AT-EM-18: with Include emergency contact off the contact is not in the image or the words', async () => {
    const { spy } = await mountCardWithShare({ theme });
    await press('ecard-share');
    await press('share-how-image');
    await press('share-tick-contact');
    await press('share-tick-contact');
    expect(id('share-tick-contact')).toHaveProp('accessibilityState', expect.objectContaining({ checked: false }));
    expect(id('share-confirm-text')).toHaveTextContent('This image shows your health details. Anyone you send it to can keep and forward it.', { exact: false });
    expect(String(id('share-confirm-text').props.children)).not.toMatch(/emergency contact/);
    expect(maybeImg('share-image-contact')).toBeNull();
    expect(within(img('share-image')).queryByText(/Ravi Test|9876501234/, HIDDEN)).toBeNull();
    await press('share-go');
    await waitFor(() => expect(spy.calls).toContain('share:image'));
    expect(spy.seen.contact).toBe(false);
    expect(spy.seen.image).toBe(true);
  });

  it('Include date of birth off leaves the date of birth out of the image', async () => {
    await mountCardWithShare({ theme });
    await press('ecard-share');
    await press('share-how-image');
    await press('share-tick-dob');
    expect(img('share-image-born')).toBeTruthy();
    await press('share-tick-dob');
    expect(maybeImg('share-image-born')).toBeNull();
    expect(within(img('share-image')).queryByText(/1992|Born/, HIDDEN)).toBeNull();
  });

  it('the image holds no hidden, private or switched-off item', async () => {
    await mountCardWithShare({ theme, state: { settings: { showGender: true, includeNotSureConditions: false, hiddenCourseIds: ['c-h'], hiddenConditionIds: [], hiddenImplantIds: ['i-knee'] } } });
    await press('ecard-share');
    await press('share-how-image');
    const image = img('share-image');
    for (const gone of [/Testmed H/, /Anxiety/, /Testflutter/, /Knee replacement/, /SN-TEST/]) expect(within(image).queryByText(gone, HIDDEN)).toBeNull();
    expect(within(image).getByText('Penicillin', HIDDEN)).toBeTruthy();
  });

  it('As a PDF makes a page from the card, shares it and deletes it', async () => {
    const { spy } = await mountCardWithShare({ theme });
    await press('ecard-share');
    await press('share-how-pdf');
    expect(id('share-confirm-text')).toHaveTextContent('This PDF shows your health details.', { exact: false });
    await press('share-tick-contact');
    await press('share-go');
    await waitFor(() => expect(spy.calls).toEqual(['pdf', 'share:pdf', 'remove:card.pdf']));
    expect(spy.html[0]).toContain('Penicillin');
    expect(spy.html[0]).toContain('Ravi Test');
    expect(spy.html[0]).not.toMatch(/Anxiety|Testflutter|SN-TEST/);
  });

  it('a share that fails says so, keeps the sheet and still deletes the file', async () => {
    const { spy } = await mountCardWithShare({ theme, spy: { failShare: true } });
    await press('ecard-share');
    await press('share-how-image');
    await press('share-go');
    expect(await screen.findByTestId('share-failed')).toBeTruthy();
    expect(spy.calls).toContain('remove:card.png');
  });

  it('a full phone says so in plain words and still deletes the file', async () => {
    const err = Object.assign(new Error('write failed'), { code: 'ENOSPC' });
    const { spy } = await mountCardWithShare({ theme, spy: { failWith: err } });
    await press('ecard-share');
    await press('share-how-image');
    await press('share-go');
    expect(await screen.findByTestId('share-storage-full')).toBeTruthy();
    expect(spy.calls).toContain('remove:card.png');
  });

  it('a phone that cannot share says so and makes no file', async () => {
    const { spy } = await mountCardWithShare({ theme, spy: { unavailable: true } });
    await press('ecard-share');
    await press('share-how-image');
    await press('share-go');
    expect(await screen.findByTestId('share-unavailable')).toBeTruthy();
    expect(spy.calls).toEqual([]);
  });

  it('Cancel closes it without making anything', async () => {
    const { spy } = await mountCardWithShare({ theme });
    await press('ecard-share');
    await press('share-how-image');
    await press('share-cancel');
    await waitFor(() => expect(maybe('share-sheet')).toBeNull());
    expect(spy.calls).toEqual([]);
  });
});

// ---- Pick from contacts -----------------------------------------------------------------------------------------

function contactStore() {
  const api = { get: vi.fn(async () => null), save: vi.fn(async (i: Record<string, string | null>) => ({ name: i.name ?? null, relationship: i.relationship ?? null, phone: i.phone ?? null })), remove: vi.fn(async () => {}) };
  return { api, store: createEmergencyContactStore(api as unknown as EmergencyContactApi) };
}
async function openPicker(picker: () => Promise<{ name: string | null; phone: string | null } | null>, theme: 'light' | 'dark' = 'light') {
  const fake = contactStore();
  const onBack = vi.fn();
  await render(shell(<EmergencyContactScreen onBack={onBack} store={fake.store} picker={picker} />, theme));
  await screen.findByTestId('em-name');
  return { ...fake, onBack };
}

describe.each(THEMES)('Pick from contacts (%s)', (theme) => {
  it('the picker opens only when tapped, then fills name and number; nothing is saved until Save', async () => {
    const picker = vi.fn(async () => ({ name: 'Ravi Test', phone: '+919876501234' }));
    const { api } = await openPicker(picker, theme);
    expect(picker).not.toHaveBeenCalled();
    await press('em-pick');
    await waitFor(() => expect(id('em-name').props.value).toBe('Ravi Test'));
    expect(id('em-phone').props.value).toBe('9876501234');
    expect(id('em-picked')).toBeTruthy();
    expect(picker).toHaveBeenCalledTimes(1);
    expect(api.save).not.toHaveBeenCalled();
    // The person confirms: relationship is theirs to add, then Save.
    await press('em-rel-Brother');
    await press('em-save');
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ name: 'Ravi Test', relationship: 'Brother', phone: '+919876501234' }, null));
  });

  it('closing the picker changes nothing', async () => {
    await openPicker(async () => null, theme);
    await fireEvent.changeText(id('em-name'), 'Typed');
    await press('em-pick');
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(id('em-name').props.value).toBe('Typed');
    expect(maybe('em-picked')).toBeNull();
  });

  it('a contact with no number says so and leaves the form as it was', async () => {
    await openPicker(async () => ({ name: 'Ravi Test', phone: null }), theme);
    await press('em-pick');
    expect(await screen.findByTestId('em-pick-no-number')).toBeTruthy();
    expect(id('em-name').props.value).toBe('');
  });

  it('a picker that will not open says so; the form still works by hand', async () => {
    await openPicker(async () => { throw new Error('no'); }, theme);
    await press('em-pick');
    expect(await screen.findByTestId('em-pick-failed')).toBeTruthy();
    await fireEvent.changeText(id('em-name'), 'Typed');
    expect(id('em-save').props.accessibilityState?.disabled).toBe(false);
  });
});

// ---- Every preview state, light and dark -------------------------------------------------------------------------

describe('dev preview states (T14)', () => {
  const T14 = ['medid-ios', 'medid-android', 'medid-copied', 'share-how', 'share-confirm', 'share-image', 'share-image-no-contact', 'contact-pick', 'contact-picked', 'contact-pick-no-number', 'contact-pick-failed'];
  it.each(THEMES.flatMap((th) => T14.map((s) => [th, s] as const)))('%s · %s draws', async (theme, state) => {
    expect(EMERGENCY_STATE_NAMES).toContain(state);
    const view = await render(<EmergencyPreview state={state} theme={theme} />);
    await waitFor(() => expect(view.toJSON()).not.toBeNull());
    const roots: Record<string, string> = { 'medid-ios': 'medid', 'medid-android': 'medid', 'medid-copied': 'medid-toast', 'share-how': 'share-how-image', 'share-confirm': 'share-go', 'share-image': 'share-image', 'share-image-no-contact': 'share-image', 'contact-pick': 'em-pick', 'contact-picked': 'em-picked', 'contact-pick-no-number': 'em-pick-no-number', 'contact-pick-failed': 'em-pick-failed' };
    expect(await screen.findByTestId(roots[state]!)).toBeTruthy();
  });
});
