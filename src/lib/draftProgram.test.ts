import { describe, expect, it } from 'vitest';
import { addLine, addedNames, cardDays, draftIssue, lastLoggedWeight, programFromDraft, resolveDraft, savedName, sourcesText } from './draftProgram.js';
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
