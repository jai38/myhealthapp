import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  APP_STATUS_RECHECK_MS,
  AppStatus,
  AppStatusDecision,
  appStatusDecision,
  applyDismissal,
  ForcedGate,
  gateDecision,
  shouldRecheck,
} from '../../services/app-status/appStatus';
import { subscribeGateSignal } from '../../services/app-status/gateSignal';
import { fetchAppStatus } from '../../services/app-status/appStatusClient';
import { loadDismissedVersion, saveDismissedVersion } from '../../services/app-status/appStatusStorage';
import { updateUrlFor } from '../../services/app-status/storeLinks';
import { getApiBaseUrl } from '../../services/api/client';

export interface AppStatusState {
  decision: AppStatusDecision;
  maintenanceMessage?: string;
  checking: boolean;
  recheck: () => void;
  openUpdate: () => void;
  dismissOptional: () => void;
}

// Checks at launch and on return to the foreground (at most every 30 minutes, ED-01 §2), and listens for any
// API answer of 426 or 503 MAINTENANCE, which shows the gate at once (D11). Try again checks right away.
// Never blocks launch: the app renders while this runs, and any failure leaves the decision 'ok'.
export function useAppStatus(): AppStatusState {
  const currentVersion = Constants.expoConfig?.version ?? null;
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  // A gate that an API answer forced (426, or 503 MAINTENANCE). A fresh /app-status clears it.
  const [forced, setForced] = useState<ForcedGate>(null);
  const lastChecked = useRef<number | null>(null);
  const inFlight = useRef(false);
  const forcedRef = useRef<ForcedGate>(null);
  forcedRef.current = forced;

  const check = useCallback(async (force: boolean) => {
    if (inFlight.current) return;
    // While a gate is up, coming back to the app checks again at once: the person is waiting on it.
    const waiting = forcedRef.current !== null;
    if (!force && !waiting && !shouldRecheck(lastChecked.current, Date.now(), APP_STATUS_RECHECK_MS)) return;
    inFlight.current = true;
    setChecking(true);
    try {
      const next = await fetchAppStatus(getApiBaseUrl());
      lastChecked.current = Date.now();
      // Unreachable or unreadable: keep what was known (never block, never unblock on a guess).
      if (next) {
        setStatus(next);
        setForced(null);
      }
    } finally {
      inFlight.current = false;
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    loadDismissedVersion(AsyncStorage).then((v) => {
      if (alive) setDismissed(v);
    });
    check(false);
    const unsubscribeGate = subscribeGateSignal((signal) => {
      if (alive) setForced(signal);
    });
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check(false);
    });
    return () => {
      alive = false;
      unsubscribeGate();
      sub.remove();
    };
  }, [check]);

  const decision = gateDecision(applyDismissal(appStatusDecision(status, currentVersion), status, dismissed), forced);
  const maintenanceMessage = forced?.kind === 'maintenance' ? forced.message : status?.maintenance.message;

  return {
    decision,
    maintenanceMessage,
    checking,
    recheck: () => {
      check(true);
    },
    openUpdate: () => {
      Linking.openURL(updateUrlFor(Platform.OS)).catch(() => {});
    },
    dismissOptional: () => {
      if (!status) return;
      setDismissed(status.latestVersion);
      saveDismissedVersion(AsyncStorage, status.latestVersion);
    },
  };
}
