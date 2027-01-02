import { describe, expect, it } from 'vitest';
import { askExtra, chatFocus, checkingText, countsAsDraft, DRAFT_FORM, dropRevising, draftMessage, equipmentChoices, MESSAGES, revisingAfter, toolWords } from './assistantView.js';
import { cardDays, namesOf } from './draftProgram.js';
import { DEFAULT_CFG } from './logic.js';
import type { DraftEvent } from './assistantClient.js';
import type { ProgramDraft } from '../shared/programDraft.js';
import type { Cfg } from '../types.ts';

// The words and small rules of the draft form and card (brief ai-assistant-phase-2).
describe('draftMessage from Program A or B', () => {
  it('asks for a changed copy, names the program and what should change, and ignores days, minutes and equipment', () => {
    const m = draftMessage({ goal: 'swap barbell bench for dumbbell press', days: 4, minutes: 55, equipment: ['barbell'], equipmentNames: ['Barbell'], avoid: '', base: 'A' });
    expect(m).toBe('Change my Program A: draft a changed copy of it, starting from Program A. What should change: swap barbell bench for dumbbell press.');
    expect(draftMessage({ goal: 'x', days: 4, minutes: 55, equipment: [], equipmentNames: [], avoid: 'overhead', base: 'B' })).toContain('Things to avoid: overhead.');
  });
});

describe('draftMessage', () => {
  const f = { goal: ' build muscle ', days: 4, minutes: 55, equipment: ['barbell', 'dumbbell'], equipmentNames: ['Barbell', 'Dumbbell'], avoid: ' overhead pressing ' };
  it('writes the form as one ordinary chat message', () => {
    expect(draftMessage(f)).toBe('Draft me a 4-day workout program. Goal: build muscle. About 55 minutes a session. Equipment I have (ids): barbell, dumbbell (Barbell, Dumbbell). Things to avoid: overhead pressing.');
  });
  it('leaves out equipment and the note when empty, defaults the goal, and never passes the question limit', () => {
    expect(draftMessage({ ...f, goal: '', equipment: [], equipmentNames: [], avoid: '' })).toBe('Draft me a 4-day workout program. Goal: general fitness. About 55 minutes a session.');
    expect(draftMessage({ ...f, avoid: 'x'.repeat(5000) }, 1000)).toHaveLength(1000);
  });
});

describe('equipmentChoices', () => {
  it('lists each equipment the library uses once, by name, counting no equipment as other', () => {
    const cfg = { ex: { a: { eq: 'barbell' }, b: { eq: 'barbell' }, c: { eq: 'dumbbell' }, d: {} } };
    const names: Record<string, string> = { barbell: 'Barbell', dumbbell: 'Dumbbell', other: 'Other' };
    expect(equipmentChoices(cfg, id => names[id] ?? '')).toEqual([{ id: 'barbell', name: 'Barbell' }, { id: 'dumbbell', name: 'Dumbbell' }, { id: 'other', name: 'Other' }]);
  });
});

describe('words', () => {
  it('says drafting while the draft tool runs, and names the tool', () => {
    expect(checkingText(['get_program', 'draft_program'])).toBe(MESSAGES.drafting);
    expect(toolWords('draft_program')).toBe('a draft program');
  });
});

describe('the card\'s rows', () => {
  const cfg = { ...structuredClone(DEFAULT_CFG), ex: { squat: { n: 'Back squat' }, plank: { n: 'Plank' } } } as Cfg;
  const draft: ProgramDraft = { title: 'T', days: [{ title: 'Lower', items: [{ ex: 'squat', sets: 3, reps: 8, phase: 'strength', suggestedLb: 185 }, { ex: 'plank', sets: 2, seconds: 30, phase: 'iso' }] }] };
  it('shows the prescription, the logged weight and the model\'s guess separately', () => {
    const [day] = cardDays(draft, cfg, { squat: [{ d: '2026-12-01', w: 135, r: 8, s: 3 }] });
    expect(day!.rows).toEqual([
      { id: 'squat', name: 'Back squat', rx: '3 × 8', lastLb: 135, suggestedLb: 185, source: 'library', finalId: 'squat', detail: '' },
      { id: 'plank', name: 'Plank', rx: '2 × 30 s', lastLb: null, suggestedLb: null, source: 'library', finalId: 'plank', detail: '' },
    ]);
    expect(namesOf(draft, cfg)).toEqual({ squat: 'Back squat', plank: 'Plank' });
  });
});

describe('askExtra (what goes with a question)', () => {
  const event = { draft: { title: 't', days: [] }, left: {}, note: '', request: { goal: 'g', daysPerWeek: 4, minutes: 50, equipment: ['barbell'], avoid: 'knees' } } as unknown as DraftEvent;
  it('sends only the count when no card is being changed (the form, the buttons, a plain question)', () => {
    expect(askExtra(undefined, 2)).toEqual({ draftsMade: 2 });
  });
  it('sends the card, its request and revise: true when the person tapped Change on it', () => {
    expect(askExtra(event, 1)).toEqual({ draft: event.draft, revise: true, draftRequest: event.request, draftsMade: 1 });
  });
});

describe('the avoid note survives many equipment types', () => {
  const f = { goal: 'build muscle', days: 4, minutes: 60, equipment: Array.from({ length: 60 }, (_, i) => `equipment-type-${i}`), equipmentNames: Array.from({ length: 60 }, (_, i) => `Equipment type number ${i}`), avoid: 'x'.repeat(199) + '.' };
  it('keeps the whole avoid note and stays within 1000 characters, giving way on the equipment', () => {
    const m = draftMessage(f);
    expect(m.length).toBeLessThanOrEqual(1000);
    expect(m).toContain(`Things to avoid: ${f.avoid}.`);
    expect(m).toContain('Equipment I have (ids): equipment-type-0');
  });
  it('drops the names before the ids', () => {
    const m = draftMessage({ ...f, equipment: ['barbell', 'dumbbell', 'cable'], equipmentNames: Array(3).fill('n'.repeat(300)) });
    expect(m).toContain('Equipment I have (ids): barbell, dumbbell, cable.');
    expect(m).toContain('Things to avoid:');
  });
});

describe('revisingAfter and countsAsDraft', () => {
  it('keeps the Change tap when a send fails, so a second send is the same revision', () => {
    expect(revisingAfter(2, { ok: false, aborted: false })).toBe(2);
  });
  it('ends it when the send worked', () => {
    expect(revisingAfter(2, { ok: true, aborted: false })).toBeNull();
    expect(revisingAfter(null, { ok: false, aborted: false })).toBeNull();
  });
  it('a request that was cut off never clears a Change tapped since', () => {
    expect(revisingAfter(2, { ok: false, aborted: true })).toBe(2);
    expect(revisingAfter(2, { ok: true, aborted: true })).toBe(2);
  });
  it('counts a draft only when it arrived and the request was not cut off', () => {
    expect(countsAsDraft({ ok: true, hasDraft: true, aborted: false })).toBe(true);
    expect(countsAsDraft({ ok: true, hasDraft: true, aborted: true })).toBe(false);
    expect(countsAsDraft({ ok: true, hasDraft: false, aborted: false })).toBe(false);
    expect(countsAsDraft({ ok: false, hasDraft: false, aborted: false })).toBe(false);
  });
});

describe('dropRevising and chatFocus', () => {
  it('ends the Change tap of a card that was saved or discarded, and only that card\'s', () => {
    expect(dropRevising(1, 1)).toBeNull();
    expect(dropRevising(1, 3)).toBe(1);
    expect(dropRevising(null, 1)).toBeNull();
  });
  it('sends focus to the heading when the chat box is disabled, else to the box', () => {
    expect(chatFocus(true)).toBe('box');
    expect(chatFocus(false)).toBe('heading');
  });
});

it('the draft form lists what is sent and says the chat is kept', () => {
  for (const part of ['this conversation so far', 'names, equipment and muscles', 'anything saved under My kitchen', 'Program A or B', 'kept in History']) expect(DRAFT_FORM.sent).toContain(part);
  expect(DRAFT_FORM.sent).not.toContain('Nothing is stored');
});
