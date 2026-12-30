import { describe, expect, it } from 'vitest';
import { cfgFrom, compareFacts, programDetail, programList, type AssistantData } from './assistantFacts.js';
import { baseAsDraft } from './programDraft.js';
import { withShownPrograms } from './shownPrograms.js';

const card = (id: string, ex: string) => ({ id, sec: 'Upper', items: [{ ex, ph: 'strength' as const, w: 135, rx: '3 × 8' }] });
const days = [{ title: 'Upper', slots: [card('s1', 'bench'), card('s2', 'curl')] }, { title: 'Lower', slots: [card('s3', 'squat')] }, ...[3, 4, 5, 6].map(n => ({ title: `Day ${n}`, slots: [] }))];
const ex = Object.fromEntries(['bench', 'curl', 'squat', 'sledlat'].map(id => [id, { n: id, eq: 'barbell' }]));
const data = (a?: object): AssistantData => ({ cfg: cfgFrom({ ex }), programs: a ? { A: a as never } : {}, today: '2026-12-28', logs: {} });
const flagged = { key: 'A', sledAdded: true, sledTop: true, days };

describe('withShownPrograms (what get_program, compare_programs and the draft base read)', () => {
  it('adds the sled card to a program with no sledAdded flag, and the readers then count it', () => {
    const d = withShownPrograms(data({ key: 'A', days }));
    expect(programList(d).programs[0]).toMatchObject({ key: 'A', exerciseCount: 5 }); // 3 + a sled card on each of 2 days
    expect(JSON.stringify(programDetail(d, 'A'))).toContain('sledlat');
  });
  it('leaves a program that already has the sled card (or whose flag says it was deleted) exactly as the readers saw it', () => {
    const withCard = withShownPrograms(data({ key: 'A', days })).programs.A!;
    const raw = data(withCard), shown = withShownPrograms(raw);
    expect(programList(shown)).toEqual(programList(raw));
    expect(programDetail(shown, 'A')).toEqual(programDetail(raw, 'A'));
    expect(compareFacts({ ...shown, programs: { ...shown.programs, B: withCard } }, 'A', 'B')).toEqual(compareFacts({ ...raw, programs: { ...raw.programs, B: withCard } }, 'A', 'B'));
    const deleted = withShownPrograms(data(flagged));
    expect(JSON.stringify(programDetail(deleted, 'A'))).not.toContain('sledlat');
    expect(programList(deleted)).toEqual(programList(data(flagged)));
  });
  it('compare_programs sees the sled card on a program with no flag', () => {
    const d = withShownPrograms({ ...data({ key: 'A', days }), programs: { A: { key: 'A', days } as never, B: flagged as never } });
    expect(JSON.stringify(compareFacts(d, 'A', 'B'))).toContain('sledlat');
  });
  it('no stored program stays absent (the Board of a synced account shows empty days, which reads as no exercises); an unusable one stays as stored', () => {
    expect(withShownPrograms(data()).programs).toEqual({});
    const oneDay = { key: 'A', days: [days[0]] };
    expect(withShownPrograms(data(oneDay)).programs.A).toEqual(oneDay);
  });
  it('is idempotent', () => {
    const once = withShownPrograms(data({ key: 'A', days }));
    expect(withShownPrograms(once)).toEqual(once);
  });
});

describe('the sled card in a base draft', () => {
  it('adds no "section names" or "card notes" note by itself, but a real section name still does', () => {
    const plain = { key: 'A', days: days.map(d => ({ ...d, slots: d.slots.map(s => ({ ...s, sec: d.title })) })) };
    const b = baseAsDraft(withShownPrograms(data(plain)).programs.A, cfgFrom({ ex }));
    expect('notes' in b && b.notes).toEqual([]);
    const b2 = baseAsDraft(withShownPrograms(data({ key: 'A', days })).programs.A, cfgFrom({ ex }));
    expect('notes' in b2 && b2.notes).toEqual(['Section names become the day names.']); // `Upper` on the Lower day's card is the person's own
  });
  it('only the built-in sled card is skipped: a card of the person\'s own with section and note "Optional" still counts', () => {
    const own = { key: 'A', sledAdded: true, sledTop: true, days: days.map((d, i) => ({ ...d, slots: [...(i ? [] : [{ id: 'o1', sec: 'Optional', note: 'Optional', items: [{ ex: 'row', ph: 'strength' as const, w: null, rx: '3 × 8' }] }]), ...d.slots.map(s => ({ ...s, sec: d.title }))] })) };
    const b = baseAsDraft(withShownPrograms(data(own)).programs.A, cfgFrom({ ex }));
    expect('notes' in b && b.notes.join(' ')).toContain('Section names become the day names.');
  });
});
