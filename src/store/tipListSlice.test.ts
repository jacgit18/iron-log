import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearStorage, saved } from '../test/browserStubs.js';

let useAppStore: typeof import('./useAppStore.js').useAppStore; const st = () => useAppStore.getState();
beforeAll(async () => { ({ useAppStore } = await import('./useAppStore.js')); await st().init(); });
beforeEach(() => { clearStorage(); useAppStore.setState({ removed: null }); st().mutateCfg(c => { delete c.tipList; }); });
const list = () => st().cfg.tipList || [];
const draft = (o: Partial<{ id: string; t: string; body: string; tag: string; ex: string; pin: boolean }> = {}) => ({ id: '', t: 'Rest', body: 'About a minute.', tag: '', ex: '', pin: false, ...o });

describe('tips store', () => {
  it('adds at the top, needs a title and text, drops an unknown tag, saves the config', () => {
    expect(st().saveTip(draft({ t: ' ' }))).toMatch(/title/);
    expect(st().saveTip(draft({ body: ' ' }))).toMatch(/text/);
    expect(list()).toEqual([]);
    expect(st().saveTip(draft({ t: ' First ', tag: 'zzz' }))).toBeNull();
    expect(st().saveTip(draft({ t: 'Second', tag: 'gen', pin: true }))).toBeNull();
    expect(list().map(t => t.t)).toEqual(['Second', 'First']);
    expect(list()[0]).toMatchObject({ tag: 'gen', pin: true }); expect(list()[1].tag).toBeUndefined();
    expect((saved('config/main') as { tipList: unknown[] }).tipList).toHaveLength(2);
  });
  it('edits in place; a tip that is gone is refused', () => {
    st().saveTip(draft({ t: 'A' }));
    const a = list()[0];
    expect(st().saveTip(draft({ id: a.id, t: 'A2', body: 'new', tag: 'hyp' }))).toBeNull();
    expect(list()).toEqual([{ id: a.id, t: 'A2', body: 'new', tag: 'hyp' }]);
    expect(st().saveTip(draft({ id: 'nope' }))).toMatch(/gone/);
  });
  it('refuses the 101st tip but still edits when full', () => {
    for (let i = 0; i < 100; i++) st().saveTip(draft({ t: 't' + i }));
    expect(list()).toHaveLength(100);
    expect(st().saveTip(draft({ t: 'one more' }))).toMatch(/100/);
    expect(st().saveTip(draft({ id: list()[0].id, t: 'edited' }))).toBeNull();
    expect(list()[0].t).toBe('edited');
  });
  it('pin and unpin offer Undo', () => {
    st().saveTip(draft());
    const id = list()[0].id;
    st().toggleTipPin(id);
    expect(list()[0].pin).toBe(true); expect(st().removed?.scope).toBe('tip');
    st().undoRemoved(); expect(list()[0].pin).toBeUndefined();
    st().toggleTipPin(id); st().toggleTipPin(id);
    expect(list()[0].pin).toBeUndefined();
  });
  it('delete has Undo in place, and the last tip removes the key', () => {
    st().saveTip(draft({ t: 'B' })); st().saveTip(draft({ t: 'A' }));
    const [a, b] = list();
    st().deleteTip(a.id); expect(list().map(t => t.id)).toEqual([b.id]);
    st().undoRemoved(); expect(list().map(t => t.id)).toEqual([a.id, b.id]);
    st().deleteTip(a.id); st().deleteTip(b.id);
    expect('tipList' in st().cfg).toBe(false);
    expect((saved('config/main') as Record<string, unknown>).tipList).toBeUndefined();
  });
});
