// S-RX-01 / S-RX-02 page selection and edits (LOCKED specs, designes/design/specs/). Pure rules.
//
//   - One record is one PDF or 1–10 photos, never both (S-RX-01 §5 Mixing, OPEN-2).
//   - The same photo picked twice in a session is ignored with "Already added".
//   - Originals are never changed: rotate and reorder live in the edits, beside the bytes
//     (MF-D02). Every edit can be undone until Continue.
//   - Checks on the phone are a courtesy; the server checks every upload again (rule 7).
import { t } from '../../design/strings';

export const MAX_PAGES = 10;
export const MAX_BYTES = 15 * 1024 * 1024;

export type PageSource = 'camera' | 'photos' | 'file';
export type Rotation = 0 | 90 | 180 | 270;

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
  /** Only a hint for S-RX-02's quality note, never a block. */
  flagged?: boolean;
  /** S-RX-02 edit. The original bytes never change. */
  rotation: Rotation;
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

// ---- Edits with Undo (S-RX-02 §4) -------------------------------------------------------------

export interface EditState {
  selection: Selection;
  /** The state before the last edit; Undo returns to it. */
  undo: Selection | null;
  current: number;
}

export const startEditing = (selection: Selection): EditState => ({ selection, undo: null, current: 0 });

const commit = (state: EditState, pages: CapturedPage[], current: number): EditState => ({
  selection: { pages },
  undo: state.selection,
  current: Math.max(0, Math.min(current, pages.length - 1)),
});

/** 90° clockwise. */
export function rotate(state: EditState, index: number): EditState {
  const pages = state.selection.pages.map((p, i) => (i === index ? { ...p, rotation: (((p.rotation + 90) % 360) as Rotation) } : p));
  return commit(state, pages, index);
}

/** Moves a photo one place earlier (-1) or later (+1). PDFs keep their order. */
export function move(state: EditState, index: number, by: -1 | 1): EditState {
  const pages = [...state.selection.pages];
  const to = index + by;
  if (isPdf(state.selection) || to < 0 || to >= pages.length) return state;
  [pages[index], pages[to]] = [pages[to]!, pages[index]!];
  return commit(state, pages, to);
}

/** The last page can't be removed (use Back instead). */
export function removePage(state: EditState, index: number): EditState {
  if (state.selection.pages.length <= 1) return state;
  const pages = state.selection.pages.filter((_, i) => i !== index);
  return commit(state, pages, index);
}

export function undo(state: EditState): EditState {
  if (!state.undo) return state;
  return { selection: state.undo, undo: null, current: Math.min(state.current, state.undo.pages.length - 1) };
}

/** The edits sent with the upload: the new order of the originals, and each page's rotation. */
export function editsFor(original: Selection, edited: Selection): { original: number; rotation: Rotation }[] {
  return edited.pages.map((p) => ({ original: original.pages.findIndex((o) => o.key === p.key), rotation: p.rotation }));
}
