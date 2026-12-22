import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

// The device check must not run while the dev API is being redeployed (run 51094110009 failed that way).
const script = 'e2e/scripts/wait-for-dev-deploy.sh';
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Runs the script with a fake `gh` that answers each call with the next line of `answers` ("fail" exits 1). */
function run(answers: string[]) {
  const dir = mkdtempSync(path.join(tmpdir(), 'gh-'));
  dirs.push(dir);
  writeFileSync(path.join(dir, 'answers'), `${answers.join('\n')}\n`);
  writeFileSync(
    path.join(dir, 'gh'),
    `#!/usr/bin/env bash\nf="${dir}/answers"; a=$(head -n1 "$f"); [ "$(wc -l < "$f")" -gt 1 ] && sed -i 1d "$f"\n[ "$a" = fail ] && exit 1\necho "$a"\n`,
  );
  chmodSync(path.join(dir, 'gh'), 0o755);
  return spawnSync('bash', [script], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, DEPLOY_WAIT_TRIES: '3', DEPLOY_WAIT_SECONDS: '0' },
  });
}

describe.skipIf(process.platform !== 'linux')('device check waits for a dev deploy', () => {
  it('goes on once no deploy is unfinished, also after a failed read', () => {
    const r = run(['1', 'fail', '0']);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('No dev deploy is running.');
  });

  it('fails when the deploy does not finish', () => {
    expect(run(['1']).status).toBe(1);
  });

  it('runs before the emulator in the workflow', () => {
    execFileSync('bash', ['-n', script]);
    const yml = readFileSync('.github/workflows/android-device-check.yml', 'utf8');
    expect(yml.indexOf(script)).toBeGreaterThan(-1);
    expect(yml.indexOf(script)).toBeLessThan(yml.indexOf('android-emulator-runner'));
  });
});

describe('the return to Today in tabs.yaml', () => {
  it('does not depend on the time of day', () => {
    const last = readFileSync('e2e/maestro/tabs.yaml', 'utf8').split('id: "tab-bar-today"')[1];
    expect(last).toContain('id: "today-hero"');
    expect(last).not.toMatch(/visible:\s*"[^"]*Testmed/);
  });
});
