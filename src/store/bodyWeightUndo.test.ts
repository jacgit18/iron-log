import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';

// Brief body-weight-hide-after-save: the Board's saved note, and the Undo that takes the weigh-in (and a goal start it set) back.
let useAppStore: any, DEFAULT_CFG: any; // eslint-disable-line @typescript-eslint/no-explicit-any
const st = () => useAppStore.getState();
const wk = () => st().weekKey();

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 8, 24, 12, 0, 0));
  ({ useAppStore } = await import('./useAppStore.js'));
  ({ DEFAULT_CFG } = await import('../lib/logic.js'));
  await st().init();
});
afterAll(() => { vi.useRealTimers(); });
beforeEach(() => { clearStorage(); useAppStore.setState({ cfg: structuredClone(DEFAULT_CFG), body: [], bwDraft: { wk: '', value: '' }, bwNote: null, removed: null }); });

describe('saving a weigh-in from the Board, and undoing it', () => {
  it('leaves a note and no draft, then Undo removes the entry and puts the typed number back', () => {
    st().setBwDraft('180.25');
    expect(st().saveBodyWeight('180.25')).toBe(true);
    expect(st().bwNote).toMatchObject({ week: wk(), typed: '180.25' });
    expect(st().bwDraft.value).toBe('');
    st().undoBodyWeight();
    expect(st().body).toEqual([]);
    expect(st().bwNote).toBeNull();
    expect(st().bwDraft).toEqual({ wk: wk(), value: '180.25', focus: true });
    expect(st().removed).toBeFalsy(); // not deleteBodyWeight's "Removed" notice
  });

  it('reverts a goal start that this save set, and no other', () => {
    st().mutateCfg((c: any) => { c.bwGoal = { w: 170 }; }); // eslint-disable-line @typescript-eslint/no-explicit-any
    st().saveBodyWeight(180);
    expect(st().cfg.bwGoal).toMatchObject({ w: 170, start: { w: 180 } });
    st().undoBodyWeight();
    expect(st().cfg.bwGoal).toEqual({ w: 170 });

    st().mutateCfg((c: any) => { c.bwGoal = { w: 170, start: { w: 190, d: '2026-08-01' } }; }); // eslint-disable-line @typescript-eslint/no-explicit-any
    st().saveBodyWeight(180);
    st().undoBodyWeight();
    expect(st().cfg.bwGoal).toEqual({ w: 170, start: { w: 190, d: '2026-08-01' } });
  });

  it('undoes the week it saved after another week is opened', () => {
    st().saveBodyWeight(180);
    const saved = wk();
    st().gotoWeek('next');
    st().undoBodyWeight();
    expect(st().body).toEqual([]);
    expect(st().bwDraft).toMatchObject({ wk: saved, value: '180', focus: false });
  });

  it('leaves an entry that changed since, and erasing makes an old Undo a no-op', () => {
    st().saveBodyWeight(180);
    const later = { ...st().body[0]!, w: 175, updatedAt: '2030-01-01T00:00:00.000Z' };
    useAppStore.setState({ body: [later] });
    st().undoBodyWeight();
    expect(st().body).toEqual([later]);
    expect(st().bwNote).toBeNull();
  });

  it('still undoes after a pull has rewritten the entry without its updatedAt', () => {
    st().saveBodyWeight(180);
    const { updatedAt: _at, ...pulled } = st().body[0]!;
    useAppStore.setState({ body: [pulled] });
    st().undoBodyWeight();
    expect(st().body).toEqual([]);
  });

  it('keeps a number typed on the week now shown', () => {
    st().gotoWeek('prev');
    st().saveBodyWeight(180);
    st().gotoWeek('next');
    st().setBwDraft('17');
    const here = wk();
    st().undoBodyWeight();
    expect(st().body).toEqual([]);
    expect(st().bwDraft).toEqual({ wk: here, value: '17' });
  });

  it('a goal set between Save and Undo does not keep the undone weigh-in as its start', () => {
    st().saveBodyWeight(180);
    st().setBodyGoal(170);
    st().undoBodyWeight();
    expect(st().cfg.bwGoal).toEqual({ w: 170 });

    useAppStore.setState({ cfg: structuredClone(DEFAULT_CFG), body: [{ wk: '2026-09-06', d: '2026-09-06', w: 190 }] });
    st().saveBodyWeight(180);
    st().setBodyGoal(170);
    st().undoBodyWeight();
    expect(st().cfg.bwGoal).toEqual({ w: 170, start: { w: 190, d: '2026-09-06' } });
  });

  it('a refused number saves nothing and keeps what was typed', () => {
    st().setBwDraft('5000');
    expect(st().saveBodyWeight('5000')).toBe(false);
    expect(st().bwNote).toBeNull();
    expect(st().bwDraft.value).toBe('5000');
  });
});
