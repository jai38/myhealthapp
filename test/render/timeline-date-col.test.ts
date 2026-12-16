// The timeline date column widens with the system text size, so date ranges stay readable at large text.
import { describe, expect, it } from 'vitest';
import { dateColWidth } from '../../features/timeline/TimelineViews';

describe('timeline date column', () => {
  it('is 72 at normal text and never narrower', () => {
    expect(dateColWidth(1)).toBe(72);
    expect(dateColWidth(0.85)).toBe(72);
    expect(dateColWidth(0)).toBe(72);
  });
  it('grows with large text, capped at 1.5x', () => {
    expect(dateColWidth(1.3)).toBe(94);
    expect(dateColWidth(2)).toBe(108);
  });
});
