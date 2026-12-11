// The place Screen C (Plan v2 Phase 9 T8) goes. The "N to review" card on the list opens it. It reads
// nothing and writes nothing.
import React from 'react';
import { Text } from '../../design/components/Foundations/Text';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { DetailLayout } from '../profile/ProfileParts';

export function SuggestionsPlaceholder({ onBack }: { onBack: () => void }) {
  const { color: c } = useTheme();
  return (
    <DetailLayout testID="con-suggestions-placeholder" title={t('con.suggest.title')} onBack={onBack}>
      <Text variant="body" style={{ color: c.text.secondary }}>
        {t('con.suggest.soon')}
      </Text>
    </DetailLayout>
  );
}
