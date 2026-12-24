// PR-06 Screen A, "Family & profiles": YOU, PROFILES YOU MANAGE, Add Profile, PENDING (Send Invite · Cancel Request,
// Request expired · Send Again) and the "Who can see my profile" link. Everything here is owner-only on the server, so
// it always acts as the signed-in person. Avatar colours: you blue, adults teal, children amber, pending grey.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { PrimaryButton } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { authService } from '../../services/auth/auth-service';
import type { AccessList, ClosedRequest, EndedDependent, ManagedList, ManagedProfile, SentRequest } from '../../services/family/family-types';
import { NavRow, RowGroup } from '../profile/ProfileParts';
import { ErrorNote, LinkButton, PillButton } from '../signin/SigninParts';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { Avatar } from './Avatar';
import { FamilyScreen, LoadGate, PersonRow, Section } from './FamilyParts';
import { WhoRowView, whoRowSubtitle } from './FamilyRows';
import { shareInvite } from './FamilyForms';
import type { FamilyNav } from './familyNav';
import { dayWord, firstName, isChildProfile, profileLabel, profileSubtitle, invitesLeftText, accessWord } from './familyModel';

export interface ManageViewProps {
  list: ManagedList;
  nav: FamilyNav;
  selfName?: string | null;
  whoSubtitle?: string;
  onWithdraw: (requestId: string) => void;
  onShare: (r: SentRequest) => void;
  onResend?: (requestId: string) => void;
  addOpen: boolean;
  onOpenAdd?: () => void;
  onCloseAdd: () => void;
  note: string | null;
}

export const profileTitle = (p: ManagedProfile): string => profileLabel(p);

export function ManageProfilesView({ list, nav, selfName, whoSubtitle, onWithdraw, onShare, onResend, addOpen, onOpenAdd, onCloseAdd, note }: ManageViewProps) {
  const { color: c } = useTheme();
  // Turned 18: no access and no switching in; the row only offers the claim invite.
  const ended = list.endedAtEighteen ?? [];
  const active = list.profiles.filter((p) => p.status !== 'REVOKED' && p.status !== 'EXPIRED' && !ended.some((e) => e.profileId === p.profileId));
  const shown = active.length + ended.length;
  const pending = list.sentRequests;
  const closed = list.closedRequests ?? [];
  const atLimit = !list.limits.canAdd;
  const addButton = (
    <PrimaryButton testID="manage-add" label={t('fam.manage.add')} icon="add" onPress={() => onOpenAdd?.()} disabled={atLimit} disabledReason={t('fam.manage.limitReached')} />
  );
  return (
    <>
      <Section title={t('fam.manage.youTitle')} testID="manage-you">
        <PersonRow testID="manage-you-row" avatar={<Avatar name={selfName} kind="you" />} name={selfName ? t('fam.switchYou', { name: selfName }) : t('fam.switchYouFallback')} subtitle={t('fam.manage.youSub')} />
      </Section>

      {shown === 0 ? (
        <View style={styles.empty} testID="manage-empty">
          <Icon name="person-circle-outline" size="lg" color={c.text.link} />
          <Text variant="title3" style={{ color: c.text.primary }}>
            {t('fam.manage.empty')}
          </Text>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('fam.manage.emptySub')}
          </Text>
          {pending.length === 0 && closed.length === 0 ? addButton : null}
        </View>
      ) : (
        <Section title={t('fam.manage.yoursTitle')} subtitle={t('fam.manage.yoursSub')} testID="manage-profiles">
          {active.map((p) => (
            <ProfileRow key={p.grantId} profile={p} onOpen={() => nav.toLink(p.profileId)} />
          ))}
          {ended.map((e) => (
            <EndedRow key={e.profileId} ended={e} onResend={() => nav.toHandover(e.profileId)} />
          ))}
        </Section>
      )}

      {!atLimit && (shown > 0 || pending.length > 0 || closed.length > 0) ? addButton : null}

      {pending.length > 0 || closed.length > 0 ? (
        <Section title={t('fam.manage.pendingTitle')} subtitle={t('fam.manage.pendingSub')} testID="manage-pending">
          {pending.map((r) => (
            <PendingRow key={r.requestId} r={r} profiles={list.profiles} onShare={onShare} onWithdraw={onWithdraw} onResend={onResend} onSendAgain={nav.toAddAdult} />
          ))}
          {closed.map((r) => (
            <ClosedRow key={r.requestId} r={r} profiles={list.profiles} onSendAgain={r.kind === 'SECOND_GUARDIAN' && r.profileId ? () => nav.toLink(r.profileId!) : nav.toAddAdult} />
          ))}
        </Section>
      ) : null}

      {atLimit ? (
        <>
          {pending.length === 0 && closed.length === 0 && shown === 0 ? null : addButton}
          <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }} testID="manage-limit">
            {t('fam.manage.limitReached')}
          </Text>
        </>
      ) : null}
      {note ? <ErrorNote body={note} testID="manage-note" /> : null}

      <RowGroup testID="manage-who-group">
        <WhoRowView subtitle={whoSubtitle ?? t('fam.row.onlyYou')} onPress={nav.toWho} />
      </RowGroup>

      <BottomSheet visible={addOpen} onClose={onCloseAdd} title={t('fam.add.chooseTitle')} testID="add-sheet">
        <View style={styles.stack}>
          <RowGroup testID="add-choices">
            <NavRow testID="add-adult" icon="call-outline" title={t('fam.add.adult')} subtitle={t('fam.add.adultSub')} onPress={() => { onCloseAdd(); nav.toAddAdult(); }} />
              <NavRow testID="add-child" icon="heart" tone="amber" title={t('fam.add.child')} subtitle={t('fam.add.childSub')} onPress={() => { onCloseAdd(); nav.toAddChild(); }} />
          </RowGroup>
          <LinkButton testID="add-cancel" tone="secondary" label={t('fam.cancel')} onPress={onCloseAdd} />
        </View>
      </BottomSheet>
    </>
  );
}

/** PF-04: "Dad" when the requester gave a label, else "Request to +91 ••••• ••210". */
function requestName(r: { displayName?: string | null; phoneMasked: string }): string {
  const label = r.displayName?.trim();
  return label ? label : t('fam.manage.pendingRow', { phone: r.phoneMasked });
}

function PendingRow({ r, profiles, onShare, onWithdraw, onResend, onSendAgain }: { r: SentRequest; profiles: ManagedProfile[]; onShare: (r: SentRequest) => void; onWithdraw: (id: string) => void; onResend?: (id: string) => void; onSendAgain: () => void }) {
  const { color: c } = useTheme();
  const guardian = r.kind === 'SECOND_GUARDIAN';
  const child = guardian ? profiles.find((p) => p.profileId === r.profileId) : undefined;
  const name = guardian ? t('fam.manage.pendingGuardianRow', { child: child ? profileLabel(child) : t('fam.switchYouFallback') }) : requestName(r);
  const sub = guardian
    ? t('fam.manage.invitedSub', { phone: r.phoneMasked, date: dayWord(r.sentAt ?? r.expiresAt) })
    : r.sentAt
      ? t('fam.manage.sentSub', { sent: dayWord(r.sentAt), date: dayWord(r.expiresAt) })
      : t('fam.manage.pendingExpires', { date: dayWord(r.expiresAt) });
  // T07-06: who it went to and what was asked, also when the row is named by the person's own label.
  const detail = guardian ? sub : [r.phoneMasked, accessWord(r.accessLevel), sub].join(' · ');
  return (
    <View style={styles.pending} testID={`pending-${r.requestId}`}>
      <PersonRow
        testID={`pending-row-${r.requestId}`}
        avatar={<Avatar name="+" kind="pending" />}
        name={name}
        subtitle={detail}
        trailing={
          <Text variant="caption" style={{ color: c.dose.notConfirmed.fg }} testID={`pending-status-${r.requestId}`}>
            {t('fam.status.PENDING')}
          </Text>
        }
      />
      <View style={styles.pendingActions}>
            {r.canResend && onResend ? <PillButton label={t('fam.manage.resend')} icon="refresh" onPress={() => onResend(r.requestId)} testID={`pending-resend-${r.requestId}`} /> : null}
            {guardian ? null : <PillButton grow label={t('fam.manage.sendInvite')} icon="share-outline" onPress={() => onShare(r)} testID={`pending-share-${r.requestId}`} />}
            {r.canCancel === false ? null : <LinkButton tone="danger" label={guardian ? t('fam.manage.cancelInvite') : t('fam.manage.withdraw')} onPress={() => onWithdraw(r.requestId)} testID={`pending-withdraw-${r.requestId}`} />}
      </View>
    </View>
  );
}

function ClosedRow({ r, profiles, onSendAgain }: { r: ClosedRequest; profiles: ManagedProfile[]; onSendAgain: () => void }) {
  const { color: c } = useTheme();
  const guardian = r.kind === 'SECOND_GUARDIAN';
  const child = guardian ? profiles.find((p) => p.profileId === r.profileId) : undefined;
  const name = guardian ? t('fam.manage.pendingGuardianRow', { child: child ? profileLabel(child) : t('fam.switchYouFallback') }) : requestName(r);
  return (
    <View style={styles.pending} testID={`closed-${r.requestId}`}>
      <PersonRow
        testID={`closed-row-${r.requestId}`}
        avatar={<Avatar name="+" kind="pending" />}
        name={name}
        subtitle={guardian ? r.phoneMasked : r.sentAt ? t('fam.manage.sentOnly', { sent: dayWord(r.sentAt) }) : undefined}
        trailing={
          <Text variant="caption" style={{ color: c.dose.notConfirmed.fg }} testID={`closed-status-${r.requestId}`}>
            {r.status === 'CANCELLED' ? t('fam.manage.cancelled') : t('fam.manage.expired')}
          </Text>
        }
      />
      <View style={styles.pendingActions}>
        <PillButton grow label={t('fam.manage.sendAgain')} onPress={onSendAgain} testID={`closed-again-${r.requestId}`} />
      </View>
    </View>
  );
}

function EndedRow({ ended, onResend }: { ended: EndedDependent; onResend: () => void }) {
  const { color: c } = useTheme();
  const name = firstName(ended.name);
  const left = invitesLeftText(ended.invitesLeft);
  // Nothing left to send and nothing waiting: there is no action to offer.
  const spent = ended.invitesLeft === 0 && ended.claimStatus === 'NOT_CLAIMED';
  return (
    <View style={styles.pending} testID={`ended-${ended.profileId}`}>
      <PersonRow
        testID={`ended-row-${ended.profileId}`}
        avatar={<Avatar name={ended.name ?? name} kind="child" />}
        name={ended.name ?? name}
        subtitle={t('fam.turned18.row', { name })}
      />
      {left ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`ended-invites-${ended.profileId}`}>
          {left}
        </Text>
      ) : null}
      {spent ? null : (
        <View style={styles.pendingActions}>
          <PillButton grow label={t(ended.claimStatus === 'NOT_CLAIMED' ? 'fam.turned18.send' : 'fam.turned18.resend')} icon="refresh" onPress={onResend} testID={`ended-resend-${ended.profileId}`} />
        </View>
      )}
    </View>
  );
}

function ProfileRow({ profile: p, onOpen }: { profile: ManagedProfile; onOpen: () => void }) {
  const { color: c } = useTheme();
  return (
    <PersonRow
      testID={`profile-row-${p.profileId}`}
      avatar={<Avatar name={profileLabel(p)} kind={isChildProfile(p) ? 'child' : 'adult'} />}
      name={profileTitle(p)}
      subtitle={profileSubtitle(p)}
      onPress={onOpen}
      trailing={<Icon name="chevron-forward" size="sm" color={c.text.secondary} />}
    />
  );
}

export function ManageProfilesScreen({ nav }: { nav: FamilyNav }) {
  const api = useFamilyApi();
  const { state, reload } = useLoad(async () => {
    const [list, access] = await Promise.all([api.listManaged(), api.listAccess().catch((): AccessList | null => null)]);
    return { list, access };
  });
  const [addOpen, setAddOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const share = async (r: SentRequest) => {
    if (!(await shareInvite(r.shareText))) setNote(t('fam.adult.shareFailed'));
  };
  const withdraw = async (requestId: string) => {
    setNote(null);
    try {
      await api.cancelRequest(requestId);
      reload();
    } catch {
      setNote(t('fam.manage.withdrawFailed'));
    }
  };
  const resend = async (requestId: string) => {
    setNote(null);
    try {
      await api.resendRequest(requestId);
      reload();
    } catch {
      setNote(t('fam.manage.resendFailed'));
    }
  };
  return (
    <FamilyScreen testID="manage-screen" title={t('fam.manage.title')} lead={t('fam.manage.sub')} onBack={nav.back}>
      <LoadGate state={state} onRetry={reload} testID="manage">
        {({ list, access }) => (
          <ManageProfilesView
            list={list}
            nav={nav}
            selfName={authService.getSession()?.fullName ?? null}
            whoSubtitle={whoRowSubtitle(access)}
            onWithdraw={(id) => void withdraw(id)}
            onShare={(r) => void share(r)}
            onResend={(id) => void resend(id)}
            addOpen={addOpen}
            onOpenAdd={() => setAddOpen(true)}
            onCloseAdd={() => setAddOpen(false)}
            note={note}
          />
        )}
      </LoadGate>
    </FamilyScreen>
  );
}

const styles = StyleSheet.create({
  empty: { gap: space.sm, paddingVertical: space.md, paddingHorizontal: space.xs },
  pending: { gap: space.sm },
  pendingActions: { flexWrap: 'wrap', flexDirection: 'row', alignItems: 'center', gap: space.md },
  stack: { gap: space.sm, paddingBottom: space.md },
});
