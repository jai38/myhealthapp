// S-RX-01 → S-RX-02 with its data: picking, edits with Undo, the staged upload with Stop and
// retry, and the exact-copy sheet. Behind the records-library dev switch.
//
// Pages live only in this screen's memory (S-RX-01 OPEN-3, locked: no draft is kept if the app
// closes). The sprint brief's task 12 asks for encrypted offline drafts; the locked spec wins
// until the privacy review (RX-OD-19) says otherwise.
import React, { useEffect, useRef, useState } from 'react';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { recordsApi, type RecordsApi } from '../../services/records/records-service';
import type { StagedUpload } from '../../services/records/records-types';
import { useConnectivity } from '../../services/network/useConnectivity';
import { AddHealthRecord, type AccessNote } from './AddHealthRecord';
import { ReviewDocument, type UploadStatus } from './ReviewDocument';
import {
  EMPTY_SELECTION,
  MAX_PAGES,
  addFile,
  addImages,
  fileProblemText,
  move,
  removePage,
  rotate,
  startEditing,
  undo,
  type EditState,
  type Selection,
} from './captureModel';
import { newClientUploadId, runStagedUpload, UploadStopped, type UploadDeps } from './stagedUpload';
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
  api?: RecordsApi;
  openSettings: () => void;
  /** Leave the flow (Back with nothing, Discard, Done). */
  onExit: () => void;
  /** "View Saved Record" from the exact-copy sheet. */
  onViewSaved: (documentId: string) => void;
  /** Test seam: start on S-RX-02 with these pages. */
  initial?: { step: 'add' | 'review'; selection: Selection };
}

export function CaptureFlow({ name, pickers, uploadDeps, api = recordsApi, openSettings, onExit, onViewSaved, initial }: CaptureFlowProps) {
  const offline = useConnectivity().status === 'offline';
  const [step, setStep] = useState<'add' | 'review'>(initial?.step ?? 'add');
  const [selection, setSelection] = useState<Selection>(initial?.selection ?? EMPTY_SELECTION);
  const [removed, setRemoved] = useState<{ selection: Selection } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [accessOff, setAccessOff] = useState<AccessNote>(null);
  const [preparing, setPreparing] = useState(false);
  const [addSheet, setAddSheet] = useState(false);
  const [tips, setTips] = useState(false);
  const [discard, setDiscard] = useState(false);

  const [edit, setEdit] = useState<EditState>(() => startEditing(initial?.selection ?? EMPTY_SELECTION));
  const [undoMessage, setUndoMessage] = useState<string | null>(null);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [status, setStatus] = useState<UploadStatus>('ready');
  const [progress, setProgress] = useState<{ sent: number; total: number } | null>(null);
  const [stopOpen, setStopOpen] = useState(false);
  const [duplicate, setDuplicate] = useState<StagedUpload | null>(null);
  const clientUploadId = useRef(newClientUploadId());
  const stopRef = useRef(false);
  const waitingForOnline = useRef(false);

  const pick = async (fn: () => Promise<PickOutcome>, kind: 'camera' | 'photos' | 'file') => {
    setAddSheet(false);
    setMessage(null);
    setPreparing(true);
    try {
      const outcome = await fn();
      if (outcome.kind === 'denied') setAccessOff(kind === 'file' ? null : kind);
      else if (outcome.kind === 'problem') setMessage(fileProblemText(outcome.problem, outcome.pages));
      else if (outcome.kind === 'pages') {
        setAccessOff(null);
        const result = kind === 'file' ? addFile(selection, outcome.pages[0]!) : addImages(selection, outcome.pages);
        setSelection(result.selection);
        setMessage(result.message);
      }
    } catch {
      setMessage(t('srx01.unreadable'));
    } finally {
      setPreparing(false);
    }
  };

  const goReview = () => {
    // Back from S-RX-02 keeps its edits while the same pages are selected.
    const same = (a: Selection, b: Selection) =>
      a.pages.length === b.pages.length && a.pages.every((p) => b.pages.some((q) => q.key === p.key));
    if (!same(edit.selection, selection)) setEdit(startEditing(selection));
    setStatus(offline ? 'offline' : 'ready');
    setStep('review');
  };

  const editWith = (next: EditState, note: string) => {
    setEdit(next);
    setUndoMessage(note);
  };

  const upload = async () => {
    stopRef.current = false;
    setStatus('uploading');
    setProgress(null);
    try {
      const staged = await runStagedUpload({
        clientUploadId: clientUploadId.current,
        original: selection,
        edited: edit.selection,
        api,
        deps: uploadDeps,
        onProgress: (sent, total) => {
          setProgress({ sent, total });
          if (sent === total) setStatus('checking');
        },
        stopped: () => stopRef.current,
      });
      if (staged.exactCopyOf) {
        setDuplicate(staged);
        setStatus('ready');
      } else {
        setStatus('uploaded');
      }
    } catch (error) {
      if (error instanceof UploadStopped) setStatus('ready');
      else if (error instanceof ApiError && error.statusCode === 400) setStatus('rejected');
      else setStatus('failed');
    } finally {
      setProgress(null);
    }
  };

  // Offline: Continue When Online starts by itself when the connection returns (S-RX-02 §5).
  useEffect(() => {
    if (step !== 'review') return;
    if (offline && (status === 'ready' || status === 'failed')) {
      waitingForOnline.current = true;
      setStatus('offline');
    } else if (!offline && status === 'offline') {
      setStatus('ready');
      if (waitingForOnline.current) {
        waitingForOnline.current = false;
        void upload();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offline, step, status]);

  if (step === 'add') {
    return (
      <AddHealthRecord
        name={name}
        selection={selection}
        preparing={preparing}
        offline={offline}
        message={message}
        accessOff={accessOff}
        onOpenSettings={openSettings}
        onTakePhoto={() => void pick(pickers.takePhoto, 'camera')}
        onChoosePhotos={() => void pick(() => pickers.choosePhotos(MAX_PAGES - selection.pages.length), 'photos')}
        onUploadFile={() => void pick(pickers.uploadFile, 'file')}
        onRemove={(index) => {
          setRemoved({ selection });
          setSelection({ pages: selection.pages.filter((_, i) => i !== index) });
          setMessage(null);
        }}
        addSheetOpen={addSheet}
        onOpenAddSheet={() => setAddSheet(true)}
        onCloseAddSheet={() => setAddSheet(false)}
        tipsOpen={tips}
        onToggleTips={() => setTips((v) => !v)}
        onContinue={goReview}
        onBack={() => (selection.pages.length > 0 ? setDiscard(true) : onExit())}
        discardOpen={discard}
        onDiscard={() => {
          setDiscard(false);
          setSelection(EMPTY_SELECTION);
          onExit();
        }}
        onKeepEditing={() => setDiscard(false)}
        undoRemoved={removed ? () => {
          setSelection(removed.selection);
          setRemoved(null);
        } : undefined}
        onDismissRemoved={() => setRemoved(null)}
      />
    );
  }

  return (
    <ReviewDocument
      name={name}
      edit={edit}
      onSelect={(i) => setEdit({ ...edit, current: i })}
      onRotate={() => editWith(rotate(edit, edit.current), t('srx02.rotated'))}
      onRetake={() => {
        void pickers.takePhoto().then((outcome) => {
          if (outcome.kind !== 'pages' || !outcome.pages[0]) return;
          const pages = edit.selection.pages.map((p, i) => (i === edit.current ? { ...outcome.pages[0]!, key: p.key } : p));
          // The new shot replaces the original in place; Undo restores the old shot.
          setSelection({ pages: selection.pages.map((p) => (p.key === pages[edit.current]!.key ? pages[edit.current]! : p)) });
          editWith({ selection: { pages }, undo: edit.selection, current: edit.current }, t('srx02.retake'));
        });
      }}
      onMove={(by) => editWith(move(edit, edit.current, by), t('srx02.moved'))}
      onAskRemove={() => setRemoveOpen(true)}
      removeOpen={removeOpen}
      onConfirmRemove={() => {
        setRemoveOpen(false);
        editWith(removePage(edit, edit.current), t('srx02.removed'));
      }}
      onCancelRemove={() => setRemoveOpen(false)}
      undoMessage={undoMessage}
      onUndo={() => {
        setEdit(undo(edit));
        setUndoMessage(null);
      }}
      onDismissUndo={() => setUndoMessage(null)}
      status={status}
      progress={progress}
      onContinue={() => void upload()}
      stopOpen={stopOpen}
      onAskStop={() => setStopOpen(true)}
      onConfirmStop={() => {
        setStopOpen(false);
        stopRef.current = true;
      }}
      onKeepUploading={() => setStopOpen(false)}
      duplicate={duplicate?.exactCopyOf ?? null}
      onViewSaved={() => {
        const d = duplicate;
        setDuplicate(null);
        if (!d?.exactCopyOf) return;
        // This upload is discarded; nothing new is created.
        void api.cancelStagedUpload(d.stagedUploadId).catch(() => {});
        onViewSaved(d.exactCopyOf.documentId);
      }}
      onSaveSeparate={() => {
        setDuplicate(null);
        setStatus('uploaded');
      }}
      onCancelDuplicate={() => {
        const d = duplicate;
        setDuplicate(null);
        if (d) void api.cancelStagedUpload(d.stagedUploadId).catch(() => {});
        clientUploadId.current = newClientUploadId();
      }}
      // Back keeps the pages and edits on S-RX-01 (S-RX-02 §2).
      onBack={() => (status === 'uploaded' ? onExit() : setStep('add'))}
    />
  );
}
