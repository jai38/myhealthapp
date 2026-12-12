// The Undo toast for readings (HM-01 §5 and §12.7), shared by every screen that can show it, because Add
// Reading closes before its toast is read (Today, Health Details, H1 and H2 all host it).
//
// Added: the reading is already saved. Undo deletes it at once (the server has no restore route).
// Deleted: the reading is hidden and the DELETE waits until the Undo window ends, so Undo sends nothing.
//   If the app is closed inside the window nothing was sent and the reading is still there.
// A second event sends the first one's pending DELETE straight away. Nothing here logs: no value, unit
// or note ever leaves this file except to the person's own API (rule 8).
import { ApiError } from '../../services/api/client';
import { measurementsApi, type MeasurementsApi } from '../../services/measurements/measurements-service';
import { UNDO_DURATION_MS } from '../../design/components/Actions/buttonStyle';

type Listener = () => void;

export interface ReadingToastState {
  message: string;
  /** The toast is showing. */
  visible: boolean;
  kind: 'added' | 'deleted';
  id: string;
  /** Goes up whenever the person's readings changed, so a list reloads. */
  version: number;
  /** Readings hidden while their DELETE waits or is on its way. */
  hiddenIds: ReadonlySet<string>;
  /** A DELETE or an Undo did not go through: the reading is back and the screen says so. */
  failed: boolean;
}

const INITIAL: ReadingToastState = { message: '', visible: false, kind: 'added', id: '', version: 0, hiddenIds: new Set(), failed: false };

export class ReadingEventsStore {
  private snapshot: ReadingToastState = INITIAL;
  private visible = false;
  private pending: { id: string; timer: ReturnType<typeof setTimeout> } | null = null;
  private sending = new Set<string>();
  private listeners = new Set<Listener>();

  constructor(
    private readonly api: Pick<MeasurementsApi, 'remove'> = measurementsApi,
    private readonly windowMs: number = UNDO_DURATION_MS,
  ) {}

  getState = (): ReadingToastState => this.snapshot;

  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  private publish(patch: Partial<ReadingToastState> = {}) {
    const hidden = new Set(this.sending);
    if (this.pending) hidden.add(this.pending.id);
    this.snapshot = { ...this.snapshot, ...patch, visible: this.visible, hiddenIds: hidden };
    this.listeners.forEach((l) => l());
  }

  /** A reading was just saved: "Blood pressure added · 128/82 mmHg" with Undo. */
  announceAdded(id: string, message: string): void {
    this.flush();
    this.visible = true;
    this.publish({ message, kind: 'added', id, failed: false, version: this.snapshot.version + 1 });
  }

  /** Hide the reading now and start the window; the DELETE goes out when it ends. */
  startDelete(id: string, message: string): void {
    this.flush();
    this.visible = true;
    this.pending = { id, timer: setTimeout(() => this.flush(), this.windowMs) };
    this.publish({ message, kind: 'deleted', id, failed: false });
  }

  /** Undo: an added reading is deleted; a deleted one comes back and nothing is sent. */
  undo(): void {
    if (!this.visible) return;
    const { kind, id } = this.snapshot;
    this.visible = false;
    if (kind === 'deleted') {
      if (this.pending) clearTimeout(this.pending.timer);
      this.pending = null;
      this.publish();
      return;
    }
    this.sending.add(id);
    this.publish();
    this.api
      .remove(id)
      .catch((e: unknown) => {
        if (!(e instanceof ApiError && e.statusCode === 404)) this.publish({ failed: true });
      })
      .finally(() => {
        this.sending.delete(id);
        this.publish({ version: this.snapshot.version + 1 });
      });
  }

  /** The toast timed out: it goes away, and a pending DELETE is sent. */
  dismiss(): void {
    this.visible = false;
    this.flush();
    this.publish();
  }

  /** Send the pending DELETE now. */
  flush(): void {
    const current = this.pending;
    if (!current) return;
    clearTimeout(current.timer);
    this.pending = null;
    this.sending.add(current.id);
    this.publish();
    this.api
      .remove(current.id)
      .catch((e: unknown) => {
        // Already gone (404) is the result that was wanted.
        if (!(e instanceof ApiError && e.statusCode === 404)) this.publish({ failed: true });
      })
      .finally(() => {
        this.sending.delete(current.id);
        this.publish({ version: this.snapshot.version + 1 });
      });
  }

  clearFailure(): void {
    if (this.snapshot.failed) this.publish({ failed: false });
  }

  /** For tests and sign-out: forget everything without sending. */
  reset(): void {
    if (this.pending) clearTimeout(this.pending.timer);
    this.pending = null;
    this.sending.clear();
    this.visible = false;
    this.snapshot = INITIAL;
    this.listeners.forEach((l) => l());
  }
}

export const readingEvents = new ReadingEventsStore();
