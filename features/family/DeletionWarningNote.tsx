// GET /family/deletion-warning, shown on Delete your account when it applies (PR-06 "soledel"): "Ravi's profile will be
// deleted too. You're Ravi's only guardian. Add a second guardian first to keep it." with Invite a Second Guardian.
// The account flow's own Delete button is "Delete Anyway".
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { t } from '../../design/strings';
import { space } from '../../design/tokens';
import type { DeletionWarning } from '../../services/family/family-types';
import { CautionNote, PillButton } from '../signin/SigninParts';
import { useFamilyNav } from './familyNav';

export function warningNames(w: DeletionWarning): string {
  return w.children.map((c) => c.name.split(' ')[0] ?? c.name).join(', ');
}

export function DeletionWarningNote({ warning, onInvite }: { warning: DeletionWarning; onInvite?: (profileId: string) => void }) {
  const nav = useFamilyNav();
  const names = warningNames(warning);
  const first = warning.children[0];
  const invite = onInvite ?? ((id: string) => nav.toLink(id));
  return (
    <View style={styles.stack} testID="delete-family-warning" accessibilityLabel={t('fam.del.title', { names })}>
      <CautionNote body={`${t('fam.del.title', { names })}. ${t('fam.del.body', { names })}`} testID="delete-family-warning-note" />
      {warning.suggestion === 'ADD_SECOND_GUARDIAN' && first ? <PillButton testID="delete-family-invite" label={t('fam.kid.invite')} onPress={() => invite(first.profileId)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: space.sm } });
