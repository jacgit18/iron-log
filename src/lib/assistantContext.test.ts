import { describe, expect, it } from 'vitest';
import { assistantContext } from './assistantContext.js';
import { SUGGESTIONS } from './assistantView.js';

describe('assistantContext', () => {
  it('names the screen it was asked from', () => {
    expect(assistantContext('progress').line).toBe('Asking from Progress');
    expect(assistantContext('program').line).toBe('Asking from Program');
    expect(assistantContext('board').line).toBe('Asking from the Board');
  });
  it('gives each screen its own suggestions', () => {
    const sets = ['board', 'daily', 'progress', 'program', 'plans'].map(t => assistantContext(t).suggestions.join('|'));
    expect(new Set(sets).size).toBe(sets.length);
    expect(assistantContext('progress').suggestions).not.toEqual(assistantContext('program').suggestions);
  });
  it('offers the nutrition question from Daily, where the Nutrition board lives (ADR 198)', () => {
    expect(assistantContext('daily').suggestions).toContain('What is left for me to eat today?');
    expect(assistantContext('board').suggestions).not.toContain('What is left for me to eat today?');
    expect(assistantContext('daily').suggestions).toContain('What am I cooking this week?');
    expect(assistantContext('board').suggestions).not.toContain('What am I cooking this week?');
  });
  it('keeps every suggestion a sendable question', () => {
    for (const t of ['board', 'daily', 'progress', 'program', 'plans', 'x']) for (const s of assistantContext(t).suggestions) { expect(s.trim()).toBe(s); expect(s.length).toBeGreaterThan(5); expect(s.length).toBeLessThanOrEqual(200); }
  });
  it('falls back to the general line for an unknown or missing screen', () => {
    expect(assistantContext(null).line).toBe('Ask about your training, food or exercises.');
    for (const t of ['settings', 'nope', '', null, undefined]) { const c = assistantContext(t); expect(c.screen).toBe('general'); expect(c.suggestions).toBe(SUGGESTIONS); }
  });
});
