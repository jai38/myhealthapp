// Plan v2 Phase 7 T2: the pure rules behind S-RX-04. Synthetic data only.
import { describe, expect, it } from 'vitest';
import { fakeChange, fakeLine, fakeReconcile, fakeTest } from '../features/dev-preview/reconcileFake';
import { buildDecisions, lineActions, needsCurrentUse, newTrackingDraft, slotCount, toDecision, trackingMissing } from '../features/reconcile/reconcileModel';

describe('reconcile model', () => {
  it('the menu is exactly what the server allows, in a fixed order', () => {
    const l = fakeLine({ lineId: 'a', allowedDecisions: ['decide_later', 'record_only', 'track'] });
    expect(lineActions(l).map((a) => a.decision)).toEqual(['track', 'record_only', 'decide_later']);
    const reaction = fakeLine({ lineId: 'b', allowedDecisions: ['record_only', 'decide_later'] });
    expect(lineActions(reaction).map((a) => a.decision)).toEqual(['record_only', 'decide_later']);
  });

  it('a new tracking form starts with empty times: nothing is invented', () => {
    const d = newTrackingDraft(fakeLine({ lineId: 'a' }), '2026-11-06');
    expect(d.times).toEqual([null, null]);
    expect(d.remindersOn).toBe(false);
    expect(trackingMissing(d, '2026-11-06')).not.toBeNull();
  });

  it('wording that is not plainly a count of doses gives one empty slot, never a guess', () => {
    expect(slotCount('twice a day')).toBe(2);
    expect(slotCount('as directed')).toBeNull();
  });

  it('a historical prescription needs the answer "yes" before tracking', () => {
    const l = fakeLine({ lineId: 'a', currentUse: { needed: true } });
    expect(needsCurrentUse(l, 'track')).toBe(true);
    expect(needsCurrentUse(l, 'track', { decision: 'track', currentUse: 'yes' })).toBe(false);
    expect(needsCurrentUse(l, 'record_only')).toBe(false);
  });

  it('a decision that changes something carries its basis; Record Only carries no schedule', () => {
    const l = fakeLine({ lineId: 'a' });
    expect(toDecision(l, { decision: 'record_only' }, 'Asia/Kolkata').schedule).toBeUndefined();
    expect(toDecision(l, { decision: 'link', courseId: 'c' }, 'Asia/Kolkata')).toMatchObject({ basis: 'basis-a', courseId: 'c' });
  });

  it('left-open lines go as Decide Later; with onlyNotes a change is never sent', () => {
    const data = fakeReconcile({ medicines: [fakeLine({ lineId: 'a' }), fakeLine({ lineId: 'b' })], changes: [fakeChange({ lineId: 'c' })], tests: [fakeTest({ lineId: 't' })] });
    const chosen = { a: { decision: 'record_only' as const }, c: { decision: 'keep_existing' as const } };
    const all = buildDecisions(data, chosen, 'Asia/Kolkata');
    expect(all.map((d) => [d.lineId, d.decision])).toEqual([['a', 'record_only'], ['b', 'decide_later'], ['c', 'keep_existing'], ['t', 'decide_later']]);
    const notes = buildDecisions(data, chosen, 'Asia/Kolkata', { onlyNotes: true });
    expect(notes.find((d) => d.lineId === 'a')).toBeUndefined();
    expect(notes.find((d) => d.lineId === 'c')?.decision).toBe('keep_existing');
  });
});
