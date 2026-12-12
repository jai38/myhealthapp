// What the phone deletes when a session ends (Phase 10 D12, ED-01 §4, PR-04 §5): a signed-out, refused or
// deactivated phone keeps none of the person's data. This module is only the registry and the runner; it
// imports nothing from the auth service, so the auth service can call it without a cycle. The steps that
// know what to delete are registered in default-wipe-steps.ts, and later work (the dose queue, export
// files) adds its own with registerWipeStep().
//
// Nothing here reads or logs what it deletes (rule 8): a step is a name and a function.

export interface WipeStep {
  /** For tests and for telling steps apart; never shown and never logged with data. */
  name: string;
  run: () => Promise<void>;
  /** The step that cancels medicine reminders. A refused refresh keeps them (P8 D8): see wipeLocalData. */
  reminders?: boolean;
}

const steps = new Map<string, WipeStep>();
let unsentCounter: () => Promise<number> = async () => 0;

/** Adds a step (or replaces the one with the same name). */
export function registerWipeStep(step: WipeStep): void {
  steps.set(step.name, step);
}

/** How many dose updates are waiting on the phone to be sent. The offline queue registers this (D14). */
export function registerUnsentCounter(counter: () => Promise<number>): void {
  unsentCounter = counter;
}

/** The number of unsent updates, or 0 when it cannot be read. Count only: no names (rule 8, AT-ED-11). */
export async function unsentUpdateCount(): Promise<number> {
  try {
    const n = await unsentCounter();
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export function registeredWipeSteps(): string[] {
  return [...steps.keys()];
}

/**
 * Runs every step, one at a time. A step that fails does not stop the others: leaving some data is better
 * than leaving all of it. Never throws.
 */
export async function wipeLocalData(opts: { cancelReminders?: boolean } = {}): Promise<{ failed: string[] }> {
  const cancelReminders = opts.cancelReminders ?? true;
  const failed: string[] = [];
  for (const step of [...steps.values()]) {
    // Reminders stay unless the person signed out or the account is inactive: a missed dose is the worse harm.
    if (step.reminders && !cancelReminders) continue;
    try {
      await step.run();
    } catch {
      failed.push(step.name);
    }
  }
  return { failed };
}
