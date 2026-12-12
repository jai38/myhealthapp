// The simple chart for one reading type (HM-01 §11.6, §12.3, §13.2, Plan v2 Phase 9 T9). Pure.
//
// What the chart is allowed to do:
// - join readings of one type in ONE unit. Readings in another unit are never drawn here and never
//   converted; the screen lists them apart (D9, D21);
// - show a light value scale and the first and last dates;
// - nothing else. No bands, no "normal" zone, no average, no trend line, no "improving" (D3, §11.6).
import { t } from '../../design/strings';
import type { Reading, ReadingType } from '../../services/measurements/measurements-types';
import { shortDate, unitLabel, valueText } from './measurementsModel';

export interface ChartPoint {
  id: string;
  /** Milliseconds since the epoch. */
  at: number;
  /** The numeric copy for drawing only. The reading's own text is what is shown. */
  y: number;
  /** The diastolic line of a blood pressure chart. */
  y2: number | null;
  reading: Reading;
}

export interface ChartData {
  /** none: nothing to draw. one: the single point and "Add more readings to see a line." line: two or more. */
  kind: 'none' | 'one' | 'line';
  unit: string | null;
  /** Oldest first. */
  points: ChartPoint[];
  /** Blood pressure draws two lines. */
  twoLines: boolean;
  /** Units present in the range that are NOT charted, with how many readings each. Listed apart, never converted. */
  otherUnits: { unit: string; count: number }[];
  yMin: number;
  yMax: number;
  xMin: number;
  xMax: number;
}

const EMPTY: ChartData = { kind: 'none', unit: null, points: [], twoLines: false, otherUnits: [], yMin: 0, yMax: 1, xMin: 0, xMax: 1 };

/**
 * The unit the chart uses: the person's fixed unit when readings in it are in range, else the newest
 * reading's own unit. `readings` are newest first, as the server sends them.
 */
export function chartUnit(readings: readonly Reading[], fixedUnit: string | null): string | null {
  const charted = readings.filter((r) => r.chart.value !== null);
  if (charted.length === 0) return null;
  if (fixedUnit && charted.some((r) => r.unit === fixedUnit)) return fixedUnit;
  return charted[0]!.unit;
}

export function buildChart(type: ReadingType, readings: readonly Reading[], fixedUnit: string | null): ChartData {
  if (type === 'OTHER') return EMPTY;
  const unit = chartUnit(readings, fixedUnit);
  if (unit === null) return EMPTY;
  const twoLines = type === 'BLOOD_PRESSURE';
  const points: ChartPoint[] = readings
    .filter((r) => r.unit === unit && r.chart.value !== null)
    .map((r) => ({ id: r.id, at: new Date(r.takenAt).getTime(), y: r.chart.value as number, y2: twoLines ? r.chart.diastolic : null, reading: r }))
    .sort((a, b) => a.at - b.at);
  const counts = new Map<string, number>();
  for (const r of readings) if (r.unit !== unit) counts.set(r.unit, (counts.get(r.unit) ?? 0) + 1);
  const otherUnits = [...counts].map(([u, count]) => ({ unit: u, count }));

  const ys = points.flatMap((p) => (p.y2 === null ? [p.y] : [p.y, p.y2]));
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const pad = Math.max((hi - lo) * 0.1, hi === lo ? Math.max(1, Math.abs(hi) * 0.05) : 0);
  const xs = points.map((p) => p.at);
  return {
    kind: points.length >= 2 ? 'line' : 'one',
    unit,
    points,
    twoLines,
    otherUnits,
    yMin: Math.floor(lo - pad),
    yMax: Math.ceil(hi + pad),
    xMin: Math.min(...xs),
    xMax: Math.max(...xs),
  };
}

export interface Plot {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Placed {
  id: string;
  x: number;
  y: number;
  y2: number | null;
}

/** Pixel positions inside the plot area. One point sits in the middle. */
export function place(data: ChartData, plot: Plot): Placed[] {
  const w = plot.width - plot.left - plot.right;
  const h = plot.height - plot.top - plot.bottom;
  const xSpan = data.xMax - data.xMin;
  const ySpan = data.yMax - data.yMin || 1;
  const px = (at: number) => plot.left + (xSpan === 0 ? w / 2 : ((at - data.xMin) / xSpan) * w);
  const py = (v: number) => plot.top + h - ((v - data.yMin) / ySpan) * h;
  return data.points.map((p) => ({ id: p.id, x: px(p.at), y: py(p.y), y2: p.y2 === null ? null : py(p.y2) }));
}

/** An SVG path through the points, with the value picked by `pick`. */
export function linePath(placed: readonly Placed[], pick: (p: Placed) => number | null): string {
  let d = '';
  for (const p of placed) {
    const y = pick(p);
    if (y === null) continue;
    d += `${d === '' ? 'M' : 'L'}${p.x.toFixed(1)} ${y.toFixed(1)} `;
  }
  return d.trim();
}

/** The text a screen reader gets: counts, dates and the latest value. No reading of it (§11.6). */
export function chartSummary(data: ChartData, now: Date): string {
  if (data.kind === 'none') return '';
  const first = data.points[0]!.reading;
  const last = data.points[data.points.length - 1]!.reading;
  return t('hm.detail.chartSummary', {
    count: data.points.length,
    from: shortDate(first.takenAt, now, first.timeKnown),
    to: shortDate(last.takenAt, now, last.timeKnown),
    latest: valueText(last),
  });
}

/** "Readings in lb aren't shown in this kg chart", one line per other unit. */
export function otherUnitNotes(data: ChartData): string[] {
  if (data.unit === null) return [];
  return data.otherUnits.map((o) => t('hm.detail.chartOtherUnit', { other: unitLabel(o.unit), unit: unitLabel(data.unit!) }));
}
