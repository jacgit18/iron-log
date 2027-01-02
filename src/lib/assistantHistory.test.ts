import { describe, expect, it } from 'vitest';
import { cardDays } from './draftProgram.js';
import { capItems, cleanStore, draftsIn, fitForSync, groupOf, hasDraft, HISTORY_MAX_ITEMS, matches, removeItem, restoreTurns, sections, snippetOf, timeLabel, titleOf, toConversation, toStored, upsert, type Conversation } from './assistantHistory.js';

const LEFT = { unknown: 0, repeats: 0, invalid: 0, extraNew: 0, emptyDays: 0, extraDays: 0, missingDays: 0 };
const event = { draft: { title: 'Upper', days: [{ title: 'Day 1', items: [{ ex: 'bench', sets: 3, reps: 5, phase: 'strength' }] }] }, left: LEFT, note: '' };
const turns = [
  { role: 'user' as const, content: 'Which exercises have stalled?' },
  { role: 'assistant' as const, content: '**Bench** has stalled.\n- rows too', read: ['your program'] },
];
const NOW = new Date(2026, 11, 28, 15, 0).getTime();
const at = (daysAgo: number, h = 9) => new Date(2026, 11, 28 - daysAgo, h).getTime();
const conv = (id: string, t: number, q = 'q ' + id): Conversation => ({ id, at: t, title: q, turns: [{ role: 'user', content: q }, { role: 'assistant', content: 'a' }] });

describe('building a record', () => {
  it('titles with the first question, folded and cut to 60', () => {
    expect(titleOf(turns)).toBe('Which exercises have stalled?');
    const t = titleOf([{ role: 'user', content: `  ${'word '.repeat(30)}` }]);
    expect(t.length).toBeLessThanOrEqual(60);
    expect(t.endsWith('…')).toBe(true);
  });
  it('keeps nothing before a question', () => { expect(toConversation('a', 1, [])).toBeNull(); });
  it('drops the open days and keeps the card state', () => {
    const c = toConversation('a', 5, [turns[0]!, { role: 'assistant', content: 'Here', draft: { event, names: { bench: 'Bench' }, saved: { id: 'p1', name: 'Upper', added: 0 }, frozen: [], open: [0, 1] } as never }])!;
    const d = c.turns[1]!.draft as unknown as Record<string, unknown>;
    expect(d.open).toBeUndefined();
    expect(d.saved).toEqual({ id: 'p1', name: 'Upper', added: 0 });
    expect(hasDraft(c)).toBe(true);
    expect(draftsIn(c.turns)).toBe(1);
  });
  it('keeps a revision\'s change line through storage and drops one that is not the exact shape', () => {
    const change = { added: 1, removed: 2, kept: 3, days: [{ before: 3, after: 2 }] };
    const c = toConversation('a', 5, [turns[0]!, { role: 'assistant', content: 'Here', draft: { event, names: {}, change } as never }])!;
    const r = restoreTurns(cleanStore(JSON.parse(JSON.stringify(toStored([c], 'u1'))), 'u1').items[0]!);
    expect(r[1]!.draft!.change).toEqual(change);
    const bad = JSON.parse(JSON.stringify(toStored([c], 'u1'))); bad.items[0].turns[1].draft.change = { added: 'x' };
    expect(restoreTurns(cleanStore(bad, 'u1').items[0]!)[1]!.draft!.change).toBeUndefined();
  });
  it('round-trips through storage and the cleaner, with a restored card still saved', () => {
    const c = toConversation('a', 5, [turns[0]!, { role: 'assistant', content: 'Here', draft: { event, names: { bench: 'Bench' }, saved: { id: 'p1', name: 'Upper', added: 2 }, frozen: [{ title: 'Day 1', rows: [{ id: 'bench', name: 'Bench', rx: '3 × 5', lastLb: null, suggestedLb: 20, source: 'library', finalId: 'bench', detail: '' }] }] } as never }])!;
    const back = cleanStore(JSON.parse(JSON.stringify(toStored([c], 'u1'))), 'u1');
    expect(back.items).toHaveLength(1);
    const r = restoreTurns(back.items[0]!);
    expect(r[1]!.draft!.saved).toEqual({ id: 'p1', name: 'Upper', added: 2 });
    expect(r[1]!.draft!.frozen).toHaveLength(1);
    expect(r).toEqual(c.turns);
  });
  it('a discarded card stays discarded and is not a Draft tag', () => {
    const c = toConversation('a', 5, [turns[0]!, { role: 'assistant', content: 'x', draft: { event, names: {}, gone: true } as never }])!;
    expect(hasDraft(c)).toBe(false);
    expect(draftsIn(c.turns)).toBe(1); // it still counts toward the drafts a conversation may make
  });
});

describe('reading storage', () => {
  it('skips a damaged record and keeps the rest', () => {
    const good = conv('g', 10);
    const s = cleanStore({ v: 1, items: [good, { id: 'x' }, null, 5, { id: 'y', at: 1, turns: [{ role: 'user', content: 3 }] }, { ...good, id: 'z', turns: [] }] }, null);
    expect(s.items.map(i => i.id)).toEqual(['g']);
  });
  it('drops a card whose draft cannot be drawn but keeps the text', () => {
    const s = cleanStore({ v: 1, items: [{ id: 'a', at: 1, turns: [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', draft: { event: { draft: { title: 'T', days: [{ title: 'D', items: [{}] }] } }, names: {} } }] }] }, null);
    expect(s.items[0]!.turns[1]!.draft).toBeUndefined();
    expect(s.items[0]!.turns[1]!.content).toBe('a');
  });
  it('drops a card whose items have the right id but the wrong numbers, so nothing throws when it is drawn', () => {
    const bad = [{ sets: '3', reps: 5, phase: 'strength' }, { sets: 3, reps: 5, phase: 'main' }, { sets: 3, phase: 'strength' }, { sets: 3, reps: 5, seconds: 30, phase: 'strength' }, { sets: 3, reps: '5', phase: 'strength' }];
    for (const item of bad) {
      const raw = { v: 1, items: [{ id: 'a', at: 1, turns: [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', draft: { event: { draft: { title: 'T', days: [{ title: 'D', items: [{ ex: 'bench', ...item }] }] }, left: LEFT, note: '' }, names: {} } }] }] };
      const t = cleanStore(raw, null).items[0]!.turns[1]!;
      expect(t.draft).toBeUndefined();
      expect(t.content).toBe('a');
    }
    const left = { v: 1, items: [{ id: 'a', at: 1, turns: [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', draft: { event: { draft: { title: 'T', days: [] }, left: { unknown: 'x' }, note: '' }, names: {} } }] }] };
    expect(cleanStore(left, null).items[0]!.turns[1]!.draft).toBeUndefined();
    const withLeft = (l: unknown) => cleanStore({ v: 1, items: [{ id: 'a', at: 1, turns: [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', draft: { event: { draft: { title: 'T', days: [] }, left: l, note: '' }, names: {} } }] }] }, null).items[0]!.turns[1]!;
    for (const bad of [{}, [], [0, 0, 0, 0, 0, 0, 0], 'x', null, { ...LEFT, unknown: NaN }, { ...LEFT, repeats: 'x' }, { ...LEFT, invalid: Infinity }, { unknown: 0 }]) {
      const t = withLeft(bad);
      expect(t.draft).toBeUndefined(); // the draft goes, the turn text stays
      expect(t.content).toBe('a');
    }
    expect(withLeft(LEFT).draft).toBeDefined();
  });
  it('keeps a card whose items pass, and a hold item', () => {
    const ok = (item: object) => cleanStore({ v: 1, items: [{ id: 'a', at: 1, turns: [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', draft: { event: { draft: { title: 'T', days: [{ title: 'D', items: [{ ex: 'plank', phase: 'iso', ...item }] }] }, left: LEFT, note: '' }, names: {} } }] }] }, null).items[0]!.turns[1]!.draft;
    expect(ok({ sets: 3, seconds: 30 })).toBeDefined();
    expect(ok({ sets: 3, reps: 8, suggestedLb: 20 })).toBeDefined();
    const d = ok({ sets: 3, seconds: 30 })!;
    expect(() => cardDays(d.event.draft, { ex: {} } as never, {} as never)).not.toThrow(); // what survives the cleaner can be drawn
  });
  it('drops frozen rows that are not the exact shape but keeps the saved state', () => {
    const raw = { v: 1, items: [{ id: 'a', at: 1, turns: [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', draft: { event: { draft: { title: 'T', days: [] }, left: LEFT, note: '' }, names: {}, saved: { id: 'p', name: 'T', added: 0 }, frozen: [{ title: 'D', rows: [{ name: 'x' }] }] } }] }] };
    const d = cleanStore(raw, null).items[0]!.turns[1]!.draft!;
    expect(d.saved).toBeDefined();
    expect(d.frozen).toBeUndefined();
  });
  it('a record saved before the account was known is claimed, one naming another account is not', () => {
    const raw = { v: 1, items: [conv('a', 1)] };
    expect(cleanStore(raw, 'u1').items).toHaveLength(1);
    expect(cleanStore({ ...raw, owner: 'u1' }, 'u2').items).toEqual([]);
  });
  it('an unknown version reads empty and is never written over', () => {
    expect(cleanStore({ v: 2, items: [conv('a', 1)] }, null)).toEqual({ items: [], writable: false });
  });
  it('nothing stored, or not our shape, reads empty and writable', () => {
    expect(cleanStore(null, null)).toEqual({ items: [], writable: true });
    expect(cleanStore('junk', null)).toEqual({ items: [], writable: true });
  });
  it('another account on the same browser sees none of it', () => {
    const raw = JSON.parse(JSON.stringify(toStored([conv('a', 1)], 'u1')));
    expect(cleanStore(raw, 'u1').items).toHaveLength(1);
    expect(cleanStore(raw, 'u2').items).toEqual([]);
    expect(cleanStore(raw, null).items).toEqual([]);
  });
  it('lists newest first and drops a repeated id', () => {
    expect(cleanStore({ v: 1, items: [conv('a', 1), conv('b', 9), conv('a', 5)] }, null).items.map(i => i.id)).toEqual(['b', 'a']);
  });
});

describe('the cap', () => {
  it('keeps 30, dropping the oldest', () => {
    const items = Array.from({ length: 35 }, (_, i) => conv(`c${i}`, i));
    const out = capItems(items);
    expect(out).toHaveLength(HISTORY_MAX_ITEMS);
    expect(out[0]!.id).toBe('c34');
    expect(out.at(-1)!.id).toBe('c5');
  });
  it('keeps about 300 KB, oldest first out, and always the newest', () => {
    const big = (id: string, t: number): Conversation => ({ id, at: t, title: id, turns: [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'x'.repeat(90_000) }] });
    const out = capItems([big('a', 1), big('b', 2), big('c', 3), big('d', 4)]);
    expect(out.map(i => i.id)).toEqual(['d', 'c', 'b']);
    expect(capItems([big('only', 1)])).toHaveLength(1);
  });
  it('counts bytes, so a non-ASCII conversation hits the cap sooner than its length says', () => {
    const wide = (id: string, t: number): Conversation => ({ id, at: t, title: id, turns: [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'é'.repeat(60_000) }] }); // 60,000 characters, about 120,000 bytes
    expect(capItems([wide('a', 1), wide('b', 2), wide('c', 3)]).map(i => i.id)).toEqual(['c', 'b']);
  });
  it('upsert replaces the same id and moves it to the top', () => {
    const out = upsert([conv('a', 1), conv('b', 2)], conv('a', 9));
    expect(out.map(i => i.id)).toEqual(['a', 'b']);
    expect(out).toHaveLength(2);
    expect(removeItem(out, 'a').map(i => i.id)).toEqual(['b']);
  });
});

describe('the list', () => {
  it('groups into Today, Yesterday and Earlier', () => {
    expect(groupOf(at(0, 0), NOW)).toBe('Today');
    expect(groupOf(at(1, 23), NOW)).toBe('Yesterday');
    expect(groupOf(at(2, 23), NOW)).toBe('Earlier');
    const s = sections([conv('old', at(9)), conv('t', at(0)), conv('y', at(1))], NOW);
    expect(s.map(x => [x.group, x.items.map(i => i.id)])).toEqual([['Today', ['t']], ['Yesterday', ['y']], ['Earlier', ['old']]]);
  });
  it('searches every typed word in the title or any message, ignoring case', () => {
    const c = toConversation('a', at(0), turns)!;
    expect(matches(c, 'BENCH stalled')).toBe(true);
    expect(matches(c, 'squat')).toBe(false);
    expect(sections([c], NOW, 'squat')).toEqual([]);
    expect(matches(c, '   ')).toBe(true);
  });
  it('snippets the last reply without marks and times rows', () => {
    const c = toConversation('a', at(0, 9), turns)!;
    expect(snippetOf(c)).toBe('Bench has stalled. rows too');
    expect(timeLabel(at(0, 9), NOW, 'en-US')).toBe('9:00 AM');
    expect(timeLabel(at(5), NOW, 'en-US')).toBe('Dec 23');
  });
});

describe('a meal draft card is kept with its turn (ADR 196)', () => {
  const meal = { lines: [{ id: 'milk', amount: 1 }], notSaved: [] as string[] };
  const withMeal = (m: unknown) => ({ v: 1, items: [{ id: 'a', at: 1, title: 'q', turns: [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', meal: m }] }] });
  it('keeps the event and whether it was discarded through a save and a read', () => {
    const c = toConversation('a', 1, [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', meal: { event: meal, gone: true } }])!;
    expect(c.turns[1]!.meal).toEqual({ event: meal, gone: true });
    expect(cleanStore(toStored([c], null), null).items[0]!.turns[1]!.meal).toEqual({ event: meal, gone: true });
  });
  it('drops a card whose event is not the exact shape, and the turn\'s text stays; a user turn never carries one', () => {
    const bad = cleanStore(withMeal({ event: { lines: [{ id: 'x', amount: 0 }], notSaved: [] } }), null).items[0]!.turns[1]!;
    expect(bad.meal).toBeUndefined();
    expect(bad.content).toBe('a');
    const user = cleanStore({ v: 1, items: [{ id: 'a', at: 1, title: 'q', turns: [{ role: 'user', content: 'q', meal: { event: meal } }, { role: 'assistant', content: 'a' }] }] }, null).items[0]!.turns[0]!;
    expect(user.meal).toBeUndefined();
  });
});

describe('a recipe draft card is kept with its turn (brief recipe-draft, ADR 205)', () => {
  const recipe = { name: 'Bowl', servings: 2, lines: ['1 cup rice'], steps: ['Cook.'], extra: 0 };
  const withRecipe = (r: unknown) => ({ v: 1, items: [{ id: 'a', at: 1, title: 'q', turns: [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', recipe: r }] }] });
  it('keeps the event, saved, discarded and tried through a save and a read, and a read card is always marked tried so History never spends a fill', () => {
    const c = toConversation('a', 1, [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', recipe: { event: recipe, saved: true, tried: true } }])!;
    expect(c.turns[1]!.recipe).toEqual({ event: recipe, saved: true, tried: true });
    expect(cleanStore(toStored([c], null), null).items[0]!.turns[1]!.recipe).toEqual({ event: recipe, saved: true, tried: true });
    expect(cleanStore(withRecipe({ event: recipe }), null).items[0]!.turns[1]!.recipe).toEqual({ event: recipe, tried: true });
    expect(restoreTurns(cleanStore(withRecipe({ event: recipe, gone: true }), null).items[0]!)[1]!.recipe).toEqual({ event: recipe, gone: true, tried: true });
  });
  it('keeps a second card with its own state and the amount typed on a card', () => {
    const r = { event: recipe, tried: true, usual: 10, also: { event: { ...recipe, name: 'Glaze' }, saved: true, tried: true } };
    const c = toConversation('a', 1, [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', recipe: r }])!;
    expect(cleanStore(toStored([c], null), null).items[0]!.turns[1]!.recipe).toEqual(r);
    expect(cleanStore(withRecipe({ event: recipe, usual: 500, also: { event: { name: '' } } }), null).items[0]!.turns[1]!.recipe).toEqual({ event: recipe, tried: true });
  });
  it('never stores the numbers of a card (the price is in memory only), and cleans a stored event again', () => {
    const c = toConversation('a', 1, [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', recipe: { event: recipe, tried: true, price: { s: 'done' } } } as never])!;
    expect(JSON.stringify(c)).not.toContain('price');
    expect(cleanStore(withRecipe({ event: { ...recipe, name: 'Bowl 500 kcal' } }), null).items[0]!.turns[1]!.recipe!.event.name).toBe('Bowl');
  });
  it('drops a card whose event is not the exact shape (the text stays), and a user turn never carries one', () => {
    const bad = cleanStore(withRecipe({ event: { name: 'x', servings: 0, lines: [] } }), null).items[0]!.turns[1]!;
    expect(bad.recipe).toBeUndefined();
    expect(bad.content).toBe('a');
    const user = cleanStore({ v: 1, items: [{ id: 'a', at: 1, title: 'q', turns: [{ role: 'user', content: 'q', recipe: { event: recipe } }, { role: 'assistant', content: 'a' }] }] }, null).items[0]!.turns[0]!;
    expect(user.recipe).toBeUndefined();
  });
});

describe('a price draft card', () => {
  it('is not kept in History (brief assistant-price-estimates)', () => {
    const prices = { event: { lines: [{ month: '2027-01', id: 'eggs', name: 'Eggs', cents: 300 }], others: 0, notes: [] } };
    const kept = toConversation('c1', 1, [{ role: 'user', content: 'fill the prices' }, { role: 'assistant', content: 'Check the card.', prices } as never])!;
    expect(kept.turns[1]).toEqual({ role: 'assistant', content: 'Check the card.' });
    expect(fitForSync(kept).turns[1]).toEqual({ role: 'assistant', content: 'Check the card.' });
  });
});
