// M02 v1.1 Medication details: status, labels and flags, today's dose chips (active, scheduled courses
// only), history chips and the Manage actions. A view: the container owns the data.
// There is no Taken or Skip here: a dose is recorded only on Today (T3) or by Log a Dose, and only by
// an explicit tap. Paused, stopped, finished and not-started courses show no dose chips at all (ST-01).
import { useTabBarClearance } from '../../design/components/Navigation/TabBarClearance';
import { useBottomInset } from '../../design/useBottomInset';
import { ReminderStateLine } from '../notifications/ReminderStateLine';
import { canChangeDose } from '../today/todayModel';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { TouchSwitch } from '../../design/components/Inputs/TouchSwitch';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { Text } from '../../design/components/Foundations/Text';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { DoseChip, GlassCard, PrimaryButton, RadioOptionRow } from '../../design/components/Glass';
import { StatusPill } from '../../design/components/Trust/StatusPill';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { reactionLine } from './reactionNotice';
import { useCanWrite } from '../family/CurrentProfileProvider';
import { t, type StringKey } from '../../design/strings';
import type { CourseDetail, Dose } from '../../services/medicines/medicine-types';
import { ZoneNote } from './ZoneNote';
import { anyZoneDiffers, clock, hhmmInZone, shortDate, shownDoseTime, shownScheduleTime } from './medicineFormat';
import { doseAmount } from '../today/todayModel';
import { draftFromCourse, nextDoses } from './scheduleModel';
import {
  courseMeta,
  detailActions,
  doseDisplayState,
  doseFromEntry, entryRow,
  scheduleSummary,
  showsTodaysDoses,
  type DetailAction,
} from './medicineModel';
import { ActionRow, CourseTags, NoteCard, SectionTitle, StatusChip, partStyles } from './MedicineParts';
import { GlassCircleButton } from '../../design/components/Actions/GlassCircleButton';
import { TopBar } from '../../design/components/Navigation/TopBar';
import { MedicineIcon } from '../../design/components/Foundations/MedicineIcon';
import { chipSubLine } from '../../design/components/Glass/glassStyle';
import { STACK_AT_FONT_SCALE, useFontScale } from '../../design/useFontScale';
import { useHeaderTopInset } from '../shell/ScreenHeader';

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
  /** T03-01: change what was recorded for a dose, from today's rows or the history. */
  onChangeDose?: (dose: Dose) => void;
  /** PR-05 / M02: the reminder switch (writes `remindersOn` on the schedule) and Every dose / First dose only. */
  onToggleReminders?: (on: boolean) => void;
  onSetEveryHours?: (mode: 'every_dose' | 'first_dose') => void;
  /** The dev preview opens the ⋯ menu. */
  initialMenu?: boolean;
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
  startTaking: 'med.detail.startTaking',
  recordAnother: 'med.detail.recordAnother',
  scheduleInstead: 'med.detail.scheduleInstead',
  iTookThis: 'med.detail.iTookThis',
  delete: 'med.detail.delete',
};

const ACTION_ICON: Partial<Record<DetailAction, IconName>> = {
  editSchedule: 'time-outline',
  pause: 'pause-circle-outline',
  resume: 'checkmark-circle-outline',
  complete: 'checkmark-circle-outline',
  stop: 'close-circle-outline',
  extend: 'calendar-outline',
  newCourse: 'add-circle-outline',
  recordAnother: 'add-circle-outline',
  scheduleInstead: 'calendar-outline',
  iTookThis: 'checkmark-circle-outline',
  editDetails: 'create-outline',
  delete: 'trash-outline',
};

/** The actions the board draws in its Manage card. Edit Details and Delete are not on the board: they live in the ⋯ menu only (lead decision, D4). */
const BOARD_ACTIONS = new Set<DetailAction>(['editSchedule', 'pause', 'resume', 'complete', 'stop', 'extend', 'newCourse', 'recordAnother', 'scheduleInstead', 'iTookThis']);

export function MedicineDetailView(p: MedicineDetailViewProps) {
  const { color: c } = useTheme();
  // Inside the Medications tab's stack the floating tab bar sits over the bottom: the last card clears it.
  const clearance = useTabBarClearance();
  const bottom = Math.max(useBottomInset(space.xxxl), clearance);
  const top = useHeaderTopInset();
  const [everyOpen, setEveryOpen] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(Boolean(p.initialMenu));
  // PF-05: on a profile that is View only, every change action is hidden, not left to fail (PR-06 §12).
  const canWrite = useCanWrite();
  const course = p.course;
  const formatTime = (d: Date) => clock(hhmmInZone(d.getTime(), p.timeZone));
  const ready = p.load === 'ready' && course !== null;
  // M02 v1.3: the ⋯ menu holds Edit Details, Edit Schedule and Delete Medicine (red). Pause, stop and the rest stay in Manage.
  const menuActions = course && canWrite ? detailActions(course).filter((a) => a === 'editDetails' || a === 'editSchedule' || a === 'delete') : [];

  return (
    <View style={partStyles.fill} testID="med-detail">
      <View style={{ paddingTop: top }}>
        <TopBar
          testID="med-topbar"
          onBack={p.onBack}
          right={ready && menuActions.length > 0 ? <GlassCircleButton testID="med-more" icon="ellipsis-horizontal" accessibilityLabel={t('med.detail.more')} onPress={() => setMenuOpen(true)} /> : undefined}
        />
      </View>
      <ScrollView contentContainerStyle={[partStyles.page, { paddingBottom: bottom }]}>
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
          loaded({ ...p, course, formatTime }, canWrite)
        )}
      </ScrollView>
      <BottomSheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={t('med.detail.more')} testID="med-detail-menu">
        <View style={styles.gap}>
          {menuActions.map((a) => (
            <ActionRow
              key={a}
              testID={`med-menu-${a}`}
              label={t(a === 'editSchedule' ? 'med.detail.editSchedule' : ACTION_LABEL[a])}
              destructive={a === 'delete'}
              icon={ACTION_ICON[a]}
              disabled={p.busy}
              onPress={() => {
                setMenuOpen(false);
                p.onAction(a);
              }}
            />
          ))}
        </View>
      </BottomSheet>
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

  function loaded(q: MedicineDetailViewProps & { course: CourseDetail; formatTime: (d: Date) => string }, canWrite: boolean) {
    const k = q.course;
    const actions = canWrite ? detailActions(k) : [];
    const meta = [courseMeta(k), k.route].filter(Boolean).join(' · ');
    const entries = [...k.history, ...(q.moreEntries ?? [])];
    const unscheduled = k.whenNeeded || k.source === 'RECORDED';
    const iso = k.schedule;
    const supplement = k.kind === 'supplement';
    const manage = actions.filter((a) => a !== 'logDose' && BOARD_ACTIONS.has(a));
    const instructionLine = [k.foodTiming ? t(`med.m03.food.${k.foodTiming}` as StringKey) : null, k.instructions].filter(Boolean).join(' · ');
    // M02 v1.3: the amount at each time ("1 tablet at 8:00 AM"); the medicine's own amount where a time has none of its own.
    const amountLines: string[] =
      iso && !iso.asNeeded && !k.whenNeeded && iso.times.length > 0
        ? iso.times.flatMap((x) => {
            const amount = iso.amounts?.[x] ?? k.amountPerDose;
            return amount ? [t('med.detail.amountAt', { amount, time: shownScheduleTime(x, iso.timeZone, q.timeZone, q.today).time })] : [];
          })
        : k.amountPerDose
          ? [k.amountPerDose]
          : [];
    const remindersOff = k.status === 'PAUSED' || k.status === 'DISCONTINUED';
    const noteText = k.notes;
    return (
      <>
        <View style={styles.hero} testID="med-detail-header">
          <View style={[styles.tile, { backgroundColor: supplement ? c.bg.tintTeal : c.bg.tintBlue }]}>
            <MedicineIcon form="tablet" supplement={supplement} size="lg" color={supplement ? c.text.teal : c.action.blue} />
          </View>
          <View style={partStyles.fill}>
            <Text variant="title1" style={{ color: c.text.primary }} testID="med-detail-name">
              {k.nameAsWritten}
            </Text>
            {meta ? (
              <Text variant="body" tabular style={{ color: c.text.secondary }} testID="med-detail-meta">
                {meta}
              </Text>
            ) : null}
          </View>
        </View>
        <View style={styles.chips}>
          <StatusChip status={k.status} testID="med-detail-status" />
          <CourseTags course={k} testID="med-detail-tags" />
        </View>

        {k.reactionOnRecord ? (
          <NoteCard
            testID="med-detail-reaction"
            tone="caution"
            icon="warning-outline"
            title={t('med.detail.reactionTitle')}
            body={[reactionLine(k.reactionDetails), t('med.detail.reactionBody')].filter(Boolean).join('\n')}
            action={{ label: t('med.detail.viewReaction'), onPress: q.onViewReaction, testID: 'med-detail-view-reaction' }}
          />
        ) : null}

        {k.status === 'PAUSED' ? (
          <NoteCard
            testID="med-detail-paused"
            tone="caution"
            icon="information-circle-outline"
            title={t('med.detail.pausedNoteTitle', { date: k.pausedSince ? shortDate(k.pausedSince, q.today) : '' })}
            body={`${t('med.detail.pausedNoteBody')}${k.pauseReason ? `\n${t('med.detail.reason', { reason: k.pauseReason })}` : ''}`}
          />
        ) : null}
        {k.status === 'DISCONTINUED' ? (
          <NoteCard
            testID="med-detail-stopped"
            tone="danger"
            icon="information-circle-outline"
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
        {k.status === 'INACTIVE' ? <NoteCard testID="med-detail-inactive" tone="info" icon="information-circle-outline" title={t('med.detail.inactiveTitle')} body={t('med.detail.inactiveBody')} /> : null}
        {k.status === 'INACTIVE' && k.reactionOnRecord ? (
          <Text variant="body" style={[styles.talk, { color: c.text.primary, backgroundColor: c.dose.upcoming.bg }]} testID="med-detail-talk">
            {t('med.detail.talkToDoctor')}
          </Text>
        ) : null}

        <ZoneNote
          show={
            anyZoneDiffers(k.todaysDoses.map((d) => shownDoseTime(d, q.timeZone))) ||
            (!!iso && !iso.asNeeded && iso.times.some((x) => shownScheduleTime(x, iso.timeZone, q.timeZone, q.today).differs))
          }
        />

        {!canWrite ? (
          <Text variant="callout" style={{ color: c.text.secondary }} testID="med-detail-view-only">
            {t('family.viewOnly')}
          </Text>
        ) : null}

        {actions.includes('startTaking') ? (
          <PrimaryButton testID="med-detail-start-taking" label={t('med.detail.startTaking')} onPress={() => q.onAction('startTaking')} disabled={q.busy} />
        ) : null}

        {canWrite && k.status === 'ACTIVE' && k.whenNeeded ? (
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
                k.todaysDoses.map((d) => (
                  <DoseLine key={`${d.scheduledDate}-${d.scheduledTime}`} dose={d} formatTime={q.formatTime} zone={q.timeZone} onPress={canWrite && q.onChangeDose && canChangeDose(d) ? () => q.onChangeDose?.(d) : undefined} />
                ))
              )}
            </GlassCard>
          </View>
        ) : null}

        {k.source !== 'RECORDED' ? (
          <View style={styles.gap} testID="med-detail-how">
            <SectionTitle>{t('med.detail.howTitle')}</SectionTitle>
            <GlassCard padding={0}>
              <HowRow
                testID="med-detail-instructions"
                label={t('med.detail.instructions')}
                value={instructionLine || (k.amountPerDose ? '' : t('med.detail.noInstructions'))}
              />
              {amountLines.length > 0 ? <HowRow testID="med-detail-amounts" divided label={t('med.detail.amount')} value={amountLines.join('\n')} /> : null}
              <HowRow
                testID="med-detail-reminders-row"
                divided
                label={t('med.detail.remindersTitle')}
                value={iso && !iso.asNeeded && !k.whenNeeded ? scheduleTimes(iso, q.timeZone, q.today) : t('med.detail.remindersNoneShort')}
                valueTestID="med-detail-schedule"
                sub={
                  remindersOff
                    ? t(k.status === 'PAUSED' ? 'med.detail.offWhilePaused' : 'med.detail.offWhenStopped')
                    : iso && !iso.asNeeded && !k.whenNeeded
                      ? scheduleSummary({ ...iso, times: [] }).replace(/ · $/, '') || undefined
                      : undefined
                }
                action={
                  k.status === 'ACTIVE' && iso && !k.whenNeeded && actions.includes('editSchedule')
                    ? { label: t('med.detail.edit'), onPress: () => q.onAction('editSchedule'), testID: 'med-detail-edit-reminders' }
                    : undefined
                }
              />
              {k.status === 'ACTIVE' && iso && !iso.asNeeded && !k.whenNeeded ? (
                <View style={[styles.switchRow, styles.rowPad, { borderTopColor: c.bg.divider }]}>
                  <View style={partStyles.fill}>
                    <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                      {t('pn.m02.switch')}
                    </Text>
                    <Text variant="caption" style={{ color: c.text.secondary }} testID="med-detail-reminders">
                      {iso.remindersOn ? t('pn.m02.switchOn') : t('pn.m02.switchOff')}
                    </Text>
                    <ReminderStateLine testID="med-detail-reminder-state" remindersOn={iso.remindersOn} times={iso.times} doses={nextDoses(draftFromCourse(k, q.today), q.today, 10)} today={q.today} />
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
                  </View>
                  {canWrite ? (
                  <TouchSwitch
                    testID="med-detail-reminders-switch"
                    accessibilityLabel={t('pn.m02.switch')}
                    accessibilityState={{ checked: iso.remindersOn, disabled: Boolean(p.busy) || !p.onToggleReminders }}
                    value={iso.remindersOn}
                    disabled={Boolean(p.busy) || !p.onToggleReminders}
                    onValueChange={(on) => p.onToggleReminders?.(on)}
                    trackColor={{ true: c.action.blue, false: c.bg.divider }}
                  />
                  ) : null}
                </View>
              ) : (
                <Text variant="caption" style={[styles.rowPad, { color: c.text.secondary }]} testID="med-detail-reminders">
                  {remindersOff ? t('pn.m02.paused') : t('med.detail.remindersNone')}
                </Text>
              )}
              {iso ? (
                <HowRow
                  testID="med-detail-course"
                  divided
                  label={t('med.detail.courseTitle')}
                  value={t('med.detail.startedOn', { date: shortDate(iso.startDate, q.today) })}
                  sub={iso.endDate ? t('med.detail.endsOn', { date: shortDate(iso.endDate, q.today) }) : t('med.detail.noEndDate')}
                />
              ) : null}
            </GlassCard>
          </View>
        ) : null}

        <View style={styles.gap} testID="med-detail-sources">
          <SectionTitle>{t('med.detail.sourcesTitle')}</SectionTitle>
          <GlassCard padding={0}>
            <View style={[styles.sourceRow, styles.rowPad]}>
              <View style={[styles.sourceTile, { backgroundColor: k.source === 'PRESCRIBED' ? c.bg.tintBlue : c.bg.tintTeal }]}>
                <Icon name={k.source === 'PRESCRIBED' ? 'document-text-outline' : 'person-outline'} size="md" color={k.source === 'PRESCRIBED' ? c.action.blue : c.text.teal} />
              </View>
              <View style={partStyles.fill}>
                <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                  {t(k.source === 'RECORDED' ? 'med.detail.sourceRecorded' : k.source === 'PRESCRIBED' ? 'med.detail.sourcePrescribed' : 'med.detail.sourceAdded', { date: shortDate(k.createdAt.slice(0, 10), q.today) })}
                </Text>
                {k.source === 'PRESCRIBED' ? null : (
                  <Text variant="caption" style={{ color: c.text.secondary }}>
                    {t('med.detail.sourceNoPrescription')}
                  </Text>
                )}
              </View>
            </View>
            {/* Rule 12: what the person or the document wrote stays apart from any normalised name. */}
            <View style={[styles.asWritten, styles.rowPad, { borderTopColor: c.bg.divider }]}>
              <Text variant="callout" style={[styles.rowLabel, { color: c.text.secondary }]}>
                {t(k.source === 'PRESCRIBED' ? 'med.detail.asWritten' : 'med.detail.asEntered')}
              </Text>
              <View style={partStyles.fill}>
                <View style={[styles.code, { backgroundColor: c.dose.upcoming.bg }]}>
                  <Text variant="callout" style={{ color: c.text.primary }} testID="med-detail-as-entered">
                    {k.nameAsWritten}
                  </Text>
                </View>
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {t(k.source === 'PRESCRIBED' ? 'med.detail.asWrittenNote' : 'med.detail.asEnteredNote')}
                </Text>
              </View>
            </View>
          </GlassCard>
        </View>

        {k.takenFor ? (
          <View style={styles.takenFor}>
            <Text variant="callout" style={{ color: c.text.secondary }}>
              {t('med.detail.takenFor')}
            </Text>
            <Text variant="callout" style={{ color: c.text.primary, flex: 1, textAlign: 'right' }}>
              {k.takenFor}
            </Text>
          </View>
        ) : null}

        <View style={styles.gap} testID="med-detail-history">
          <View style={styles.titleRow}>
            <SectionTitle>{unscheduled ? t('med.detail.loggedTitle') : t('med.detail.historyTitle')}</SectionTitle>
            {q.canLoadMore && q.onLoadMore ? (
              <Pressable testID="med-detail-more" accessibilityRole="button" accessibilityLabel={t('med.detail.seeAll')} onPress={q.onLoadMore} hitSlop={8}>
                <Text variant="bodyStrong" style={{ color: c.text.link }}>
                  {q.loadingMore ? t('med.m03.saving') : t('med.detail.seeAll')}
                </Text>
              </Pressable>
            ) : null}
          </View>
          <GlassCard style={styles.gap}>
            {entries.length === 0 ? (
              <Text variant="callout" style={{ color: c.text.secondary }} testID="med-detail-history-empty">
                {t('med.detail.historyEmpty')}
              </Text>
            ) : (
              entries.map((e) => {
                const row = entryRow(e, q.today, q.timeZone, q.formatTime);
                const recorded = canWrite && q.onChangeDose ? doseFromEntry(k, e, k.schedule?.timeZone ?? q.timeZone) : null;
                return (
                  <Pressable
                    key={e.id}
                    style={styles.entry}
                    testID={`med-entry-${e.id}`}
                    disabled={!recorded}
                    accessibilityRole={recorded ? 'button' : undefined}
                    accessibilityHint={recorded ? t('med.detail.changeHint') : undefined}
                    onPress={recorded ? () => q.onChangeDose?.(recorded) : undefined}
                  >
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
                  </Pressable>
                );
              })
            )}
          </GlassCard>
        </View>

        <View style={styles.gap} testID="med-detail-notes">
          <SectionTitle>{t('med.detail.notesTitle')}</SectionTitle>
          <GlassCard>
            <View style={styles.notesRow}>
              <View style={partStyles.fill}>
                <Text variant="body" style={{ color: noteText ? c.text.primary : c.text.secondary }}>
                  {noteText ?? t('med.detail.noNotes')}
                </Text>
                <Text variant="caption" style={{ color: c.text.tertiary }}>
                  {t('med.detail.notesPrivate')}
                </Text>
              </View>
              {actions.includes('editDetails') ? (
                <Pressable testID="med-detail-notes-edit" accessibilityRole="button" accessibilityLabel={t('med.detail.notesEdit')} disabled={q.busy} onPress={() => q.onAction('editDetails')} hitSlop={8} style={styles.linkTap}>
                  <Text variant="bodyStrong" style={{ color: c.text.link }}>
                    {t(noteText ? 'med.detail.edit' : 'med.detail.add')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </GlassCard>
        </View>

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

        {manage.length > 0 ? (
          <View style={styles.gap} testID="med-detail-manage">
            <SectionTitle>{t('med.detail.manageTitle')}</SectionTitle>
            {q.workFailed ? (
              <Text variant="callout" style={{ color: c.text.error }} testID="med-detail-work-failed" accessibilityRole="alert">
                {t('med.detail.workFailed')}
              </Text>
            ) : null}
            <GlassCard padding={0}>
              {manage.map((a, i) => (
                <View key={a} style={i > 0 ? [styles.manageDivider, { borderTopColor: c.bg.divider }] : undefined}>
                  <Pressable
                    testID={`med-action-${a}`}
                    accessibilityRole="button"
                    accessibilityLabel={t(a === 'editSchedule' ? 'med.detail.editReminderTimes' : ACTION_LABEL[a])}
                    accessibilityState={{ disabled: Boolean(q.busy) }}
                    disabled={q.busy}
                    onPress={() => q.onAction(a)}
                    style={({ pressed }) => [styles.manageRow, pressed && partStyles.dim]}
                  >
                    <Icon name={ACTION_ICON[a] ?? 'chevron-forward'} size="md" color={a === 'stop' ? c.text.error : c.text.link} />
                    <Text variant="bodyStrong" style={{ color: a === 'stop' ? c.text.error : c.text.link, flex: 1 }}>
                      {t(a === 'editSchedule' ? 'med.detail.editReminderTimes' : ACTION_LABEL[a])}
                    </Text>
                    <Icon name="chevron-forward" size="md" color={a === 'stop' ? c.text.error : c.text.tertiary} />
                  </Pressable>
                </View>
              ))}
            </GlassCard>
            <Text variant="caption" style={{ color: c.text.secondary }} testID="med-detail-footnote">
              {t('med.detail.manageFootnote')}
            </Text>
          </View>
        ) : null}
      </>
    );
  }
}

/** The schedule's times as the phone's clock says them, in the phone's time only (D7). */
function scheduleTimes(s: NonNullable<CourseDetail['schedule']>, deviceZone: string, today: string): string {
  if (s.everyHours) return scheduleSummary(s);
  return s.times.map((x) => shownScheduleTime(x, s.timeZone, deviceZone, today).time).join(' · ');
}

/** One row of the How to take card: the label at the left, the value and a small line under it, an optional link at the right. */
function HowRow({
  label,
  value,
  sub,
  action,
  divided = false,
  testID,
  valueTestID,
}: {
  label: string;
  value: string;
  sub?: string;
  action?: { label: string; onPress: () => void; testID?: string };
  divided?: boolean;
  testID?: string;
  valueTestID?: string;
}) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} style={[styles.howRow, styles.rowPad, divided ? { borderTopColor: c.bg.divider, borderTopWidth: StyleSheet.hairlineWidth } : null]}>
      <Text variant="callout" style={[styles.rowLabel, { color: c.text.secondary }]}>
        {label}
      </Text>
      <View style={partStyles.fill}>
        {value ? (
          <Text variant="body" tabular style={{ color: c.text.primary }} testID={valueTestID}>
            {value}
          </Text>
        ) : null}
        {sub ? (
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {sub}
          </Text>
        ) : null}
      </View>
      {action ? (
        <Pressable testID={action.testID} accessibilityRole="button" accessibilityLabel={action.label} onPress={action.onPress} hitSlop={8} style={styles.linkTap}>
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** One of today's doses: time and group at the left, the server's word as a chip at the right with "at 8:12 AM" under it. No Taken or Skip button (T3 owns Today). */
function DoseLine({ dose, formatTime, zone, onPress }: { dose: Dose; formatTime: (d: Date) => string; zone: string; onPress?: () => void }) {
  const { color: c } = useTheme();
  const stacked = useFontScale() > STACK_AT_FONT_SCALE;
  const state = doseDisplayState(dose);
  const sub = chipSubLine(state, formatTime);
  const key = dose.scheduledTime.replace(':', '');
  // PF-06: "by Asha" when a manager recorded it (the server sends who; never worked out here).
  const by = dose.entry?.status === 'taken' && dose.entry.recordedBy && !dose.entry.recordedBy.isYou ? dose.entry.recordedBy.name : null;
  return (
    <Pressable
      style={[styles.entry, stacked && styles.entryStacked]}
      testID={`med-dose-${key}`}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityHint={onPress ? t('med.detail.changeHint') : undefined}
      onPress={onPress}
    >
      <View style={partStyles.fill}>
        <Text variant="bodyStrong" tabular style={{ color: c.text.primary }}>
          {shownDoseTime(dose, zone).time}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`med-dose-${key}-detail`}>
          {[t(`med.detail.group.${dose.group}` as StringKey), doseAmount(dose)].filter((x) => x).join(' · ')}
        </Text>
      </View>
      <View style={styles.chipCol}>
        <DoseChip state={state} formatTime={formatTime} wordOnly testID={`med-dose-${key}-status`} />
        {sub ? (
          <Text variant="chip" tabular style={{ color: c.text.tertiary }} testID={`med-dose-${key}-sub`}>
            {sub}
          </Text>
        ) : null}
        {by ? (
          <Text variant="chip" style={{ color: c.text.tertiary }} testID={`med-dose-${key}-by`}>
            {t('fam.by', { name: by })}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.md },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tile: { width: 60, height: 60, borderRadius: radius.iconChip + 4, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
  talk: { padding: space.lg, borderRadius: radius.card },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  entry: { flexDirection: 'row', alignItems: 'center', gap: space.md, justifyContent: 'space-between' },
  entryStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  chipCol: { alignItems: 'flex-end', gap: 3, flexShrink: 0 },
  howRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  rowPad: { paddingHorizontal: space.lg, paddingVertical: space.md },
  rowLabel: { width: 104, flexShrink: 0 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  everyLine: { flexDirection: 'row', gap: space.xs },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sourceTile: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  asWritten: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  code: { alignSelf: 'flex-start', borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 2, marginBottom: 2 },
  takenFor: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  notesRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  linkTap: { minHeight: 44, justifyContent: 'center' },
  manageRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingHorizontal: space.lg },
  manageDivider: { borderTopWidth: StyleSheet.hairlineWidth },
});

export { Icon };
