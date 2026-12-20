// GET /family/deletion-warning, shown on Delete your account when it applies: a child you are the only guardian of is
// deleted with the account. Names the children and suggests adding a second guardian first.
import React from 'react';
import { View } from 'react-native';
import { t } from '../../design/strings';
import type { DeletionWarning } from '../../services/family/family-types';
import { CautionNote } from '../signin/SigninParts';

export function warningNames(w: DeletionWarning): string {
  return w.children.map((c) => c.name).join(', ');
}

export function DeletionWarningNote({ warning }: { warning: DeletionWarning }) {
  const body = [t('fam.del.body', { names: warningNames(warning) }), warning.suggestion === 'ADD_SECOND_GUARDIAN' ? t('fam.del.suggest') : null].filter(Boolean).join(' ');
  return (
    <View testID="delete-family-warning" accessibilityLabel={t('fam.del.title')}>
      <CautionNote body={`${t('fam.del.title')}. ${body}`} testID="delete-family-warning-note" />
    </View>
  );
}
