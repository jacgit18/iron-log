import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';
import type { ProgramDraft } from '../shared/programDraft.js';
import type { Cfg } from '../types.ts';

// Save on an assistant draft (brief ai-assistant-phase-2, ADR 163): exactly one new library program; everything else is the same afterwards.
let useAppStore: typeof import('./useAppStore.js').useAppStore;
let BUILTIN: typeof import('../lib/data.js').BUILTIN;
let DEFAULT_CFG: typeof import('../lib/logic.js').DEFAULT_CFG;
const st = () => useAppStore.getState();
const draft: ProgramDraft = { title: 'Upper lower', days: [{ title: 'Lower', items: [{ ex: 'squat', sets: 3, reps: 8, phase: 'strength', suggestedLb: 400 }] }, { title: 'Upper', items: [{ ex: 'curl', sets: 3, reps: 12, phase: 'hyp' }] }] };
const cfg = (): Cfg => ({ ...structuredClone(DEFAULT_CFG), ex: { squat: { n: 'Back squat', eq: 'barbell' }, curl: { n: 'DB curl', eq: 'dumbbell' } } });

beforeAll(async () => {
  ({ useAppStore } = await import('./useAppStore.js'));
  ({ BUILTIN } = await import('../lib/data.js'));
  ({ DEFAULT_CFG } = await import('../lib/logic.js'));
  await st().init();
});
beforeEach(() => {
  clearStorage();
  useAppStore.setState({ programs: { A: BUILTIN.A, B: BUILTIN.B }, library: [], cfg: cfg(), logs: { squat: [{ d: '2026-12-01', w: 135, r: 8, s: 3 }] }, edProg: null, edDay: 1, modal: null });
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
});
