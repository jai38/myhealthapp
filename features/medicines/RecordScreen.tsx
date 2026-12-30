// M04 container: the draft and the save. POST /medicine-records makes a course with its dose
// entries and no schedule. Nothing is sent until Save; a second tap while saving is ignored.
// Undo (on the tab) deletes the course just made, so no entry is left behind.
import { toTabs } from '../shell/tabsNav';
import { useUnsaved } from '../shell/useUnsaved';
import { useHardwareBack } from '../shell/useHardwareBack';
import React, { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { t } from '../../design/strings';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import type { Course } from '../../services/medicines/medicine-types';
import { useConnectivity } from '../../services/network/useConnectivity';
import { deviceTimeZone } from './medicineFormat';
import { todayFor } from './medicineModel';
import { medicineNotice, type MedicineNoticeStore } from './medicineNotice';
import { emptyRecord, recordBody, recordFromCourse, recordIsDirty, recordIssue, sameNameCourse, savedWhen, type RecordDraft } from './recordModel';
import { RecordView } from './RecordView';
import { ReactionNotice, useAllergyMatches } from './reactionNotice';
import { useCurrentProfile } from '../family/CurrentProfileProvider';
import { healthProfileApi, type HealthProfileApi } from '../../services/profile/health-profile-service';
import { authService } from '../../services/auth/auth-service';
import { systemNow } from '../../services/time/system-now';
import { useClientCourseId } from './useClientCourseId';

export interface RecordNav {
  leave: () => void;
  /** View Reaction: opens that entry in PR-02 and returns here on Back. */
  viewReaction?: (allergyId: string) => void;
}

export function useRecordNav(): RecordNav {
  const router = useRouter();
  return {
    leave: () => (router.canGoBack() ? router.back() : toTabs('/medications')),
    // NAV-02: Allergies is in the Profile tab, under this form.
    viewReaction: (id) => toTabs({ pathname: '/allergies', params: { id } }, { askIfUnsaved: true }),
  };
}

type Api = Pick<MedicinesApi, 'recordMedicine' | 'getCourse' | 'listCourses'>;

export function RecordContainer({
  fromId,
  nav,
  api = medicinesApi,
  notices = medicineNotice,
  now = systemNow,
  initial,
  allergyApi = healthProfileApi,
  allergyDelayMs,
  firstName,
}: {
  fromId?: string;
  nav: RecordNav;
  api?: Api;
  notices?: MedicineNoticeStore;
  now?: () => number;
  initial?: RecordDraft;
  allergyApi?: Pick<HealthProfileApi, 'matchAllergies'>;
  allergyDelayMs?: number;
  firstName?: string;
}) {
  const offline = useConnectivity().status === 'offline';
  const tz = deviceTimeZone();
  const [draft, setDraft] = useState<RecordDraft>(initial ?? emptyRecord());
  const [existing, setExisting] = useState<Course[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const busy = useRef(false);
  const withCourseId = useClientCourseId();

  // I Took This / Record Another Dose: name, strength, form and amount from the earlier entry. Dates stay empty.
  useEffect(() => {
    if (!fromId) return;
    let live = true;
    api
      .getCourse(fromId, tz)
      .then((c) => live && setDraft(recordFromCourse(c)))
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromId]);

  // For the "you also have this" line only. A failure just means no line.
  useEffect(() => {
    let live = true;
    Promise.all((['scheduled', 'paused', 'history'] as const).map((tab) => api.listCourses(tab, 'all')))
      .then((lists) => live && setExisting(lists.flatMap((l) => l.courses)))
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const issue = recordIssue(draft, now(), tz);
  const same = sameNameCourse(existing, draft.name);
  // M04 §4.2: a recorded reaction shows its card and "How you felt"; Save stays allowed (the dose was already taken).
  const reactionMatches = useAllergyMatches(draft.name, allergyApi, allergyDelayMs);
  const reactionOnRecord = reactionMatches.length > 0;
  // A managed profile is named (T07-03): the entry goes to them, not to the person signed in.
  const { isManaged, current } = useCurrentProfile();
  const who = firstName ?? ((isManaged ? current?.name : authService.getSession()?.fullName) ?? '').trim().split(/\s+/)[0] ?? '';

  const back = () => (recordIsDirty(draft) && !fromId ? setDiscardOpen(true) : nav.leave());
  useHardwareBack(back);
  useUnsaved(recordIsDirty(draft) && !fromId);

  const save = async () => {
    if (busy.current || recordIssue(draft, now(), tz) !== null || offline) return;
    busy.current = true;
    setSaving(true);
    setSaveFailed(false);
    try {
      const made = await api.recordMedicine(withCourseId(recordBody(reactionOnRecord ? draft : { ...draft, felt: '' }, tz)));
      notices.set({
        message: t('med.m04.saved', { name: made.nameAsWritten, when: savedWhen(draft, todayFor(now(), tz)) }),
        undoCourseId: made.id,
      });
      nav.leave();
    } catch {
      setSaveFailed(true);
      busy.current = false;
      setSaving(false);
    }
  };

  return (
    <RecordView
      draft={draft}
      onDraft={(d) => {
        setDraft(d);
        setSaveFailed(false);
      }}
      issue={issue}
      sameName={same ? same.nameAsWritten : null}
      firstName={who}
      reactionOnRecord={reactionOnRecord}
      reactionSlot={<ReactionNotice matches={reactionMatches} onView={(id) => nav.viewReaction?.(id)} />}
      onBack={back}
      onSave={() => void save()}
      saving={saving}
      saveFailed={saveFailed}
      offline={offline}
      discardOpen={discardOpen}
      onDiscard={() => {
        setDiscardOpen(false);
        nav.leave();
      }}
      onKeepEditing={() => setDiscardOpen(false)}
    />
  );
}

export default function RecordScreen() {
  const nav = useRecordNav();
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <RecordContainer fromId={typeof from === 'string' ? from : undefined} nav={nav} />;
}
