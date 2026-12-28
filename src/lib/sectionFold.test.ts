import { describe, expect, it } from 'vitest';
import { readSectionChoices, sectionDefault, sectionOpen, writeSectionChoice } from './sectionFold.js';

const mem = (init: Record<string, string> = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('sectionDefault', () => {
  it('opens Pre-workout only when it has stretches, never Post-workout', () => {
    expect(sectionDefault('dynamic', 3)).toBe(true);
    expect(sectionDefault('dynamic', 0)).toBe(false);
    expect(sectionDefault('static', 5)).toBe(false);
  });
});

describe('sectionOpen', () => {
  it('uses the default with no choice', () => {
    expect(sectionOpen(undefined, 'dynamic', 2)).toBe(true);
    expect(sectionOpen(undefined, 'static', 2)).toBe(false);
  });
  it('lets an explicit choice win in both directions', () => {
    expect(sectionOpen('shut', 'dynamic', 2)).toBe(false);
    expect(sectionOpen('open', 'static', 2)).toBe(true);
  });
  it('is never open when empty', () => {
    expect(sectionOpen('open', 'dynamic', 0)).toBe(false);
    expect(sectionOpen(undefined, 'dynamic', 0)).toBe(false);
  });
});

describe('sectionOpen with a cardio row (brief cardio-logging)', () => {
  it('is open whatever the stored choice says, even with no stretches in it', () => {
    expect(sectionOpen('shut', 'dynamic', 2, true)).toBe(true);
    expect(sectionOpen('shut', 'static', 0, true)).toBe(true);
    expect(sectionOpen(undefined, 'static', 3, true)).toBe(true);
  });
  it('is unchanged without cardio', () => {
    expect(sectionOpen('shut', 'dynamic', 2, false)).toBe(false);
    expect(sectionOpen('shut', 'dynamic', 2)).toBe(false);
  });
});

describe('storage', () => {
  it('round-trips a choice per phase', () => {
    const s = mem();
    writeSectionChoice('static', 'open', s);
    writeSectionChoice('dynamic', 'shut', s);
    expect(s.m.get('ironlog:secfold:static')).toBe('open');
    expect(readSectionChoices(s)).toEqual({ static: 'open', dynamic: 'shut' });
  });
  it('ignores bad values and unknown phases', () => {
    const s = mem({ 'ironlog:secfold:dynamic': '1', 'ironlog:secfold:static': 'OPEN' });
    expect(readSectionChoices(s)).toEqual({});
    writeSectionChoice('x' as never, 'open', s);
    writeSectionChoice('static', 'maybe' as never, s);
    expect(s.m.size).toBe(2);
  });
  it('never throws when storage is blocked', () => {
    const bad = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(readSectionChoices(bad)).toEqual({});
    expect(() => writeSectionChoice('static', 'open', bad)).not.toThrow();
  });
});
