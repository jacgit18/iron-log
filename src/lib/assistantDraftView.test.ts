import { describe, expect, it } from 'vitest';
import { checkingText, draftMessage, equipmentChoices, MESSAGES, toolWords } from './assistantView.js';
import { cardDays, namesOf } from './draftProgram.js';
import { DEFAULT_CFG } from './logic.js';
import type { ProgramDraft } from '../shared/programDraft.js';
import type { Cfg } from '../types.ts';

// The words and small rules of the draft form and card (brief ai-assistant-phase-2).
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
      { id: 'squat', name: 'Back squat', rx: '3 × 8', lastLb: 135, suggestedLb: 185 },
      { id: 'plank', name: 'Plank', rx: '2 × 30 s', lastLb: null, suggestedLb: null },
    ]);
    expect(namesOf(draft, cfg)).toEqual({ squat: 'Back squat', plank: 'Plank' });
  });
});
