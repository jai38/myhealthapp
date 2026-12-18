// Side track D1 (app shell): icon mapping, option chips, mesh colours and the tab glyphs. Pure helpers.
import { describe, expect, it } from 'vitest';
import { medicineFormIcon, medicineGlyph, supplementIcon } from '../../design/components/Foundations/iconNames';
import { chipColors } from '../../design/components/Inputs/choiceStyle';
import { pillTab, tabs } from '../../design/components/Navigation/navStyle';
import { themes } from '../../design/tokens';

describe('medicine icons (A-SH-03)', () => {
  it('a tablet is the design pill, never the minus-in-a-circle that reads as remove', () => {
    expect(medicineFormIcon.tablet).toBe('pill');
    expect(Object.values(medicineFormIcon)).not.toContain('minus-circle-outline');
  });

  it('a supplement is the drop whatever its form', () => {
    expect(supplementIcon).toBe('water-outline');
    for (const form of Object.keys(medicineFormIcon) as (keyof typeof medicineFormIcon)[]) {
      expect(medicineGlyph(form, true)).toBe('water-outline');
      expect(medicineGlyph(form, false)).toBe(medicineFormIcon[form]);
    }
  });
});

describe('tab icons', () => {
  it('Medications draws the pill, Profile a plain person', () => {
    expect(pillTab).toBe('medicines');
    const profile = tabs.find((t) => t.key === 'profile')!;
    expect(profile.icon).toBe('person-outline');
    expect(profile.activeIcon).toBe('person');
  });
});

describe('option chips and buttons (A-SH-08)', () => {
  const c = themes.light.color;
  it('an unselected chip is outlined, not borderless grey', () => {
    const x = chipColors({ selected: false, disabled: false, variant: 'chip', theme: c });
    expect(x.bg).toBe('transparent');
    expect(x.border).not.toBe('transparent');
  });
  it('a chosen chip is solid blue; a chosen option button is a blue outline on a blue tint', () => {
    expect(chipColors({ selected: true, disabled: false, variant: 'chip', theme: c }).bg).toBe(c.action.primaryTo);
    const b = chipColors({ selected: true, disabled: false, variant: 'button', theme: c });
    expect(b.border).toBe(c.action.blue);
    expect(b.bg).toBe(c.bg.tintBlue);
  });
});
