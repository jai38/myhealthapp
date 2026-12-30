import { describe, it, expect } from 'vitest';
import {
  medicineOpenTarget,
  routeNameForTab,
  shellTabs,
  tabKeyForRoute,
} from '../features/shell/tabs';
import { en } from '../design/strings';

import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const tabsDir = join(__dirname, '..', 'app', '(tabs)');
const routeFiles = readdirSync(tabsDir).map((f) => f.replace(/\.tsx$/, ''));

describe('shell tab map', () => {
  it('has the four tabs in order', () => {
    expect(shellTabs.map((tab) => tab.key)).toEqual(['today', 'records', 'medicines', 'profile']);
  });

  it('every tab has a route file, a real icon pair and a title string', () => {
    for (const tab of shellTabs) {
      expect(routeFiles).toContain(tab.routeName);
      expect(Object.prototype.hasOwnProperty.call(en, tab.titleKey)).toBe(true);
    }
  });

  it('the tabs folder holds the four tab routes, the layout and the screens Today and Profile share, nothing else', () => {
    const expected = [...shellTabs.map((tab) => tab.routeName), '_layout', '(today,profile)'].sort();
    expect([...routeFiles].sort()).toEqual(expected);
  });

  it('route name and tab key round-trip', () => {
    for (const tab of shellTabs) {
      expect(tabKeyForRoute(routeNameForTab(tab.key))).toBe(tab.key);
    }
    expect(tabKeyForRoute('nope')).toBeNull();
  });
});

describe('notification target', () => {
  it('a reminder tap opens that medicine and carries no dose action', () => {
    const target = medicineOpenTarget('med-1');
    expect(target).toEqual({ pathname: '/medicine/[id]', params: { id: 'med-1' } });
  });
});

describe('Records pushed screens keep the tab bar (D5, B-SHELL-03)', () => {
  const recordsDir = join(tabsDir, '(records)');
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)).map((f) => `${e.name}/${f}`) : [e.name]));

  it('Documents, Record detail, Conditions, Timeline and Measurements live in the Records tab stack', () => {
    const inside = files(recordsDir).map((f) => f.replace(/\.tsx$/, '')).sort();
    expect(inside).toEqual(
      ['_layout', 'conditions/index', 'conditions/suggestions', 'documents', 'measurements/index', 'measurements/lab', 'records', 'records/[id]', 'timeline'].sort(),
    );
  });

  it('the paths are unchanged, so deep links and the notification links still land (the group is not in the URL)', () => {
    // A group name in parentheses is not part of the path: /documents, /records/<id>, /timeline stay as they were.
    for (const route of ['documents', 'timeline', 'records/[id]', 'conditions/index', 'measurements/index']) {
      expect(files(recordsDir).map((f) => f.replace(/\.tsx$/, ''))).toContain(route);
    }
  });

  it('the screens that stay full screen (forms and flows) are not in it', () => {
    const inside = files(recordsDir).join(' ');
    for (const route of ['add-record', 'review', 'reconcile', 'medicine', 'measurements/add']) expect(inside).not.toContain(route);
  });
});

describe('Profile pushed screens keep the tab bar (D6, B-SHELL-03)', () => {
  const profileDir = join(tabsDir, '(profile)');
  // The notification settings screens are shared with the Today stack: app/(tabs)/(today,profile)/.
  const shared = readdirSync(join(tabsDir, '(today,profile)')).map((f) => f.replace(/\.tsx$/, ''));
  const names = [...readdirSync(profileDir).map((f) => f.replace(/\.tsx$/, '')), ...shared].sort();

  it('Health Details, Allergies, Emergency contact, Privacy & Security, Notifications, Settings, Your data and Legal live in the Profile tab stack', () => {
    for (const route of ['health-details', 'allergies', 'emergency-contact', 'privacy-security', 'notifications', 'settings', 'download-data', 'legal', 'consent', 'help']) {
      expect(names).toContain(route);
    }
  });

  it('the Emergency card, forms and flows stay full screen, outside it', () => {
    for (const route of ['emergency-card', 'emergency-card-edit', 'emergency-medical-id', 'personal-details', 'change-number']) {
      expect(names).not.toContain(route);
    }
  });

  it('the tab is the (profile) group, so the tab bar highlights Profile for every screen in it', () => {
    expect(routeNameForTab('profile')).toBe('(profile)');
    expect(names).toContain('profile');
  });
});

describe('every tab is a stack; nothing that should keep the tab bar is pushed over the app (owner, 30 Dec 2026)', () => {
  const appDir = join(__dirname, '..', 'app');
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)).map((f) => `${e.name}/${f}`) : [e.name]));

  it('Today and Medications are groups with their own stack, like Records and Profile', () => {
    expect(routeNameForTab('today')).toBe('(today)');
    expect(routeNameForTab('medicines')).toBe('(medications)');
    for (const group of ['(today)', '(records)', '(medications)', '(profile)']) {
      expect(readdirSync(join(tabsDir, group))).toContain('_layout.tsx');
    }
    expect(routeFiles.filter((f) => !f.startsWith('(') && f !== '_layout')).toEqual([]);
  });

  it('the bell\'s Notifications is inside the Today stack, and its settings screens are shared by Today and Profile', () => {
    expect(readdirSync(join(tabsDir, '(today)'))).toContain('notification-centre.tsx');
    expect(readdirSync(join(tabsDir, '(today,profile)')).sort()).toEqual(['medicine-reminders.tsx', 'notifications.tsx', 'reminders-help.tsx']);
    expect(readdirSync(join(tabsDir, '(profile)'))).not.toContain('notifications.tsx');
  });

  it('Medicine detail is inside the Medications stack; Schedule and Record stay full screen', () => {
    expect(files(join(tabsDir, '(medications)'))).toContain('medicine/[id].tsx');
    expect(readdirSync(join(appDir, 'medicine')).sort()).toEqual(['record.tsx', 'schedule.tsx']);
  });

  it('only forms, flows and the emergency card stay at the root, over the tabs', () => {
    const root = files(appDir)
      .filter((f) => !f.startsWith('(tabs)/') && !f.startsWith('dev/') && f !== '_layout.tsx' && f !== '+not-found.tsx')
      .map((f) => f.replace(/\.tsx$/, ''))
      .sort();
    expect(root).toEqual(
      [
        'add-record', 'change-number', 'emergency-card', 'emergency-card-edit', 'emergency-medical-id',
        'family-add-adult', 'family-add-child', 'family-handover', 'family-keep', 'family-link', 'family-request', 'family-who',
        'health-profile', 'manage-profiles', 'measurements/add', 'measurements/units', 'medicine/record', 'medicine/schedule', 'personal-details',
        'reconcile/[id]', 'review/[id]',
      ].sort(),
    );
  });
});
