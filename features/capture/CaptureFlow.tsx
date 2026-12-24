// S-RX-01 with its data: picking, the discard question, then Continue: upload every page, create
// the record, open it (Plan v2 Phase 4 T2). Nothing is read or classified here (that is Phase 5).
//
// Pages live only in this screen's memory (S-RX-01 OPEN-3, locked: no draft is kept if the app
// closes). V02 choice: warn and count, not a persisted draft. The screen says so before the first capture, on
// exit and while waiting, and shows how many pages are on the phone, waiting and uploaded. Offline, pages are
// kept while this screen is open and the upload starts by itself when the connection returns.
import { useHardwareBack } from '../shell/useHardwareBack';
import { useUnsaved } from '../shell/useUnsaved';
import React, { useEffect, useRef, useState } from 'react';
import { t } from '../../design/strings';
import { exactCopyCard } from '../recordsLibrary/recordsModel';
import { healthRecordsApi, type DuplicateOf } from '../../services/records/health-records-service';
import { useConnectivity } from '../../services/network/useConnectivity';
import { AddHealthRecord, type AccessNote, type CaptureNotice, type UploadView } from './AddHealthRecord';
import { ReviewDocument, type ExactCopy } from './ReviewDocument';
import { devicePageEditors, type CropBox, type PageEditors } from './pageEdit';
import type { HealthRecordDetail } from '../../services/records/health-records-service';
import { EMPTY_SELECTION, MAX_PAGES, addFile, addImages, canRemovePage, captureCounts, fileProblemText, removeAt, replaceAt, type CapturedPage, type Selection } from './captureModel';
import { runRecordUpload, UploadAlreadyDone, UploadRejected, UploadStopped, type UploadApi, type UploadDeps } from './recordUpload';
import type { PickOutcome } from './captureDevice';

export interface CapturePickers {
  takePhoto: () => Promise<PickOutcome>;
  choosePhotos: (limit: number) => Promise<PickOutcome>;
  uploadFile: () => Promise<PickOutcome>;
}

export interface CaptureFlowProps {
  name: string | null;
  pickers: CapturePickers;
  uploadDeps: UploadDeps;
  api?: UploadApi & Partial<Pick<import('../../services/records/health-records-service').HealthRecordsApi, 'deleteRecord'>>;
  /** Rotate, Crop and Reset on the phone (S-RX-02). Tests pass fakes. */
  editors?: PageEditors;
  /**
   * S-RX-02 §7 exact-copy check, after the upload and before the record opens. By default the answer is the one the
   * server gave on `confirm-upload` (`duplicateOf`); this seam overrides it (tests, previews). Look-alikes are caught
   * later, at S-RX-03.
   */
  checkExactCopy?: (record: HealthRecordDetail) => Promise<ExactCopy | null>;
  openSettings: () => void;
  /** Leave without a record (Back with nothing, Discard). */
  onExit: () => void;
  /** The record was created: open it. */
  onCreated: (recordId: string) => void;
  /** Deletes the app's own copies of the pages (discard or done). */
  removeCopies?: (pages: readonly CapturedPage[]) => void;
  /** Whether AI reading is on for this account (the existing switch). Absent or failing: the notice assumes on, the server default. */
  loadAiReading?: () => Promise<boolean>;
  /** Test seam: start with these pages. */
  initial?: { selection: Selection; stage?: 'add' | 'review' };
}

const infoNotice = (title: string): CaptureNotice => ({ tone: 'info', title });

export function CaptureFlow({ name, pickers, uploadDeps, api = healthRecordsApi, editors = devicePageEditors, checkExactCopy, openSettings, onExit, onCreated, removeCopies, initial, loadAiReading }: CaptureFlowProps) {
  const [aiReading, setAiReading] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    loadAiReading?.().then((on) => alive && setAiReading(on)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [loadAiReading]);
  const offline = useConnectivity().status === 'offline';
  const [selection, setSelection] = useState<Selection>(initial?.selection ?? EMPTY_SELECTION);
  const [removed, setRemoved] = useState<Selection | null>(null);
  const [notice, setNotice] = useState<CaptureNotice | null>(null);
  const [accessOff, setAccessOff] = useState<AccessNote>(null);
  const [preparing, setPreparing] = useState(false);
  const [addSheet, setAddSheet] = useState(false);
  // "Your phone is full" (ED-01 §5): which pick to run again on Try again.
  const [storageFull, setStorageFull] = useState<{ retry: () => void } | null>(null);
  const [tips, setTips] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [upload, setUpload] = useState<UploadView>({ kind: 'idle' });
  // S-RX-02: Add Health Record, then Review Your Document, then the upload.
  const [stage, setStage] = useState<'add' | 'review'>(initial?.stage ?? 'add');
  const [index, setIndex] = useState(0);
  const [editing, setEditing] = useState(false);
  const [removeAsk, setRemoveAsk] = useState(false);
  const [cropOpen, setCropOpen] = useState(false);
  const [stopAsk, setStopAsk] = useState(false);
  const [duplicate, setDuplicate] = useState<{ copy: ExactCopy; recordId: string } | null>(null);
  const [undo, setUndo] = useState<{ message: string; selection: Selection; index: number } | null>(null);
  const [editNotice, setEditNotice] = useState<string | null>(null);
  const stopped = useRef(false);
  const confirmed = useRef(new Map<string, string>());
  // The first exact copy the server named while confirming pages; kept across Try Again like `confirmed`.
  const exact = useRef<DuplicateOf | null>(null);
  const running = useRef(false);
  // The choice made at Continue or "Save without AI reading": Try Again and a wait for the network keep it.
  const readIt = useRef(true);
  // Re-render when pages are confirmed so the counts follow (the map itself is a ref, kept across Try Again).
  const [, setConfirmedTick] = useState(0);
  const counts = captureCounts(selection, new Set(confirmed.current.keys()));
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // Leaving the screen (back, a profile switch) ends the upload: nothing runs on unseen (T3-03).
      stopped.current = true;
    };
  }, []);

  const changeSelection = (next: Selection) => {
    setSelection(next);
    if (upload.kind === 'failed') setUpload({ kind: 'idle' });
  };

  const pick = async (fn: () => Promise<PickOutcome>, kind: 'camera' | 'photos' | 'file') => {
    setAddSheet(false);
    setNotice(null);
    setRemoved(null);
    setPreparing(true);
    try {
      const outcome = await fn();
      if (outcome.kind === 'storageFull') setStorageFull({ retry: () => void pick(fn, kind) });
      else if (outcome.kind === 'denied') setAccessOff(kind === 'file' ? null : kind);
      else if (outcome.kind === 'problem') {
        setNotice(
          outcome.problem === 'tooLarge'
            ? { tone: 'error', title: t('srx01.tooLargeTitle'), body: t('srx01.tooLargeBody') }
            : { tone: 'error', title: fileProblemText(outcome.problem, outcome.pages) },
        );
      } else if (outcome.kind === 'pages') {
        setAccessOff(null);
        const result = kind === 'file' ? addFile(selection, outcome.pages[0]!) : addImages(selection, outcome.pages);
        changeSelection(result.selection);
        if (result.message) setNotice(infoNotice(result.message));
      }
    } catch {
      setNotice({ tone: 'error', title: t('srx01.unreadable') });
    } finally {
      if (mounted.current) setPreparing(false);
    }
  };

  const start = async () => {
    if (running.current) return;
    running.current = true;
    stopped.current = false;
    setUpload({ kind: 'uploading', done: confirmed.current.size, total: selection.pages.length });
    try {
      const record = await runRecordUpload({
        pages: selection.pages,
        api,
        deps: uploadDeps,
        confirmed: confirmed.current,
        read: readIt.current,
        onProgress: (done, total) => mounted.current && (setConfirmedTick((n) => n + 1), setUpload({ kind: 'uploading', done, total })),
        isStopped: () => stopped.current,
        onDuplicate: (d) => {
          exact.current ??= d;
        },
      });
      // An exact copy of a saved record: the sheet asks before anything is read (S-RX-02 §7). Nothing is blocked.
      const named = exact.current;
      const copy = checkExactCopy ? await checkExactCopy(record).catch(() => null) : named ? exactCopyCard(named) : null;
      exact.current = null;
      if (copy && mounted.current) {
        setUpload({ kind: 'idle' });
        setDuplicate({ copy, recordId: record.id });
        return;
      }
      removeCopies?.(selection.pages);
      if (mounted.current) onCreated(record.id);
    } catch (error) {
      if (error instanceof UploadStopped) {
        if (mounted.current) setUpload({ kind: 'idle' });
      } else if (mounted.current) setUpload({ kind: 'failed', rejected: error instanceof UploadRejected, alreadyUploaded: error instanceof UploadAlreadyDone });
    } finally {
      running.current = false;
    }
  };

  const send = (read: boolean) => {
    readIt.current = read;
    if (offline) setUpload({ kind: 'waiting' });
    else void start();
  };
  const onContinue = () => send(true);
  // Review is where progress, a failure and the exact-copy question are shown, so saving from S-RX-01 goes there too.
  const onSaveWithoutReading = () => {
    setIndex(0);
    setUndo(null);
    setStage('review');
    send(false);
  };

  // Offline after Continue: the upload starts when the connection returns.
  useEffect(() => {
    if (upload.kind === 'waiting' && !offline) void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offline, upload.kind]);

  // ---- S-RX-02 page tools. Every edit is reversible with Undo until Continue; originals are never changed in place.
  const current = selection.pages[Math.min(index, selection.pages.length - 1)];
  const snapshot = (message: string, before: Selection, beforeIndex: number) => setUndo({ message, selection: before, index: beforeIndex });
  const edit = async (message: string, run: (page: CapturedPage) => Promise<CapturedPage>) => {
    if (!current || editing) return;
    const before = selection;
    setEditing(true);
    setEditNotice(null);
    try {
      const next = await run(current);
      setSelection(replaceAt(selection, index, next));
      snapshot(message, before, index);
    } catch {
      setEditNotice(t('srx02.editFailed'));
    } finally {
      if (mounted.current) setEditing(false);
    }
  };
  const retakePage = async () => {
    if (!current || editing) return;
    setEditing(true);
    setEditNotice(null);
    const before = selection;
    try {
      const outcome = await pickers.takePhoto();
      if (outcome.kind === 'pages' && outcome.pages[0]) {
        setSelection(replaceAt(selection, index, outcome.pages[0]));
        snapshot(t('srx02.retaken'), before, index);
      } else if (outcome.kind === 'denied') setAccessOff('camera');
      else if (outcome.kind === 'problem' || outcome.kind === 'storageFull') setEditNotice(t('srx02.editFailed'));
    } catch {
      setEditNotice(t('srx02.editFailed'));
    } finally {
      if (mounted.current) setEditing(false);
    }
  };
  const addPageFrom = async (fn: () => Promise<PickOutcome>, kind: 'camera' | 'photos') => {
    setAddSheet(false);
    await pick(fn, kind);
  };
  const confirmRemove = () => {
    setRemoveAsk(false);
    if (!canRemovePage(selection)) return;
    const before = selection;
    const beforeIndex = index;
    setSelection(removeAt(selection, index));
    setIndex(Math.max(0, Math.min(index, selection.pages.length - 2)));
    snapshot(t('srx02.removed'), before, beforeIndex);
  };

  const askStop = () => setStopAsk(true);
  const stopUpload = () => {
    stopped.current = true;
    setStopAsk(false);
  };

  // An exact copy: View Saved Record discards this upload and opens the saved one; Save as a Separate Record goes on.
  const dropNew = (recordId: string) => {
    confirmed.current.clear();
    exact.current = null;
    void api.deleteRecord?.(recordId)?.catch(() => {});
  };

  const leave = () => {
    removeCopies?.(selection.pages);
    setSelection(EMPTY_SELECTION);
    onExit();
  };

  // Back during an upload acts like Stop; otherwise it returns to S-RX-01 with the pages and edits kept.
  const backFromReview = () => {
    if (upload.kind === 'uploading') setStopAsk(true);
    else setStage('add');
  };
  const backFromAdd = () => {
    if (upload.kind === 'uploading') return;
    if (selection.pages.length > 0) setDiscard(true);
    else onExit();
  };
  useHardwareBack(stage === 'review' ? backFromReview : backFromAdd);
  useUnsaved(selection.pages.length > 0);

  if (stage === 'review') {
    return (
      <ReviewDocument
        name={name}
        selection={selection}
        index={Math.min(index, Math.max(0, selection.pages.length - 1))}
        onIndex={setIndex}
        upload={upload}
        offline={offline}
        counts={counts}
        editing={editing}
        onRotate={() => void edit(t('srx02.rotated'), editors.rotate)}
        onCrop={() => setCropOpen(true)}
        onRetake={() => void retakePage()}
        onAskRemove={() => setRemoveAsk(true)}
        onAddPage={() => setAddSheet(true)}
        removeAsk={removeAsk}
        onConfirmRemove={confirmRemove}
        onCancelRemove={() => setRemoveAsk(false)}
        cropOpen={cropOpen}
        canResetCrop={!!current?.originalUri}
        onCropDone={(box: CropBox) => {
          setCropOpen(false);
          void edit(t('srx02.cropped'), (page) => editors.crop(page, box));
        }}
        onCropReset={() => {
          setCropOpen(false);
          void edit(t('srx02.cropped'), editors.reset);
        }}
        onCropCancel={() => setCropOpen(false)}
        stopAsk={stopAsk}
        onAskStop={askStop}
        onConfirmStop={stopUpload}
        onKeepUploading={() => setStopAsk(false)}
        duplicate={duplicate?.copy ?? null}
        onViewSaved={() => {
          const d = duplicate;
          setDuplicate(null);
          if (d) {
            dropNew(d.recordId);
            removeCopies?.(selection.pages);
            onCreated(d.copy.recordId);
          }
        }}
        onSaveSeparate={() => {
          const d = duplicate;
          setDuplicate(null);
          if (d) {
            removeCopies?.(selection.pages);
            onCreated(d.recordId);
          }
        }}
        onCancelDuplicate={() => {
          const d = duplicate;
          setDuplicate(null);
          if (d) dropNew(d.recordId);
        }}
        undo={undo ? { message: undo.message, onUndo: () => { setSelection(undo.selection); setIndex(undo.index); setUndo(null); }, onDismiss: () => setUndo(null) } : undefined}
        notice={editNotice}
        addSheetOpen={addSheet}
        onCloseAddSheet={() => setAddSheet(false)}
        onTakePhoto={() => void addPageFrom(pickers.takePhoto, 'camera')}
        onChoosePhotos={() => void addPageFrom(() => pickers.choosePhotos(MAX_PAGES - selection.pages.length), 'photos')}
        onContinue={onContinue}
        onSaveWithoutReading={aiReading === false ? undefined : () => send(false)}
        onTryAgain={() => void start()}
        onCancelWaiting={() => setUpload({ kind: 'idle' })}
        onBack={backFromReview}
      />
    );
  }

  return (
    <AddHealthRecord
      name={name}
      aiReading={aiReading}
      selection={selection}
      preparing={preparing}
      offline={offline}
      counts={counts}
      notice={notice}
      accessOff={accessOff}
      upload={upload}
      onOpenSettings={openSettings}
      onTakePhoto={() => void pick(pickers.takePhoto, 'camera')}
      onChoosePhotos={() => void pick(() => pickers.choosePhotos(MAX_PAGES - selection.pages.length), 'photos')}
      onUploadFile={() => void pick(pickers.uploadFile, 'file')}
      onRemove={(index) => {
        setRemoved(selection);
        changeSelection(removeAt(selection, index));
        setNotice(null);
      }}
      storageFullOpen={storageFull !== null}
      onStorageTryAgain={() => {
        const again = storageFull;
        setStorageFull(null);
        again?.retry();
      }}
      onStorageCancel={() => setStorageFull(null)}
      addSheetOpen={addSheet}
      onOpenAddSheet={() => setAddSheet(true)}
      onCloseAddSheet={() => setAddSheet(false)}
      tipsOpen={tips}
      onOpenTips={() => setTips(true)}
      onCloseTips={() => setTips(false)}
      onContinue={() => {
        setIndex(0);
        setUndo(null);
        setStage('review');
      }}
      onSaveWithoutReading={aiReading === false ? undefined : onSaveWithoutReading}
      onTryAgain={() => void start()}
      onCancelWaiting={() => setUpload({ kind: 'idle' })}
      onBack={backFromAdd}
      discardOpen={discard}
      onDiscard={() => {
        setDiscard(false);
        leave();
      }}
      onKeepEditing={() => setDiscard(false)}
      undoRemoved={
        removed
          ? () => {
              changeSelection(removed);
              setRemoved(null);
            }
          : undefined
      }
      onDismissRemoved={() => setRemoved(null)}
    />
  );
}
