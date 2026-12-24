// Native apps draw no blur behind the floating tab bar, so a translucent fill lets the scrolling
// content show through it. The bar is solid on Android and iOS, and frosted glass on web only.
import { describe, expect, it } from 'vitest';
import { tabBarFill, tabBarFloorHeight, tabBarLayout } from '../design/components/Navigation/navStyle';

const light = { bg: { tabBar: 'rgba(255,255,255,0.80)', surface: '#FFFFFF' } };

describe('tab bar fill', () => {
  it('is solid on Android and iOS', () => {
    expect(tabBarFill('android', light)).toBe('#FFFFFF');
    expect(tabBarFill('ios', light)).toBe('#FFFFFF');
  });
  // DA-09: content showed through the frosted bar on web; it is solid there too.
  it('is solid on web too', () => {
    expect(tabBarFill('web', light)).toBe('#FFFFFF');
  });
});

// Content scrolled under the floating bar showed in the gap below it on Android (device check).
describe('tab bar floor', () => {
  it('covers from the screen edge to the top of the bar on native', () => {
    expect(tabBarFloorHeight('android', 0)).toBe(tabBarLayout.bottom + tabBarLayout.height);
    expect(tabBarFloorHeight('ios', 48)).toBe(Math.max(tabBarLayout.bottom, 48) + tabBarLayout.height);
  });
  it('is drawn on web too (DA-09)', () => {
    expect(tabBarFloorHeight('web', 0)).toBe(tabBarLayout.bottom + tabBarLayout.height);
  });
});
