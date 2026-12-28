// ADR 182: the add/edit exercise sheet saves a cardio item's Pre or Post choice on its exercise (cfg.ex[id].cardioAt)
// and refuses a card that mixes Cardio with lifts.
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';

let useAppStore: any, BUILTIN: any, DEFAULT_CFG: any, normSupplements: any;
const st = () => useAppStore.getState();
const blank = () => ({
  cfg: structuredClone(DEFAULT_CFG), logs: {}, week: { prog: null, done: {}, skipped: {}, moved: {}, ph: {}, warm: {} }, weekHist: {},
  body: [], library: [], experiments: [], stretches: [], stretchExps: [], supp: normSupplements(null), grocery: { stores: [], items: [] }, groceryMonths: {}, programs: { A: structuredClone(BUILTIN.A), B: structuredClone(BUILTIN.B) }, modal: null,
  importDraft: null, importBusy: false, importError: '', importCount: 0, saveFlag: '', uncheckNote: null, moveNote: null,
});
const card = (over: object) => ({ day: 5, sec: 'Regular', type: 'single', days: [5], items: [{ ex: '__new', nn: 'Zone 2 bike', ph: 'cardio', w: null }], ...over });
const cardioId = () => Object.keys(st().cfg.ex).find(k => st().cfg.ex[k].n === 'Zone 2 bike') as string;

beforeAll(async () => {
  ({ useAppStore } = await import('./useAppStore.js'));
  ({ BUILTIN } = await import('../lib/data.js'));
  ({ DEFAULT_CFG } = await import('../lib/logic.js'));
  ({ normSupplements } = await import('../lib/water.js'));
  await st().init();
});
beforeEach(() => { clearStorage(); useAppStore.setState(blank()); });

describe('saving a cardio item through the exercise sheet', () => {
  it('writes Pre on the exercise and Post (the default) writes nothing', () => {
    expect(st().saveSlot(card({ items: [{ ex: '__new', nn: 'Zone 2 bike', ph: 'cardio', w: null, cardioAt: 'pre' }] }))).toBeNull();
    expect(st().cfg.ex[cardioId()].cardioAt).toBe('pre');
    expect(st().saveSlot(card({ days: [3], items: [{ ex: cardioId(), ph: 'cardio', w: null, cardioAt: 'post' }] }))).toBeNull();
    expect(st().cfg.ex[cardioId()].cardioAt ?? null).toBeNull(); // back to the default: the override is cleared
  });
  it('leaves the choice alone when the item does not carry one', () => {
    st().saveSlot(card({ items: [{ ex: '__new', nn: 'Zone 2 bike', ph: 'cardio', w: null, cardioAt: 'pre' }] }));
    st().saveSlot(card({ days: [3], items: [{ ex: cardioId(), ph: 'cardio', w: null }] }));
    expect(st().cfg.ex[cardioId()].cardioAt).toBe('pre');
  });
  it('saveExerciseDetails saves and clears it too', () => {
    st().saveSlot(card({}));
    const id = cardioId();
    expect(st().saveExerciseDetails(id, { cardioAt: 'pre' })).toBeNull();
    expect(st().cfg.ex[id].cardioAt).toBe('pre');
    expect(st().saveExerciseDetails(id, { cardioAt: 'post' })).toBeNull();
    expect(st().cfg.ex[id].cardioAt ?? null).toBeNull();
  });
});

describe('a card that mixes Cardio with lifts', () => {
  const MSG = 'Cardio goes on a card of its own: make every exercise on this card Cardio, or none of them.';
  it('is refused and adds nothing', () => {
    const before = JSON.stringify([st().programs, st().cfg.ex]);
    const items = [{ ex: '__new', nn: 'Zone 2 bike', ph: 'cardio', w: null }, { ex: 'arnold', ph: 'strength', w: 30 }];
    expect(st().saveSlot(card({ type: 'superset', items }))).toBe(MSG);
    expect(JSON.stringify([st().programs, st().cfg.ex])).toBe(before);
  });
  it('is refused when the lift is already Cardio-free and the cardio comes from the exercise default', () => {
    st().mutateCfg((c: any) => { c.exPh = { ...(c.exPh || {}), arnold: 'cardio' }; });
    const items = [{ ex: 'arnold', w: 30 }, { ex: 'arnold', ph: 'strength', w: 30 }];
    expect(st().saveSlot(card({ type: 'superset', items }))).toBe(MSG);
  });
  it('a card of only cardio items saves', () => {
    const items = [{ ex: '__new', nn: 'Zone 2 bike', ph: 'cardio', w: null }, { ex: '__new', nn: 'Zone 2 bike', ph: 'cardio', w: null }];
    expect(st().saveSlot(card({ type: 'superset', items }))).toBeNull();
  });
});

describe('an exercise default of Cardio', () => {
  it('is refused for an exercise that sits on a card with other lifts, and changes nothing', () => {
    expect(st().saveSlot(card({ type: 'superset', days: [6], items: [{ ex: 'arnold', ph: '', w: 30 }, { ex: 'curl', ph: '', w: 20 }] }))).toBeNull();
    const ex = 'arnold';
    expect(st().saveExerciseDetails(ex, { ph: 'cardio' })).toBe('Cardio goes on a card of its own: make every exercise on this card Cardio, or none of them.');
    expect((st().cfg.exPh || {})[ex]).toBeUndefined();
  });
  it('is judged without the slot default that saving it would delete (a slot default of strength does not hide the mix)', () => {
    expect(st().saveSlot(card({ type: 'superset', days: [6], items: [{ ex: 'arnold', ph: '', w: 30 }, { ex: 'curl', ph: '', w: 20 }] }))).toBeNull();
    const sl = st().activeSlots().find((x: any) => x.items.length === 2 && x.items[0].ex === 'arnold' && x.items[1].ex === 'curl');
    st().mutateCfg((c: any) => { c.phDef[`${sl.id}:0`] = 'strength'; });
    expect(st().saveExerciseDetails('arnold', { ph: 'cardio' })).toMatch(/^Cardio goes on a card of its own/);
    expect((st().cfg.exPh || {}).arnold).toBeUndefined();
  });
  it('is allowed for an exercise that only sits alone on its cards', () => {
    st().saveSlot(card({}));
    const id = cardioId();
    expect(st().saveExerciseDetails(id, { ph: 'cardio' })).toBeNull();
    expect(st().cfg.exPh[id]).toBe('cardio');
  });
  it('a card item with no phase of its own but a Cardio default saves its Pre or Post choice', () => {
    st().saveSlot(card({}));
    const id = cardioId(); st().saveExerciseDetails(id, { ph: 'cardio' });
    expect(st().saveSlot(card({ days: [3], items: [{ ex: id, ph: '', w: null, cardioAt: 'pre' }] }))).toBeNull();
    expect(st().cfg.ex[id].cardioAt).toBe('pre');
  });
});

describe('saved versions sharing a slot id (review follow-up)', () => {
  const lib = (id: string, items: object[]) => ({ id, name: id, at: '2026-12-01', prog: { key: 'N', days: [{ slots: [{ type: items.length > 1 ? 'superset' : 'single', sec: 'Regular', items }] }] } });
  it('saving a Cardio default keeps the slot defaults of a card that only shares the id', () => {
    st().mutateCfg((c: any) => { c.phDef['N-d1s1:0'] = 'strength'; });
    useAppStore.setState({ library: [lib('v1', [{ ex: 'bike', ph: '' }]), lib('v2', [{ ex: 'curl' }])] });
    st().saveSlot(card({}));
    const id = cardioId();
    useAppStore.setState({ library: [lib('v1', [{ ex: id }]), lib('v2', [{ ex: 'curl' }])] });
    expect(st().saveExerciseDetails(id, { ph: 'cardio' })).toBeNull();
    expect(st().cfg.phDef['N-d1s1:0']).toBe('strength');
  });
  it('still deletes the stale slot default of a live card that a saved version shares an id with', () => {
    st().saveSlot(card({ items: [{ ex: '__new', nn: 'Zone 2 bike', ph: '', w: null }] }));
    const id = cardioId();
    const live = st().activeSlots().find((x: any) => x.items.length === 1 && x.items[0].ex === id);
    st().mutateCfg((c: any) => { c.phDef[`${live.id}:0`] = 'strength'; });
    useAppStore.setState({ library: [{ id: 'v', name: 'v', at: '2026-12-01', prog: structuredClone(st().programs.A) }] });
    expect(st().saveExerciseDetails(id, { ph: 'cardio' })).toBeNull();
    expect(st().cfg.phDef[`${live.id}:0`]).toBeUndefined();
  });
  it('a live card and a saved card sharing a stored id with different items both keep their slot defaults', () => {
    st().saveSlot(card({ type: 'superset', days: [6], items: [{ ex: 'arnold', ph: '', w: 30 }, { ex: 'curl', ph: '', w: 20 }] }));
    const live = st().activeSlots().find((x: any) => x.items.length === 2 && x.items[0].ex === 'arnold' && x.items[1].ex === 'curl');
    st().mutateCfg((c: any) => { c.phDef[`${live.id}:1`] = 'strength'; });
    const other = { key: 'N', days: [{ slots: [{ id: live.id, type: 'superset', sec: 'Regular', items: [{ ex: 'bench' }, { ex: 'arnold' }] }] }] };
    useAppStore.setState({ library: [{ id: 'v', name: 'v', at: '2026-12-01', prog: other }] });
    expect(st().saveExerciseDetails('arnold', { ph: 'cardio' })).toMatch(/^Cardio goes on a card of its own/); // curl keeps its strength slot default: mixed
  });
  it('setExerciseDefault leaves the slot default of a shared card alone', async () => {
    const { setExerciseDefault } = await import('./librarySlice.js');
    const mk = (items: object[]) => ({ key: 'N', days: [{ slots: [{ id: 'A-d1s1', type: 'superset', sec: 'Regular', items }] }] });
    const library: any[] = [{ id: 'v', name: 'v', at: 'x', prog: mk([{ ex: 'bench' }, { ex: 'arnold' }]) }];
    const c: any = structuredClone(st().cfg); c.phDef['A-d1s1:1'] = 'strength';
    const live = { A: { key: 'A', days: [{ slots: [{ id: 'A-d1s1', type: 'superset', sec: 'Regular', items: [{ ex: 'arnold' }, { ex: 'curl' }] }] }] } } as any;
    c.phDef['A-d1s1:0'] = 'strength';
    setExerciseDefault(c, 'arnold', 'cardio', live, library);
    expect(c.phDef['A-d1s1:0']).toBe('strength'); // shared: kept
    setExerciseDefault(c, 'arnold', 'cardio', { A: live.A }, []);
    expect(c.phDef['A-d1s1:0']).toBeUndefined(); // alone: deleted
  });
});
