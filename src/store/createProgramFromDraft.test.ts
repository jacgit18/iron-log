import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';
import type { ProgramDraft } from '../shared/programDraft.js';
import type { Cfg } from '../types.ts';

// Save on an assistant draft (brief ai-assistant-phase-2, ADR 163): exactly one new library program; everything else is the same afterwards.
let useAppStore: typeof import('./useAppStore.js').useAppStore;
let BUILTIN: typeof import('../lib/data.js').BUILTIN;
let DEFAULT_CFG: typeof import('../lib/logic.js').DEFAULT_CFG;
let blocked: () => boolean;
const st = () => useAppStore.getState();
const draft: ProgramDraft = { title: 'Upper lower', days: [{ title: 'Lower', items: [{ ex: 'squat', sets: 3, reps: 8, phase: 'strength', suggestedLb: 400 }] }, { title: 'Upper', items: [{ ex: 'curl', sets: 3, reps: 12, phase: 'hyp' }] }] };
const cfg = (): Cfg => ({ ...structuredClone(DEFAULT_CFG), ex: { squat: { n: 'Back squat', eq: 'barbell' }, curl: { n: 'DB curl', eq: 'dumbbell' } } });

beforeAll(async () => {
  ({ useAppStore } = await import('./useAppStore.js'));
  ({ BUILTIN } = await import('../lib/data.js'));
  ({ DEFAULT_CFG } = await import('../lib/logic.js'));
  await st().init();
  blocked = st().blocked;
});
beforeEach(() => {
  clearStorage();
  useAppStore.setState({ programs: { A: BUILTIN.A, B: BUILTIN.B }, library: [], cfg: cfg(), logs: { squat: [{ d: '2026-12-01', w: 135, r: 8, s: 3 }] }, edProg: null, edDay: 1, modal: null, blocked });
});

describe('createProgramFromDraft', () => {
  it('adds exactly one new saved program and leaves A, B, the log and the exercise library as they were', () => {
    const before = { programs: st().programs, logs: st().logs, ex: structuredClone(st().cfg.ex), week: st().week };
    expect(st().createProgramFromDraft(draft)).toBeNull();
    expect(st().library).toHaveLength(1);
    const it = st().library[0];
    expect(it).toMatchObject({ name: 'Upper lower (draft)', created: true });
    expect(it).not.toHaveProperty('from');
    expect(it.prog.days).toHaveLength(7);
    expect(it.prog.days[0].slots[0].id).toMatch(/^P.{5}-d1s1$/);
    expect(st().programs).toBe(before.programs);
    expect(st().programs.A).toBe(BUILTIN.A);
    expect(st().logs).toBe(before.logs);
    expect(st().cfg.ex).toEqual(before.ex);
    expect(st().week).toBe(before.week);
    expect(st().edProg).toBeNull(); // Save does not move the editor: the card's Open in the editor does
    expect(st().edDay).toBe(1);
  });
  it('fills the weight from the log only, never the model\'s guess', () => {
    st().createProgramFromDraft(draft);
    const items = st().library[0].prog.days.flatMap(d => d.slots).flatMap(s => s.items);
    expect(items.map(i => [i.ex, i.w])).toEqual([['squat', 135], ['curl', null]]);
  });
  it('refuses when an exercise has left the library, and saves nothing', () => {
    useAppStore.setState({ cfg: { ...cfg(), ex: { squat: { n: 'Back squat' } } } });
    expect(st().createProgramFromDraft(draft, { curl: 'DB curl' })).toBe('DB curl is no longer in your library. Ask me for a new draft.');
    expect(st().library).toEqual([]);
  });
  it('waits when the store is blocked', () => {
    useAppStore.setState({ blocked: () => true });
    expect(st().createProgramFromDraft(draft)).toBe('Wait a moment and try again.');
    expect(st().library).toEqual([]);
  });
  const mixed: ProgramDraft = {
    title: 'Grappler',
    days: [{ title: 'Pull', items: [{ ex: 'squat', sets: 3, reps: 8, phase: 'strength' }, { ex: 'c:fedb:farmers-walk', sets: 3, seconds: 40, phase: 'iso' }, { ex: 'new:gitowelhang', sets: 3, seconds: 20, phase: 'iso' }] }],
    added: {
      'c:fedb:farmers-walk': { source: 'catalog', name: 'Farmer’s Walk', equipment: 'dumbbell', primary: ['forearms'], secondary: ['abs'] },
      'new:gitowelhang': { source: 'new', name: 'Gi towel hang', equipment: 'bodyweight', primary: ['lats'], secondary: [] },
    },
  };
  it('adds the catalog and new exercises once each with the program, and nothing else changes', () => {
    const before = { programs: st().programs, logs: st().logs, ex: structuredClone(st().cfg.ex) };
    expect(st().createProgramFromDraft(mixed)).toBeNull();
    expect(st().library).toHaveLength(1);
    expect(Object.keys(st().cfg.ex!).sort()).toEqual([...Object.keys(before.ex!), 'c:fedb:farmers-walk', 'gi-towel-hang'].sort());
    expect(st().cfg.ex!['squat']).toEqual(before.ex!['squat']);
    expect(st().cfg.ex!['gi-towel-hang']).toEqual({ n: 'Gi towel hang', eq: 'bodyweight' });
    expect(st().cfg.ex!['c:fedb:farmers-walk']).toMatchObject({ n: 'Farmer’s Walk', eq: 'dumbbell' });
    expect(st().cfg.muscleMap?.['gi-towel-hang']).toEqual({ p: ['lats'] });
    expect(st().programs).toBe(before.programs);
    expect(st().logs).toBe(before.logs);
    const ids = st().library[0].prog.days.flatMap(d => d.slots).flatMap(s => s.items).map(i => i.ex);
    expect(ids).toEqual(['squat', 'c:fedb:farmers-walk', 'gi-towel-hang']);
  });
  it('folds a catalog exercise named like a library one into it and adds nothing', () => {
    const d: ProgramDraft = { title: 'T', days: [{ title: 'a', items: [{ ex: 'c:fedb:curl', sets: 3, reps: 10, phase: 'hyp' }] }], added: { 'c:fedb:curl': { source: 'catalog', name: 'db curl', equipment: 'dumbbell', primary: ['biceps'], secondary: [] } } };
    const ex = structuredClone(st().cfg.ex);
    expect(st().createProgramFromDraft(d)).toBeNull();
    expect(st().cfg.ex).toEqual(ex);
    expect(st().library[0].prog.days[0].slots[0].items[0].ex).toBe('curl');
  });
  it('is all or nothing: a forged id among good ones saves no exercise and no program', () => {
    const bad: ProgramDraft = { ...mixed, days: [{ title: 'Pull', items: [...mixed.days[0]!.items, { ex: 'c:forged:1', sets: 3, reps: 8, phase: 'hyp' }] }] };
    const ex = structuredClone(st().cfg.ex);
    expect(st().createProgramFromDraft(bad)).toContain('no longer in your library');
    expect(st().cfg.ex).toEqual(ex);
    expect(st().library).toEqual([]);
  });
  it('folds a catalog name the library already has under another id into that exercise', () => {
    useAppStore.setState({ logs: { 'old-walk': [{ d: '2026-12-01', w: 50, r: 10, s: 3 }] } as never, cfg: { ...cfg(), ex: { ...cfg().ex, 'old-walk': { n: 'Farmer’s Walk' } } } });
    // the name is in the library under a different id: it folds to that one, so the program saves and nothing is added
    expect(st().createProgramFromDraft(mixed)).toBeNull();
    expect(st().cfg.ex!['c:fedb:farmers-walk']).toBeUndefined();
    expect(st().library[0].prog.days[0].slots[1].items[0].ex).toBe('old-walk');
  });

  describe('from Program A or B (ADR 178)', () => {
    const changed: ProgramDraft = { title: 'Changed program', days: [{ title: 'Lower', items: [{ ex: 'squat', sets: 4, reps: 8, phase: 'strength', suggestedLb: 900 }] }, { title: 'Upper', items: [{ ex: 'curl', sets: 3, reps: 12, phase: 'hyp' }] }] };
    it('saves one program named <name> (changed) that keeps the base weights, and leaves A, B, the log and the library as they were', () => {
      const before = { programs: st().programs, logs: st().logs, ex: structuredClone(st().cfg.ex), week: st().week };
      expect(st().createProgramFromDraft(changed, {}, { name: 'Push pull', weights: [{ squat: 225 }, { curl: null }] })).toBeNull();
      expect(st().library).toHaveLength(1);
      expect(st().library[0]).toMatchObject({ name: 'Push pull (changed)', created: true });
      expect(st().library[0].prog.days.flatMap(d => d.slots).flatMap(s => s.items).map(i => [i.ex, i.w])).toEqual([['squat', 225], ['curl', null]]);
      expect(st().programs).toBe(before.programs);
      expect(st().logs).toBe(before.logs);
      expect(st().cfg.ex).toEqual(before.ex);
      expect(st().week).toBe(before.week);
    });
    it('refuses like any draft when an exercise has left the library, and saves nothing', () => {
      useAppStore.setState({ cfg: { ...cfg(), ex: { squat: { n: 'Back squat' } } } });
      expect(st().createProgramFromDraft(changed, { curl: 'DB curl' }, { name: 'A', weights: [] })).toContain('no longer in your library');
      expect(st().library).toEqual([]);
    });
  });
});
