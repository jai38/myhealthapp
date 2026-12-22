// The 5-second Undo window for deleting a record (R-DOC-02, D3). The record is hidden at once;
// the app sends DELETE only after the window ends, because the server has no restore route.
// If the app is closed inside the window, nothing was sent and the record is still there.
import { ApiError } from '../../services/api/client';
import { getActingProfile } from '../../services/profile/acting-profile';
import { healthRecordsApi, type HealthRecordsApi } from '../../services/records/health-records-service';

export const UNDO_WINDOW_MS = 5000;

type Listener = () => void;

export interface PendingDeleteState {
  /** The record waiting out its Undo window, if any. */
  pendingId: string | null;
  /** Ids whose DELETE is on its way or has gone through: kept out of lists. */
  hiddenIds: ReadonlySet<string>;
  /** A DELETE failed: the record is back and the list says so. */
  failed: boolean;
}

export class PendingDeleteStore {
  private pending: { id: string; profileId: string | undefined; timer: ReturnType<typeof setTimeout> } | null = null;
  private sending = new Set<string>();
  private failed = false;
  private listeners = new Set<Listener>();
  private snapshot: PendingDeleteState = { pendingId: null, hiddenIds: new Set(), failed: false };

  constructor(
    private readonly api: Pick<HealthRecordsApi, 'deleteRecord'> = healthRecordsApi,
    private readonly windowMs: number = UNDO_WINDOW_MS,
    /** Called after a DELETE has been sent, so a list can reload. */
    private readonly onSettled: () => void = () => {},
  ) {}

  getState = (): PendingDeleteState => this.snapshot;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private publish() {
    const hidden = new Set(this.sending);
    if (this.pending) hidden.add(this.pending.id);
    this.snapshot = { pendingId: this.pending?.id ?? null, hiddenIds: hidden, failed: this.failed };
    this.listeners.forEach((l) => l());
  }

  /** Hide the record now and start the window. A second delete sends the first one straight away. */
  start(id: string): void {
    if (this.pending) this.flush();
    this.failed = false;
    this.pending = { id, profileId: getActingProfile()?.profileId, timer: setTimeout(() => this.flush(), this.windowMs) };
    this.publish();
  }

  /** Undo: the record comes back and nothing is sent. */
  undo(): void {
    if (!this.pending) return;
    clearTimeout(this.pending.timer);
    this.pending = null;
    this.publish();
  }

  /** The window ended (or a new delete started): send DELETE. */
  flush(): void {
    const current = this.pending;
    if (!current) return;
    clearTimeout(current.timer);
    this.pending = null;
    this.sending.add(current.id);
    this.publish();
    this.api
      .deleteRecord(...(current.profileId ? ([current.id, current.profileId] as const) : ([current.id] as const)))
      // Already gone (404) is the result that was wanted.
      .catch((e: unknown) => {
        if (!(e instanceof ApiError && e.statusCode === 404)) this.failed = true;
      })
      .finally(() => {
        this.sending.delete(current.id);
        this.publish();
        this.onSettled();
      });
  }

  dismissFailure(): void {
    if (!this.failed) return;
    this.failed = false;
    this.publish();
  }
}

export const pendingDelete = new PendingDeleteStore();
