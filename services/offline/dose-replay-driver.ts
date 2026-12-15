// When the offline dose queue is sent (D14): on reconnect, on returning to the foreground, once at start and
// after each successful request. Started once by the app root. Nothing here reads or logs what is queued.
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { onApiSuccess } from '../api/client';
import { authService } from '../auth/auth-service';
import { medicinesApi } from '../medicines/medicines-service';
import { toConnectivityStatus } from '../network/connectivity';
import { createReplayer } from './dose-replay';
import { doseQueue, startDoseQueueCleanup } from './dose-queue';

export const doseReplayer = createReplayer({ api: () => medicinesApi });

export function startDoseReplay(): () => void {
  const stopCleanup = startDoseQueueCleanup();
  const go = () => {
    if (!authService.getSession()) return;
    void doseReplayer.replay().catch(() => undefined);
  };
  let wasOnline: boolean | null = null;
  const stopNet = NetInfo.addEventListener((state) => {
    const online = toConnectivityStatus(state) === 'online';
    if (online && wasOnline !== true) go();
    wasOnline = online ? true : toConnectivityStatus(state) === 'offline' ? false : wasOnline;
  });
  const appSub = AppState.addEventListener('change', (s) => {
    if (s === 'active') go();
  });
  const stopSuccess = onApiSuccess(go);
  const stopAuth = authService.subscribe((session) => {
    if (session) go();
  });
  go();
  return () => {
    stopCleanup();
    stopNet();
    appSub.remove();
    stopSuccess();
    stopAuth();
  };
}

export { doseQueue };
