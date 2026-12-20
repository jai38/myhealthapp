// PR-06 Manage profiles (Phase 12): the profiles you manage with access and status, requests still waiting (the number
// masked), and Add profile. Everything here is owner-only on the server, so it always acts as the signed-in person.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { ManagedList, ManagedProfile, SentRequest } from '../../services/family/family-types';
import { NavRow, RowGroup } from '../profile/ProfileParts';
import { ErrorNote, LinkButton, PillButton } from '../signin/SigninParts';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { FamilyScreen, LoadGate, PersonRow, Initials, Section } from './FamilyParts';
import { shareInvite } from './FamilyForms';
import type { FamilyNav } from './familyNav';
import { dateWord, profileSubtitle } from './familyModel';

export interface ManageViewProps {
  list: ManagedList;
  nav: FamilyNav;
  onWithdraw: (requestId: string) => void;
  onShare: (r: SentRequest) => void;
  addOpen: boolean;
  onCloseAdd: () => void;
  note: string | null;
}

export function ManageProfilesView({ list, nav, onWithdraw, onShare, addOpen, onCloseAdd, note }: ManageViewProps) {
  const { color: c } = useTheme();
  const active = list.profiles.filter((p) => p.status !== 'REVOKED' && p.status !== 'EXPIRED');
  return (
    <>
      <Section title={t('fam.manage.yoursTitle')} subtitle={t('fam.manage.yoursSub')} testID="manage-profiles">
        {active.length === 0 ? (
          <View style={styles.empty} testID="manage-empty">
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {t('fam.manage.empty')}
            </Text>
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('fam.manage.emptySub')}
            </Text>
          </View>
        ) : (
          active.map((p) => <ProfileRow key={p.grantId} profile={p} onOpen={() => nav.toLink(p.profileId)} />)
        )}
      </Section>

      {list.sentRequests.length > 0 ? (
        <Section title={t('fam.manage.pendingTitle')} subtitle={t('fam.manage.pendingSub')} testID="manage-pending">
          {list.sentRequests.map((r) => (
            <View key={r.requestId} style={styles.pending} testID={`pending-${r.requestId}`}>
              <PersonRow
                testID={`pending-row-${r.requestId}`}
                icon="time-outline"
                tone="amber"
                name={t(r.kind === 'SECOND_GUARDIAN' ? 'fam.manage.pendingGuardianRow' : 'fam.manage.pendingRow', { phone: r.phoneMasked })}
                subtitle={`${t(`fam.access.${r.accessLevel}`)} · ${t('fam.manage.pendingExpires', { date: dateWord(r.expiresAt) })}`}
              />
              <View style={styles.pendingActions}>
                <PillButton grow label={t('fam.manage.sendInvite')} icon="share-outline" onPress={() => onShare(r)} testID={`pending-share-${r.requestId}`} />
                <LinkButton tone="danger" label={t('fam.manage.withdraw')} onPress={() => onWithdraw(r.requestId)} testID={`pending-withdraw-${r.requestId}`} />
              </View>
            </View>
          ))}
        </Section>
      ) : null}

      {note ? <ErrorNote body={note} testID="manage-note" /> : null}
      <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }} testID="manage-limit">
        {list.limits.canAdd ? t('fam.manage.used', { used: list.limits.used, max: list.limits.maxProfiles }) : t('fam.manage.limitReached')}
      </Text>

      <BottomSheet visible={addOpen} onClose={onCloseAdd} title={t('fam.add.chooseTitle')} testID="add-sheet">
        <View style={styles.stack}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('fam.add.chooseSub')}
          </Text>
          <RowGroup testID="add-choices">
            <NavRow testID="add-adult" icon="call-outline" title={t('fam.add.adult')} subtitle={t('fam.add.adultSub')} onPress={() => { onCloseAdd(); nav.toAddAdult(); }} />
            <NavRow testID="add-child" icon="heart" tone="teal" title={t('fam.add.child')} subtitle={t('fam.add.childSub')} onPress={() => { onCloseAdd(); nav.toAddChild(); }} />
          </RowGroup>
        </View>
      </BottomSheet>
    </>
  );
}

function ProfileRow({ profile: p, onOpen }: { profile: ManagedProfile; onOpen: () => void }) {
  return (
    <PersonRow
      testID={`profile-row-${p.profileId}`}
      name={p.name}
      subtitle={profileSubtitle(p)}
      tone={p.available ? 'blue' : 'amber'}
      icon={p.kind === 'DEPENDENT' ? 'heart' : 'person-outline'}
      onPress={onOpen}
      trailing={<Initials name={p.name} />}
    />
  );
}

export function ManageProfilesScreen({ nav }: { nav: FamilyNav }) {
  const api = useFamilyApi();
  const { state, reload } = useLoad(() => api.listManaged());
  const [addOpen, setAddOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const canAdd = state.status === 'ready' ? state.data.limits.canAdd : false;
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
  return (
    <FamilyScreen
      testID="manage-screen"
      title={t('fam.manage.title')}
      lead={t('fam.manage.sub')}
      onBack={nav.back}
      footer={<PrimaryButton testID="manage-add" label={t('fam.manage.add')} icon="add" onPress={() => setAddOpen(true)} disabled={!canAdd} disabledReason={t('fam.manage.limitReached')} />}
    >
      <LoadGate state={state} onRetry={reload} testID="manage">
        {(list) => <ManageProfilesView list={list} nav={nav} onWithdraw={(id) => void withdraw(id)} onShare={(r) => void share(r)} addOpen={addOpen} onCloseAdd={() => setAddOpen(false)} note={note} />}
      </LoadGate>
    </FamilyScreen>
  );
}

const styles = StyleSheet.create({
  empty: { gap: space.xs, paddingVertical: space.md, paddingHorizontal: space.xs },
  pending: { gap: space.sm },
  pendingActions: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stack: { gap: space.sm, paddingBottom: space.md },
});
