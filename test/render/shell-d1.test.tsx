// Side track D1: one top inset on a tab screen, a header that paints nothing opaque, and the mesh.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react-native';
import { View } from 'react-native';

// A tall status bar, as on an Android phone with a camera cut-out.
vi.mock('react-native-safe-area-context', async () => {
  const { View: V } = await import('react-native');
  const insets = { top: 40, right: 0, bottom: 0, left: 0 };
  return {
    SafeAreaView: V,
    SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children ?? null,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 360, height: 800 }),
    initialWindowMetrics: { insets, frame: { x: 0, y: 0, width: 360, height: 800 } },
  };
});

import { Screen, screenEdges } from '../../design/components/Foundations/Screen';
import { MeshBackground, meshBlobs, meshSchemeFor, parseRgba } from '../../design/components/Foundations/MeshBackground';
import { ScreenHeader } from '../../features/shell/ScreenHeader';
import { themes } from '../../design/tokens';
import { ConnectivityContext } from '../../services/network/useConnectivity';

type Json = { type?: string; props?: Record<string, unknown>; children?: Json[] | string[] | null } | string;

function collect(node: Json | Json[] | null, out: Json[] = []): Json[] {
  if (!node || typeof node === 'string') return out;
  if (Array.isArray(node)) {
    node.forEach((n) => collect(n, out));
    return out;
  }
  out.push(node);
  collect((node.children ?? null) as Json[] | null, out);
  return out;
}

const flat = (style: unknown): Record<string, unknown> =>
  Object.assign({}, ...(Array.isArray(style) ? style.flat(3) : [style]).filter(Boolean));

describe('A-SH-01: one top inset on a tab screen', () => {
  it('the header pads the status bar once and the Screen under it pads none', async () => {
    await render(
      <ConnectivityContext.Provider value={{ status: 'online' } as never}>
        <View>
          <ScreenHeader title="Records" testID="hdr" />
          <Screen testID="body">
            <View />
          </Screen>
        </View>
      </ConnectivityContext.Provider>,
    );
    const all = collect(screen.toJSON() as unknown as Json[]);
    const topPads = all.filter((n) => typeof n !== 'string' && flat(n.props?.style).paddingTop === 40);
    expect(topPads).toHaveLength(1);
    const safe = all.find((n) => typeof n !== 'string' && Array.isArray(n.props?.edges)) as { props: { edges: string[] } };
    expect(safe.props.edges).not.toContain('top');
  });

  it('a Screen with no header of its own can still ask for the inset', async () => {
    await render(
      <Screen safeTop testID="alone">
        <View />
      </Screen>,
    );
    const all = collect(screen.toJSON() as unknown as Json[]);
    const safe = all.find((n) => typeof n !== 'string' && Array.isArray(n.props?.edges)) as { props: { edges: string[] } };
    expect(safe.props.edges).toContain('top');
  });
});

describe('tab header', () => {
  it('a tab root has a left-aligned Large Title (34/40) and no opaque fill over the mesh', async () => {
    await render(
      <ConnectivityContext.Provider value={{ status: 'online' } as never}>
        <ScreenHeader title="Records" testID="hdr" />
      </ConnectivityContext.Provider>,
    );
    const title = screen.getByTestId('hdr');
    const s = flat(title.props.style);
    expect(s.fontSize).toBe(34);
    expect(s.lineHeight).toBe(40);
    expect(s.textAlign).toBeUndefined();
    const inset = screen.getByTestId('hdr-inset');
    expect(flat(inset.props.style).backgroundColor).toBeUndefined();
  });
});

describe('A-SH-02: mesh', () => {
  it('draws a teal and a blue blob and takes no touches', async () => {
    await render(<MeshBackground />);
    const mesh = screen.getByTestId('mesh-background', { includeHiddenElements: true });
    expect(mesh.props.pointerEvents).toBe('none');
    const all = collect(screen.toJSON() as unknown as Json[]);
    expect(all.filter((n) => typeof n !== 'string' && n.type === 'RadialGradient').length).toBeGreaterThanOrEqual(2);
  });
});

describe('safe area (A-SH-01)', () => {
  it('a Screen never pads the top unless asked, so a header that pads it is the only inset', () => {
    expect(screenEdges(false)).not.toContain('top');
    expect(screenEdges(true)).toContain('top');
  });
});

describe('mesh (A-SH-02)', () => {
  it('splits an rgba token into colour and opacity', () => {
    expect(parseRgba('rgba(0,198,156,0.20)')).toEqual({ color: 'rgb(0,198,156)', opacity: 0.2 });
    expect(parseRgba('#fff')).toEqual({ color: '#fff', opacity: 1 });
  });

  it('draws a teal glow top right and blue at the left', () => {
    const teal = meshBlobs.find((b) => b.key === 'teal-top')!;
    const blue = meshBlobs.find((b) => b.key === 'blue-left')!;
    expect(teal.cx).toBe(1);
    expect(blue.cx).toBe(0);
    expect(themes.light.color.mesh.teal).toBe('rgba(0,198,156,0.20)');
  });

  it('the emergency card stays light', () => {
    expect(meshSchemeFor('emergency-card')).toBe('light');
    // T11-04: "Choose what shows" follows the theme, so it is not pinned.
    expect(meshSchemeFor('emergency-card-edit')).toBeUndefined();
    expect(meshSchemeFor('timeline')).toBeUndefined();
  });
});

