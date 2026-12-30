// S06 Today and the S07 dose update (Phase v2-6 T3), over GET /today. Clinical rules (CLAUDE.md 10-15):
// - A dose becomes Taken only when the person taps Mark as Taken, or saves "Yes, I took it" in S07.
//   Mark as Taken logs the current time and offers Undo for about 5 seconds; Undo deletes that entry.
// - An unrecorded past dose shows Not confirmed. Nothing here marks a dose Missed or Taken.
// - Statuses come from the server (D2). Paused, stopped, completed and when-needed medicines never
//   reach this screen.
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { ReadingToastHost } from '../measurements/ReadingToastHost';
import { Screen } from '../../design/components/Foundations/Screen';
import { Text } from '../../design/components/Foundations/Text';
import { Button } from '../../design/components/Actions/Button';
import { useCanWrite, useCurrentProfile } from '../family/CurrentProfileProvider';
import { FamilyTodayNotes } from '../family/FamilyTip';
import { UndoToast } from '../../design/components/Actions/UndoToast';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { GlassCard, GroupHeader, NoticeSlot } from '../../design/components/Glass';
import { space } from '../../design/tokens';
import { t } from '../../design/strings';
import type { Dose, TodayCompact } from '../../services/medicines/medicine-types';
import type { IntakeBody } from '../../services/medicines/medicine-types';
import { medicineOpenTarget } from '../shell/tabs';
import { medicinesApi } from '../../services/medicines/medicines-service';
import { initialProcessingStatus, previewDoseUpdate, previewGetStarted } from '../dev-preview/previewSeam';
import { useToday, type TodayApi, type TodayOfflineDeps } from './useToday';
import { RecoveryReminderCard, useRecoveryReminder } from '../security/RecoveryReminder';
import { ZoneNote } from '../medicines/ZoneNote';
import { RefusedItem, UnsentLine } from './OfflineParts';
import {
  allDoses,
  canChangeDose,
  canOpenDoseUpdate,
  notDueYet,
  canRecordEarly,
  pickTodayNotice,
  clockIn,
  dayGroups,
  doseKey,
  greetingFor,
  heroModel,
  markTakenDose,
  todayNotices,
} from './todayModel';
import type { DayPart } from './todayModel';
import { GetStartedSheet, ProfileCompletionCard, WelcomeToday } from './WelcomeToday';
import { useHealthProfile } from '../healthProfile/useHealthProfile';
import { firstName, profileCard } from '../healthProfile/healthProfileModel';
import { authService } from '../../services/auth/auth-service';
import { ApiError } from '../../services/api/client';
import { DoseUpdateSheet } from './DoseUpdateSheet';
import { ReviewRow } from './ReviewRow';
import { useRecordsToReview } from './useRecordsToReview';
import {
  CompactRow,
  DoseRow,
  TodayGreetingV4,
  TodayGroupCard,
  TodayHero,
  TodayQuickActionsV4,
  TodaySkeleton,
} from './TodayParts';
import { anyZoneDiffers, clock, dateInZone, deviceTimeZone, shortDate, hhmmInZone, shownDoseTime } from '../medicines/medicineFormat';
import { TodayReminderCardView, useTodayReminderCard } from '../notifications/TodayReminderCard';
import { openAllowStep } from '../../services/reminders/allowStep';
import { refreshBell } from '../notificationCentre/useBell';
import { ScheduleBackCardView, useScheduleBack } from './ScheduleBackCard';
import type { NotificationsApi } from '../../services/notifications/notifications-client';
import type { MedicinesApi } from '../../services/medicines/medicines-service';
import { MedicineAddSheet, useAddChoiceNav } from '../medicines/MedicineAddSheet';

const SAVED_NOTICE_MS = 4000;

export default function HomeScreen({
  api,
  now,
  notifications,
  offlineQueue,
  accountApi,
}: { api?: TodayApi; now?: () => number; notifications?: Pick<NotificationsApi, 'list' | 'dismiss'>; offlineQueue?: TodayOfflineDeps; accountApi?: Parameters<typeof useRecoveryReminder>[0] } = {}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState<ReadonlySet<DayPart>>(new Set());
  const [undo, setUndo] = useState<{ run: () => Promise<void>; message: string } | null>(null);
  const [notDue, setNotDue] = useState<Dose | null>(null);
  // T03-12: the medicine behind a refused update, which may no longer be on Today.
  const [refusedCourses, setRefusedCourses] = useState<Record<string, { nameAsWritten: string; status: string }>>({});
  const [menuFor, setMenuFor] = useState<Dose | null>(null);
  const [updating, setUpdating] = useState<Dose | null>(null);
  const [listFor, setListFor] = useState<string | null>(null);
  const [getStartedOpen, setGetStartedOpen] = useState(previewGetStarted());
  const [addOpen, setAddOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  // Phase 12: a profile that is View only records and confirms nothing, even before the new screens exist.
  const canWrite = useCanWrite();
  // Own account only: not shown while viewing someone else's profile.
  const isManaged = useCurrentProfile().isManaged;
  const recoveryReminder = useRecoveryReminder(accountApi, !isManaged && authService.getSession()?.kind === 'phone');
  const health = useHealthProfile();
  const toReview = useRecordsToReview();
  const openReviewList = () => router.push('/documents?filter=pending');
  const session = authService.getSession();
  // D12: "Reminders can't reach you". Worked out on this phone; hiding it for 7 days changes no dose.
  const remindersCard = useTodayReminderCard(api, now);
  // NB-01: the bell count is read again each time Today comes into focus.
  const scheduleBack = useScheduleBack({ api: notifications, medicines: api as unknown as Pick<MedicinesApi, 'listCourses' | 'setReminders'> | undefined });
  const reloadScheduleBack = scheduleBack.reload;
  useFocusEffect(
    useCallback(() => {
      void refreshBell(notifications ? { api: notifications } : {}).then(reloadScheduleBack);
    }, [notifications, reloadScheduleBack]),
  );

  const { screenState, today, staleDay, failed, isOffline, lastUpdatedAt, nowMs, retry, markTaken, undoTaken, saveUpdate, unsentKeys, unsentCount, refused, dismissRefused } =
    useToday(api, now, offlineQueue);
  const uploading = initialProcessingStatus();
  const refusedIds = refused.map((r) => r.courseId).join(' ');
  useEffect(() => {
    const getCourse = (api ?? medicinesApi).getCourse;
    if (!refusedIds || isOffline || !getCourse) return;
    let alive = true;
    for (const id of new Set(refusedIds.split(' '))) {
      void getCourse(id, today?.timeZone ?? deviceTimeZone())
        .then((c) => alive && setRefusedCourses((cur) => ({ ...cur, [id]: { nameAsWritten: c.nameAsWritten, status: c.status } })))
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
    // The zone does not change what a course is called.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refusedIds, isOffline, api]);
  const isProcessing = uploading !== null;

  // Dev preview only (null in release): open S07 for one dose once it has loaded.
  const previewSheet = previewDoseUpdate();
  const [previewOpened, setPreviewOpened] = useState(false);
  useEffect(() => {
    if (!previewSheet || previewOpened || !today) return;
    const dose = allDoses(today).find((d) => doseKey(d) === previewSheet.doseId);
    if (dose) {
      setPreviewOpened(true);
      setUpdating(dose);
    }
  }, [previewSheet, previewOpened, today]);

  const zone = today?.timeZone ?? 'Asia/Kolkata';
  const formatTime = clockIn(zone);
  const hero = heroModel(screenState, today);
  const markTakenKeyDose = today ? markTakenDose(today) : null;
  const markTakenKey = markTakenKeyDose && canWrite ? doseKey(markTakenKeyDose) : null;
  const listRow: TodayCompact | null = today?.compact.find((c) => c.courseId === listFor) ?? null;

  const notices = todayNotices({
    toastVisible: undo !== null,
    loadError: screenState === 'error' || (failed && !isOffline) ? t('feedback.errorBody') : null,
    uploading,
    saved: savedNotice,
  });

  const openUpload = () => router.push('/add-record');
  const openManualAdd = () => router.push('/medicine/schedule');
  // Owner's phone feedback (30 Dec 2026): the "Add Medication" Quick Action offers the Medications tab's three choices
  // (Scan a Prescription, Schedule, Record a Medicine Taken), not Schedule straight away.
  const openAddChoice = useAddChoiceNav();
  const openAddMedication = () => setAddOpen(true);
  const openAddReading = () => router.push('/measurements/add');
  const openMedicine = (dose: Dose) => router.push(medicineOpenTarget(dose.courseId));
  // S07 opens only for a Due now or Not confirmed dose; other rows open the medicine.
  const openRow = (dose: Dose) => {
    if (canWrite && (canOpenDoseUpdate(dose) || canChangeDose(dose))) {
      setListFor(null);
      setUpdating(dose);
    } else if (canWrite && notDueYet(dose, nowMs)) {
      setListFor(null);
      setNotDue(dose);
    } else openMedicine(dose);
  };

  // S07 Save: records exactly what the person chose, then offers Undo. Throws when not saved, so the sheet offers Retry.
  const onSave = async (dose: Dose, body: IntakeBody) => {
    const run = await saveUpdate(dose, body);
    setUpdating(null);
    const message = t('doseUpdate.saved', { name: dose.nameAsWritten || t('today.unknownMedicine') });
    if (run) setUndo({ run, message });
    else {
      setSavedNotice(message);
      setTimeout(() => setSavedNotice(null), SAVED_NOTICE_MS);
    }
  };

  // Mark as Taken: the person's explicit tap logs the current time, then offers Undo.
  const onMarkTaken = async (dose: Dose) => {
    if (!canWrite) return;
    try {
      const saved = await markTaken(dose);
      const time = formatTime(new Date((now ?? Date.now)()));
      setUndo({ run: () => undoTaken(saved.entryId, saved.before), message: t('today.markedTaken', { name: dose.nameAsWritten, time }) });
    } catch (e) {
      const notStarted = e instanceof ApiError && e.code === 'COURSE_NOT_STARTED';
      Alert.alert(t('status.doseActionFailedTitle'), t(notStarted ? 'med.err.notStarted' : 'status.doseActionFailedBody'));
    }
  };

  const onUndo = async () => {
    const current = undo;
    setUndo(null);
    if (!current) return;
    try {
      await current.run();
    } catch {
      Alert.alert(t('status.doseActionFailedTitle'), t('status.doseActionFailedBody'));
    }
  };

  const toggle = (part: DayPart) =>
    setExpanded((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(part)) nextSet.delete(part);
      else nextSet.add(part);
      return nextSet;
    });

  const showDay = screenState === 'due' || screenState === 'allDone' || screenState === 'nothingDue';
  const card = profileCard(health.profile?.completeness);
  const openProfileCard = () => router.push('/health-profile?mode=missing');
  const welcome = screenState === 'newUser';
  const hour = Number(hhmmInZone(nowMs, zone).slice(0, 2));
  const greeting = greetingFor(hour, session?.fullName);

  // DA-09: Today answers "what do I take now?" first. One notice card at a time, the most urgent first (reminders that
  // can't reach the phone, then reminders to turn back on, then the recovery code), and on a day with doses it sits
  // under them, never above the next dose.
  const noticeKind = pickTodayNotice({ reminders: remindersCard.reason != null, scheduleBack: Boolean(scheduleBack.item), recovery: recoveryReminder.show });
  const noticeCard = noticeKind === 'reminders' && remindersCard.reason ? (
    <TodayReminderCardView reason={remindersCard.reason} onFix={() => (remindersCard.reason === 'not_allowed' ? openAllowStep() : router.push('/reminders-help'))} onNotNow={() => void remindersCard.dismiss()} />
  ) : noticeKind === 'scheduleBack' ? (
    <ScheduleBackCardView
      busy={scheduleBack.busy}
      failed={scheduleBack.failed}
      onCheck={() => {
        void scheduleBack.finish();
        router.push('/medications');
      }}
      onTurnOnAll={() => void scheduleBack.turnOnAll()}
    />
  ) : noticeKind === 'recovery' ? (
    <RecoveryReminderCard onSetUp={() => router.push('/privacy-security?view=recovery')} onNotNow={recoveryReminder.dismiss} />
  ) : null;

  return (
    <Screen
      testID="today-screen"
      overlay={
        <UndoToast
          visible={undo !== null}
          message={undo?.message ?? ''}
          onUndo={() => void onUndo()}
          onDismiss={() => setUndo(null)}
          testID="today-undo-toast"
        />
      }
    >
      <View style={styles.page}>
        {isOffline ? (
          <Text variant="caption" tone="secondary" tabular testID="today-offline-note" accessibilityLiveRegion="polite">
            {lastUpdatedAt !== null ? t('feedback.offlineSlimUpdated', { time: formatTime(new Date(lastUpdatedAt)) }) : t('feedback.offlineSlim')}
          </Text>
        ) : null}
        <FamilyTodayNotes />
        {welcome ? null : <TodayGreetingV4 text={t(greeting.key, greeting.params)} />}
        {/* DA-09: on a day with doses, the one notice card sits under the doses (below). */}
        {showDay && today ? null : recoveryReminder.show ? (
          <RecoveryReminderCard onSetUp={() => router.push('/privacy-security?view=recovery')} onNotNow={recoveryReminder.dismiss} />
        ) : null}


        <NoticeSlot
          testID="today-notice"
          notices={notices}
          action={{ label: t('common.retry'), onPress: () => void retry(), forKind: 'error' }}
        />

        {screenState === 'loading' ? <TodaySkeleton /> : null}

        {welcome ? (
          <WelcomeToday
            firstName={firstName(session?.fullName)}
            profileCard={card}
            onOpenProfileCard={openProfileCard}
            onGetStarted={() => setGetStartedOpen(true)}
            onUpload={openUpload}
            onAddMedication={openAddMedication}
            onAddReading={openAddReading}
            reviewRow={<ReviewRow count={toReview} offline={isOffline} onPress={openReviewList} />}
          />
        ) : null}

        {showDay && today ? (
          <>
            {staleDay ? (
              <Text variant="bodyStrong" testID="today-stale-day" accessibilityLiveRegion="polite">
                {t('today.staleDay', { date: shortDate(staleDay, dateInZone(nowMs, zone)) })}
              </Text>
            ) : null}
            <TodayHero model={hero} label={staleDay ? t('today.staleHeroLabel', { date: shortDate(staleDay, dateInZone(nowMs, zone)) }) : undefined} />
            <UnsentLine count={unsentCount} />
            {refused.map((r) => {
              const course = refusedCourses[r.courseId];
              const doses = allDoses(today);
              const dose = doses.find((d) => d.courseId === r.courseId && d.scheduledDate === r.scheduledDate && d.scheduledTime === r.scheduledTime) ?? doses.find((d) => d.courseId === r.courseId);
              const shown = dose && dose.scheduledDate === r.scheduledDate && dose.scheduledTime === r.scheduledTime ? shownDoseTime(dose, zone).time : clock(r.scheduledTime);
              return (
                <RefusedItem
                  key={r.id}
                  id={r.id}
                  name={dose?.nameAsWritten || course?.nameAsWritten || t('today.unknownMedicine')}
                  stopped={r.reason !== 'exists' && course?.status === 'DISCONTINUED'}
                  paused={r.reason !== 'exists' && course?.status === 'PAUSED'}
                  time={shown}
                  notStarted={r.reason === 'notStarted'}
                  onOk={() => void dismissRefused(r.id)}
                />
              );
            })}
            <ZoneNote show={anyZoneDiffers(allDoses(today).map((d) => shownDoseTime(d, zone)))} testID="today-zone-note" />
            {dayGroups(today).map((group) => (
              <TodayGroupCard
                key={group.part}
                part={group.part}
                doses={group.doses}
                expanded={expanded.has(group.part)}
                onToggle={() => toggle(group.part)}
                markTakenKey={markTakenKey}
                markTakenDisabledReason={null}
                unsentKeys={unsentKeys}
                onMarkTaken={(dose) => void onMarkTaken(dose)}
                onOpen={openRow}
                onMore={setMenuFor}
                formatTime={formatTime}
                zone={zone}
              />
            ))}
            {noticeCard}
            <ReviewRow count={toReview} offline={isOffline} onPress={openReviewList} />
            {today.compact.length > 0 ? (
              <View style={styles.group} testID="today-compact">
                <GroupHeader title={t('today.compactTitle')} />
                <GlassCard padding={space.md}>
                  {today.compact.map((row) => (
                    <CompactRow key={row.courseId} row={row} onOpen={(r) => setListFor(r.courseId)} />
                  ))}
                </GlassCard>
              </View>
            ) : null}
            <TodayQuickActionsV4 onUpload={openUpload} onAdd={openAddMedication} onAddReading={openAddReading} disabled={isProcessing || !canWrite} />
            {card ? <ProfileCompletionCard model={card} onPress={openProfileCard} /> : null}
          </>
        ) : null}
      </View>

      <BottomSheet
        visible={menuFor !== null}
        onClose={() => setMenuFor(null)}
        title={menuFor?.nameAsWritten}
        testID="today-row-menu"
      >
        <View style={styles.menu}>
          {menuFor && canWrite && (canOpenDoseUpdate(menuFor) || canChangeDose(menuFor)) ? (
            <Button
              label={t('today.updateDose')}
              onPress={() => {
                const dose = menuFor;
                setMenuFor(null);
                setUpdating(dose);
              }}
              testID="today-row-menu-update"
            />
          ) : null}
          {menuFor && canWrite && canRecordEarly(menuFor, nowMs) ? (
            <Button
              label={t('today.recordEarly')}
              onPress={() => {
                const dose = menuFor;
                setMenuFor(null);
                setUpdating(dose);
              }}
              testID="today-row-menu-early"
            />
          ) : null}
          {menuFor ? (
            <Button
              label={t('today.openMedicine')}
              variant="secondary"
              onPress={() => {
                const dose = menuFor;
                setMenuFor(null);
                openMedicine(dose);
              }}
              testID="today-row-menu-open"
            />
          ) : null}
        </View>
      </BottomSheet>

      <BottomSheet visible={listRow !== null} onClose={() => setListFor(null)} title={listRow?.nameAsWritten} testID="today-compact-list">
        <View style={styles.menu}>
          {listRow?.doses.map((dose) => (
            <DoseRow key={doseKey(dose)} dose={dose} formatTime={formatTime} zone={zone} onOpen={openRow} unsent={unsentKeys.has(doseKey(dose))} testID={`today-list-row-${doseKey(dose)}`} />
          ))}
        </View>
      </BottomSheet>

      <BottomSheet visible={notDue !== null} onClose={() => setNotDue(null)} title={t('today.notDueTitle')} testID="today-not-due">
        <View style={styles.menu}>
          {notDue ? (
            <>
              <Text variant="callout">
                {t('today.notDueBody', { name: notDue.nameAsWritten || t('today.unknownMedicine'), time: shownDoseTime(notDue, zone).time })}
              </Text>
              <Button
                label={t('today.openMedicine')}
                variant="secondary"
                onPress={() => {
                  setNotDue(null);
                  openMedicine(notDue);
                }}
                testID="today-not-due-open"
              />
            </>
          ) : null}
        </View>
      </BottomSheet>

      <DoseUpdateSheet
        dose={updating}
        nowMs={nowMs}
        offline={isOffline}
        formatTime={formatTime}
        zone={zone}
        onClose={() => setUpdating(null)}
        onSave={onSave}
        initialDraft={previewSheet && updating && doseKey(updating) === previewSheet.doseId ? previewSheet.draft : undefined}
      />

      <MedicineAddSheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        onChoose={(choice) => {
          setAddOpen(false);
          openAddChoice(choice);
        }}
        testID="today-add-sheet"
        idPrefix="today-add"
      />

      <GetStartedSheet
        visible={getStartedOpen}
        onClose={() => setGetStartedOpen(false)}
        onRecord={() => {
          setGetStartedOpen(false);
          openUpload();
        }}
        onMedication={() => {
          setGetStartedOpen(false);
          openManualAdd();
        }}
        onReading={() => {
          setGetStartedOpen(false);
          openAddReading();
        }}
      />
      <ReadingToastHost />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl, paddingTop: space.sm },
  group: { gap: space.md },
  menu: { gap: space.md, paddingVertical: space.md },
});
