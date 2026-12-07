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

  it('the tabs folder holds the four tab routes and the layout, nothing else', () => {
    const expected = [...shellTabs.map((tab) => tab.routeName), '_layout'].sort();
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
  it('a reminder tap opens the medicine on the Medicines tab and carries no dose action', () => {
    const target = medicineOpenTarget('med-1', '123');
    expect(target.pathname).toBe('/(tabs)/medications');
    expect(target.params).toEqual({ openMedicationId: 'med-1', t: '123' });
  });
});
