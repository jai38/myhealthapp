// Today's offline pieces (Phase 10 D14, ED-01 §6): the "N updates waiting to send" line under the hero, and the
// item for an update the server refused. Display only: the only action is OK on a refused item.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { useTheme } from '../../design/theme';
import { space } from '../../design/tokens';
import { t } from '../../design/strings';

/** Only while something waits. "2 updates waiting to send". */
export function UnsentLine({ count }: { count: number }) {
  const { color: c } = useTheme();
  if (count <= 0) return null;
  return (
    <View style={styles.line} testID="today-unsent-line" accessibilityRole="text">
      <Icon name="cloud-offline-outline" size="md" color={c.text.secondary} />
      <Text variant="callout" style={{ color: c.text.secondary }}>
        {count === 1 ? t('edge.updateWaiting') : t('edge.updatesWaiting', { count: String(count) })}
      </Text>
    </View>
  );
}

/** "This dose was updated on another phone": the server's entry is shown; the phone's update is dropped, and said so. */
export function RefusedItem({ id, name, time, notStarted, stopped, paused, onOk }: { id: string; name: string; time: string; notStarted?: boolean; stopped?: boolean; paused?: boolean; onOk: () => void }) {
  const { color: c } = useTheme();
  // T03-12: say why when the medicine itself is the reason.
  const title = notStarted ? 'edge.notStartedTitle' : stopped || paused ? 'edge.notSavedTitle' : 'edge.refusedTitle';
  const body = notStarted ? 'edge.notStartedBody' : stopped ? 'edge.stoppedBody' : paused ? 'edge.pausedBody' : 'edge.refusedBody';
  return (
    <GlassCard testID={`today-refused-${id}`}>
      <View style={styles.refused}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {t(title)}
        </Text>
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {t(body, { name, time })}
        </Text>
        <Button label={t('edge.refusedOk')} variant="secondary" onPress={onOk} testID={`today-refused-ok-${id}`} />
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  refused: { gap: space.sm },
});
