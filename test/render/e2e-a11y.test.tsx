// End-to-end run of 24 Dec, T11: accessibility and look. Synthetic people only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { StyleSheet } from 'react-native';
import { ThemeProvider } from '../../design/theme';
import { themes } from '../../design/tokens';
import { t } from '../../design/strings';
import { NavRow } from '../../features/profile/ProfileParts';
import { PersonRow } from '../../features/family/FamilyParts';
import { LinkButton } from '../../features/signin/SigninParts';
import { LegalPrivacySheet } from '../../features/legal/LegalPrivacyView';
import { AddAdultScreen } from '../../features/family/AddAdultScreen';
import { AddChildScreen } from '../../features/family/AddChildScreen';
import { FamilyApiProvider } from '../../features/family/FamilyApiContext';
import { EmergencyContactScreen } from '../../features/profile/EmergencyContact';
import { createFakeFamilyApi } from '../../services/family/family-fake';
import { noFamilyNav } from '../../features/family/familyNav';
import { sceneStyleFor } from '../../features/shell/sceneStyle';
import { createDeviceRemindersSource } from '../../services/reminders/server';

const back = vi.hoisted(() => ({ handlers: [] as (() => void)[] }));
vi.mock('../../features/shell/useHardwareBack', () => ({ useHardwareBack: (fn: () => void) => void back.handlers.push(fn) }));
/** Android's Back, as the screen last registered it. */
const androidBack = () => act(async () => back.handlers[back.handlers.length - 1]!());

const win = globalThis as { __rnWindow?: { width?: number; fontScale?: number } };
afterEach(async () => {
  await cleanup();
  win.__rnWindow = undefined;
  back.handlers.length = 0;
});

const id = (s: string) => screen.getAllByTestId(s).at(-1)!;
const inside = (node: ReturnType<typeof id> | null, ancestor: ReturnType<typeof id>): boolean => (!node ? false : node === ancestor || inside(node.parent, ancestor));

describe('narrow phones (T11-01, T11-02)', () => {
  const row = (
    <PersonRow testID="p" name="Asha Test Waiting" trailing={<LinkButton testID="act" label="Who keeps access?" onPress={() => {}} />} />
  );
  it.each([
    [{ width: 320 }, true],
    [{ width: 360, fontScale: 1.15 }, true],
    [{ width: 360 }, false],
  ])('a person row at %o puts its action under the name: %s', async (w, under) => {
    win.__rnWindow = w;
    await render(row);
    expect(inside(id('act'), id('p-name').parent!)).toBe(under);
  });

  it.each([
    [{ width: 320 }, true],
    [{ width: 412 }, false],
  ])('a settings row at %o puts its value under the title: %s', async (w, under) => {
    win.__rnWindow = w;
    await render(<NavRow testID="r" title="Appearance" value="Follow phone" onPress={() => {}} />);
    expect(inside(id('r-value'), id('r-title').parent!)).toBe(under);
  });
});

describe('dark theme (T11-03)', () => {
  it('the legal sheet paints the themed screen colour behind its words', async () => {
    await render(
      <ThemeProvider scheme="dark">
        <LegalPrivacySheet visible onClose={() => {}} initialDocumentId="privacy-policy" />
      </ThemeProvider>,
    );
    expect(inside(id('legal-document'), id('legal-sheet-surface'))).toBe(true);
    const mesh = screen.getByTestId('mesh-background', { includeHiddenElements: true });
    expect(StyleSheet.flatten(mesh.props.style).backgroundColor).toBe(themes.dark.color.bg.screen);
  });
});

describe('headers (T11-06)', () => {
  it('every screen of the root stack is declared, so none prints its route name', () => {
    const layout = readFileSync('app/_layout.tsx', 'utf8');
    const routes = (dir: string, prefix = ''): string[] =>
      readdirSync(dir).flatMap((f) => {
        if (f === 'dev' || f.startsWith('(') || f.startsWith('_') || f.startsWith('+')) return [];
        return statSync(`${dir}/${f}`).isDirectory() ? routes(`${dir}/${f}`, `${prefix}${f}/`) : [prefix + f.replace(/\.tsx$/, '')];
      });
    for (const name of routes('app')) expect(layout).toContain(`<Stack.Screen name="${name}"`);
  });
});

describe('Back with typed words (T11-21)', () => {
  const family = (child: React.ReactElement) => <FamilyApiProvider api={createFakeFamilyApi()}>{child}</FamilyApiProvider>;

  it('leaves an untouched form at once', async () => {
    const leave = vi.fn();
    await render(family(<AddAdultScreen nav={{ ...noFamilyNav, back: leave }} />));
    await androidBack();
    expect(leave).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(t('form.discard.title'))).toBeNull();
  });

  it.each(['add-adult', 'add-child'])('%s asks, keeps the words, and leaves only on Discard', async (which) => {
    const leave = vi.fn();
    const nav = { ...noFamilyNav, back: leave };
    await render(family(which === 'add-adult' ? <AddAdultScreen nav={nav} /> : <AddChildScreen nav={nav} />));
    const field = which === 'add-adult' ? 'add-adult-name' : 'child-name';
    await fireEvent.changeText(id(field), 'Asha Test');
    await androidBack();
    expect(leave).not.toHaveBeenCalled();
    expect(screen.getByText(t('form.discard.title'))).toBeTruthy();
    await fireEvent.press(screen.getByText(t('form.discard.keep')));
    expect(id(field).props.value).toBe('Asha Test');
    await androidBack();
    await fireEvent.press(screen.getByText(t('form.discard.confirm')));
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('asks on the emergency contact form too', async () => {
    const leave = vi.fn();
    const data = { contact: null };
    const store = { subscribe: () => () => {}, get: () => ({ data, failed: false, loading: false }), load: async () => {}, reload: async () => {}, set: () => {}, service: {} };
    await render(<EmergencyContactScreen onBack={leave} store={store as never} />);
    await fireEvent.changeText(id('em-name'), 'Mom Test');
    await androidBack();
    expect(leave).not.toHaveBeenCalled();
    expect(screen.getByText(t('form.discard.title'))).toBeTruthy();
  });
});

describe('web (T11-20, reminder ownership)', () => {
  it('hides the tabs that are not in front, on web and on phones (owner, 30 Dec 2026: no tab shows through another)', () => {
    expect(sceneStyleFor('web', false)).toMatchObject({ display: 'none' });
    expect(sceneStyleFor('web', true)).not.toHaveProperty('display');
    expect(sceneStyleFor('android', false)).toMatchObject({ display: 'none' });
    expect(sceneStyleFor('ios', false)).toMatchObject({ display: 'none' });
    expect(sceneStyleFor('android', true)).not.toHaveProperty('display');
  });

  it('a browser never writes the "reminders ring here" setting; a phone still claims it', async () => {
    const put = vi.fn(async () => ({}));
    const web = createDeviceRemindersSource({ get: vi.fn(), put } as never, 'web');
    expect(web.claim).toBeUndefined();
    expect(web.setOn).toBeUndefined();
    await createDeviceRemindersSource({ get: vi.fn(), put } as never, 'android').claim?.();
    expect(put).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith('/auth/devices/current/reminders', { useDefault: true });
  });
});
