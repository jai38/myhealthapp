// Android draws a card's elevation shadow through a translucent fill (a grey box inside the card), so glass
// cards use the solid surface colour there. iOS and web keep the translucent glass.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Platform: { OS: 'ios' }, StyleSheet: { create: <T,>(s: T) => s, hairlineWidth: 0.5 }, View: () => null }));

import { glassFill } from '../design/components/Glass/GlassCard';

const light = { bg: { glass: 'rgba(255,255,255,0.72)', surface: '#FFFFFF' } };
const dark = { bg: { glass: 'rgba(16,37,58,0.72)', surface: '#0C1B2D' } };

describe('glass card fill', () => {
  it('is solid on Android, in both themes', () => {
    expect(glassFill('android', light)).toBe('#FFFFFF');
    expect(glassFill('android', dark)).toBe('#0C1B2D');
  });
  it('stays translucent on iOS and web', () => {
    expect(glassFill('ios', light)).toBe(light.bg.glass);
    expect(glassFill('web', dark)).toBe(dark.bg.glass);
  });
});
