import { describe, expect, it } from 'vitest';
import { blocksOf, checkingText, countShown, fieldHeight, inlineOf, readChips, resetText, toolWords } from './assistantView.js';

describe('blocksOf', () => {
  it('draws paragraphs, lists and bold, and nothing else', () => {
    expect(blocksOf('Two lifts **stalled**:\n- Leg extension\n- Bench\n\nKeep going.')).toEqual([
      { kind: 'p', lines: [[{ text: 'Two lifts ', bold: false }, { text: 'stalled', bold: true }, { text: ':', bold: false }]] },
      { kind: 'ul', items: [[{ text: 'Leg extension', bold: false }], [{ text: 'Bench', bold: false }]] },
      { kind: 'p', lines: [[{ text: 'Keep going.', bold: false }]] },
    ]);
  });
  it('keeps consecutive lines in one paragraph and drops empty ones', () => {
    expect(blocksOf('a\nb\n\n\n')).toEqual([{ kind: 'p', lines: [[{ text: 'a', bold: false }], [{ text: 'b', bold: false }]] }]);
    expect(blocksOf('')).toEqual([]);
  });
  it('shows html and links as plain text (it is drawn as text, never as markup)', () => {
    expect(blocksOf('<b>x</b> [a](http://e)')[0]).toEqual({ kind: 'p', lines: [[{ text: '<b>x</b> [a](http://e)', bold: false }]] });
  });
  it('leaves an unclosed bold alone', () => {
    expect(inlineOf('a **b')).toEqual([{ text: 'a **b', bold: false }]);
  });
});

describe('words', () => {
  it('names the tool being read, and falls back', () => {
    expect(checkingText([])).toBe('Checking your program…');
    expect(checkingText(['get_program', 'get_stalled_exercises'])).toBe('Reading which lifts have stalled…');
    expect(toolWords('invented')).toBe('your data');
    expect(toolWords('search_exercise_catalog')).toBe('the exercise catalog'); // it reads the public list, never "your data"
    expect(checkingText(['search_exercise_catalog'])).toBe('Reading the exercise catalog…');
    expect(readChips(['get_program', 'get_program', 'list_exercises'])).toEqual(['your program', 'your exercises']);
  });
  it('says when the allowance comes back', () => {
    expect(resetText(null)).toBe('later today');
    expect(resetText(600)).toBe('in about 10 minutes');
    expect(resetText(5 * 3600)).toBe('in about 5 hours');
  });
});

describe('Back from the Assistant', () => {
  it('goes to the screen the assistant button was pressed on (Program, Progress, Daily, Plans), else the Board', async () => {
    const { backTarget } = await import('./assistantView.js');
    expect(backTarget('program')).toBe('program');
    expect(backTarget('progress')).toBe('progress');
    expect(backTarget('daily')).toBe('daily');
    expect(backTarget('plans')).toBe('plans');
    for (const odd of [null, '', 'settings', 'assistant', 'progress/trends']) expect(backTarget(odd)).toBe('board');
  });
});

describe('the question box', () => {
  it('shows the characters-left count only under 50', () => {
    expect(countShown(50)).toBe(false);
    expect(countShown(49)).toBe(true);
    expect(countShown(0)).toBe(true);
  });
  it('grows with the text up to four rows, never under one', () => {
    expect(fieldHeight(10, 22, 24)).toBe(46); // empty: one row
    expect(fieldHeight(68, 22, 24)).toBe(68); // two rows
    expect(fieldHeight(400, 22, 24)).toBe(112); // capped at four rows plus padding
    expect(fieldHeight(400, 22.4, 24, 2)).toBe(69);
  });
});
