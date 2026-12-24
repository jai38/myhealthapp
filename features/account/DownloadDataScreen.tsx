// Download my data container (PR-01 §5.1, Phase 10 T12). Owns the state and the calls; the views are in
// DownloadDataView.tsx. The phone's own prompt (Face ID, fingerprint or PIN) comes first, before Request and again
// before Save; a cancelled prompt sends nothing and saves nothing. Each Save asks the server for a fresh link and
// keeps none (rule 6). Nothing here logs: only codes (rule 8).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { accountSecurity } from '../../services/auth/account-security-client';
import type { AccountSecurityClient } from '../../services/auth/account-security-client';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';
import type { DataExport } from '../../services/auth/phone-auth-client';
import { deviceSaver } from '../../services/account/export-save-device';
import type { SaveResult } from '../../services/account/export-save';
import { deviceRecheck } from '../security/PrivacySecurityFlow';
import type { RecheckResult } from '../security/PrivacySecurityFlow';
import { t } from '../../design/strings';
import { DownloadDataView, type DownloadNote } from './DownloadDataView';
import { saveNoteOf, saveSize, viewOf, type DownloadView } from './downloadDataModel';

export interface DownloadDataDeps {
  client: Pick<AccountSecurityClient, 'exportEstimate' | 'latestExport' | 'requestExport' | 'exportDownloadUrl'>;
  recheck: (reason: string) => Promise<RecheckResult>;
  /** Free space, fresh link, download into the cache, share, delete (services/account/export-save.ts). */
  save: (exportId: string, sizeBytes: number | null | undefined) => Promise<SaveResult>;
  now: () => number;
  /** How often "Preparing your file" asks whether it is ready. */
  pollMs: number;
}

const defaultDeps: DownloadDataDeps = {
  client: accountSecurity,
  recheck: deviceRecheck,
  save: deviceSaver((id) => accountSecurity.exportDownloadUrl(id)),
  now: () => Date.now(),
  pollMs: 5000,
};

export interface DownloadDataScreenProps {
  onBack: () => void;
  deps?: Partial<DownloadDataDeps>;
}

export function DownloadDataScreen({ onBack, deps: overrides }: DownloadDataScreenProps) {
  const d = useRef<DownloadDataDeps>({ ...defaultDeps, ...overrides });
  d.current = { ...defaultDeps, ...overrides };
  const [view, setView] = useState<DownloadView>('loading');
  const [latest, setLatest] = useState<DataExport | null>(null);
  const [estimate, setEstimate] = useState<{ sizeBytes: number; includesGeneticCount: number | null } | null>(null);
  // PR-01 §5.1, D33: genetic reports are left out unless the person turns this on.
  const [includeGenetic, setIncludeGenetic] = useState(false);
  const [note, setNote] = useState<DownloadNote>(null);
  const [noSpaceBytes, setNoSpaceBytes] = useState<number | undefined>(undefined);
  const [busy, setBusy] = useState<'requesting' | 'saving' | null>(null);
  const alive = useRef(true);

  const show = useCallback((exp: DataExport | null) => {
    setLatest(exp);
    setView(viewOf(exp, d.current.now()));
  }, []);

  const load = useCallback(async () => {
    setView('loading');
    setNote(null);
    // The estimate is shown before Request; a failed read leaves it out (never guessed) and Request still works.
    d.current.client
      .exportEstimate()
      .then((e) => alive.current && setEstimate({ sizeBytes: e.sizeBytes, includesGeneticCount: e.includesGeneticCount ?? null }))
      .catch(() => {});
    try {
      const exp = await d.current.client.latestExport();
      if (alive.current) show(exp);
    } catch {
      if (alive.current) setView('loadFailed');
    }
  }, [show]);

  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
    };
  }, [load]);

  // "Preparing your file": ask whether it is ready, until it is, or the screen closes.
  useEffect(() => {
    if (view !== 'preparing') return undefined;
    let stopped = false;
    const check = async () => {
      try {
        const exp = await d.current.client.latestExport();
        if (!stopped && alive.current) show(exp);
      } catch {
        // A failed check changes nothing; the next one tries again.
      }
    };
    const id = setInterval(() => void check(), d.current.pollMs);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [view, show]);

  const request = async () => {
    setNote(null);
    setBusy('requesting');
    const r = await d.current.recheck(t('download.recheckRequest'));
    if (!alive.current) return;
    if (r !== 'ok') {
      setBusy(null);
      setNote(r === 'noLock' ? 'noLock' : 'cancelledRequest');
      return;
    }
    try {
      show(await d.current.client.requestExport(includeGenetic));
    } catch (e) {
      if (!alive.current) return;
      const err = e instanceof PhoneAuthError ? e : null;
      if (err?.code === 'EXPORT_IN_PROGRESS') await load();
      else setNote(err?.code === 'RATE_LIMITED' ? 'requestLimit' : 'requestFailed');
    }
    if (alive.current) setBusy(null);
  };

  const save = async () => {
    if (!latest) return;
    setNote(null);
    setBusy('saving');
    const r = await d.current.recheck(t('download.recheckSave'));
    if (!alive.current) return;
    if (r !== 'ok') {
      setBusy(null);
      setNote(r === 'noLock' ? 'noLock' : 'cancelledSave');
      return;
    }
    const result = await d.current.save(latest.id, saveSize(latest, estimate?.sizeBytes ?? null));
    if (!alive.current) return;
    setBusy(null);
    if (result.kind === 'expired') setView('expired');
    else if (result.kind === 'notReady') void load();
    else {
      setNote(saveNoteOf(result.kind));
      if (result.kind === 'noSpace') setNoSpaceBytes(result.neededBytes);
    }
  };

  return (
    <DownloadDataView
      view={view}
      estimateBytes={estimate?.sizeBytes ?? null}
      geneticCount={estimate?.includesGeneticCount ?? null}
      includeGenetic={includeGenetic}
      onGenetic={setIncludeGenetic}
      expiresAt={latest?.expiresAt}
      note={note}
      noSpaceBytes={noSpaceBytes}
      busy={busy}
      onRequest={() => void request()}
      onSave={() => void save()}
      onAskNew={() => {
        setNote(null);
        setView('none');
      }}
      onRetryLoad={() => void load()}
      onBack={onBack}
    />
  );
}
