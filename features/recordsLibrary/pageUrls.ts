// Signed links for a record's pages (api.md "Health records"; D4). A link lasts 15 minutes at
// most, so each is kept in memory only, with the moment it stops being worth using, and is
// fetched again when it has run out (or when the picture fails to load). Links are never
// written to disk, logged or shown.
import type { HealthRecordsApi, PageSignedUrl } from '../../services/records/health-records-service';

/** Ask again this long before the link ends, so a page doesn't fail mid-view. */
export const EXPIRY_MARGIN_MS = 30_000;

const keyOf = (pageId: string, pdfPage?: number): string => (pdfPage === undefined ? pageId : `${pageId}#${pdfPage}`);

interface Entry {
  url: PageSignedUrl;
  freshUntilMs: number;
}

export class PageUrlCache {
  private entries = new Map<string, Entry>();
  private inflight = new Map<string, Promise<PageSignedUrl>>();

  constructor(
    private readonly api: Pick<HealthRecordsApi, 'pageSignedUrl'> & Partial<Pick<HealthRecordsApi, 'pageRenderUrl'>>,
    private readonly recordId: string,
    private readonly now: () => number = Date.now,
  ) {}

  /** The link in hand if it is still good, else null. Never goes to the network. */
  peek(pageId: string, pdfPage?: number): string | null {
    const entry = this.entries.get(keyOf(pageId, pdfPage));
    return entry && entry.freshUntilMs > this.now() ? entry.url.signedUrl : null;
  }

  /**
   * A good link: the one in hand, or a new one. `force` skips the one in hand (a load failed).
   * With `pdfPage` it is the link for that page of a PDF, drawn as an image by the render route.
   */
  async get(pageId: string, force = false, pdfPage?: number): Promise<PageSignedUrl> {
    const key = keyOf(pageId, pdfPage);
    const held = this.entries.get(key);
    if (!force && held && held.freshUntilMs > this.now()) return held.url;
    const pending = this.inflight.get(key);
    if (pending) return pending;
    const fetchLink =
      pdfPage === undefined
        ? this.api.pageSignedUrl(this.recordId, pageId)
        : this.api.pageRenderUrl
          ? this.api.pageRenderUrl(this.recordId, pageId, pdfPage)
          : Promise.reject(new Error('render route unavailable'));
    const request = fetchLink
      .then((url) => {
        // Never trust a link past 15 minutes, whatever the reply said.
        const seconds = Math.min(url.expiresInSeconds, 900);
        this.entries.set(key, { url, freshUntilMs: this.now() + seconds * 1000 - EXPIRY_MARGIN_MS });
        return url;
      })
      .finally(() => this.inflight.delete(key));
    this.inflight.set(key, request);
    return request;
  }

  /** Forget every link (the record closed). */
  clear(): void {
    this.entries.clear();
    this.inflight.clear();
  }
}
