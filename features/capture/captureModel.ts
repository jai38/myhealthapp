// S-RX-01 page selection (LOCKED spec, designes/design/specs/). Pure rules.
//
//   - One record is one PDF or 1–10 photos, never both (S-RX-01 §5 Mixing, Phase 4 D1).
//   - The same photo picked twice in a session is ignored with "Already added".
//   - The bytes picked or captured are the originals and are never changed here (Phase 5's
//     S-RX-02 owns rotate, crop and reorder).
//   - Checks on the phone are a courtesy; the server checks every upload again (rule 7).
import { t } from '../../design/strings';

export const MAX_PAGES = 10;
export const MAX_BYTES = 15 * 1024 * 1024;

export type PageSource = 'camera' | 'photos' | 'file';

export interface CapturedPage {
  /** Stable for the session: list keys and Undo. */
  key: string;
  uri: string;
  source: PageSource;
  mimeType: 'image/jpeg' | 'image/png' | 'application/pdf';
  sizeBytes: number;
  /** Photo library asset id, for "Already added". */
  assetId?: string | null;
  /** PDFs: pages inside the file. */
  pdfPages?: number;
  /** A picked file's name, shown on this screen only. Never sent, never logged. */
  name?: string | null;
  /** Pixels, for the quality hint and the crop box. Photos only. */
  width?: number;
  height?: number;
  /** The page as picked, before Rotate or Crop on S-RX-02: Reset returns to it. The bytes are never changed in place. */
  originalUri?: string;
  originalWidth?: number;
  originalHeight?: number;
}

export interface Selection {
  pages: CapturedPage[];
}

export const EMPTY_SELECTION: Selection = { pages: [] };

export const isPdf = (s: Selection) => s.pages.length === 1 && s.pages[0]!.mimeType === 'application/pdf';
export const pageTotal = (s: Selection) => (isPdf(s) ? (s.pages[0]!.pdfPages ?? 1) : s.pages.length);
export const canAddPhotos = (s: Selection) => !isPdf(s) && s.pages.length < MAX_PAGES;
export const canContinue = (s: Selection) => s.pages.length > 0;

export interface AddResult {
  selection: Selection;
  /** A short message to show (limit reached, already added, the file's problem). */
  message: string | null;
}

/** Adds photos or camera shots in order, up to 10; repeats of a picked photo are skipped. */
export function addImages(s: Selection, incoming: CapturedPage[]): AddResult {
  if (isPdf(s)) return { selection: s, message: t('srx01.pdfAsIs') };
  const pages = [...s.pages];
  let message: string | null = null;
  for (const page of incoming) {
    if (page.assetId && pages.some((p) => p.assetId === page.assetId)) {
      message = t('srx01.alreadyAdded');
      continue;
    }
    if (pages.length >= MAX_PAGES) {
      message = t('srx01.pageLimit');
      break;
    }
    pages.push(page);
  }
  return { selection: { pages }, message };
}

export type FileProblem = 'unsupported' | 'tooLarge' | 'tooManyPages' | 'password' | 'unreadable';

export interface PdfFacts {
  pages: number;
  encrypted: boolean;
}

/** S-RX-01 §6 messages for a file that can't be added. */
export function fileProblemText(problem: FileProblem, pages = 0): string {
  switch (problem) {
    case 'unsupported':
      return t('srx01.unsupported');
    case 'tooLarge':
      return t('srx01.tooLarge');
    case 'tooManyPages':
      return t('srx01.tooManyPages', { count: pages });
    case 'password':
      return t('srx01.passwordPdf');
    case 'unreadable':
      return t('srx01.unreadable');
  }
}

/** The phone's check of a picked file before it's added. */
export function checkFile(file: { mimeType: string | null; sizeBytes: number }, pdf: PdfFacts | null): { problem: FileProblem; pages?: number } | null {
  const type = file.mimeType ?? '';
  if (!['application/pdf', 'image/jpeg', 'image/png'].includes(type)) return { problem: 'unsupported' };
  if (file.sizeBytes <= 0) return { problem: 'unreadable' };
  if (file.sizeBytes > MAX_BYTES) return { problem: 'tooLarge' };
  if (type === 'application/pdf') {
    if (!pdf || pdf.pages < 1) return { problem: 'unreadable' };
    if (pdf.encrypted) return { problem: 'password' };
    if (pdf.pages > MAX_PAGES) return { problem: 'tooManyPages', pages: pdf.pages };
  }
  return null;
}

/** A file from Upload File: a PDF replaces nothing and stands alone; an image joins the photos. */
export function addFile(s: Selection, page: CapturedPage): AddResult {
  if (page.mimeType === 'application/pdf') {
    if (s.pages.length > 0) return { selection: s, message: t('srx01.pdfWithPhotos') };
    return { selection: { pages: [page] }, message: null };
  }
  return addImages(s, [page]);
}

/**
 * Page count and password flag read from a PDF's bytes. A plain-text scan, enough for the
 * phone's courtesy check; the server's validation decides (rule 7).
 */
export function readPdfFacts(bytes: Uint8Array): PdfFacts | null {
  const head = String.fromCharCode(...bytes.subarray(0, 5));
  if (head !== '%PDF-') return null;
  let text = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) text += String.fromCharCode(...bytes.subarray(i, i + step));
  const pages = (text.match(/\/Type\s*\/Page(?![a-zA-Z])/g) ?? []).length;
  return { pages, encrypted: /\/Encrypt\b/.test(text) };
}

/** "1.4 MB", "820 KB": the size line under a picked PDF. */
export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** The selection with page `index` taken out (the strip's × button). */
export const removeAt = (s: Selection, index: number): Selection => ({ pages: s.pages.filter((_, i) => i !== index) });

// ---- S-RX-02 Review Your Document ------------------------------------------------------------------------

/** One page swapped for an edited or retaken one, in the same position. */
export const replaceAt = (s: Selection, index: number, page: CapturedPage): Selection => ({
  pages: s.pages.map((p, i) => (i === index ? page : p)),
});

/** The last remaining page can't be removed: Back is the way out (S-RX-02 §4). */
export const canRemovePage = (s: Selection) => s.pages.length > 1;

/** Below this many stored bytes per pixel a photo is usually blurry, dark or empty (OPEN-4: a hint, tuned in testing). */
export const BLUR_BYTES_PER_PIXEL = 0.1;

/**
 * "This page may be hard to read": a simple check on the phone, never a block (S-RX-02 §5, OPEN-4). A sharp page
 * keeps its fine detail, so it takes more bytes per pixel than a smooth blur. No pixel is read here and the result
 * leaves the phone nowhere. PDFs and pages with no known size are never flagged.
 */
export function pageMayBeHardToRead(page: Pick<CapturedPage, 'mimeType' | 'sizeBytes' | 'width' | 'height'>): boolean {
  if (page.mimeType === 'application/pdf' || !page.width || !page.height) return false;
  return page.sizeBytes / (page.width * page.height) < BLUR_BYTES_PER_PIXEL;
}

/** "2 of 3" for the header. A PDF counts its own pages. */
export const positionText = (index: number, total: number) => t('srx02.position', { n: index + 1, total });

// ---- V02: what is held where ------------------------------------------------------------------------------
// Pages live only in this screen's memory (S-RX-01 OPEN-3): the phone keeps no draft, so the screen says so
// before the first capture and shows three honest numbers. No page is counted twice.

export interface CaptureCounts {
  /** Pages held on this phone right now (this screen only), whether or not they are uploaded yet. */
  onPhone: number;
  /** Pages not yet confirmed by the server: they go up when Continue runs, or when the connection returns. */
  waiting: number;
  /** Pages the server has confirmed. A retry skips these, so none is sent twice. */
  uploaded: number;
}

const weight = (p: CapturedPage) => (p.mimeType === 'application/pdf' ? (p.pdfPages ?? 1) : 1);

export function captureCounts(s: Selection, confirmedKeys: ReadonlySet<string>): CaptureCounts {
  const onPhone = s.pages.reduce((n, p) => n + weight(p), 0);
  const uploaded = s.pages.reduce((n, p) => n + (confirmedKeys.has(p.key) ? weight(p) : 0), 0);
  return { onPhone, waiting: onPhone - uploaded, uploaded };
}

/** "3 on this phone · 2 waiting · 1 uploaded". */
export const countsText = (c: CaptureCounts) => t('srx01.counts', { onPhone: c.onPhone, waiting: c.waiting, uploaded: c.uploaded });
