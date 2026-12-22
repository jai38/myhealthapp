// The header carries the final Ayoreni mark (blue A, green heartbeat into a ring), not the old infinity one.
import { readFileSync } from 'node:fs';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react-native';

import { AppHeader } from '../../design/components/Glass/AppHeader';

type Json = { type?: string; props?: Record<string, unknown>; children?: (Json | string)[] | null };

function collect(node: Json | string | null, out: Json[] = []): Json[] {
  if (!node || typeof node === 'string') return out;
  out.push(node);
  node.children?.forEach((child) => collect(child, out));
  return out;
}

describe('header logo', () => {
  it("draws the designer's mark beside the wordmark", async () => {
    await render(<AppHeader testID="hdr" />);
    const all = collect(screen.toJSON() as unknown as Json);
    const svg = all.find((n) => n.type === 'Svg')!;
    expect(svg.props?.viewBox).toBe('20 10 1090 670');
    expect(svg.props?.height).toBe(30);

    const source = readFileSync('design/assets/logo/ayoreni-mark.svg', 'utf8');
    const drawn = all.filter((n) => n.type === 'Path' && n.props?.stroke !== '#000');
    expect(drawn.map((n) => n.props?.stroke)).toEqual(['#0A63E8', '#14C79A']);
    for (const path of drawn) expect(source).toContain(`d="${String(path.props?.d)}"`);

    expect(screen.getByText('AYORENI')).toBeTruthy();
  });
});
