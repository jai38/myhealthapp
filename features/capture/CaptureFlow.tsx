// S-RX-01 with its data: picking, the discard question, then Continue: upload every page, create
// the record, open it (Plan v2 Phase 4 T2). Nothing is read or classified here (that is Phase 5).
//
// Pages live only in this screen's memory (S-RX-01 OPEN-3, locked: no draft is kept if the app
// closes). Offline, pages are kept and the upload starts by itself when the connection returns.
import React, { useEffect, useRef, useState } from 'react';
import { t } from '../../design/strings';
import { healthRecordsApi } from '../../services/records/health-records-service';
import { useConnectivity } from '../../services/network/useConnectivity';
import { AddHealthRecord, type AccessNote, type CaptureNotice, type UploadView } from './AddHealthRecord';
import { EMPTY_SELECTION, MAX_PAGES, addFile, addImages, fileProblemText, removeAt, type CapturedPage, type Selection } from './captureModel';
import { runRecordUpload, UploadRejected, type UploadApi, type UploadDeps } from './recordUpload';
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
  api?: UploadApi;
  openSettings: () => void;
  /** Leave without a record (Back with nothing, Discard). */
  onExit: () => void;
  /** The record was created: open it. */
  onCreated: (recordId: string) => void;
  /** Deletes the app's own copies of the pages (discard or done). */
  removeCopies?: (pages: readonly CapturedPage[]) => void;
  /** Test seam: start with these pages. */
  initial?: { selection: Selection };
}

const infoNotice = (title: string): CaptureNotice => ({ tone: 'info', title });

export function CaptureFlow({ name, pickers, uploadDeps, api = healthRecordsApi, openSettings, onExit, onCreated, removeCopies, initial }: CaptureFlowProps) {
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
  const confirmed = useRef(new Map<string, string>());
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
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
    setUpload({ kind: 'uploading', done: confirmed.current.size, total: selection.pages.length });
    try {
      const record = await runRecordUpload({
        pages: selection.pages,
        api,
        deps: uploadDeps,
        confirmed: confirmed.current,
        onProgress: (done, total) => mounted.current && setUpload({ kind: 'uploading', done, total }),
      });
      removeCopies?.(selection.pages);
      if (mounted.current) onCreated(record.id);
    } catch (error) {
      if (mounted.current) setUpload({ kind: 'failed', rejected: error instanceof UploadRejected });
    } finally {
      running.current = false;
    }
  };

  const onContinue = () => {
    if (offline) setUpload({ kind: 'waiting' });
    else void start();
  };

  // Offline after Continue: the upload starts when the connection returns.
  useEffect(() => {
    if (upload.kind === 'waiting' && !offline) void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offline, upload.kind]);

  const leave = () => {
    removeCopies?.(selection.pages);
    setSelection(EMPTY_SELECTION);
    onExit();
  };

  return (
    <AddHealthRecord
      name={name}
      selection={selection}
      preparing={preparing}
      offline={offline}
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
      onContinue={onContinue}
      onTryAgain={() => void start()}
      onCancelWaiting={() => setUpload({ kind: 'idle' })}
      onBack={() => {
        if (upload.kind === 'uploading') return;
        if (selection.pages.length > 0) setDiscard(true);
        else onExit();
      }}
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
