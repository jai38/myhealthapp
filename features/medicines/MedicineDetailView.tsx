// M02 v1.1 Medication details: status, labels and flags, today's dose chips (active, scheduled courses
// only), history chips and the Manage actions. A view: the container owns the data.
// There is no Taken or Skip here: a dose is recorded only on Today (T3) or by Log a Dose, and only by
// an explicit tap. Paused, stopped, finished and not-started courses show no dose chips at all (ST-01).
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { Text } from '../../design/components/Foundations/Text';
import { Icon } from '../../design/components/Foundations/Icon';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { DoseChip, GlassCard, PrimaryButton, RadioOptionRow } from '../../design/components/Glass';
import { StatusPill } from '../../design/components/Trust/StatusPill';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import type { CourseDetail, Dose } from '../../services/medicines/medicine-types';
import { clock, hhmmInZone, shortDate } from './medicineFormat';
import { doseAmount } from '../today/todayModel';
import {
  courseMeta,
  detailActions,
  doseDisplayState,
  entryRow,
  scheduleSummary,
  showsTodaysDoses,
  type DetailAction,
} from './medicineModel';
import { ActionRow, CourseTags, LabelRow, NoteCard, PageHeader, SectionTitle, StatusChip, partStyles } from './MedicineParts';

export type DetailLoad = 'loading' | 'ready' | 'failed' | 'offlineNone' | 'notFound';

export interface MedicineDetailViewProps {
  load: DetailLoad;
  course: CourseDetail | null;
  today: string;
  timeZone: string;
  /** Older history pages loaded so far, after `course.history`. */
  moreEntries?: CourseDetail['history'];
  canLoadMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  workFailed?: boolean;
  busy?: boolean;
  onBack: () => void;
  onRetry: () => void;
  onAction: (action: DetailAction) => void;
  onViewReaction: () => void;
  /** PR-05 / M02: the reminder switch (writes `remindersOn` on the schedule) and Every dose / First dose only. */
  onToggleReminders?: (on: boolean) => void;
  onSetEveryHours?: (mode: 'every_dose' | 'first_dose') => void;
}

const ACTION_LABEL: Record<DetailAction, StringKey> = {
  logDose: 'med.detail.logDose',
  editDetails: 'med.detail.editDetails',
  editSchedule: 'med.detail.editSchedule',
  pause: 'med.detail.pause',
  resume: 'med.detail.resume',
  stop: 'med.detail.stop',
  complete: 'med.detail.complete',
  extend: 'med.detail.extend',
  newCourse: 'med.detail.newCourse',
  recordAnother: 'med.detail.recordAnother',
  scheduleInstead: 'med.detail.scheduleInstead',
  iTookThis: 'med.detail.iTookThis',
  delete: 'med.detail.delete',
};

export function MedicineDetailView(p: MedicineDetailViewProps) {
  const { color: c } = useTheme();
  const [everyOpen, setEveryOpen] = React.useState(false);
  const course = p.course;
  const title = course?.nameAsWritten ?? '';
  const formatTime = (d: Date) => clock(hhmmInZone(d.getTime(), p.timeZone));

  return (
    <View style={partStyles.fill} testID="med-detail">
      <PageHeader title={title} onBack={p.onBack} />
      <ScrollView contentContainerStyle={partStyles.page}>
        {p.load === 'loading' || (p.load === 'ready' && !course) ? (
          <View style={styles.gap} testID="med-detail-loading">
            <Skeleton shape="block" height={96} />
            <Skeleton shape="block" height={120} />
            <Skeleton shape="block" height={120} />
          </View>
        ) : p.load === 'offlineNone' ? (
          <NoteCard testID="med-detail-offline" icon="cloud-offline-outline" title={t('med.detail.offlineNone')} action={{ label: t('common.retry'), onPress: p.onRetry, testID: 'med-detail-retry' }} />
        ) : p.load === 'notFound' ? (
          <NoteCard testID="med-detail-notfound" icon="warning-outline" title={t('med.detail.notFound')} action={{ label: t('med.detail.back'), onPress: p.onBack, testID: 'med-detail-notfound-back' }} />
        ) : p.load === 'failed' || !course ? (
          <NoteCard testID="med-detail-failed" icon="warning-outline" title={t('med.detail.loadFailed')} action={{ label: t('common.retry'), onPress: p.onRetry, testID: 'med-detail-retry' }} />
        ) : (
          loaded({ ...p, course, formatTime })
        )}
      </ScrollView>
      <BottomSheet visible={everyOpen} onClose={() => setEveryOpen(false)} title={t('pn.m02.switch')} testID="med-detail-every-sheet">
        <View style={styles.gap}>
          {(['every_dose', 'first_dose'] as const).map((mode) => (
            <RadioOptionRow
              key={mode}
              testID={`med-detail-every-${mode}`}
              label={t(mode === 'first_dose' ? 'pn.b.firstDose' : 'pn.b.everyDose')}
              selected={(course?.schedule?.everyHoursReminder ?? 'every_dose') === mode}
              onPress={() => {
                setEveryOpen(false);
                p.onSetEveryHours?.(mode);
              }}
            />
          ))}
        </View>
      </BottomSheet>
    </View>
  );

  function loaded(q: MedicineDetailViewProps & { course: CourseDetail; formatTime: (d: Date) => string }) {
    const k = q.course;
    const actions = detailActions(k);
    const meta = courseMeta(k);
    const entries = [...k.history, ...(q.moreEntries ?? [])];
    const unscheduled = k.whenNeeded || k.source === 'RECORDED';
    const iso = k.schedule;
    return (
      <>
        <GlassCard testID="med-detail-header" style={styles.gap}>
          <Text variant="title1" style={{ color: c.text.primary }} testID="med-detail-name">
            {k.nameAsWritten}
          </Text>
          {meta ? (
            <Text variant="body" tabular style={{ color: c.text.secondary }}>
              {meta}
            </Text>
          ) : null}
          <View style={styles.chips}>
            <StatusChip status={k.status} testID="med-detail-status" />
          </View>
          <CourseTags course={k} testID="med-detail-tags" />
        </GlassCard>

        {k.reactionOnRecord ? (
          <NoteCard
            testID="med-detail-reaction"
            tone="caution"
            icon="warning-outline"
            title={t('med.detail.reactionTitle')}
            body={t('med.detail.reactionBody')}
            action={{ label: t('med.detail.viewReaction'), onPress: q.onViewReaction, testID: 'med-detail-view-reaction' }}
          />
        ) : null}

        {k.status === 'PAUSED' ? (
          <NoteCard
            testID="med-detail-paused"
            icon="pause-circle-outline"
            title={t('med.detail.pausedNoteTitle', { date: k.pausedSince ? shortDate(k.pausedSince, q.today) : '' })}
            body={`${t('med.detail.pausedNoteBody')}${k.pauseReason ? `\n${t('med.detail.reason', { reason: k.pauseReason })}` : ''}`}
          />
        ) : null}
        {k.status === 'DISCONTINUED' ? (
          <NoteCard
            testID="med-detail-stopped"
            icon="close-circle-outline"
            title={t('med.detail.stoppedNoteTitle', { date: k.stoppedOn ? shortDate(k.stoppedOn, q.today) : '' })}
            body={`${t('med.detail.stoppedNoteBody')}${k.stopReason ? `\n${t('med.detail.reason', { reason: k.stopReason })}` : ''}`}
          />
        ) : null}
        {k.status === 'COMPLETED' && k.source !== 'RECORDED' ? (
          k.endedAsPlanned ? (
            <NoteCard
              testID="med-detail-ended"
              icon="checkmark-circle"
              title={t('med.detail.endedTitle', { date: iso?.endDate ? shortDate(iso.endDate, q.today) : '' })}
              body={t('med.detail.endedBody')}
              action={actions.includes('extend') ? { label: t('med.detail.stillTaking'), onPress: () => q.onAction('extend'), testID: 'med-detail-still-taking' } : undefined}
            />
          ) : (
            <NoteCard testID="med-detail-completed" icon="checkmark-circle" title={t('med.detail.completedTitle')} body={t('med.detail.completedBody')} />
          )
        ) : null}
        {k.status === 'INACTIVE' ? <NoteCard testID="med-detail-inactive" icon="information-circle-outline" title={t('med.detail.inactiveTitle')} body={t('med.detail.inactiveBody')} /> : null}

        {k.status === 'ACTIVE' && k.whenNeeded ? (
          <PrimaryButton testID="med-detail-log-dose" label={t('med.detail.logDose')} icon="add-circle-outline" onPress={() => q.onAction('logDose')} disabled={q.busy} />
        ) : null}

        {showsTodaysDoses(k) ? (
          <View style={styles.gap} testID="med-detail-today">
            <SectionTitle>{t('med.detail.todayTitle')}</SectionTitle>
            <GlassCard style={styles.gap}>
              {k.todaysDoses.length === 0 ? (
                <Text variant="body" style={{ color: c.text.secondary }} testID="med-detail-today-empty">
                  {t('med.detail.todayEmpty')}
                </Text>
              ) : (
                k.todaysDoses.map((d) => <DoseLine key={`${d.scheduledDate}-${d.scheduledTime}`} dose={d} formatTime={q.formatTime} />)
              )}
            </GlassCard>
          </View>
        ) : null}

        {k.source !== 'RECORDED' ? (
          <View style={styles.gap} testID="med-detail-how">
            <SectionTitle>{t('med.detail.howTitle')}</SectionTitle>
            <GlassCard style={styles.gap}>
              {k.amountPerDose ? <LabelRow label={t('med.detail.amount')} value={k.amountPerDose} /> : null}
              {k.foodTiming ? <LabelRow label={t('med.detail.food')} value={t(`med.m03.food.${k.foodTiming}` as StringKey)} /> : null}
              {iso ? <LabelRow testID="med-detail-schedule" label={t('med.detail.schedule')} value={scheduleSummary(iso)} /> : null}
              {iso && Object.keys(iso.amounts ?? {}).length > 0 ? (
                <LabelRow
                  testID="med-detail-amounts"
                  label={t('med.detail.amountsTitle')}
                  value={iso.times
                    .filter((x) => iso.amounts?.[x])
                    .map((x) => `${clock(x)} · ${iso.amounts?.[x]}`)
                    .join('\n')}
                />
              ) : null}
              {k.instructions ? <LabelRow label={t('med.detail.instructions')} value={k.instructions} /> : null}
              {!k.amountPerDose && !k.foodTiming && !iso && !k.instructions ? (
                <Text variant="callout" style={{ color: c.text.secondary }}>
                  {t('med.detail.noInstructions')}
                </Text>
              ) : null}
            </GlassCard>
          </View>
        ) : null}

        {k.source !== 'RECORDED' ? (
          <View style={styles.gap}>
            <SectionTitle>{t('med.detail.remindersTitle')}</SectionTitle>
            <GlassCard style={styles.gap}>
              {k.status === 'ACTIVE' && iso && !iso.asNeeded && !k.whenNeeded ? (
                <>
                  <View style={styles.switchRow}>
                    <View style={partStyles.fill}>
                      <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                        {t('pn.m02.switch')}
                      </Text>
                      <Text variant="caption" style={{ color: c.text.secondary }} testID="med-detail-reminders">
                        {iso.remindersOn ? t('pn.m02.switchOn') : t('pn.m02.switchOff')}
                      </Text>
                    </View>
                    <Switch
                      testID="med-detail-reminders-switch"
                      accessibilityLabel={t('pn.m02.switch')}
                      accessibilityState={{ checked: iso.remindersOn, disabled: Boolean(p.busy) || !p.onToggleReminders }}
                      value={iso.remindersOn}
                      disabled={Boolean(p.busy) || !p.onToggleReminders}
                      onValueChange={(on) => p.onToggleReminders?.(on)}
                      trackColor={{ true: c.action.blue, false: c.bg.divider }}
                    />
                  </View>
                  {iso.everyHours ? (
                    <View style={styles.everyLine} testID="med-detail-every">
                      <Text variant="caption" style={{ color: c.text.secondary }}>
                        {t(iso.everyHoursReminder === 'first_dose' ? 'pn.b.firstDose' : 'pn.b.everyDose')} ·
                      </Text>
                      <Pressable testID="med-detail-every-change" accessibilityRole="link" accessibilityLabel={t('pn.b.change')} onPress={() => setEveryOpen(true)} hitSlop={8}>
                        <Text variant="caption" style={{ color: c.text.link }}>
                          {t('pn.b.change')}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </>
              ) : (
                <Text variant="body" style={{ color: c.text.secondary }} testID="med-detail-reminders">
                  {k.status === 'PAUSED' || k.status === 'DISCONTINUED' ? t('pn.m02.paused') : t('med.detail.remindersNone')}
                </Text>
              )}
            </GlassCard>
          </View>
        ) : null}

        {iso ? (
          <View style={styles.gap} testID="med-detail-course">
            <SectionTitle>{t('med.detail.courseTitle')}</SectionTitle>
            <GlassCard>
              <Text variant="body" tabular style={{ color: c.text.primary }}>
                {iso.endDate
                  ? t('med.detail.courseRange', { from: shortDate(iso.startDate, q.today), to: shortDate(iso.endDate, q.today) })
                  : t('med.detail.courseUntilStopped', { from: shortDate(iso.startDate, q.today) })}
              </Text>
            </GlassCard>
          </View>
        ) : null}

        <View style={styles.gap} testID="med-detail-sources">
          <SectionTitle>{t('med.detail.sourcesTitle')}</SectionTitle>
          <GlassCard style={styles.gap}>
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {t(k.source === 'RECORDED' ? 'med.detail.sourceRecorded' : 'med.detail.sourceAdded', { date: shortDate(k.createdAt.slice(0, 10), q.today) })}
            </Text>
            <Text variant="callout" style={{ color: c.text.secondary }}>
              {t('med.detail.sourceNoPrescription')}
            </Text>
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('med.detail.asEntered')}
            </Text>
            <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="med-detail-as-entered">
              {k.nameAsWritten}
            </Text>
            <Text variant="caption" style={{ color: c.text.tertiary }}>
              {t('med.detail.asEnteredNote')}
            </Text>
          </GlassCard>
        </View>

        {k.takenFor ? <LabelRow label={t('med.detail.takenFor')} value={k.takenFor} /> : null}

        <View style={styles.gap} testID="med-detail-history">
          <SectionTitle>{unscheduled ? t('med.detail.loggedTitle') : t('med.detail.historyTitle')}</SectionTitle>
          <GlassCard style={styles.gap}>
            {entries.length === 0 ? (
              <Text variant="callout" style={{ color: c.text.secondary }} testID="med-detail-history-empty">
                {t('med.detail.historyEmpty')}
              </Text>
            ) : (
              entries.map((e) => {
                const row = entryRow(e, q.today, q.timeZone, q.formatTime);
                return (
                  <View key={e.id} style={styles.entry} testID={`med-entry-${e.id}`}>
                    <View style={partStyles.fill}>
                      <Text variant="bodyStrong" tabular style={{ color: c.text.primary }}>
                        {row.primary}
                      </Text>
                      {row.secondary ? (
                        <Text variant="caption" style={{ color: c.text.secondary }}>
                          {row.secondary}
                        </Text>
                      ) : null}
                    </View>
                    <StatusPill display={row.display} testID={`med-entry-${e.id}-status`} />
                  </View>
                );
              })
            )}
            {q.canLoadMore && q.onLoadMore ? (
              <Button testID="med-detail-more" label={t('med.detail.loadMore')} variant="secondary" loading={q.loadingMore} onPress={q.onLoadMore} />
            ) : null}
          </GlassCard>
        </View>

        {k.notes ? (
          <View style={styles.gap} testID="med-detail-notes">
            <SectionTitle>{t('med.detail.notesTitle')}</SectionTitle>
            <GlassCard style={styles.gap}>
              <Text variant="body" style={{ color: c.text.primary }}>
                {k.notes}
              </Text>
              <Text variant="caption" style={{ color: c.text.tertiary }}>
                {t('med.detail.notesPrivate')}
              </Text>
            </GlassCard>
          </View>
        ) : null}

        {k.earlierDetails.length > 0 ? (
          <View style={styles.gap} testID="med-detail-earlier">
            <SectionTitle>{t('med.detail.earlierTitle')}</SectionTitle>
            <GlassCard style={styles.gap}>
              {k.earlierDetails.map((e) => (
                <View key={e.replacedAt}>
                  <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                    {[e.nameAsWritten, e.strength, e.form].filter(Boolean).join(' · ') || t('med.detail.noInstructions')}
                  </Text>
                  <Text variant="caption" style={{ color: c.text.secondary }}>
                    {t('med.detail.earlierBody', { date: shortDate(e.replacedAt.slice(0, 10), q.today) })}
                  </Text>
                </View>
              ))}
            </GlassCard>
          </View>
        ) : null}

        <View style={styles.gap} testID="med-detail-manage">
          <SectionTitle>{t('med.detail.manageTitle')}</SectionTitle>
          {q.workFailed ? (
            <Text variant="callout" style={{ color: c.text.error }} testID="med-detail-work-failed" accessibilityRole="alert">
              {t('med.detail.workFailed')}
            </Text>
          ) : null}
          <GlassCard style={styles.gap}>
            {actions
              .filter((a) => a !== 'logDose')
              .map((a) => (
                <ActionRow
                  key={a}
                  testID={`med-action-${a}`}
                  label={t(ACTION_LABEL[a])}
                  destructive={a === 'delete' || a === 'stop'}
                  icon={a === 'delete' ? 'trash-outline' : undefined}
                  disabled={q.busy}
                  onPress={() => q.onAction(a)}
                />
              ))}
          </GlassCard>
        </View>
      </>
    );
  }
}

/** One of today's doses: its time and the server's word for it. No Taken or Skip button (T3 owns Today). */
function DoseLine({ dose, formatTime }: { dose: Dose; formatTime: (d: Date) => string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.entry} testID={`med-dose-${dose.scheduledTime.replace(':', '')}`}>
      <View style={partStyles.fill}>
        <Text variant="bodyStrong" tabular style={{ color: c.text.primary }}>
          {clock(dose.displayTime)}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`med-dose-${dose.scheduledTime.replace(':', '')}-detail`}>
          {[t(`med.detail.group.${dose.group}` as StringKey), doseAmount(dose)].filter((x) => x).join(' · ')}
        </Text>
      </View>
      <DoseChip state={doseDisplayState(dose)} formatTime={formatTime} testID={`med-dose-${dose.scheduledTime.replace(':', '')}-status`} />
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  entry: { flexDirection: 'row', alignItems: 'center', gap: space.md, justifyContent: 'space-between' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  everyLine: { flexDirection: 'row', gap: space.xs },
});

export { Icon };
