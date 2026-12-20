// DEV ONLY. Every family screen (Phase 12 A2) from the real views over the fake family API (synthetic people only:
// Asha Test, Mom Test, Riya Test). No backend, no session. /dev/preview/family?state=manage&theme=dark
import React from 'react';
import { View } from 'react-native';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { ApiError } from '../../services/api/client';
import { FAKE_ACCESS, FAKE_ACTIVITY, FAKE_CHILD, FAKE_INCOMING, FAKE_MOM, FAKE_SENT, createFakeFamilyApi, type FakeFamilyOptions } from '../../services/family/family-fake';
import type { ManagedProfile } from '../../services/family/family-types';
import { FamilyApiProvider } from '../family/FamilyApiContext';
import { AddAdultScreen } from '../family/AddAdultScreen';
import { AddChildScreen, EMPTY_CHILD } from '../family/AddChildScreen';
import { ClaimStep } from '../family/ClaimStep';
import { DeletionWarningNote } from '../family/DeletionWarningNote';
import { FamilyRowView, WhoRowView } from '../family/FamilyRows';
import { HeaderSwitcherView } from '../family/HeaderSwitcher';
import { HandoverScreen } from '../family/HandoverScreen';
import { IncomingRequestScreen } from '../family/IncomingRequestScreen';
import { LinkSettingsScreen } from '../family/LinkSettingsScreen';
import { ManageProfilesScreen } from '../family/ManageProfilesScreen';
import { NoticeBannerView, UnavailableView, ViewingBarView } from '../family/ViewingBar';
import { ProfileSwitcherView } from '../family/ProfileSwitcher';
import { WhoCanSeeScreen } from '../family/WhoCanSeeScreen';
import { WhoKeepsAccessScreen } from '../family/WhoKeepsAccess';
import { noFamilyNav } from '../family/familyNav';
import { DetailLayout } from '../profile/ProfileParts';
import { CentreView } from '../notificationCentre/CentreView';
import { groupUpdates, rowOf } from '../notificationCentre/centreModel';
import { nbItem, NB_NOW, NB_ZONE } from './notificationCentreFake';

const noop = () => {};
const nav = noFamilyNav;
const CHILD_18: ManagedProfile = { ...FAKE_CHILD, dependent: { ...FAKE_CHILD.dependent!, dateOfBirth: '2008-12-01', turnsEighteenOn: '2026-12-01', canHandOver: true } };
const CHILD_TWO: ManagedProfile = { ...FAKE_CHILD, dependent: { ...FAKE_CHILD.dependent!, guardianCount: 2, soleGuardian: false } };
const PAUSED: ManagedProfile = { ...FAKE_MOM, available: false };
const VIEW_MOM: ManagedProfile = { ...FAKE_MOM, accessLevel: 'VIEW', alertLevel: 'CRITICAL_ONLY' };
const TO_MANY = (n: number): ManagedProfile[] => Array.from({ length: n }, (_, i) => ({ ...FAKE_MOM, grantId: `g${i}`, profileId: `p${i}`, name: `Person ${i + 1} Test` }));

const api = (o: FakeFamilyOptions = {}) => createFakeFamilyApi(o);
const frame = (o: FakeFamilyOptions, el: React.ReactElement) => (
  <FamilyApiProvider api={api(o)}>{el}</FamilyApiProvider>
);

const tomorrow = () => new Date(Date.now() + 24 * 3600_000).toISOString();

export const FAMILY_PREVIEW_STATES: Record<string, () => React.ReactElement> = {
  // The Profile tab's section and the switcher
  'row-family': () => <DetailLayout testID="fp" title="Profile"><FamilyRowView subtitle="You manage 2 · 1 pending" onPress={noop} /></DetailLayout>,
  'row-who': () => <DetailLayout testID="fp" title="Privacy & Security"><WhoRowView subtitle="2 people · Asha (Full access), Ravi (View only)" onPress={noop} /></DetailLayout>,
  'header-switcher': () => <DetailLayout testID="fp" title="Today header with the profile switcher"><HeaderSwitcherView name="Asha Test" kind="you" onPress={noop} /></DetailLayout>,
  switcher: () => <ProfileSwitcherView visible selfName="Asha Test" currentProfileId={null} managed={[FAKE_MOM, FAKE_CHILD, PAUSED]} onPickSelf={noop} onPick={noop} onClose={noop} onEmergency={noop} onFamily={noop} />,
  'switcher-error': () => <ProfileSwitcherView visible selfName="Asha Test" currentProfileId={null} managed={[FAKE_MOM]} onPickSelf={noop} onPick={noop} onClose={noop} onEmergency={noop} onFamily={noop} failed={{ name: 'Mom Test', onRetry: noop }} />,
  'switcher-empty': () => <ProfileSwitcherView visible selfName="Asha Test" currentProfileId={null} managed={[]} onPickSelf={noop} onPick={noop} onClose={noop} />,
  // The Viewing bar and the removed-access notice
  bar: () => <ViewingBarView name="Mom Test" viewOnly={false} onSwitchBack={noop} topInset={24} />,
  'bar-view-only': () => <ViewingBarView name="Mom Test" viewOnly onSwitchBack={noop} topInset={24} />,
  notice: () => <NoticeBannerView notice={{ kind: 'access_removed', name: 'Mom Test' }} onDismiss={noop} />,
  'notice-no-name': () => <NoticeBannerView notice={{ kind: 'access_removed', name: null }} onDismiss={noop} />,
  paused: () => <UnavailableView name="Mom Test" onDismiss={noop} />,
  // Manage profiles
  manage: () => frame({ profiles: [FAKE_MOM, CHILD_TWO, { ...VIEW_MOM, grantId: 'g-v', profileId: 'p-v', name: 'Uncle Test' }], sentRequests: [{ ...FAKE_SENT, sentAt: '2026-12-18T09:00:00.000Z', canResend: true }], closed: [{ requestId: 'r-exp', kind: 'ADULT_MANAGE', status: 'EXPIRED', phoneMasked: '+91 ••••• ••987', accessLevel: 'VIEW', profileId: null, sentAt: '2026-12-01T09:00:00.000Z' }] }, <ManageProfilesScreen nav={nav} />),
  'manage-empty': () => frame({ profiles: [] }, <ManageProfilesScreen nav={nav} />),
  'manage-paused': () => frame({ profiles: [PAUSED] }, <ManageProfilesScreen nav={nav} />),
  'manage-limit': () => frame({ profiles: TO_MANY(5) }, <ManageProfilesScreen nav={nav} />),
  'manage-failed': () => frame({ failWith: { listManaged: new ApiError(500, 'SERVER_ERROR', 'x') } }, <ManageProfilesScreen nav={nav} />),
  // Adding
  'add-adult': () => frame({}, <AddAdultScreen nav={nav} />),
  'add-child': () => frame({}, <AddChildScreen nav={nav} />),
  'add-child-consent': () => frame({}, <AddChildScreen nav={nav} />),
  'add-child-code': () => frame({}, <AddChildScreen nav={nav} installId={async () => 'install-preview'} start={{ step: 2, form: { ...EMPTY_CHILD, fullName: 'Riya Test', dateOfBirth: { year: 2015, month: 5, day: 5 }, gender: 'FEMALE', declared: true } }} />),
  // The request on the adult's own phone
  request: () => frame({ incoming: [{ ...FAKE_INCOMING, requester: { name: 'Asha Test', phoneLast4: '3210' }}] }, <IncomingRequestScreen nav={nav} />),
  'request-guardian-declare': () => frame({ incoming: [{ ...FAKE_INCOMING, role: 'GUARDIAN', profile: { name: 'Riya Test' } }] }, <IncomingRequestScreen nav={nav} />),
  'request-code': () => frame({ incoming: [FAKE_INCOMING] }, <IncomingRequestScreen nav={nav} installId={async () => 'install-preview'} startStage="code" />),
  'request-allowed': () => frame({ incoming: [FAKE_INCOMING] }, <IncomingRequestScreen nav={nav} startStage="allowed" />),
  'request-guardian': () => frame({ incoming: [{ ...FAKE_INCOMING, role: 'GUARDIAN', profile: { name: 'Riya Test' } }] }, <IncomingRequestScreen nav={nav} />),
  'request-many': () => frame({ incoming: [FAKE_INCOMING, { ...FAKE_INCOMING, grantId: 'g2', requester: { name: 'Ravi Test' }, accessLevel: 'VIEW' }] }, <IncomingRequestScreen nav={nav} />),
  'request-none': () => frame({ incoming: [] }, <IncomingRequestScreen nav={nav} />),
  // Who can see my profile
  who: () => frame({ incoming: [{ ...FAKE_INCOMING, requester: { name: 'Meena Test', phoneLast4: '5512' }, accessLevel: 'VIEW' }], access: [{ ...FAKE_ACCESS[0]!, relationship: 'CHILD' }, { ...FAKE_ACCESS[1]!, accessLevel: 'VIEW', asksForFullAccess: true }], blocked: [{ blockId: 'b1', phoneMasked: '+91 •••••• 1122', blockedAt: '2026-12-19T09:00:00.000Z' }], activity: FAKE_ACTIVITY }, <WhoCanSeeScreen nav={nav} />),
  'who-empty': () => frame({ access: [], activity: [] }, <WhoCanSeeScreen nav={nav} />),
  'who-decision': () => frame({ access: [{ ...FAKE_ACCESS[0]!, status: 'PENDING_OWNER_DECISION', needsDecision: true, canChange: false, canRemove: true }], activity: FAKE_ACTIVITY }, <WhoCanSeeScreen nav={nav} />),
  // Per-link settings and the child extras
  'link-manager': () => frame({ profiles: [FAKE_MOM] }, <LinkSettingsScreen nav={nav} profileId={FAKE_MOM.profileId} />),
  'link-view-only': () => frame({ profiles: [VIEW_MOM] }, <LinkSettingsScreen nav={nav} profileId={VIEW_MOM.profileId} />),
  'link-paused': () => frame({ profiles: [PAUSED] }, <LinkSettingsScreen nav={nav} profileId={PAUSED.profileId} />),
  'link-child-sole': () => frame({ profiles: [FAKE_CHILD], access: [{ ...FAKE_ACCESS[0]!, role: 'GUARDIAN', name: 'Asha Test', isYou: true, canRemove: false }] }, <LinkSettingsScreen nav={nav} profileId={FAKE_CHILD.profileId} />),
  'link-child-two': () => frame({ profiles: [CHILD_TWO], access: [{ ...FAKE_ACCESS[0]!, role: 'GUARDIAN', name: 'Asha Test', isYou: true, canRemove: false }, { ...FAKE_ACCESS[1]!, role: 'GUARDIAN', name: 'Ravi Test' }] }, <LinkSettingsScreen nav={nav} profileId={CHILD_TWO.profileId} />),
  'link-child-invited': () => frame({ profiles: [FAKE_CHILD], sentRequests: [{ ...FAKE_SENT, kind: 'SECOND_GUARDIAN', profileId: FAKE_CHILD.profileId, accessLevel: 'FULL' }], access: [{ ...FAKE_ACCESS[0]!, role: 'GUARDIAN', name: 'Asha Test', isYou: true, canRemove: false }] }, <LinkSettingsScreen nav={nav} profileId={FAKE_CHILD.profileId} />),
  // Turning 18
  'handover-not-yet': () => frame({ profiles: [FAKE_CHILD] }, <HandoverScreen nav={nav} profileId={FAKE_CHILD.profileId} />),
  'handover-start': () => frame({ profiles: [CHILD_18] }, <HandoverScreen nav={nav} profileId={CHILD_18.profileId} />),
  'handover-code': () => frame({ profiles: [CHILD_18] }, <HandoverScreen nav={nav} profileId={CHILD_18.profileId} initialStarted={{ requestId: 'r1', status: 'PENDING', message: '', shareText: '', handoverCode: 'K7M3QX9R', expiresAt: '2027-01-03T10:00:00.000Z', claimableAfter: null }} />),
  'handover-code-cooling': () => frame({ profiles: [CHILD_18] }, <HandoverScreen nav={nav} profileId={CHILD_18.profileId} initialStarted={{ requestId: 'r1', status: 'PENDING', message: '', shareText: '', handoverCode: 'K7M3QX9R', expiresAt: '2027-01-03T10:00:00.000Z', claimableAfter: tomorrow() }} />),
  'handover-pending-starter': () => frame({ profiles: [CHILD_18], handover: { status: 'PENDING', requestId: 'r1', phoneMasked: '+91 ••••• ••210', startedByYou: true, startedByName: null, startedAt: '2026-12-20T08:00:00.000Z', expiresAt: '2027-01-03T08:00:00.000Z', claimableAfter: tomorrow(), canCancel: true, canObject: false } }, <HandoverScreen nav={nav} profileId={CHILD_18.profileId} />),
  'handover-pending-other': () => frame({ profiles: [CHILD_18], handover: { status: 'PENDING', requestId: 'r1', phoneMasked: '+91 ••••• ••210', startedByYou: false, startedByName: 'Ravi Test', startedAt: '2026-12-20T08:00:00.000Z', expiresAt: '2027-01-03T08:00:00.000Z', claimableAfter: tomorrow(), canCancel: false, canObject: true } }, <HandoverScreen nav={nav} profileId={CHILD_18.profileId} />),
  claim: () => frame({}, <ClaimStep onClaimed={noop} onSkip={noop} />),
  'claim-wrong': () => frame({ claim: new ApiError(400, 'WRONG_DATE_OF_BIRTH', 'Those details do not match', { attemptsLeft: 2 }) }, <ClaimStep onClaimed={noop} onSkip={noop} prefill={{ dob: { year: 2008, month: 12, day: 1 }, code: 'K7M3QX9R' }} />),
  'claim-cooling': () => frame({ claim: new ApiError(409, 'HANDOVER_COOLING_OFF', 'x', { availableAt: tomorrow() }) }, <ClaimStep onClaimed={noop} onSkip={noop} prefill={{ dob: { year: 2008, month: 12, day: 1 }, code: 'K7M3QX9R' }} />),
  'claim-cancelled': () => frame({ claim: new ApiError(409, 'CLAIM_CANCELLED', 'x') }, <ClaimStep onClaimed={noop} onSkip={noop} prefill={{ dob: { year: 2008, month: 12, day: 1 }, code: 'K7M3QX9R' }} />),
  keep: () => frame({ access: [{ ...FAKE_ACCESS[0]!, role: 'GUARDIAN', status: 'PENDING_OWNER_DECISION', needsDecision: true }, { ...FAKE_ACCESS[1]!, role: 'GUARDIAN', status: 'PENDING_OWNER_DECISION', needsDecision: true }] }, <WhoKeepsAccessScreen onBack={noop} />),
  'keep-empty': () => frame({ access: [] }, <WhoKeepsAccessScreen onBack={noop} />),
  // Account deletion
  'delete-warning': () => (
    <DetailLayout testID="fp" title="Delete your account">
      <DeletionWarningNote warning={{ deletesChildProfiles: true, children: [{ profileId: 'p1', name: 'Riya Test' }], suggestion: 'ADD_SECOND_GUARDIAN' }} />
    </DetailLayout>
  ),
  // The notification centre
  'bell-family': () => <FamilyBell />,
};

function FamilyBell() {
  const ctx = { nowMs: NB_NOW, zone: NB_ZONE, courseNames: new Map<string, string>() };
  const mk = (type: string, params: Record<string, unknown>, extra: Partial<Parameters<typeof nbItem>[0]> = {}) => nbItem({ type, params, opens: 'family_access', title: 'x', ...extra });
  const items = [
    mk('family_request', { name: 'Asha Test', grantId: 'g1' }, { opens: 'family_request', actions: ['allow', 'decline'], title: 'Asha Test wants to manage your profile', detail: 'Full access' }),
    mk('family_turns_18', { name: 'Riya Test', profileId: 'p1' }, { opens: 'family_handover' }),
    mk('family_claimed', { name: 'Riya Test', outcome: 'started', byName: 'Ravi Test', byYou: false, profileId: 'p1' }, { group: 'updates' }),
    mk('family_claimed', { name: 'Riya Test', outcome: 'objected', byName: 'Ravi Test', byYou: false }, { group: 'updates' }),
    mk('family_access_removed', { name: 'Mom Test' }, { group: 'updates', opens: 'family_access' }),
    mk('family_not_confirmed', { name: 'Mom Test', profileId: 'p0' }, { opens: 'today', detail: 'Not confirmed yet' }),
  ];
  const attention = items.filter((i) => i.group === 'attention').map((i) => rowOf(i, ctx));
  const updates = groupUpdates(items.filter((i) => i.group === 'updates'), ctx);
  return (
    <CentreView
      load="ready" phoneRow={null} attention={attention} updates={updates} anyUnread staleTime={null} busyId={null} menuFor={null} confirmPlace={null}
      undoVisible={false} toast={null} onBack={noop} onSettings={noop} onRefresh={async () => {}} onRetry={noop} onMarkAll={noop} onOpen={noop} onAction={noop}
      onOpenMenu={noop} onCloseMenu={noop} onMenuMarkRead={noop} onDismiss={noop} onConfirmDismiss={noop} onKeep={noop} onUndo={noop} onHideUndo={noop} onHideToast={noop}
    />
  );
}

export const FAMILY_STATE_NAMES = Object.keys(FAMILY_PREVIEW_STATES);

export function FamilyPreview({ state, theme = 'light' }: { state: string; theme?: ThemeName }) {
  const make = FAMILY_PREVIEW_STATES[state] ?? FAMILY_PREVIEW_STATES.manage!;
  return (
    <ThemeProvider scheme={theme}>
      <View style={{ flex: 1 }} testID={`family-preview-${state}`}>
        {make()}
      </View>
    </ThemeProvider>
  );
}
