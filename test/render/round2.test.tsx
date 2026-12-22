// Round 2 hardening (22 Dec 2026): R2-01, R2-05, R2-06, R2-07, T4-01 and T4-02. Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react-native';
import { Text, StyleSheet } from 'react-native';
import { TabBarClearanceProvider } from '../../design/components/Navigation/TabBarClearance';
import { tabBarClearance } from '../../design/components/Navigation/navStyle';
import { SigninLayout } from '../../features/signin/SigninParts';
import { A02Show } from '../../features/signin/SecurityScreens';
import { NavRow } from '../../features/profile/ProfileParts';
import { WeightRow } from '../../features/profile/WeightRow';
import { CourseRow } from '../../features/medicines/MedicineParts';
import { createSummaryApi } from '../../services/records/records-summary';
import { freeDiskBytes } from '../../services/storage/free-space-device';

const setWindow = (w: { width: number; fontScale: number } | undefined) => {
  (globalThis as { __rnWindow?: unknown }).__rnWindow = w;
};
afterEach(() => setWindow(undefined));

describe('R2-01: a pinned button inside the tabs clears the floating tab bar', () => {
  const bottom = () => StyleSheet.flatten(screen.getByTestId('x-footer').props.style).paddingBottom as number;
  it('pads by the bar inside the tabs, and not outside', async () => {
    const layout = <SigninLayout testID="x" footer={<Text>Save</Text>}>{null}</SigninLayout>;
    await render(<TabBarClearanceProvider>{layout}</TabBarClearanceProvider>);
    const inTabs = bottom();
    await render(layout);
    expect(inTabs).toBeGreaterThanOrEqual(tabBarClearance(0));
    expect(bottom()).toBeLessThan(tabBarClearance(0));
  });
});

describe('R2-07: Skip for now is in the pinned footer', () => {
  it('sits under the main button, outside the scrolling content', async () => {
    await render(<A02Show code={null} saved={false} copied={false} onCopy={() => {}} onToggleSaved={() => {}} onContinue={() => {}} onSetUp={() => {}} onSkip={() => {}} />);
    const footer = screen.getByTestId('a02-show-footer');
    expect(footer.queryAll((n) => n.props.testID === 'a02-skip').length).toBeGreaterThan(0);
  });
});

describe('T4-02: Health Details labels keep their room on a 360 dp phone', () => {
  it('puts the value under the label beside an Add pill', async () => {
    setWindow({ width: 360, fontScale: 1 });
    await render(<NavRow testID="h" title="Height" value="Not added" addPill="Add" onPress={() => {}} />);
    const words = screen.getByTestId('h-title').parent!;
    expect(words.queryAll((n) => n.props.testID === 'h-value').length).toBeGreaterThan(0);
  });

  it('and under Weight', async () => {
    setWindow({ width: 360, fontScale: 1 });
    await render(<WeightRow value="72.4 kg" sourceLine="Latest reading · 3 Dec" onOpen={() => {}} onUpdate={() => {}} />);
    const words = screen.getByTestId('health-weight-title').parent!;
    expect(words.queryAll((n) => n.props.testID === 'health-weight-value').length).toBeGreaterThan(0);
  });
});

describe('T4-01: a Medications row stacks on a narrow phone at Large text', () => {
  it('the tag goes under the words at 320 and 1.3', async () => {
    setWindow({ width: 320, fontScale: 1.3 });
    const course = { id: 'c1', nameAsWritten: 'Testmed A 500 mg', strength: '500 mg', form: 'Tablet', kind: 'medicine', source: 'ADDED_BY_YOU', reactionOnRecord: false };
    await render(<CourseRow course={course as never} onPress={() => {}} />);
    const words = screen.getByTestId('med-row-c1-name').parent!;
    expect(words.queryAll((n) => n.props.testID === 'med-row-c1-tag').length).toBeGreaterThan(0);
  });
});

describe('R2-05: a browser does not say how much space is free', () => {
  it('is unknown on web, never full', async () => {
    const { Platform } = await import('react-native');
    const was = Platform.OS;
    Platform.OS = 'web';
    try {
      expect(await freeDiskBytes()).toBeNull();
    } finally {
      Platform.OS = was;
    }
  });
});

describe('R2-06: Records home counts what Documents lists', () => {
  const summary = { data: { documents: { count: 0 }, conditions: { current: 0, notSure: 0, past: 0, toReview: 0 }, recent: [] } };
  const upload = {
    id: 'r1', title: 'Health record', titleIsDefault: true, readingStatus: 'not_read', verificationStatus: 'unverified', documentType: null, typeConfirmed: false,
    saved: false, isRestricted: false, documentDate: null, fileType: 'IMAGES', pageCount: 1,
    createdAt: '2026-12-22T09:00:00Z', updatedAt: '2026-12-22T09:00:00Z',
  };
  it('an upload not saved yet is not "Nothing yet"', async () => {
    const get = vi.fn(async (path: string) => (path === '/records' ? { data: [upload] } : summary));
    const s = await createSummaryApi({ get } as never).getSummary();
    expect(s.documents.count).toBe(1);
    expect(s.documents.recent.map((r) => r.id)).toEqual(['r1']);
  });

  it('a list that fails to load leaves the summary as it was', async () => {
    const get = vi.fn(async (path: string) => {
      if (path === '/records') throw new Error('offline');
      return summary;
    });
    expect((await createSummaryApi({ get } as never).getSummary()).documents.count).toBe(0);
  });
});
