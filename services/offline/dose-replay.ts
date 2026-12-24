// Sends the offline dose queue (D14): in tap order, one at a time, each entry once. It runs on reconnect, on
// foreground and after each successful request (see dose-replay-driver.ts). A replay never creates a Taken dose
// of its own: it only sends what the person explicitly tapped (rule 14); the entry carries the tap time, so a late
// send keeps the time the person tapped.
//
// A network failure, a server error, a 401, "update the app" or an account-level 403 stops the run and keeps the entry
// for the next one. A refusal (409 INTAKE_EXISTS, 404, any other 4xx with an API error code) removes it from the queue and makes it a refused item the person sees:
// the server's entry wins and nothing is dropped without saying so (ED-01 §6).
import { ApiError } from '../api/client';
import { api as appApi } from '../api/client';
import { createMedicinesApi, medicinesApi, type MedicinesApi } from '../medicines/medicines-service';
import { getActingProfile } from '../profile/acting-profile';
import type { IntakeBody } from '../medicines/medicine-types';
import { doseQueue, type DoseQueue, type QueuedDose, type RefusedReason } from './dose-queue';

export type ReplayApi = Pick<MedicinesApi, 'recordIntake' | 'deleteIntake'>;

export interface ReplayResult {
  sent: number;
  refused: number;
  /** True when something is still waiting (offline, server trouble or not signed in). */
  waiting: boolean;
}

/** The request body for a queued record: the `clientEntryId` makes it safe to send twice. */
export function bodyFor(item: QueuedDose): IntakeBody {
  return {
    status: item.status as NonNullable<QueuedDose['status']>,
    scheduledDate: item.scheduledDate,
    scheduledTime: item.scheduledTime,
    ...(item.scheduledAt ? { scheduledAt: item.scheduledAt } : {}),
    ...(item.actualAt ? { actualAt: item.actualAt } : {}),
    ...(item.skipReason ? { skipReason: item.skipReason as IntakeBody['skipReason'] } : {}),
    clientEntryId: item.id,
  };
}

/** What a failed send means: try again later, or the server said no. */
export function classify(e: unknown): 'later' | RefusedReason {
  if (!(e instanceof ApiError)) return 'later';
  const s = e.statusCode;
  if (s === 0 || s >= 500 || s === 401 || s === 408 || s === 429) return 'later';
  // An answer that is not about this dose never throws it away (T3-05): a reply with no API error code (a firewall or
  // gateway page), "update the app", or a 403 about the account. Only View only refuses the dose itself.
  if (e.code === 'HTTP_ERROR' || e.code === 'UNKNOWN_ERROR') return 'later';
  if (s === 426 || (s === 403 && e.code !== 'VIEW_ONLY')) return 'later';
  if (s === 404) return 'gone';
  if (s === 409 && e.code === 'INTAKE_EXISTS') return 'exists';
  if (s === 409 && e.code === 'COURSE_NOT_STARTED') return 'notStarted';
  return 'rejected';
}

/** The API for one profile: an entry is sent to the profile it was tapped on, whichever one is current now. */
export function replayApiFor(profileId: string | null): ReplayApi {
  return profileId ? createMedicinesApi(appApi.forProfile(profileId)) : medicinesApi;
}

export function createReplayer(deps: { queue?: DoseQueue; api: (profileId: string | null) => ReplayApi; now?: () => Date }) {
  const queue = deps.queue ?? doseQueue;
  const now = deps.now ?? (() => new Date());
  let running: Promise<ReplayResult> | null = null;
  // While the phone changes a queued entry (Undo, a new choice for a queued dose), no send starts, and one that is
  // under way finishes first: an entry is never changed while it is being sent.
  let paused = 0;
  const idle: ReplayResult = { sent: 0, refused: 0, waiting: true };
  const listeners = new Set<(r: ReplayResult) => void>();

  const run = async (): Promise<ReplayResult> => {
    const result: ReplayResult = { sent: 0, refused: 0, waiting: false };
    for (;;) {
      const [head] = await (queue.listAll ?? queue.list)();
      if (!head) return result;
      // Sent to the profile it was tapped on; an entry from before Phase 12 is the person's own.
      const api = deps.api(head.profileId ?? getActingProfile()?.ownProfileId ?? null);
      try {
        if (head.kind === 'undo') await api.deleteIntake(head.entryId as string);
        else await api.recordIntake(head.courseId, bodyFor(head));
      } catch (e) {
        const verdict = classify(e);
        if (verdict === 'later') {
          result.waiting = true;
          return result;
        }
        await queue.settle(head.id, { refused: verdict }, now());
        result.refused += 1;
        continue;
      }
      await queue.settle(head.id, 'sent', now());
      result.sent += 1;
    }
  };

  return {
    /** One run at a time: a call while one is running joins it, so nothing is sent twice. */
    replay(): Promise<ReplayResult> {
      if (running) return running;
      if (paused > 0) return Promise.resolve(idle);
      running = run()
        .then((r) => {
          // Told only when something left the queue, so a screen reads the server's answer again.
          if (r.sent + r.refused > 0) listeners.forEach((l) => l(r));
          return r;
        })
        .finally(() => {
          running = null;
        });
      return running;
    },
    subscribe(listener: (r: ReplayResult) => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isRunning: () => running !== null,
    /** Runs `edit` with no send under way, then sends what waits. */
    async whilePaused<T>(edit: () => Promise<T>): Promise<T> {
      paused += 1;
      try {
        if (running) await running.catch(() => undefined);
        return await edit();
      } finally {
        paused -= 1;
        if (paused === 0) void this.replay().catch(() => undefined);
      }
    },
  };
}

export type Replayer = ReturnType<typeof createReplayer>;

/** The app's one replayer, over the real API. */
export const doseReplayer: Replayer = createReplayer({ api: replayApiFor });
