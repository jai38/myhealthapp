// The one note above a list of medicine times when any of them is in a zone other than the phone's
// (owner, 21 Dec 2026). Rows show the phone's time only; this says why. Display only.
import React from 'react';
import { Text } from '../../design/components/Foundations/Text';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';

export function ZoneNote({ show, testID = 'zone-note' }: { show: boolean; testID?: string }) {
  const { color: c } = useTheme();
  if (!show) return null;
  return (
    <Text variant="caption" style={{ color: c.text.secondary }} testID={testID}>
      {t('time.followsPhone')}
    </Text>
  );
}
