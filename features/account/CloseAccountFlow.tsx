// Close account container (PR-01 §5.3 to §5.4, Phase 10 D2, D3, D12, T10). Owns the state and the calls for
// Deactivate and Delete; the views are in CloseAccountViews.tsx. Both ask first, then re-check with the phone's own
// prompt right before the server call (PR-04 §6: choose, then prove). On success the server has signed out every
// phone, so this phone deletes its local data and cancels its reminders at once (D12, D5).
// Nothing here logs: only codes (rule 8). Nothing is restored from here: coming back is a tap at sign-in (D4).
import { ApiError } from '../../services/api/client';
import { LinkButton } from '../signin/SigninParts';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { authService } from '../../services/auth/auth-service';
import { accountSecurity } from '../../services/auth/account-security-client';
import type { AccountSecurityClient } from '../../services/auth/account-security-client';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';
import { deviceSaver } from '../../services/account/export-save-device';
import type { SaveResult } from '../../services/account/export-save';
import { deviceRecheck } from '../security/PrivacySecurityFlow';
import type { RecheckResult } from '../security/PrivacySecurityFlow';
import { t } from '../../design/strings';
import { deletionDatePreview, exportPhase } from './closeAccountModel';
import { DeactivateSheet, DeleteSheet } from './CloseAccountViews';
import { useCurrentProfile } from '../family/CurrentProfileProvider';
import { useFamilyApi } from '../family/FamilyApiContext';
import { DeletionWarningNote } from '../family/DeletionWarningNote';
import type { CloseNote, DeleteStep } from './CloseAccountViews';

export type CloseRequest = 'deactivate' | 'delete' | 'continue-delete';

export interface CloseAccountDeps {
  client: Pick<AccountSecurityClient, 'deactivate' | 'requestDeletion' | 'cancelDeletionWaiting' | 'startDeletionExport' | 'latestExport'>;
  recheck: (reason: string) => Promise<RecheckResult>;
  /** "Your file is ready" → Download: the same Save as Download my data (free space, fresh link, cache, share, delete). */
  save: (exportId: string, sizeBytes: number | null | undefined) => Promise<SaveResult>;
  /** After the server closed the account: delete this phone's data and sign out (D12). */
  endSession: () => Promise<void>;
  now: () => number;
  /** How often "Preparing your file" asks whether it is ready. */
  pollMs: number;
}

const defaultDeps: CloseAccountDeps = {
  client: accountSecurity,
  recheck: deviceRecheck,
  save: deviceSaver((id) => accountSecurity.exportDownloadUrl(id)),
  endSession: () => authService.endAccountSession(),
  now: () => Date.now(),
  pollMs: 5000,
};

export interface CloseAccountFlowProps {
  /** What the person asked for. null = nothing open. */
  request: CloseRequest | null;
  /** The sheet was closed without closing the account (Cancel, Close, or the file preparing in the background). */
  onClose: () => void;
  /** Cancel Deletion went through: Settings drops its banner. */
  onDeletionCancelled?: () => void;
  deps?: Partial<CloseAccountDeps>;
}

export function CloseAccountFlow({ request, onClose, onDeletionCancelled, deps: overrides }: CloseAccountFlowProps) {
  const deps: CloseAccountDeps = { ...defaultDeps, ...overrides };
  const d = useRef(deps);
  d.current = deps;
  const [step, setStep] = useState<DeleteStep | null>(null);
  // Phase 12: deleting the account deletes a child you are the only guardian of. Said before anything is asked.
  const { familyEnabled } = useCurrentProfile();
  const family = useFamilyApi();
  const [childWarning, setChildWarning] = useState<React.ReactNode>(null);
  // T3-24: until the warning has been read, Continue stays off; a failed read says so and offers to try again.
  const [warningState, setWarningState] = useState<'ready' | 'loading' | 'failed'>('ready');
  const [warningTry, setWarningTry] = useState(0);
  useEffect(() => {
    if (request !== 'delete' || familyEnabled === false) {
      setChildWarning(null);
      setWarningState('ready');
      return;
    }
    let alive = true;
    setWarningState('loading');
    family
      .deletionWarning()
      .then((w) => {
        if (!alive) return;
        setChildWarning(w.deletesChildProfiles ? <DeletionWarningNote warning={w} /> : null);
        setWarningState('ready');
      })
      .catch((e) => {
        if (!alive) return;
        setChildWarning(null);
        // 404: the family feature is off, so there is no child profile to warn about.
        setWarningState(e instanceof ApiError && e.statusCode === 404 ? 'ready' : 'failed');
      });
    return () => {
      alive = false;
    };
  }, [request, familyEnabled, family, warningTry]);
  const [working, setWorking] = useState(false);
  const [note, setNote] = useState<CloseNote>(null);
  const alive = useRef(true);
  // PR-01 §5.4, AT-PR1-08: Delete proves it is the person first (Face ID or phone PIN), then offers the download.
  // Proven once per request; the banner's Continue starts later, so it proves again right before the call.
  const proven = useRef(false);
  // The export "Your file is ready" is about: its id and size, from the last check. The signed link is never kept.
  const readyFile = useRef<{ id: string; sizeBytes: number | null } | null>(null);
  const [spaceBytes, setSpaceBytes] = useState<number | undefined>(undefined);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // A new request starts its own first step. Delete opens its full screen first and asks nothing: the phone's own prompt
  // (Face ID or PIN) comes when the person presses Continue (PR-04: choose, then prove), then the download offer. Continue
  // (the banner) goes straight to the final message, because the person already chose to delete.
  useEffect(() => {
    setNote(null);
    setWorking(false);
    proven.current = false;
    setStep(request === 'delete' ? 'intro' : request === 'continue-delete' ? 'final' : null);
  }, [request]);

  /** "Continue" on the Delete screen: the re-check, then the download offer. Cancelled: stay here, nothing sent. */
  const introContinue = async () => {
    setNote(null);
    const r = await d.current.recheck(t('delete.recheckReason'));
    if (!alive.current) return;
    if (r === 'ok') {
      proven.current = true;
      setStep('offer');
    } else if (r === 'noLock') {
      // No screen lock on the phone: say so on the offer; every choice asks again before it does anything.
      setNote('noLock');
      setStep('offer');
    } else {
      setNote('cancelled');
    }
  };

  /** For Delete: the re-check, unless this request already passed it. */
  const ensureProven = useCallback(async (): Promise<boolean> => {
    if (proven.current) return true;
    const r = await d.current.recheck(t('delete.recheckReason'));
    if (!alive.current) return false;
    if (r === 'ok') {
      proven.current = true;
      setNote(null);
      return true;
    }
    setNote(r === 'noLock' ? 'noLock' : 'cancelled');
    return false;
  }, []);

  // "Preparing your file": ask whether the export is ready, until it is, or the sheet closes.
  useEffect(() => {
    if (step !== 'preparing') return undefined;
    let stopped = false;
    const check = async () => {
      try {
        const latest = await d.current.client.latestExport();
        if (stopped || !alive.current) return;
        const phase = exportPhase(latest);
        if (phase === 'ready' && latest) {
          readyFile.current = { id: latest.id, sizeBytes: latest.sizeBytes ?? null };
          setStep('ready');
        }
        else if (phase === 'refused') {
          setNote('exportRefused');
          setStep('offer');
        }
      } catch {
        // A failed check changes nothing; the next one tries again.
      }
    };
    void check();
    const id = setInterval(() => void check(), d.current.pollMs);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [step]);

  /** The re-check, then the server call, then the wipe. A cancelled or failed re-check changes nothing. */
  const prove = useCallback(async (reason: string, call: () => Promise<unknown>, alreadyProven = false): Promise<void> => {
    setNote(null);
    setWorking(true);
    const r = alreadyProven ? 'ok' : await d.current.recheck(reason);
    if (!alive.current) return;
    if (r !== 'ok') {
      setWorking(false);
      setNote(r === 'noLock' ? 'noLock' : 'cancelled');
      return;
    }
    try {
      await call();
    } catch {
      if (alive.current) {
        setWorking(false);
        setNote('failed');
      }
      return;
    }
    // The server closed the account and signed out every phone. This one deletes its data and signs out (D12).
    await d.current.endSession();
  }, []);

  const deactivate = () => void prove(t('deactivate.recheckReason'), () => d.current.client.deactivate());
  const deleteAccount = () => {
    // Proven at the start of this Delete: no second prompt. The banner's Continue proves here.
    if (!proven.current) {
      void prove(t('delete.recheckReason'), () => d.current.client.requestDeletion());
      return;
    }
    void prove('', () => d.current.client.requestDeletion(), true);
  };

  const startDownload = async () => {
    if (!(await ensureProven())) return;
    setNote(null);
    setStep('starting');
    try {
      await d.current.client.startDeletionExport();
      if (alive.current) setStep('preparing');
    } catch (e) {
      if (!alive.current) return;
      const err = e instanceof PhoneAuthError ? e : null;
      // One is already being made: that is the one the person is waiting for.
      if (err?.code === 'EXPORT_IN_PROGRESS') setStep('preparing');
      else {
        setNote(err?.code === 'RATE_LIMITED' ? 'exportLimit' : 'exportFailed');
        setStep('offer');
      }
    }
  };

  // "Download" on "Your file is ready". The re-check comes first, exactly as for Skip (ensureProven), then the same Save
  // as Download my data. Nothing here schedules the deletion: Continue Deleting does that, later.
  const downloadFile = async () => {
    if (!(await ensureProven())) return;
    const file = readyFile.current;
    if (!file) return;
    setNote(null);
    setWorking(true);
    // `save` reports every outcome itself; a throw (a module that would not load) is a failed Save, never a stuck screen.
    const result: SaveResult = await d.current.save(file.id, file.sizeBytes).catch(() => ({ kind: 'failed' as const }));
    if (!alive.current) return;
    setWorking(false);
    if (result.kind === 'noSpace') {
      setSpaceBytes(result.neededBytes);
      setNote('noSpace');
    } else if (result.kind === 'failed') setNote('saveFailed');
    else if (result.kind === 'expired' || result.kind === 'notReady') {
      // The link would be refused: back to the offer, where a new file can be asked for.
      setNote('exportRefused');
      setStep('offer');
    }
  };

  const cancelDeletion = async () => {
    setNote(null);
    try {
      await d.current.client.cancelDeletionWaiting();
      if (!alive.current) return;
      onDeletionCancelled?.();
      onClose();
    } catch {
      if (alive.current) setNote('cancelFailed');
    }
  };

  return (
    <>
      <DeactivateSheet visible={request === 'deactivate'} working={working} note={request === 'deactivate' ? note : null} onConfirm={deactivate} onCancel={onClose} />
      <DeleteSheet
        step={request === 'delete' || request === 'continue-delete' ? step : null}
        working={working}
        note={note}
        date={deletionDatePreview(deps.now())}
        warning={
          warningState === 'failed' ? <LinkButton testID="delete-warning-retry" label={t('delete.warningFailed')} onPress={() => setWarningTry((n) => n + 1)} /> : childWarning
        }
        blocked={warningState !== 'ready'}
        onDownload={() => void downloadFile()}
        spaceBytes={spaceBytes}
        onIntroContinue={() => void introContinue()}
        onStartDownload={() => void startDownload()}
        onSkip={() => {
          void (async () => {
            if (!(await ensureProven())) return;
            setNote(null);
            setStep('final');
          })();
        }}
        onContinueDeleting={() => {
          setNote(null);
          setStep('final');
        }}
        onCancelDeletion={() => void cancelDeletion()}
        onDeleteAccount={deleteAccount}
        onClose={onClose}
      />
    </>
  );
}
