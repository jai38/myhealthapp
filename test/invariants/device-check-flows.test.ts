// The Android device check (e2e/maestro, .github/workflows/android-device-check.yml).
//
// Dec 2026: after #83 the check stopped right after sign-in with a black screenshot and no tab bar. The app was
// showing the health-data consent sheet (T5-02: an account with no consent on record is asked again), which is a
// Modal, so its own window over the tabs, on a screen that blocks screenshots. The flow did not know the sheet, and
// the failure capture (a screenshot and a tag-filtered log) could not show it. These tests keep both fixed.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('device check: sign-in', () => {
  const smoke = read('e2e/maestro/smoke.yaml');
  const prompts = read('e2e/maestro/onboarding-prompts.yaml');

  it('answers whichever prompt is showing, in a loop, before it waits for the tab bar', () => {
    const either = smoke.indexOf('id: "tab-bar|reconsent-agree|allow-reminders-allow|a01-not-now"');
    const loop = smoke.indexOf('- runFlow: onboarding-prompts.yaml');
    expect(either).toBeGreaterThan(smoke.indexOf('id: "s02-verify"'));
    expect(loop).toBeGreaterThan(either);
    expect(smoke.lastIndexOf('id: "tab-bar"\n')).toBeGreaterThan(loop);
    expect(prompts).toContain('- tapOn:\n          id: "reconsent-agree"');
    expect(prompts).toContain('- runFlow: allow-reminders.yaml');
  });

  it('uses the ids the consent sheet has', () => {
    const sheet = read('features/consent/ReconsentSheet.tsx');
    for (const id of ['reconsent-agree', 'reconsent-body']) {
      expect(prompts).toContain(`id: "${id}"`);
      expect(sheet).toContain(`testID="${id}"`);
    }
  });
});

describe('device check: "Allow reminders"', () => {
  const step = read('e2e/maestro/allow-reminders.yaml');

  it('uses the ids the screen has', () => {
    expect(step).toContain('id: "allow-reminders-allow"');
    expect(read('features/notifications/AllowReminders.tsx')).toContain('testID="allow-reminders-allow"');
  });
});

describe('device check: failure capture', () => {
  const workflow = read('.github/workflows/android-device-check.yml');
  const script = read('e2e/scripts/capture-failure.sh');

  it('every flow saves the capture when it fails', () => {
    const flows = workflow.split('\n').filter((line) => line.includes('maestro test '));
    expect(flows.length).toBeGreaterThanOrEqual(6);
    for (const line of flows) expect(line).toMatch(/\|\| \(bash e2e\/scripts\/capture-failure\.sh [\w-]+; exit 1\)$/);
  });

  it('saves the windows, the accessibility tree and the log without a tag filter', () => {
    expect(script).toContain('dumpsys window');
    expect(script).toContain('dumpsys activity top');
    expect(script).toContain('maestro hierarchy');
    expect(script).toMatch(/adb logcat -d -v threadtime -t \d+ \|/);
  });

  it('everything it saves goes through the scrub, and Maestro\'s own device log is not published', () => {
    const saved = script.split('\n').filter((line) => / >>? "?(\$out|screens)\//.test(line) && !line.includes('screencap') && !/settings get|wm size|wm density|uimode/.test(line) && !line.startsWith('echo '));
    expect(saved.length).toBeGreaterThanOrEqual(6);
    for (const line of saved) expect(line).toContain('| scrub >');
    // Captures go through redact.py, which drops Maestro's device log, then the code guard, then a one-day artifact;
    // nothing is attached to a release (the repository is public).
    expect(workflow).toContain('python3 -I e2e/scripts/redact.py build screens upload');
    expect(read('e2e/scripts/redact.py')).toContain("name == 'device-logcat.txt'");
    expect(workflow).toContain('bash e2e/scripts/assert-no-code.sh upload');
    expect(workflow).toContain('retention-days: 1');
    expect(workflow).not.toMatch(/gh release (upload|create)|softprops\/action-gh-release|releases\/.*assets/);
  });

  it('the scrub removes the sign-in code and short digit-only texts', () => {
    const fn = script.slice(script.indexOf('scrub() {'), script.indexOf('drop_code_lines()'));
    // A made-up value, not a real code.
    const input = 'typed 918273 here\n"text" : "9"\ntext="918273" content-desc="4 2"\n"bounds" : "[0,0][1080,2400]"\n';
    const out = execFileSync('bash', ['-c', `${fn}\nscrub`], { input, env: { ...process.env, OTP: '918273' } }).toString();
    expect(out).not.toContain('918273');
    expect(out).toContain('typed [code] here');
    expect(out).toContain('"text" : "[digits]"');
    expect(out).toContain('content-desc="[digits]"');
    expect(out).toContain('[0,0][1080,2400]');
  });
});
