import React, { useId } from 'react';
import Svg, { Defs, Mask, Path, Rect } from 'react-native-svg';

// Ayoreni mark: the blue "A" crossed by a green heartbeat line that runs into a ring. Source of truth:
// design/assets/logo/ayoreni-mark.svg (the designer's file). Keep both in sync; never redraw or recolour.
export const LOGO_ASPECT = 1090 / 670;

const BLUE = '#0A63E8';
const GREEN = '#14C79A';

const LETTER = 'M102 604 L376 84 L650 604';
const HEARTBEAT = 'M58 410 L578 410 Q598 410 604 391 L668 162 L746 548 L785.4 373.0 A144 144 0 1 1 813.0 479.7';

export interface LogoMarkProps {
  // Height in points. Width follows the mark's aspect ratio.
  size: number;
}

export function LogoMark({ size }: LogoMarkProps) {
  // One id per instance: on web a url(#id) shared with a hidden screen's mark would not resolve.
  const gap = `ayoreniGap${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    // No accessibility props here: Logo is the accessible element, and on web
    // react-native-svg would pass `accessible` straight to the DOM.
    <Svg width={size * LOGO_ASPECT} height={size} viewBox="20 10 1090 670">
      <Defs>
        {/* Cuts the gap in the A around the heartbeat line. */}
        <Mask id={gap} maskUnits="userSpaceOnUse" x="-40" y="-40" width="1200" height="780">
          <Rect x="-40" y="-40" width="1200" height="780" fill="#fff" />
          <Path d={HEARTBEAT} fill="none" stroke="#000" strokeWidth={102} strokeLinecap="round" strokeLinejoin="round" />
        </Mask>
      </Defs>
      <Path d={LETTER} mask={`url(#${gap})`} fill="none" stroke={BLUE} strokeWidth={132} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={HEARTBEAT} fill="none" stroke={GREEN} strokeWidth={58} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
