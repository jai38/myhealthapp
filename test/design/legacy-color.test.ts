import { describe, expect, it } from 'vitest';
import { color, legacyColor, themes } from '../../design/tokens';

function keyPaths(node: unknown, prefix = ''): string[] {
  if (node && typeof node === 'object') return Object.entries(node).flatMap(([k, v]) => keyPaths(v, prefix ? `${prefix}.${k}` : k));
  return [prefix];
}

describe('the Phase 3 colour shape follows the theme (D19)', () => {
  it('the light shape is the `color` export, unchanged', () => {
    expect(legacyColor('light')).toBe(color);
  });

  it('light and dark define the same names', () => {
    expect(keyPaths(legacyColor('dark')).sort()).toEqual(keyPaths(legacyColor('light')).sort());
  });

  it('dark takes its surfaces, text and tones from the dark theme', () => {
    const d = legacyColor('dark');
    const dc = themes.dark.color;
    expect(d.bg.screen).toBe(dc.bg.screen);
    expect(d.bg.card).toBe(dc.bg.surface);
    expect(d.bg.subtle).toBe(dc.dose.upcoming.bg);
    expect(d.text.primary).toBe(dc.text.primary);
    expect(d.text.link).toBe(dc.text.link);
    expect(d.border.subtle).toBe(dc.bg.divider);
    expect(d.tone.danger).toEqual({ fg: dc.dose.missed.fg, bg: dc.dose.missed.bg });
    expect(d.action.danger).toBe(dc.text.error);
    expect(d.bg.card).not.toBe(legacyColor('light').bg.card);
  });
});
