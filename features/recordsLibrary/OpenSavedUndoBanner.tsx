// The banner over the saved record that was opened in place of a new upload: Undo brings the upload back (T05-13).
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { healthRecordsApi, type HealthRecordsApi } from '../../services/records/health-records-service';
import { getActingProfile } from '../../services/profile/acting-profile';
import { clearUndo, pendingUndo, subscribeUndo } from './openSavedUndo';

export function OpenSavedUndoBanner({ recordId, onRestored, api = healthRecordsApi, now = Date.now }: { recordId: string; onRestored: (hiddenId: string) => void; api?: Pick<HealthRecordsApi, 'restoreRecord'>; now?: () => number }) {
  const { color: c } = useTheme();
  const pending = useSyncExternalStore(subscribeUndo, pendingUndo, pendingUndo);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'failed' | 'gone' | null>(null);
  const mine = pending && pending.openedId === recordId && pending.profileId === (getActingProfile()?.profileId ?? null) && pending.until > now() ? pending : null;

  // The banner leaves when the 10 minutes are up.
  const until = mine?.until;
  useEffect(() => {
    if (until === undefined) return undefined;
    const timer = setTimeout(clearUndo, Math.max(0, until - now()));
    return () => clearTimeout(timer);
  }, [until, now]);

  if (!mine && problem !== 'gone') return null;
  const undo = async () => {
    if (!mine) return;
    setBusy(true);
    setProblem(null);
    try {
      await api.restoreRecord(mine.hiddenId);
      clearUndo();
      onRestored(mine.hiddenId);
    } catch (e) {
      if (e instanceof ApiError && e.statusCode === 404) {
        clearUndo();
        setProblem('gone');
      } else setProblem('failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <GlassCard testID="open-saved-undo" style={styles.card}>
        <Text variant="callout" style={{ color: c.text.primary }}>
          {t(problem === 'gone' ? 'reading.dup.undoGone' : 'reading.dup.hiddenNote')}
        </Text>
        {problem === 'failed' ? (
          <Text variant="caption" accessibilityRole="alert" style={{ color: c.text.error }} testID="open-saved-undo-failed">
            {t('reading.dup.undoFailed')}
          </Text>
        ) : null}
        {mine ? <Button testID="open-saved-undo-button" label={t('reading.dup.undo')} variant="secondary" loading={busy} onPress={() => void undo()} /> : null}
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { paddingHorizontal: space.lg, paddingTop: space.sm }, card: { gap: space.sm } });
