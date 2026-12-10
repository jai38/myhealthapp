// Signed links for a record's pages (api.md "Health records"; D4). A link lasts 15 minutes at
// most, so each is kept in memory only, with the moment it stops being worth using, and is
// fetched again when it has run out (or when the picture fails to load). Links are never
// written to disk, logged or shown.
import type { HealthRecordsApi, PageSignedUrl } from '../../services/records/health-records-service';

/** Ask again this long before the link ends, so a page doesn't fail mid-view. */
export const EXPIRY_MARGIN_MS = 30_000;

interface Entry {
  url: PageSignedUrl;
  freshUntilMs: number;
}

export class PageUrlCache {
  private entries = new Map<string, Entry>();
  private inflight = new Map<string, Promise<PageSignedUrl>>();

  constructor(
    private readonly api: Pick<HealthRecordsApi, 'pageSignedUrl'>,
    private readonly recordId: string,
    private readonly now: () => number = Date.now,
  ) {}

  /** The link in hand if it is still good, else null. Never goes to the network. */
  peek(pageId: string): string | null {
    const entry = this.entries.get(pageId);
    return entry && entry.freshUntilMs > this.now() ? entry.url.signedUrl : null;
  }

  /** A good link: the one in hand, or a new one. `force` skips the one in hand (a load failed). */
  async get(pageId: string, force = false): Promise<PageSignedUrl> {
    const held = this.entries.get(pageId);
    if (!force && held && held.freshUntilMs > this.now()) return held.url;
    const pending = this.inflight.get(pageId);
    if (pending) return pending;
    const request = this.api
      .pageSignedUrl(this.recordId, pageId)
      .then((url) => {
        // Never trust a link past 15 minutes, whatever the reply said.
        const seconds = Math.min(url.expiresInSeconds, 900);
        this.entries.set(pageId, { url, freshUntilMs: this.now() + seconds * 1000 - EXPIRY_MARGIN_MS });
        return url;
      })
      .finally(() => this.inflight.delete(pageId));
    this.inflight.set(pageId, request);
    return request;
  }

  /** Forget every link (the record closed). */
  clear(): void {
    this.entries.clear();
    this.inflight.clear();
  }
}
