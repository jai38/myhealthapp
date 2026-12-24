// The reading flow (Plan v2 Phase 5 T2, S-RX-03 and S-RX-05): after S-RX-01 makes a record, this
// screen reads it, asks the person to confirm the type, then to check what was read, then saves.
// The same screen opens a saved record for Continue Verification.
//
// Rules this container keeps:
//   - AI output is a draft. Only a tap confirms anything: the type (Confirm Type, a type in a list),
//     an item (Confirm), a group (Confirm Details). Time, polling and finishing a reading never do.
//   - The server decides every status; the app shows what it sent and never works one out (D3).
//   - Identity comes from the token: no call sends a patient id. Nothing here logs health data.
//   - Saving starts no medicine, schedule, reminder, task or dose (D6). A retried save is the same
//     save: the server answers with the same record (AT-03-17).
import { saveErrorText } from '../../services/api/save-error';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as RN from 'react-native';
import { StyleSheet, View } from 'react-native';
import { UndoToast } from '../../design/components/Actions/UndoToast';
import { t } from '../../design/strings';
import { space } from '../../design/tokens';
import { ApiError } from '../../services/api/client';
import { ChangedElsewhereBanner, RefreshLoseSheet, isChangedElsewhere, useChangedElsewhere } from '../system/ChangedElsewhere';
import { useConnectivity } from '../../services/network/useConnectivity';
import { healthRecordsApi, type HealthRecordDetail, type HealthRecordsApi, type SaveResult } from '../../services/records/health-records-service';
import type { DocumentType, FieldEdits, ItemChange, LookAlike, Reading, ReadingItem, SaveBody } from '../../services/records/reading-types';
import { NoteCard, ScreenHeader, recordsStyles } from '../recordsLibrary/RecordsParts';
import { PageUrlCache } from '../recordsLibrary/pageUrls';
import { RecordViewer } from '../recordsLibrary/RecordViewer';
import { pdfViewRange } from '../recordsLibrary/viewerMath';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { AddItemSheet } from './AddItemSheet';
import { CheckScreen, type SaveState } from './CheckScreen';
import { ItemSheet, type CropSource } from './ItemSheet';
import { ChangeTypeDialog, DuplicateSheet, KeptRestrictedSheet, KeepRestrictedSheet, LeaveSheet, MismatchSheet, PendingSheet, ReadAgainDialog } from './ReadingSheets';
import { ConfirmTypeView, ReadingView, TypeSheet } from './ReadingViews';
import { SummaryView } from './SummaryView';
import { ReminderChips, useFinishReminder } from '../notifications/FinishReminder';
import { reconcileEntry } from '../reconcile/entryModel';
import {
  activeItems,
  fieldLabel,
  formatDocumentDate,
  flowStage,
  isNotRead,
  isUnresolved,
  needsSaveSheet,
  valueOf,
  saveSummary,
  type Drafts,
} from './readingModel';
import { offerUndo } from '../recordsLibrary/openSavedUndo';
import { readHint } from './typedModel';
import { summaryModel, type SummaryModel } from './summaryModel';
import { groupsFor, type GroupDef } from './typeRegistry';
import { usePageImages } from './usePageImages';
import { useCanWrite, useCurrentProfile } from '../family/CurrentProfileProvider';

export interface ReadingFlowNav {
  /** Back out of the flow (a saved record, nothing to lose). */
  back: () => void;
  /** Today: Done, Discard, Not Mine. */
  goHome: () => void;
  openRecord: (id: string) => void;
  openReview: (id: string, split?: number) => void;
  /** S-RX-04 Review medicines (start 'tests' opens the follow-ups first). */
  openReconcile?: (id: string, start?: 'tests') => void;
}

export interface ReadingFlowProps {
  id: string;
  nav: ReadingFlowNav;
  api?: HealthRecordsApi;
  /** Opens a PDF's short-lived link outside the app. */
  /** How often to ask whether reading has finished. */
  pollMs?: number;
  /** A split made this record: how many documents the file had. */
  split?: number;
  /** "Add details yourself" from the record: go straight to typing. */
  addDetails?: boolean;
}

type TypePurpose = 'choose' | 'change' | 'later' | 'manual';

/** The document's date as Ayoreni read it or the person typed it: the first date field of the details. Null when none. */
function thisDocumentDate(reading: Reading | null): string | null {
  const details = reading ? activeItems(reading).find((i) => i.group === 'details') : undefined;
  return details?.fields.find((f) => f.value && /date$/i.test(f.key))?.value ?? null;
}

export function errorText(error: unknown, fallback = saveErrorText('reading.error')): string {
  if (error instanceof ApiError) {
    if (error.code === 'READING_IN_PROGRESS') return t('reading.inProgress');
    if (error.code === 'AI_READING_OFF') return t('reading.offBody');
  }
  return fallback;
}

/** S-RX-05 (board R05 partial): "Remind me to finish checking" with one-tap chips, then the reminder line. */
function SummaryReminder({ recordId }: { recordId: string }) {
  const reminder = useFinishReminder({ recordId });
  return <ReminderChips reminder={reminder} testID="rec-reminder" />;
}

export default function ReadingFlow({ id, nav, api = healthRecordsApi, pollMs = 3000, split, addDetails }: ReadingFlowProps) {
  const offline = useConnectivity().status === 'offline';
  // Phase 12: View only reads a record but confirms and edits nothing.
  const canWrite = useCanWrite();
  const isManaged = useCurrentProfile().isManaged;
  const [load, setLoad] = useState<'loading' | 'ready' | 'failed' | 'notFound'>('loading');
  const [record, setRecord] = useState<HealthRecordDetail | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const images = usePageImages(api, id);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typeSheet, setTypeSheet] = useState<TypePurpose | null>(null);
  const [keepOne, setKeepOne] = useState(false);
  const [pendingType, setPendingType] = useState<{ type: DocumentType; removeRestriction?: boolean } | null>(null);
  const [restrictedFor, setRestrictedFor] = useState<DocumentType | null>(null);
  const [readAgainAsk, setReadAgainAsk] = useState(false);
  // "Add details yourself" on a record that was never read.
  const [manual, setManual] = useState(false);

  const [itemId, setItemId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Drafts>>({});
  const [sheetBusy, setSheetBusy] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [addGroup, setAddGroup] = useState<GroupDef | null>(null);
  const [addSection, setAddSection] = useState<string | undefined>(undefined);
  const [addInitial, setAddInitial] = useState<{ kind: string; values: Record<string, string>; requireDate?: string } | undefined>(undefined);
  const [itemBusy, setItemBusy] = useState<string | null>(null);
  const [keptSheet, setKeptSheet] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [groupBusy, setGroupBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [removed, setRemoved] = useState<string | null>(null);
  // D15: the record's updatedAt as this screen last saw it: the If-Match of the next item change.
  const stamp = useRef<string | null>(null);

  const [save, setSave] = useState<SaveState>('idle');
  const [pendingSheet, setPendingSheet] = useState(false);
  // Save & Continue / Save & Review Follow-ups: after the save, go on to S-RX-04 instead of the summary.
  const continueTo = useRef<'medicines' | 'followups' | null>(null);
  const [leaveSheet, setLeaveSheet] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [mismatch, setMismatch] = useState<{ name: string | null } | null>(null);
  const [dup, setDup] = useState<LookAlike | null>(null);
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [candidateThumb, setCandidateThumb] = useState<import('../recordsLibrary/RecordDetail').ThumbState | undefined>(undefined);
  const nameDecision = useRef<'mine' | undefined>(undefined);

  const [summary, setSummary] = useState<{ model: SummaryModel; detailsFailed: boolean } | null>(null);
  const [viewer, setViewer] = useState<number | null>(null);

  // ---- Loading ------------------------------------------------------------------------------------

  const fetchAll = useCallback(async () => {
    setLoad('loading');
    try {
      const [rec, read] = await Promise.all([api.getRecord(id), api.getReading(id)]);
      stamp.current = rec.updatedAt;
      setRecord(rec);
      setReading(read);
      setLoad('ready');
    } catch (e) {
      // Another person's record, a deleted one and a bad id all read the same (rule 4).
      setLoad(e instanceof ApiError && e.statusCode === 404 ? 'notFound' : 'failed');
    }
  }, [api, id]);
  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  /** After a write that moves the record's updatedAt but does not answer with it (type, read again): read it again. */
  const refreshStamp = useCallback(async () => {
    try {
      stamp.current = (await api.getRecord(id)).updatedAt;
    } catch {
      /* the next change goes without a header, as before D15 */
      stamp.current = null;
    }
  }, [api, id]);

  // The first page's picture, for the thumbnail on 3A and 3B.
  const firstPage = record?.pages[0];
  const { ensure } = images;
  useEffect(() => {
    if (firstPage && record?.fileType === 'IMAGES') ensure(firstPage.id);
  }, [firstPage, record?.fileType, ensure]);

  // While reading, ask again every few seconds. Offline it waits; coming back online resumes it.
  const isReading = reading?.readingStatus === 'reading';
  useEffect(() => {
    if (!isReading || offline || load !== 'ready') return undefined;
    const handle = setInterval(() => {
      api
        .getReading(id)
        .then((next) => next && setReading(next))
        .catch(() => {});
    }, pollMs);
    return () => clearInterval(handle);
  }, [isReading, offline, load, api, id, pollMs]);

  // ---- Derived --------------------------------------------------------------------------------------

  const type: DocumentType | null = reading?.documentType ?? record?.documentType ?? null;
  const notRead = record ? isNotRead(record, reading) : false;
  // Never read: the choice screen, until the person chooses to type (or already has).
  const typing = notRead && !!reading && !!type && (manual || activeItems(reading).length > 0);
  // A restricted record comes back 'read' with nothing read, whatever its type: it is typed by hand, like a record that
  // was never read, and there is no "Read this document" for it. (A genetic report has its own typed form.)
  const withheld = !notRead && !!record?.isRestricted && reading?.readingStatus === 'read' && !reading.contentRead && type !== 'genetic_report' && flowStage(reading, record) === 'check';
  const withheldTyped = withheld && (manual || activeItems(reading!).some((i) => i.group !== 'details' || i.fields.some((f) => !!f.value)));
  const stage = !record ? 'type' : notRead ? (typing ? 'check' : 'notRead') : withheld && !withheldTyped ? 'notRead' : flowStage(reading, record);
  const saved = record?.saved ?? false;
  const isPdf = record?.fileType === 'PDF';
  const thumb = firstPage ? images.thumbs[firstPage.id] : undefined;
  const sheetItem = reading?.items.find((i) => i.id === itemId) ?? null;
  const requiredGroups = useMemo(() => groupsFor(type).filter((g) => g.required).map((g) => g.group), [type]);
  const groupTitles = useMemo(() => Object.fromEntries(groupsFor(type).map((g) => [g.group, t(g.titleKey)])), [type]);
  const summaryForSheet = reading && stage === 'check' ? saveSummary(reading, type, requiredGroups) : null;

  // The crop for the open item: the page it came from (image records), or a note for a PDF.
  const cropSource: CropSource = useMemo(() => {
    if (!sheetItem || !record) return { kind: 'none' };
    const page = sheetItem.sourcePage;
    if (!page) return { kind: 'none' };
    if (record.fileType === 'PDF') return { kind: 'pdf', page };
    const p = record.pages[page - 1];
    if (!p || !p.imageWidth || !p.imageHeight) return { kind: 'none' };
    return { kind: 'image', thumb: images.thumbs[p.id], pageWidth: p.imageWidth, pageHeight: p.imageHeight, page };
  }, [sheetItem, record, images.thumbs]);
  const cropPageId = sheetItem?.sourcePage && record?.fileType === 'IMAGES' ? record.pages[sheetItem.sourcePage - 1]?.id : undefined;
  useEffect(() => {
    if (cropPageId) ensure(cropPageId);
  }, [cropPageId, ensure]);

  // ---- Reading changes --------------------------------------------------------------------------------

  const applyChange = useCallback((change: ItemChange, added = false) => {
    if (change.recordUpdatedAt) stamp.current = change.recordUpdatedAt;
    setReading((r) => {
      if (!r) return r;
      const exists = r.items.some((i) => i.id === change.item.id);
      const items = exists ? r.items.map((i) => (i.id === change.item.id ? change.item : i)) : [...r.items, change.item];
      const sections = added && r.sections[change.item.group] ? { ...r.sections, [change.item.group]: { ...r.sections[change.item.group]!, decision: null } } : r.sections;
      return { ...r, items, sections, progress: change.reading.progress, verificationStatus: change.reading.verificationStatus };
    });
    setRecord((rec) => (rec ? { ...rec, verificationStatus: change.reading.verificationStatus } : rec));
  }, []);

  const refreshReading = useCallback(async () => {
    try {
      const next = await api.getReading(id);
      if (next) setReading(next);
    } catch {
      /* the screen keeps what it has */
    }
  }, [api, id]);

  // ---- The type ----------------------------------------------------------------------------------------------

  const confirmType = async (next: DocumentType, opts?: { removeRestriction?: boolean }, then?: () => Promise<void>) => {
    if (!canWrite) return setError(t('family.viewOnly'));
    setBusy(true);
    setError(null);
    try {
      const read = await api.confirmType(id, next, opts);
      void refreshStamp();
      setReading(read);
      setRecord((rec) => (rec ? { ...rec, documentType: next, typeConfirmed: true, isRestricted: next === 'genetic_report' ? true : opts?.removeRestriction ? false : rec.isRestricted } : rec));
      setKeepOne(false);
      setShowAll(false);
      if (then) await then();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  /** The person chose a type: from 3B's list, Sheet T, or Save and Check Later. */
  const chooseType = (next: DocumentType, purpose: TypePurpose) => {
    setTypeSheet(null);
    const fromGenetic = (reading?.documentType === 'genetic_report' || record?.isRestricted) && next !== 'genetic_report';
    // Nothing was read, so nothing is thrown away and nothing is read again: no question to ask.
    const changing = purpose === 'change' && !notRead && reading?.typeConfirmed && reading.progress.checked > 0 && next !== reading.documentType;
    if (fromGenetic && reading?.typeConfirmed) {
      setRestrictedFor(next);
      return;
    }
    if (changing) {
      setPendingType({ type: next });
      return;
    }
    void confirmType(next, undefined, purpose === 'later' ? () => doSave({}) : purpose === 'manual' ? async () => setManual(true) : undefined);
  };

  /** "Add details yourself": the type first (nothing is read for it), then the empty form. */
  const startTyping = () => {
    if (!canWrite) return setError(t('family.viewOnly'));
    if (reading?.typeConfirmed && reading.documentType) setManual(true);
    else if (record?.typeConfirmed && record.documentType) chooseType(record.documentType, 'manual');
    else setTypeSheet('manual');
  };
  const startedTyping = useRef(false);
  useEffect(() => {
    if (!addDetails || startedTyping.current || load !== 'ready' || !notRead) return;
    startedTyping.current = true;
    startTyping();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addDetails, load, notRead]);

  const tryAgain = async (discard = false) => {
    setBusy(true);
    setError(null);
    setReadAgainAsk(false);
    try {
      setReading(await api.readAgain(id, discard ? { discardChecked: true } : undefined));
      setManual(false);
      void refreshStamp();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'READING_HAS_CHECKED_ITEMS') setReadAgainAsk(true);
      else setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const doSplit = async () => {
    if (!reading?.mixedFile) return;
    setBusy(true);
    setError(null);
    try {
      const made = await api.splitRecord(id, reading.mixedFile.segments);
      if (made[0]) nav.openReview(made[0].id, made.length);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  // ---- Items -------------------------------------------------------------------------------------------------

  const closeSheet = () => {
    setItemId(null);
    setSheetError(null);
  };
  const draftsFor = (iid: string): Drafts => drafts[iid] ?? {};

  // D15: a change refused with 409 CHANGED_ELSEWHERE wrote nothing. The banner offers Refresh; what the person typed
  // stays in `drafts` until they choose to lose it.
  const hasUnsavedEdits = Object.values(drafts).some((d) => Object.keys(d).length > 0) || addGroup !== null;
  const changedElsewhere = useChangedElsewhere({
    hasUnsaved: hasUnsavedEdits,
    reload: () => {
      setDrafts({});
      setItemId(null);
      setSheetError(null);
      setAddGroup(null);
      setAddError(null);
      setNotice(null);
      void fetchAll();
    },
  });
  /** True when the error was the refusal, and it has been handled. */
  const refused = (e: unknown): boolean => {
    if (!isChangedElsewhere(e)) return false;
    changedElsewhere.mark();
    return true;
  };

  const itemCall = async (fn: () => Promise<ItemChange>, onDone?: (c: ItemChange) => void) => {
    if (!canWrite) return setSheetError(t('family.viewOnly'));
    setSheetBusy(true);
    setSheetError(null);
    try {
      const change = await fn();
      applyChange(change);
      onDone?.(change);
      closeSheet();
    } catch (e) {
      if (refused(e)) closeSheet();
      else if (e instanceof ApiError && e.code === 'UNRESOLVED_FIELDS' && sheetItem && type) {
        const first = (e.details as { fields?: string[] } | undefined)?.fields?.[0];
        setSheetError(first ? t('reading.sheet.resolveFirst', { field: fieldLabel(type, sheetItem, first).toLowerCase() }) : saveErrorText('reading.sheet.failed'));
      } else setSheetError(errorText(e, saveErrorText('reading.sheet.failed')));
    } finally {
      setSheetBusy(false);
    }
  };

  const confirmItem = (edits: FieldEdits) => {
    if (!sheetItem) return;
    void itemCall(() => api.confirmItem(id, sheetItem.id, edits, stamp.current));
  };
  const unableItem = (edits: FieldEdits, unresolved: string[]) => {
    if (!sheetItem) return;
    void itemCall(async () => {
      // What the person typed is kept even when they can't verify the rest.
      if (Object.keys(edits).length > 0) applyChange(await api.editItem(id, sheetItem.id, edits, stamp.current));
      return api.unableItem(id, sheetItem.id, unresolved, stamp.current);
    });
  };
  const removeItem = () => {
    if (!sheetItem) return;
    const gone = sheetItem.id;
    void itemCall(() => api.removeItem(id, gone, stamp.current), () => setRemoved(gone));
  };
  const undoRemove = async () => {
    const gone = removed;
    setRemoved(null);
    if (!gone || !canWrite) return;
    try {
      applyChange(await api.restoreItem(id, gone, stamp.current));
    } catch (e) {
      if (!refused(e)) setNotice(saveErrorText('reading.sheet.failed'));
    }
  };

  const confirmGroup = async (group: string) => {
    if (!canWrite) return setNotice(t('family.viewOnly'));
    setGroupBusy(true);
    setNotice(null);
    try {
      const done = await api.confirmGroup(id, group, stamp.current);
      if (done.recordUpdatedAt) stamp.current = done.recordUpdatedAt;
      await refreshReading();
    } catch (e) {
      if (!refused(e)) setNotice(errorText(e, saveErrorText('reading.sheet.failed')));
    } finally {
      setGroupBusy(false);
    }
  };
  const decide = async (group: string, decision: 'none' | 'unable', kind?: string) => {
    if (!canWrite) return setNotice(t('family.viewOnly'));
    setGroupBusy(true);
    setNotice(null);
    try {
      const done = await api.decideSection(id, group, decision, stamp.current, kind);
      if (done.recordUpdatedAt) stamp.current = done.recordUpdatedAt;
      await refreshReading();
    } catch (e) {
      if (!refused(e)) setNotice(errorText(e, saveErrorText('reading.sheet.failed')));
    } finally {
      setGroupBusy(false);
    }
  };
  const openAdd = (group: GroupDef, opts?: { section?: string; initial?: { kind: string; values: Record<string, string>; requireDate?: string } }) => {
    setAddError(null);
    setAddSection(opts?.section);
    setAddInitial(opts?.initial);
    setAddGroup(group);
  };
  const addItem = async (kind: string, fields: Record<string, string>, section?: string) => {
    if (!addGroup) return;
    if (!canWrite) return setAddError(t('family.viewOnly'));
    setSheetBusy(true);
    setAddError(null);
    try {
      applyChange(await api.addItem(id, { group: addGroup.group, kind, fields, ...(section ? { section } : {}) }, stamp.current), true);
      setAddGroup(null);
    } catch (e) {
      // The sheet stays open with what was typed; the banner behind it offers Refresh.
      if (refused(e)) setAddError(`${t('edge.changedElsewhere')}. ${t('edge.changedBody')}`);
      else setAddError(errorText(e, saveErrorText('reading.sheet.failed')));
    } finally {
      setSheetBusy(false);
    }
  };

  /** Confirm Text, Confirm Total, Unable to Verify on a block, without opening its sheet. Only a tap does it. */
  const quick = async (iid: string, call: () => Promise<ItemChange>) => {
    if (!canWrite) return setNotice(t('family.viewOnly'));
    setItemBusy(iid);
    setNotice(null);
    try {
      applyChange(await call());
    } catch (e) {
      // Something in it still needs the person: open the sheet instead of failing quietly.
      if (e instanceof ApiError && e.code === 'UNRESOLVED_FIELDS') {
        setSheetError(null);
        setItemId(iid);
      } else if (!refused(e)) setNotice(errorText(e, saveErrorText('reading.sheet.failed')));
    } finally {
      setItemBusy(null);
    }
  };

  /** "Add as Separate Result" (v1.1 §3): a new result from the printed previous value, with its own date. */
  const addPrevious = (source: ReadingItem) => {
    const group = groupsFor(type).find((g) => g.group === source.group);
    if (!group) return;
    const previous = valueOf(source, 'previousValue');
    const values: Record<string, string> = {};
    const name = valueOf(source, 'testName');
    const unit = valueOf(source, 'unit');
    if (name) values.testName = name;
    if (previous) values.result = previous;
    if (unit) values.unit = unit;
    closeSheet();
    openAdd(group, { section: source.section, initial: { kind: 'result', values, requireDate: 'testDate' } });
  };

  // ---- Saving ---------------------------------------------------------------------------------------------------

  const finishSave = async (result: Extract<SaveResult, { saved: true }>) => {
    setRecord(result.record);
    const goOn = continueTo.current;
    if (goOn && nav.openReconcile) {
      continueTo.current = null;
      setSave('idle');
      setPendingSheet(false);
      setLeaveSheet(false);
      setMismatch(null);
      setDup(null);
      nav.openReconcile(id, goOn === 'followups' ? 'tests' : undefined);
      return;
    }
    let after: Reading | null = reading;
    let detailsFailed = false;
    try {
      after = await api.getReading(id);
    } catch {
      detailsFailed = true;
    }
    if (after) setReading(after);
    setSummary({ model: summaryModel(result.record, after), detailsFailed });
    if (result.record.documentType === 'genetic_report' || result.record.isRestricted) setKeptSheet(true);
    setSave('idle');
    setPendingSheet(false);
    setLeaveSheet(false);
    setMismatch(null);
    setDup(null);
  };

  async function doSave(body: SaveBody): Promise<void> {
    setSave('saving');
    setDecisionError(null);
    try {
      const merged: SaveBody = { ...body };
      if (nameDecision.current && !merged.nameDecision) merged.nameDecision = nameDecision.current;
      const result = await api.saveRecord(id, merged);
      if (result.saved) {
        await finishSave(result);
        return;
      }
      setSave('idle');
      setPendingSheet(false);
      setLeaveSheet(false);
      if (result.reason === 'opened_saved') {
        setDup(null);
        // The server hid this new upload: the saved record offers Undo for 10 minutes (T05-13).
        offerUndo({ hiddenId: id, openedId: result.openRecordId });
        nav.openRecord(result.openRecordId);
        return;
      }
      if (result.nameMismatch) {
        setMismatch({ name: result.nameOnDocument });
        return;
      }
      setMismatch(null);
      const first = result.lookAlikes[0];
      if (first) {
        setDup(first);
        return;
      }
      setSave('failed');
    } catch {
      setSave('failed');
      if (mismatch || dup) setDecisionError(saveErrorText('reading.save.failed'));
    }
  }

  /** Save Record: Sheet P first when anything is open (S-RX-03 §10). */
  const onSave = () => {
    continueTo.current = null;
    saveFlow();
  };

  /** Save & Continue to Medicines / Save & Review Follow-ups. */
  const entry = reading && stage === 'check' && !saved && !notRead ? reconcileEntry(type, activeItems(reading)) : null;
  const onSaveContinue = () => {
    if (!entry) return;
    continueTo.current = entry.kind;
    saveFlow();
  };

  const saveFlow = () => {
    if (!record) return;
    if (record.saved) {
      nav.back();
      return;
    }
    if (summaryForSheet && needsSaveSheet(summaryForSheet)) {
      setPendingSheet(true);
      return;
    }
    void doSave({});
  };

  /** Save and Check Later (3A, and the back sheet): the type first if it isn't confirmed. */
  const saveLater = () => {
    setLeaveSheet(false);
    if (!record) return;
    if (!record.typeConfirmed && !reading?.typeConfirmed) setTypeSheet('later');
    else void doSave({});
  };

  const discard = async () => {
    setBusy(true);
    setLeaveError(null);
    try {
      await api.deleteRecord(id);
      nav.goHome();
    } catch {
      setLeaveError(t('reading.back.discardFailed'));
    } finally {
      setBusy(false);
    }
  };

  const onBack = () => {
    if (!record || record.saved) nav.back();
    else setLeaveSheet(true);
  };
  useEffect(() => {
    if (summary || !record || record.saved) return undefined;
    const sub = RN.BackHandler?.addEventListener('hardwareBackPress', () => {
      setLeaveSheet(true);
      return true;
    });
    return () => sub?.remove();
  }, [summary, record]);

  const notMine = async () => {
    setDecisionBusy(true);
    setDecisionError(null);
    try {
      await api.notMine(id);
      nav.goHome();
    } catch {
      setDecisionError(saveErrorText('reading.error'));
    } finally {
      setDecisionBusy(false);
    }
  };

  // The saved record a look-alike points to: its first page, for the side-by-side (D8).
  useEffect(() => {
    setCandidateThumb(undefined);
    if (!dup || dup.title === undefined) return undefined;
    let live = true;
    const other = dup.recordId;
    api
      .getRecord(other)
      .then((rec) => {
        const first = rec.pages[0];
        if (!first || rec.fileType === 'PDF') throw new Error('no picture');
        return new PageUrlCache(api, other).get(first.id);
      })
      .then((url) => live && setCandidateThumb({ state: 'ready', uri: url.signedUrl }))
      .catch(() => live && setCandidateThumb({ state: 'failed' }));
    return () => {
      live = false;
    };
  }, [dup, api]);

  const decideDuplicate = (choice: 'updated_copy' | 'different' | 'open_saved') => {
    if (!dup) return;
    setDecisionBusy(true);
    void doSave({ duplicate: { choice, recordId: dup.recordId } }).finally(() => setDecisionBusy(false));
  };

  const mine = () => {
    nameDecision.current = 'mine';
    setDecisionBusy(true);
    void doSave({ nameDecision: 'mine' }).finally(() => setDecisionBusy(false));
  };

  // The original opens in the in-app viewer: photos page by page, a PDF through the render route
  // (D17). For a PDF, `page` is the 0-based page of the PDF file.
  const pdfRange = useMemo(() => (record?.fileType === 'PDF' ? pdfViewRange(record) : null), [record]);
  const openOriginal = (page = 0) => {
    if (!record) return;
    if (record.fileType === 'PDF') {
      if (!pdfRange || !record.pages[0]) {
        setNotice(t('record.pdfOpenFailed'));
        return;
      }
      setViewer(Math.min(Math.max(0, page + 1 - pdfRange.from), pdfRange.to - pdfRange.from));
    } else setViewer(page);
  };

  // ---- Which screen ---------------------------------------------------------------------------------------------------

  if (load === 'notFound' || load === 'failed' || load === 'loading' || !record) {
    return (
      <View style={styles.fill} testID={load === 'notFound' ? 'reading-not-found' : load === 'failed' ? 'reading-load-failed' : 'reading-loading'}>
        <ScreenHeader title={t('reading.header')} onBack={nav.back} />
        <View style={recordsStyles.page}>
          {load === 'notFound' ? (
            <NoteCard icon="document-text-outline" title={t('reading.notFound')} action={{ label: t('record.backToDocuments'), onPress: nav.back, testID: 'reading-back-to-docs' }} />
          ) : load === 'failed' ? (
            <NoteCard icon="warning-outline" title={t('reading.loadFailed')} action={{ label: t('common.retry'), onPress: () => void fetchAll(), testID: 'reading-retry' }} />
          ) : (
            <View style={styles.skeletons}>
              <Skeleton shape="block" height={128} />
              <Skeleton shape="block" height={64} />
            </View>
          )}
        </View>
      </View>
    );
  }

  if (summary) {
    return (
      <>
        <SummaryView
          model={summary.model}
          detailsFailed={summary.detailsFailed}
          onDone={nav.goHome}
          reminderSlot={<SummaryReminder recordId={id} />}
          onViewRecord={() => nav.openRecord(id)}
          onReview={nav.openReconcile && summary.model.review ? () => nav.openReconcile?.(id, summary.model.review === 'followups' ? 'tests' : undefined) : undefined}
          onFinish={() => {
            setSummary(null);
            setShowAll(false);
          }}
        />
        <KeptRestrictedSheet visible={keptSheet} onDone={() => setKeptSheet(false)} />
      </>
    );
  }

  const splitNote = split && split > 1 ? t('reading.splitNote', { count: split }) : null;
  const viewerPages = record.fileType === 'IMAGES' ? record.pages : [];

  return (
    <View style={styles.fill} testID="reading-flow">
      {stage === 'reading' || stage === 'failed' || stage === 'notRead' ? (
        <ReadingView
          phase={stage === 'notRead' ? 'notRead' : stage === 'failed' ? 'failed' : offline ? 'waiting' : 'reading'}
          onRead={canWrite && !withheld ? () => void tryAgain() : undefined}
          withheld={withheld}
          onAddDetails={canWrite ? startTyping : undefined}
          readingOff={reading?.failureCode === 'AI_READING_OFF'}
          managed={isManaged}
          thumb={thumb}
          isPdf={isPdf}
          saved={saved}
          busy={busy || save === 'saving'}
          error={error ?? (save === 'failed' ? saveErrorText('reading.save.failed') : null)}
          onBack={onBack}
          onSaveLater={saveLater}
          onTryAgain={() => void tryAgain()}
          onLeave={nav.back}
        />
      ) : stage === 'type' ? (
        <ConfirmTypeView
          thumb={thumb}
          isPdf={isPdf}
          suggested={reading && !reading.typeUncertain ? reading.suggestedType : null}
          hint={reading ? readHint(reading, reading.suggestedType) : null}
          mixed={keepOne ? null : (reading?.mixedFile?.segments ?? null)}
          busy={busy || !canWrite}
          error={error}
          note={splitNote}
          onBack={onBack}
          onConfirm={() => reading?.suggestedType && chooseType(reading.suggestedType, 'choose')}
          onChange={() => setTypeSheet('choose')}
          onPick={(picked) => chooseType(picked, 'choose')}
          onSplit={() => void doSplit()}
          onKeepOne={() => setKeepOne(true)}
        />
      ) : reading && type ? (
        <>
        {changedElsewhere.changed ? (
          <View style={styles.banner}>
            <ChangedElsewhereBanner prefix="reading" onRefresh={changedElsewhere.onRefresh} />
          </View>
        ) : null}
        <CheckScreen
          type={type}
          reading={reading}
          record={record}
          verify={saved && !notRead && !withheld}
          notRead={notRead || withheld}
          withheld={withheld}
          onRead={canWrite && !withheld ? () => void tryAgain() : undefined}
          showAll={showAll}
          busy={groupBusy || !canWrite}
          saved={saved}
          save={save}
          offline={offline}
          notice={notice}
          note={splitNote}
          onBack={onBack}
          onViewOriginal={() => openOriginal(0)}
          onChangeType={() => setTypeSheet('change')}
          onToggleShowAll={() => setShowAll((v) => !v)}
          onSave={onSave}
          reconcile={entry}
          onSaveContinue={nav.openReconcile ? onSaveContinue : undefined}
          onOpenItem={(iid) => {
            setSheetError(null);
            setItemId(iid);
          }}
          onConfirmGroup={(g) => void confirmGroup(g)}
          onAdd={(g, opts) => openAdd(g, opts)}
          onDecide={(g, d, kind) => void decide(g, d, kind)}
          onQuickConfirm={(iid) => void quick(iid, () => api.confirmItem(id, iid, undefined, stamp.current))}
          onQuickUnable={(iid) => void quick(iid, () => api.unableItem(id, iid, undefined, stamp.current))}
          itemBusy={itemBusy}
        />
        </>
      ) : null}
      <RefreshLoseSheet prefix="reading" state={changedElsewhere} />

      <TypeSheet visible={typeSheet !== null} suggested={reading?.suggestedType ?? null} onPick={(picked) => chooseType(picked, typeSheet ?? 'choose')} onClose={() => setTypeSheet(null)} />
      <ChangeTypeDialog
        visible={pendingType !== null}
        onConfirm={() => {
          const next = pendingType;
          setPendingType(null);
          if (next) void confirmType(next.type, next.removeRestriction ? { removeRestriction: true } : undefined);
        }}
        onCancel={() => setPendingType(null)}
      />
      <KeepRestrictedSheet
        visible={restrictedFor !== null}
        onKeep={() => {
          const next = restrictedFor;
          setRestrictedFor(null);
          if (next) void confirmType(next);
        }}
        onRemove={() => {
          const next = restrictedFor;
          setRestrictedFor(null);
          if (next) void confirmType(next, { removeRestriction: true });
        }}
        onCancel={() => setRestrictedFor(null)}
      />
      <ReadAgainDialog notRead={notRead} visible={readAgainAsk} onConfirm={() => void tryAgain(true)} onCancel={() => setReadAgainAsk(false)} />

      {type ? (
        <ItemSheet
          item={sheetItem}
          type={type}
          source={cropSource}
          busy={sheetBusy || !canWrite}
          error={sheetError}
          drafts={sheetItem ? draftsFor(sheetItem.id) : {}}
          onDrafts={(next) => sheetItem && setDrafts((m) => ({ ...m, [sheetItem.id]: next }))}
          onClose={closeSheet}
          onConfirm={confirmItem}
          onUnable={unableItem}
          onRemove={removeItem}
          onViewPage={(page) => openOriginal(page - 1)}
          onAddPrevious={addPrevious}
        />
      ) : null}
      <AddItemSheet group={addGroup} section={addSection} initial={addInitial} busy={sheetBusy || !canWrite} error={addError} onClose={() => setAddGroup(null)} onAdd={(kind, fields, section) => void addItem(kind, fields, section)} />
      <PendingSheet visible={pendingSheet} summary={summaryForSheet} groupTitles={groupTitles} busy={save === 'saving'} onSaveLater={() => { continueTo.current = null; void doSave({}); }} onKeep={() => setPendingSheet(false)} continueCount={entry?.kind === 'medicines' ? entry.medicines : 0} onContinue={nav.openReconcile && entry?.kind === 'medicines' ? () => { continueTo.current = 'medicines'; void doSave({}); } : undefined} />
      <LeaveSheet visible={leaveSheet} busy={busy || save === 'saving'} error={leaveError} onSaveLater={saveLater} onDiscard={() => void discard()} onKeep={() => setLeaveSheet(false)} />
      <MismatchSheet visible={mismatch !== null} name={mismatch?.name ?? null} busy={decisionBusy} error={decisionError} onMine={mine} onNotMine={() => void notMine()} onClose={() => setMismatch(null)} />
      <DuplicateSheet
        visible={dup !== null}
        candidate={dup}
        thisThumb={thumb}
        thisIsPdf={isPdf}
        thisDate={formatDocumentDate(record.documentDate) ?? formatDocumentDate(thisDocumentDate(reading))}
        thisPages={record.pageCount}
        candidateThumb={candidateThumb}
        busy={decisionBusy}
        error={decisionError}
        onOpenSaved={() => decideDuplicate('open_saved')}
        onUpdatedCopy={() => decideDuplicate('updated_copy')}
        onDifferent={() => decideDuplicate('different')}
        onClose={() => setDup(null)}
      />
      {record.fileType === 'PDF' && pdfRange && record.pages[0] ? (
        <RecordViewer
          visible={viewer !== null}
          pages={record.pages}
          pdf={{ pageId: record.pages[0].id, from: pdfRange.from, to: pdfRange.to }}
          startIndex={viewer ?? 0}
          cache={images.cache}
          onClose={() => setViewer(null)}
        />
      ) : null}
      {viewerPages.length > 0 ? <RecordViewer visible={viewer !== null} pages={viewerPages} startIndex={viewer ?? 0} cache={images.cache} onClose={() => setViewer(null)} /> : null}
      <UndoToast testID="reading-removed-toast" visible={removed !== null} message={t('reading.removedUndo')} onUndo={() => void undoRemove()} onDismiss={() => setRemoved(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  skeletons: { gap: 12 },
  banner: { paddingHorizontal: space.lg, paddingTop: space.sm },
});
