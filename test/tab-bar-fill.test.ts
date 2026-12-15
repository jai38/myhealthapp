// Native apps draw no blur behind the floating tab bar, so a translucent fill lets the scrolling
// content show through it. The bar is solid on Android and iOS, and frosted glass on web only.
import { describe, expect, it } from 'vitest';
import { tabBarFill } from '../design/components/Navigation/navStyle';

const light = { bg: { tabBar: 'rgba(255,255,255,0.80)', surface: '#FFFFFF' } };

describe('tab bar fill', () => {
  it('is solid on Android and iOS', () => {
    expect(tabBarFill('android', light)).toBe('#FFFFFF');
    expect(tabBarFill('ios', light)).toBe('#FFFFFF');
  });
  it('stays frosted on web, where blur is drawn', () => {
    expect(tabBarFill('web', light)).toBe(light.bg.tabBar);
  });
});
