// DEV ONLY. Every state of the emergency card screens (Plan v2 Phase 9 T13: EM-01 Screens A and B), from
// synthetic data (Asha Test, Testmed) with no backend and no session. Each state runs the real screen over a
// fake server and a fake phone copy, so Edit Card's switches, It's Correct and the offline copy all work.
// /dev/preview/emergency?state=…&theme=dark  (the card stays light in dark mode)
import React, { useState } from 'react';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { createEmergencyCardStore, type EmergencyCardStore } from '../../services/emergency/emergency-card-store';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { EditCardScreen, EmergencyCardScreen } from '../emergency/EmergencyCardScreen';
import { EditCardView, type EditCardViewProps } from '../emergency/EditCardView';
import { MedicalIdScreen, MedicalIdView } from '../emergency/MedicalId';
import { ShareCardImage, ShareCardSheet } from '../emergency/ShareCard';
import { buildShareModel } from '../emergency/shareModel';
import { EmergencyContactView } from '../profile/EmergencyContact';
import { EMPTY_CONTACT } from '../profile/profileModel';
import { View } from 'react-native';
import {
  ASHA,
  CARD_NOW,
  COURSES,
  CONDITIONS,
  IMPLANTS,
  NEW_PERSON,
  SPARSE_PERSON,
  buildCard,
  fakeAuth,
  fakeCardApi,
  fakeEditSources,
  fakeSnapshot,
  freshState,
  type FakePerson,
  type FakeState,
} from './emergencyFixtures';

const noop = () => {};
const nav = { openSetup: noop, openContact: noop, openEdit: noop, openHealthDetails: noop };

interface Setup {
  person?: FakePerson;
  state?: Partial<FakeState>;
  fail?: boolean;
  never?: boolean;
  offline?: boolean;
  /** The phone already holds a copy of the card (an earlier, online open). */
  savedCopy?: boolean;
}

function useStore({ person = ASHA, state, fail, never, savedCopy }: Setup): EmergencyCardStore {
  const [store] = useState(() => {
    const auth = fakeAuth();
    const snapshot = fakeSnapshot(auth);
    if (savedCopy) void snapshot.write(buildCard(freshState(person, state), CARD_NOW));
    return createEmergencyCardStore({ api: fakeCardApi({ state: freshState(person, state), fail, never }), snapshot, auth, now: () => CARD_NOW });
  });
  return store;
}

function Shell({ offline, children }: { offline?: boolean; children: React.ReactNode }) {
  return <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>{children}</ConnectivityContext.Provider>;
}

function Card(setup: Setup) {
  const store = useStore(setup);
  return (
    <Shell offline={setup.offline}>
      <EmergencyCardScreen store={store} nav={nav} onClose={noop} onCall={noop} />
    </Shell>
  );
}

function Edit({ person = ASHA, state, never, failLists }: Setup & { failLists?: boolean }) {
  const store = useStore({ person, state });
  const [sources] = useState(() => (never ? { courses: () => new Promise<never>(() => {}), conditions: () => new Promise<never>(() => {}), implants: () => new Promise<never>(() => {}) } : fakeEditSources(person, { fail: failLists })));
  return (
    <Shell>
      <EditCardScreen store={store} sources={sources} nav={{ openContact: noop, openHealthDetails: noop }} onBack={noop} />
    </Shell>
  );
}

/** The hide-a-medicine question, drawn open (it opens on a tap in the live screen). */
function HideConfirm() {
  const card = buildCard(freshState());
  const base: EditCardViewProps = {
    card,
    courses: { status: 'ready', items: COURSES },
    conditions: { status: 'ready', items: CONDITIONS },
    implants: { status: 'ready', items: IMPLANTS },
    saving: false,
    saveFailed: false,
    pendingHide: { id: 'c-h', name: 'Testmed H 10 mg' },
    onGender: noop,
    onNotSure: noop,
    onMedicine: noop,
    onCondition: noop,
    onImplant: noop,
    onConfirmHide: noop,
    onCancelHide: noop,
    onRetryLists: noop,
    onCorrect: noop,
    correcting: false,
    correctFailed: false,
    correctDone: false,
    onBack: noop,
    onOpenHealthDetails: noop,
    onOpenContact: noop,
  };
  return <EditCardView {...base} />;
}

// ---- Screen C and Share Card (Phase 9 T14) ----

const ZONE = 'Asia/Kolkata';
const fakeShare = { now: () => CARD_NOW, timeZone: ZONE, makeDeps: () => ({ canShare: async () => true, captureImage: async () => 'file:///preview.png', makePdf: async () => 'file:///preview.pdf', share: async () => {}, remove: async () => {} }) };

function MedId({ platform, copied }: { platform: 'ios' | 'android'; copied?: boolean }) {
  const store = useStore({});
  if (copied) {
    // The toast, drawn as it is just after Copy (it opens on a tap in the live screen).
    const card = buildCard(freshState());
    return (
      <MedicalIdView card={card} platform={platform} onPlatform={noop} onCopy={noop} onOpen={noop} openFailed={false} copyFailed={false} copiedKey="allergies" toastVisible onToastHide={noop} onBack={noop} />
    );
  }
  return <MedicalIdScreen store={store} initialPlatform={platform} onBack={noop} writeClipboard={async () => true} openSettings={async () => {}} />;
}

/** Share Card drawn over the card, open at the choice or the confirm. */
function ShareOver({ startAt }: { startAt: 'how' | 'confirm' }) {
  const store = useStore({});
  const card = useCardOnce(store);
  if (!card) return null;
  return <ShareCardSheet visible card={card} onClose={noop} startAt={startAt} {...fakeShare} />;
}

function useCardOnce(store: EmergencyCardStore) {
  const [card, setCard] = useState(store.get().card);
  React.useEffect(() => {
    void store.load().then(() => setCard(store.get().card));
  }, [store]);
  return card;
}

/** The shared image itself, as it is made. */
function SharedImage({ contact = true, dob = true }: { contact?: boolean; dob?: boolean }) {
  const model = buildShareModel(buildCard(freshState()), { includeContact: contact, includeDob: dob }, CARD_NOW, ZONE);
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingTop: 24 }}>
      <ShareCardImage model={model} />
    </View>
  );
}

function ContactPick({ pick, name = '', phone = '' }: { pick: 'none' | 'filled' | 'noNumber' | 'failed'; name?: string; phone?: string }) {
  return (
    <EmergencyContactView state={{ contact: null }} failed={false} onRetry={noop} onBack={noop} draft={{ ...EMPTY_CONTACT, name, phone }} onDraftChange={noop} work="idle" phoneInvalid={false} onSave={noop} onPick={noop} pick={pick} removeOpen={false} onAskRemove={noop} onCancelRemove={noop} onConfirmRemove={noop} removeFailed={false} />
  );
}

export const EMERGENCY_STATES: Record<string, () => React.ReactElement> = {
  // Screen A
  'card-full': () => <Card />,
  'card-first-time': () => <Card person={NEW_PERSON} state={{ review: { reviewedAt: null, needsReview: true, reason: 'NEVER_REVIEWED' }, reviewedAt: null }} />,
  'card-partly-empty': () => <Card person={SPARSE_PERSON} />,
  'card-none-known': () => <Card person={{ ...ASHA, allergyStatus: 'NONE_KNOWN', allergies: [] }} />,
  'card-review-changed': () => <Card state={{ review: { reviewedAt: '2026-12-05T04:00:00.000Z', needsReview: true, reason: 'CHANGED' } }} />,
  'card-review-6-months': () => <Card state={{ reviewedAt: '2026-05-20T04:00:00.000Z', review: { reviewedAt: '2026-05-20T04:00:00.000Z', needsReview: true, reason: 'OVER_6_MONTHS' } }} />,
  'card-offline': () => <Card offline fail savedCopy />,
  'card-offline-none': () => <Card offline fail />,
  'card-loading': () => <Card never />,
  'card-failed': () => <Card fail />,
  // Screen B
  'edit-switches': () => <Edit />,
  'edit-hide-confirm': () => <HideConfirm />,
  'edit-loading': () => <Edit never />,
  'edit-lists-failed': () => <Edit failLists />,
  // Screen C
  'medid-ios': () => <MedId platform="ios" />,
  'medid-android': () => <MedId platform="android" />,
  'medid-copied': () => <MedId platform="ios" copied />,
  // Share Card
  'share-how': () => <ShareOver startAt="how" />,
  'share-confirm': () => <ShareOver startAt="confirm" />,
  'share-image': () => <SharedImage />,
  'share-image-no-contact': () => <SharedImage contact={false} />,
  // Pick from contacts, on the emergency contact screen
  'contact-pick': () => <ContactPick pick="none" />,
  'contact-picked': () => <ContactPick pick="filled" name="Ravi Test" phone="+919876501234" />,
  'contact-pick-no-number': () => <ContactPick pick="noNumber" />,
  'contact-pick-failed': () => <ContactPick pick="failed" />,
};
export const EMERGENCY_STATE_NAMES = Object.keys(EMERGENCY_STATES);

export function EmergencyPreview({ state, theme }: { state: string; theme: ThemeName }) {
  const render = EMERGENCY_STATES[state] ?? EMERGENCY_STATES['card-full']!;
  return <ThemeProvider scheme={theme}>{render()}</ThemeProvider>;
}
