// The "Emergency card" app-icon shortcut (EM-01, D15, D22). It opens the card only after app lock: the card is
// never on the lock screen, and a shortcut tap is not a way round the lock. Pure: the decision, no React.
export const EMERGENCY_SHORTCUT_ID = 'emergency-card';
export const EMERGENCY_ROUTE = '/emergency-card';

export type ShortcutStep =
  /** Nothing is locking the app: open the card. */
  | 'open'
  /** The lock screen is up and asking already: open the card once the person has unlocked. */
  | 'wait'
  /** App lock is on but the gate is not covering the app (a cold start): ask the phone to confirm first. */
  | 'prompt';

export function shortcutStep(input: { lockOn: boolean; gateLocked: boolean }): ShortcutStep {
  if (!input.lockOn) return 'open';
  return input.gateLocked ? 'wait' : 'prompt';
}
