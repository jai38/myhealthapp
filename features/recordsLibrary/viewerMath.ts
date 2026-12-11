// The numbers behind the full-screen page viewer: pinch zoom, panning inside the picture, a
// swipe to the next page, and rotation. Pure, so the gestures stay thin.
export const MIN_SCALE = 1;
export const MAX_SCALE = 5;
/** A horizontal drag this far, at normal size, turns the page. */
export const SWIPE_DISTANCE = 60;

export const clampScale = (s: number): number => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

export const distance = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

/** The scale after a pinch that began at `startScale` with fingers `startDistance` apart. */
export function pinchScale(startScale: number, startDistance: number, currentDistance: number): number {
  if (startDistance <= 0) return clampScale(startScale);
  return clampScale(startScale * (currentDistance / startDistance));
}

/** How far the picture may be moved so its edge never passes the middle of the frame. */
export function clampOffset(offset: number, scale: number, frame: number): number {
  const limit = (frame * (scale - 1)) / 2;
  return Math.min(limit, Math.max(-limit, offset));
}

/** A double tap zooms in, or back out when already zoomed. */
export const doubleTapScale = (scale: number): number => (scale > MIN_SCALE ? MIN_SCALE : 2.5);

export const isZoomed = (scale: number): boolean => scale > MIN_SCALE + 0.01;

/** -1 for the previous page, +1 for the next, 0 for a drag that was not a swipe. */
export function swipeDirection(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}

export const nextRotation = (degrees: number): number => (degrees + 90) % 360;

/** The next page index, kept inside the record. */
export const pageAfter = (index: number, step: -1 | 0 | 1, total: number): number =>
  Math.min(total - 1, Math.max(0, index + step));

/** The pages of a PDF record the viewer shows, as pages of the PDF file (a split record shows only its own range). */
export function pdfViewRange(
  record: { pageCount: number; pages: { pdfPageCount: number | null; pdfPageFrom?: number; pdfPageTo?: number }[] },
): { from: number; to: number } | null {
  const file = record.pages[0];
  if (!file) return null;
  if (file.pdfPageFrom && file.pdfPageTo && file.pdfPageTo >= file.pdfPageFrom) return { from: file.pdfPageFrom, to: file.pdfPageTo };
  const total = file.pdfPageCount ?? record.pageCount;
  return total > 0 ? { from: 1, to: total } : null;
}
