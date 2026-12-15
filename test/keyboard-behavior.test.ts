// Regression: on Android (edge to edge) the keyboard covered S02's Verify button, because keyboard
// avoidance was on for iOS only. Both phone platforms must pad above the keyboard.
import { describe, expect, it } from 'vitest';
import { keyboardBehavior } from '../design/components/Foundations/keyboardBehavior';

describe('keyboard avoidance', () => {
  it('pads on Android and iOS', () => {
    expect(keyboardBehavior('android')).toBe('padding');
    expect(keyboardBehavior('ios')).toBe('padding');
  });
  it('does nothing on web', () => {
    expect(keyboardBehavior('web')).toBeUndefined();
  });
});
