// A minimal record screen for Phase 4 T2, so Continue has somewhere to land. T3 replaces it with
// R-DOC-02 (the original strip, the viewer, rename and delete). It shows only the title and says
// the record hasn't been read yet (Phase 4 D2).
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { healthRecordsApi, type HealthRecordDetail, type HealthRecordsApi } from '../../services/records/health-records-service';
import { HeaderIcon } from '../recordsLibrary/RecordsParts';

export function NewRecordPlaceholder({ id, api = healthRecordsApi, onBack }: { id: string; api?: HealthRecordsApi; onBack: () => void }) {
  const { color: c } = useTheme();
  const [record, setRecord] = useState<HealthRecordDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    api
      .getRecord(id)
      .then((r) => live && setRecord(r))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [api, id, attempt]);
  return (
    <View style={styles.fill} testID="record-placeholder">
      <View style={styles.header}>
        <HeaderIcon testID="record-placeholder-back" icon="chevron-back" label={t('common.back')} onPress={onBack} />
      </View>
      <ScrollView contentContainerStyle={styles.page}>
        {failed ? (
          <>
            <Text variant="body" style={{ color: c.text.secondary }} testID="record-placeholder-failed">
              {t('feedback.errorBody')}
            </Text>
            <Button label={t('common.retry')} variant="secondary" onPress={() => setAttempt((n) => n + 1)} />
          </>
        ) : record ? (
          <>
            <Text variant="title1" accessibilityRole="header" style={{ color: c.text.primary }} testID="record-placeholder-title">
              {record.title}
            </Text>
            <GlassCard>
              <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                {t('newRecord.notReadTitle')}
              </Text>
              <Text variant="callout" style={{ color: c.text.secondary }}>
                {t('newRecord.notReadBody')}
              </Text>
            </GlassCard>
          </>
        ) : (
          <Text variant="body" style={{ color: c.text.secondary }}>
            {t('common.loading')}
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { paddingHorizontal: space.lg, paddingTop: space.sm },
  page: { padding: space.lg, gap: space.lg },
});
