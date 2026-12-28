import { describe, expect, it } from 'vitest';
import { addLine, addedNames, baseWeights, cardDays, changedName, changeView, draftIssue, lastLoggedWeight, programFromDraft, resolveDraft, savedName, sourcesText } from './draftProgram.js';
import { DEFAULT_CFG } from './logic.js';
import { normProgram } from '../shared/validate.js';
import { validateSaveLibraryItem } from '../shared/commands.js';
import type { ProgramDraft } from '../shared/programDraft.js';
import type { Cfg, Logs, Program } from '../types.ts';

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
  const p = programFromDraft(draft, logs, '2026-12-20');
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

describe('catalog and new exercises (brief ai-assistant-any-exercise, ADR 176)', () => {
  const mixed: ProgramDraft = {
    title: 'Grappler',
    days: [{ title: 'Pull', items: [
      { ex: 'squat', sets: 3, reps: 8, phase: 'strength' },
      { ex: 'c:fedb:farmers-walk', sets: 3, seconds: 40, phase: 'iso' },
      { ex: 'new:gitowelhang', sets: 3, seconds: 20, phase: 'iso' },
    ] }],
    added: {
      'c:fedb:farmers-walk': { source: 'catalog', name: 'Farmer\u2019s Walk', equipment: 'dumbbell', primary: ['forearms'], secondary: ['abs'] },
      'new:gitowelhang': { source: 'new', name: 'Gi towel hang', equipment: 'bodyweight', primary: ['lats'], secondary: [] },
    },
  };
  it('adds the catalog one by its id and the new one as a custom id, and says where each comes from', () => {
    const r = resolveDraft(mixed, cfg);
    if ('issue' in r) throw new Error(r.issue);
    expect(r.adds.map(a => [a.id, a.source, a.info.n])).toEqual([['c:fedb:farmers-walk', 'catalog', 'Farmer\u2019s Walk'], ['gi-towel-hang', 'new', 'Gi towel hang']]);
    expect(r.adds[1]!.info).toEqual({ n: 'Gi towel hang', eq: 'bodyweight' });
    expect(r.adds[1]!.tags).toEqual({ p: ['lats'] });
    expect(r.draft.days[0]!.items.map(i => i.ex)).toEqual(['squat', 'c:fedb:farmers-walk', 'gi-towel-hang']);
    expect(r.sources).toMatchObject({ squat: 'library', 'c:fedb:farmers-walk': 'catalog', 'gi-towel-hang': 'new' });
  });
  it('folds a catalog or new exercise named like a library one into the library one, so nothing is added twice', () => {
    const d: ProgramDraft = { title: 't', days: [{ title: 'a', items: [{ ex: 'c:fedb:bs', sets: 3, reps: 5, phase: 'strength' }, { ex: 'new:plank', sets: 2, seconds: 30, phase: 'iso' }] }], added: {
      'c:fedb:bs': { source: 'catalog', name: ' back  SQUAT ', equipment: 'barbell', primary: ['quads'], secondary: [] },
      'new:plank': { source: 'new', name: 'Plank', equipment: 'bodyweight', primary: ['abs'], secondary: [] } } };
    const r = resolveDraft(d, cfg);
    if ('issue' in r) throw new Error(r.issue);
    expect(r.adds).toEqual([]);
    expect(r.draft.days[0]!.items.map(i => i.ex)).toEqual(['squat', 'plank']);
    expect(cardDays(d, cfg, {})[0]!.rows.map(x => [x.name, x.source])).toEqual([['Back squat', 'library'], ['Plank', 'library']]);
  });
  it('folds a catalog and a new exercise with one name into one, and drops the repeat within a day', () => {
    const d: ProgramDraft = { title: 't', days: [{ title: 'a', items: [{ ex: 'c:x:1', sets: 3, reps: 5, phase: 'strength' }, { ex: 'new:kbswing', sets: 3, reps: 10, phase: 'hyp' }] }], added: {
      'c:x:1': { source: 'catalog', name: 'KB swing', equipment: 'kettlebell', primary: ['glutes'], secondary: [] },
      'new:kbswing': { source: 'new', name: 'kb swing', equipment: 'kettlebell', primary: ['glutes'], secondary: [] } } };
    const r = resolveDraft(d, cfg);
    if ('issue' in r) throw new Error(r.issue);
    expect(r.adds.map(a => a.id)).toEqual(['c:x:1']);
    expect(r.draft.days[0]!.items).toHaveLength(1);
  });
  it('counts a catalog and a new exercise with one name as one added exercise', () => {
    const d: ProgramDraft = { title: 't', days: [{ title: 'a', items: [{ ex: 'c:x:1', sets: 3, reps: 5, phase: 'strength' }, { ex: 'new:kbswing', sets: 3, reps: 10, phase: 'hyp' }] }], added: {
      'c:x:1': { source: 'catalog', name: 'KB swing', equipment: 'kettlebell', primary: ['glutes'], secondary: [] },
      'new:kbswing': { source: 'new', name: 'kb  Swing', equipment: 'kettlebell', primary: ['glutes'], secondary: [] } } };
    const names = addedNames(cardDays(d, cfg, {}));
    expect(names).toEqual(['KB swing']);
    expect(addLine(names)).toBe('Save adds 1 exercise to your library: KB swing.');
  });
  it('folds a catalog name that a program or the log already uses into that exercise instead of refusing the draft', () => {
    const d: ProgramDraft = { title: 't', days: [{ title: 'a', items: [{ ex: 'c:x:2', sets: 3, reps: 5, phase: 'strength' }] }], added: { 'c:x:2': { source: 'catalog', name: 'Old Walk', equipment: 'other', primary: ['abs'], secondary: [] } } };
    const withUse = { ...cfg, ex: { ...cfg.ex } } as Cfg;
    // 'old-walk' is used by the log but not in cfg.ex: its name is its id, so exInfo names it 'old-walk'
    const r = resolveDraft(d, withUse, {}, ['old walk']);
    if ('issue' in r) throw new Error(r.issue);
    expect(r.adds).toEqual([]);
    expect(r.draft.days[0]!.items[0]!.ex).toBe('old walk');
  });
  it('refuses an id that is neither in the library nor described by added (a forged or stale id), naming it', () => {
    const d: ProgramDraft = { title: 't', days: [{ title: 'a', items: [{ ex: 'c:x:9', sets: 3, reps: 5, phase: 'strength' }] }] };
    expect(draftIssue(d, cfg, { 'c:x:9': 'Ghost row' })).toBe('Ghost row is no longer in your library. Ask me for a new draft.');
    expect(draftIssue({ ...d, added: { 'c:x:9': { source: 'new', name: 'Ghost', equipment: 'other', primary: ['abs'], secondary: [] } } }, cfg)).toContain('no longer in your library'); // a source that does not fit the id
  });
  it('is fine to Save with catalog and new exercises, and the card words match', () => {
    expect(draftIssue(mixed, cfg)).toBeNull();
    const days = cardDays(mixed, cfg, {});
    expect(days[0]!.rows.map(r => r.source)).toEqual(['library', 'catalog', 'new']);
    expect(days[0]!.rows[2]!.detail).toBe('Bodyweight · Lats');
    expect(addedNames(days)).toEqual(['Farmer\u2019s Walk', 'Gi towel hang']);
    expect(addLine(addedNames(days))).toBe('Save adds 2 exercises to your library: Farmer\u2019s Walk, Gi towel hang.');
    expect(sourcesText(days)).toBe('your library, the catalog and new ones');
    expect(sourcesText(cardDays(draft, cfg, {}))).toBe('your library');
    const p = programFromDraft(resolveDraftOk(mixed), {}, '2026-12-20');
    expect(p.days[0]!.slots.map(s => s.items[0]!.ex)).toEqual(['squat', 'c:fedb:farmers-walk', 'gi-towel-hang']);
  });
});
function resolveDraftOk(d: ProgramDraft): ProgramDraft { const r = resolveDraft(d, cfg); if ('issue' in r) throw new Error(r.issue); return r.draft; }

// A draft made from Program A (brief ai-assistant-change-program, ADR 178).
const slot = (id: string, ex: string, w: number | null, rx: string, extra: object = {}) => ({ id, sec: 'Lower', items: [{ ex, ph: 'strength' as const, w, rx }], ...extra });
const progA = { days: [{ title: 'Lower', slots: [slot('s1', 'squat', 225, '3 × 8'), { id: 's2', sec: 'Lower', items: [{ ex: 'plank', ph: 'iso' as const, w: null, rx: '2 × 30 s' }] }] }, { title: 'Upper', slots: [slot('s3', 'curl', 30, '3 × 12')] }, { title: 'Rest', slots: [] }] } as unknown as Program;

describe('changedName', () => {
  it('adds (changed) and stays within 60 characters', () => {
    expect(changedName('Program A')).toBe('Program A (changed)');
    expect(changedName('x'.repeat(80))).toHaveLength(60);
    expect(changedName('   ')).toBe('Program (changed)');
  });
});

describe('baseWeights and the weights a saved change keeps', () => {
  it('reads each day\'s planned weights, null when a card has none, skipping cards switched off', () => {
    const p = { days: [{ title: 'Lower', slots: [slot('s1', 'squat', 225, '3 × 8'), slot('s9', 'curl', 40, '3 × 8', { off: true })] }, { title: 'Up', slots: [slot('s3', 'curl', 0, '3 × 12')] }] } as unknown as Program;
    expect(baseWeights(p)).toEqual([{ squat: 225 }, { curl: null }]);
  });
  it('keeps the base weight for an exercise that stays, the log for an added one, and never the model\'s number', () => {
    const changed: ProgramDraft = { title: 'x', days: [
      { title: 'Lower', items: [{ ex: 'squat', sets: 4, reps: 8, phase: 'strength', suggestedLb: 999 }, { ex: 'plank', sets: 2, seconds: 30, phase: 'iso' }] },
      { title: 'Upper', items: [{ ex: 'curl', sets: 3, reps: 12, phase: 'hyp' }, { ex: 'extra', sets: 3, reps: 10, phase: 'hyp', suggestedLb: 50 }] },
    ] };
    const p = programFromDraft(changed, { ...logs, extra: [{ d: '2026-12-01', w: 65, r: 10, s: 3 }] }, undefined, { weights: baseWeights(progA) });
    const w = Object.fromEntries(p.days.flatMap(d => d.slots).flatMap(s => s.items).map(i => [i.ex, i.w]));
    expect(w).toEqual({ squat: 225, plank: null, curl: 30, extra: 65 });
  });
  it('an exercise that stays keeps the base\'s empty weight; one the base lacks takes the log', () => {
    const p = programFromDraft(draft, logs, undefined, { weights: [{ squat: null }] });
    expect(p.days[0]!.slots[0]!.items[0]!.w).toBeNull(); // squat was in the base with no weight
    expect(p.days[1]!.slots[0]!.items[0]!.w).toBeNull(); // curl is not in the base: the log has none
  });
});

describe('changeView', () => {
  const swap: ProgramDraft = { title: 'x', days: [
    { title: 'Lower', items: [{ ex: 'squat', sets: 4, reps: 8, phase: 'strength' }, { ex: 'plank', sets: 2, seconds: 30, phase: 'iso' }] },
    { title: 'Upper', items: [{ ex: 'curl', sets: 3, reps: 12, phase: 'strength' }] },
  ] };
  it('is null for a draft that did not start from A or B', () => {
    expect(changeView(undefined, swap, cfg, { A: progA })).toBeNull();
    expect(changeView({ goal: 'x', daysPerWeek: 3, minutes: 60, equipment: [], avoid: '' }, swap, cfg, { A: progA })).toBeNull();
  });
  it('lists exactly the differences in plain words', () => {
    const v = changeView({ goal: '', daysPerWeek: 2, minutes: 60, equipment: [], avoid: '', base: 'A' }, swap, cfg, { A: progA });
    expect(v).toMatchObject({ ok: true, key: 'A', label: 'Program A', base: { name: 'Program A' } });
    expect(v && v.ok && v.lines).toEqual(['Back squat: 3 × 8 to 4 × 8 (Day 1)']);
  });
  it('says there are no changes when the draft is the base', () => {
    const same: ProgramDraft = { title: 'x', days: [{ title: 'Lower', items: [{ ex: 'squat', sets: 3, reps: 8, phase: 'strength' }, { ex: 'plank', sets: 2, seconds: 30, phase: 'iso' }] }, { title: 'Upper', items: [{ ex: 'curl', sets: 3, reps: 12, phase: 'strength' }] }] };
    const v = changeView({ goal: '', daysPerWeek: 2, minutes: 60, equipment: [], avoid: '', base: 'A' }, same, cfg, { A: progA });
    expect(v && v.ok && v.lines).toEqual([]);
  });
  it('gives an issue when the base can no longer be held (a superset was added since)', () => {
    const sup = { days: [{ title: 'Lower', slots: [{ id: 's', type: 'super', items: [{ ex: 'squat', ph: 'strength', w: 1 }, { ex: 'curl', ph: 'strength', w: 1 }] }] }, { title: 'Up', slots: [slot('t', 'curl', 1, '3 × 8')] }] } as unknown as Program;
    const v = changeView({ goal: '', daysPerWeek: 2, minutes: 60, equipment: [], avoid: '', base: 'B' }, swap, cfg, { B: sup });
    expect(v).toMatchObject({ ok: false, key: 'B' });
  });
});
