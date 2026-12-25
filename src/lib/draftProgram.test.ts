import { describe, expect, it } from 'vitest';
import { draftIssue, lastLoggedWeight, programFromDraft, savedName } from './draftProgram.js';
import { DEFAULT_CFG } from './logic.js';
import { normProgram } from '../shared/validate.js';
import { validateSaveLibraryItem } from '../shared/commands.js';
import type { ProgramDraft } from '../shared/programDraft.js';
import type { Cfg, Logs } from '../types.ts';

const cfg = { ...structuredClone(DEFAULT_CFG), ex: { squat: { n: 'Back squat', eq: 'barbell' }, plank: { n: 'Plank', eq: 'bodyweight' }, curl: { n: 'DB curl', eq: 'dumbbell' } } } as Cfg;
const draft: ProgramDraft = { title: 'Upper lower', days: [
  { title: 'Lower', items: [{ ex: 'squat', sets: 3, reps: 8, phase: 'strength', suggestedLb: 999 }, { ex: 'plank', sets: 2, seconds: 30, phase: 'iso' }] },
  { title: 'Upper', items: [{ ex: 'curl', sets: 3, reps: 12, phase: 'hyp' }] },
] };
const logs: Logs = { squat: [{ d: '2026-12-01', w: 100, r: 8, s: 3 }, { d: '2026-12-08', sets: [{ w: 110, r: 8 }, { w: 120, r: 6 }] }, { d: '2026-12-15', w: 500, auto: true }], curl: [{ d: '2026-12-01', auto: true, w: 30 }] };

describe('lastLoggedWeight', () => {
  it('is the heaviest set of the latest session logged by hand, never a check-off, and null when none', () => {
    expect(lastLoggedWeight(logs, 'squat')).toBe(120);
    expect(lastLoggedWeight(logs, 'curl')).toBeNull();
    expect(lastLoggedWeight(logs, 'plank')).toBeNull();
    expect(lastLoggedWeight({ x: [{ d: '2026-01-01', w: 0, r: 5, s: 1 }] }, 'x')).toBeNull();
  });
});

describe('programFromDraft', () => {
  const p = programFromDraft(draft, logs, 'N', '2026-12-20');
  it('is seven days, single cards with the day title as the section and the prescription as the starters write it', () => {
    expect(p.days).toHaveLength(7);
    expect(p.days[0]!.title).toBe('Day 1');
    expect(p.days[0]!.slots.map(s => [s.sec, s.items[0]!.ex, s.items[0]!.rx])).toEqual([['Lower', 'squat', '3 × 8'], ['Lower', 'plank', '2 × 30 s']]);
    expect(p.days[2]!.slots.filter(s => s.items[0]).length).toBe(0);
    expect(p.days[0]!.slots[0]!.from).toBe('2026-12-20');
    expect(p.key).toBe('N');
  });
  it('fills a weight only from the log, never from the model', () => {
    const w = p.days.flatMap(d => d.slots).filter(s => s.items.length).map(s => [s.items[0]!.ex, s.items[0]!.w]);
    expect(w.find(([e]) => e === 'squat')![1]).toBe(120);
    expect(w.find(([e]) => e === 'curl')![1]).toBeNull();
    expect(JSON.stringify(p)).not.toContain('999');
  });
  it('passes the editor\'s own validators with every slot kept', () => {
    const n = normProgram(p, 'N')!;
    const count = (x: typeof p) => x.days.reduce((a, d) => a + d.slots.filter(s => s.items.length).length, 0);
    expect(count(n)).toBe(count(p));
    expect(validateSaveLibraryItem({ item: { id: 'abc12', name: savedName(draft.title), at: '2026-12-25T00:00:00.000Z', created: true, prog: p } })).not.toBeNull();
  });
});

describe('savedName and draftIssue', () => {
  it('adds (draft) and stays within 60 characters', () => {
    expect(savedName('Upper lower')).toBe('Upper lower (draft)');
    expect(savedName('x'.repeat(100))).toHaveLength(60);
    expect(savedName('  ')).toBe('Drafted program (draft)');
  });
  it('names the first exercise gone from the library, and passes when all are there', () => {
    expect(draftIssue(draft, cfg)).toBeNull();
    const gone = { ...cfg, ex: { squat: cfg.ex.squat!, plank: cfg.ex.plank! } } as Cfg;
    expect(draftIssue(draft, gone, { curl: 'DB curl' })).toBe('DB curl is no longer in your library. Ask me for a new draft.');
  });
});
