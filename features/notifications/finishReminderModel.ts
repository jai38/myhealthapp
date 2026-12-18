// The "Remind you to finish checking?" sheet's choices (RX-VER-14, R-DOC-02 §6): one reminder, a day from the
// list or a chosen date, at a time the person can change (9:00 AM by default). Pure functions, so the sheet stays thin.
export type RemindChoice = 'tomorrow' | 'in3' | 'week' | 'date';

export const DEFAULT_REMIND_TIME = { hour: 9, minute: 0 } as const;
/** The server takes a time within 366 days (api.md PUT /records/:id/check-reminder). */
export const MAX_REMIND_DAYS = 366;

const DAYS: Record<Exclude<RemindChoice, 'date'>, number> = { tomorrow: 1, in3: 3, week: 7 };

/** When the reminder rings: the chosen day at the chosen time, local. */
export function remindAt(choice: RemindChoice, nowMs: number, time: { hour: number; minute: number }, date?: Date | null): Date {
  const d = new Date(choice === 'date' && date ? date.getTime() : nowMs);
  if (choice !== 'date') d.setDate(d.getDate() + DAYS[choice]);
  d.setHours(time.hour, time.minute, 0, 0);
  return d;
}

/** A reminder must be ahead of now and within the year the server allows. */
export function isValidRemindAt(at: Date, nowMs: number): boolean {
  const t = at.getTime();
  return !Number.isNaN(t) && t > nowMs && t <= nowMs + MAX_REMIND_DAYS * 24 * 3600 * 1000;
}
