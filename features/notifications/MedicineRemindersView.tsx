// PR-05 Screen B, Medicine reminders (Phase 8 T3): the active, scheduled medicines, one switch each. Switching
// writes `remindersOn` on the schedule; it changes no dose and marks nothing taken (rules 14 and 15).
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TouchSwitch } from '../../design/components/Inputs/TouchSwitch';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { dateInZone, deviceTimeZone } from '../medicines/medicineFormat';
import { courseMeta } from '../medicines/medicineModel';
import { CautionNote, ErrorNote, InfoNote, LinkButton, PillButton } from '../signin/SigninParts';
import { DetailLayout, EmptyBlock, LoadingBlock } from '../profile/ProfileParts';
import { Note } from './NotificationsParts';
import { everyHoursLabel, isEveryHours, timesLine, type ListedCourse } from './notificationsModel';
import type { CoursesLoad } from './useReminderData';

export interface MedicineRemindersViewProps {
  load: CoursesLoad;
  courses: readonly ListedCourse[] | null;
  /** The medicine whose switch is saving. */
  busyId: string | null;
  /** After coming back from deactivation: all switches off with the "Your schedule is back" note. */
  reactivated: boolean;
  offline: boolean;
  /** One short line after a change that did not save or could not ring. */
  notice: 'saveFailed' | 'conflict' | 'declined' | null;
  onBack: () => void;
  onToggle: (course: ListedCourse, on: boolean) => void;
  /** Opens M02 (the medicine, where Edit Reminder Times and Every dose live). */
  onOpenMedicine: (id: string) => void;
  onAdd: () => void;
  onRetry: () => void;
  onCheckSchedule: () => void;
}

function CourseRow({ course, busy, reactivated, offline, onToggle, onOpen }: { course: ListedCourse; busy: boolean; reactivated: boolean; offline: boolean; onToggle: (on: boolean) => void; onOpen: () => void }) {
  const { color: c } = useTheme();
  const s = course.schedule!;
  const zone = deviceTimeZone();
  const zones = { deviceZone: zone, today: dateInZone(Date.now(), zone) };
  const on = reactivated ? false : s.remindersOn;
  const meta = courseMeta({ strength: course.strength, form: null });
  const spoken = [course.nameAsWritten, meta, timesLine(s, zones)].filter(Boolean).join(', ');
  return (
    <View testID={`pn-b-row-${course.id}`} style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={spoken} testID={`pn-b-open-${course.id}`} onPress={onOpen} style={styles.words}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {course.nameAsWritten}
        </Text>
        {meta ? (
          <Text variant="caption" tabular style={{ color: c.text.secondary }}>
            {meta}
          </Text>
        ) : null}
        <Text variant="caption" tabular style={{ color: c.text.secondary }} testID={`pn-b-times-${course.id}`}>
          {timesLine(s, zones)}
        </Text>
      </Pressable>
      <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
      <TouchSwitch
        testID={`pn-b-switch-${course.id}`}
        accessibilityLabel={t('pn.b.switchLabel', { name: course.nameAsWritten })}
        accessibilityState={{ checked: on, disabled: busy || offline }}
        value={on}
        disabled={busy || offline}
        onValueChange={onToggle}
        trackColor={{ true: c.action.blue, false: c.bg.divider }}
      />
    </View>
  );
}

export function MedicineRemindersView(p: MedicineRemindersViewProps) {
  const { color: c } = useTheme();
  const list = p.courses ?? [];
  return (
    <DetailLayout title={t('pn.b.title')} onBack={p.onBack} testID="pn-b">
      {p.reactivated ? (
        <View style={styles.stack} testID="pn-b-back">
          <InfoNote title={t('pn.b.backTitle')} body={t('pn.b.backBody')} />
          <PillButton testID="pn-b-check" label={t('pn.b.backAction')} onPress={p.onCheckSchedule} />
        </View>
      ) : null}
      {p.offline ? <CautionNote testID="pn-b-offline" body={t('pn.b.offline')} /> : null}
      {p.notice === 'saveFailed' ? <ErrorNote testID="pn-b-notice" body={t('pn.b.saveFailed')} /> : null}
      {p.notice === 'conflict' ? <ErrorNote testID="pn-b-notice" body={t('pn.b.stateChanged')} /> : null}
      {p.notice === 'declined' ? <CautionNote testID="pn-b-notice" body={t('pn.b.declined')} /> : null}

      {p.load === 'loading' ? <LoadingBlock testID="pn-b-loading" /> : null}
      {p.load === 'failed' ? (
        <View style={styles.stack} testID="pn-b-failed">
          <ErrorNote body={t('pn.b.loadFailed')} />
          <LinkButton testID="pn-b-retry" label={t('pn.retry')} onPress={p.onRetry} />
        </View>
      ) : null}

      {p.load === 'ready' && list.length === 0 ? (
        <View style={styles.stack} testID="pn-b-empty">
          <EmptyBlock testID="pn-b-empty-text" title={t('pn.b.empty')} />
          <PrimaryButton testID="pn-b-add" label={t('pn.b.add')} icon="add-circle-outline" onPress={p.onAdd} />
        </View>
      ) : null}

      {p.load === 'ready' && list.length > 0 ? (
        <>
          <GlassCard padding={0} testID="pn-b-list">
            {list.map((course, i) => (
              <View key={course.id} style={i > 0 ? [styles.divided, { borderTopColor: c.bg.divider }] : undefined}>
                <CourseRow
                  course={course}
                  busy={p.busyId === course.id}
                  reactivated={p.reactivated}
                  offline={p.offline}
                  onToggle={(on) => p.onToggle(course, on)}
                  onOpen={() => p.onOpenMedicine(course.id)}
                />
                {isEveryHours(course.schedule) ? (
                  <View style={styles.everyLine} testID={`pn-b-every-${course.id}`}>
                    <Text variant="caption" style={{ color: c.text.secondary }}>
                      {everyHoursLabel(course.schedule)} ·
                    </Text>
                    <Pressable testID={`pn-b-change-${course.id}`} accessibilityRole="link" accessibilityLabel={`${everyHoursLabel(course.schedule)}, ${t('pn.b.change')}`} onPress={() => p.onOpenMedicine(course.id)} hitSlop={8}>
                      <Text variant="caption" style={{ color: c.text.link }}>
                        {t('pn.b.change')}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ))}
          </GlassCard>
          <Note testID="pn-b-foot">{t('pn.b.foot')}</Note>
        </>
      ) : null}
    </DetailLayout>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingVertical: space.sm },
  words: { flex: 1, gap: 2, minHeight: size.touchMin, justifyContent: 'center' },
  divided: { borderTopWidth: StyleSheet.hairlineWidth },
  everyLine: { flexDirection: 'row', gap: space.xs, paddingHorizontal: space.lg, paddingBottom: space.sm, marginTop: -space.xs },
});
