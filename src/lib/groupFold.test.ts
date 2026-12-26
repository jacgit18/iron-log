import { describe, it, expect } from 'vitest';
import { foldAllAction, groupCount, groupDomId, groupKey, readGroupClosed, writeGroupClosed } from './groupFold.js';

const mem = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };

describe('group fold memory', () => {
  it('is open when nothing is stored', () => expect(readGroupClosed('dynamic', 'primary', 'Warm-up', mem())).toBe(false));
  it('remembers a closed group under one key per section and name', () => {
    const s = mem(); writeGroupClosed('static', 'primary', 'Hips', true, s);
    expect([...s.m.keys()]).toEqual(['ironlog:grpfold:static:primary:Hips']);
    expect(readGroupClosed('static', 'primary', 'Hips', s)).toBe(true);
    expect(readGroupClosed('dynamic', 'primary', 'Hips', s)).toBe(false); // the same name in the other section is its own group
    expect(readGroupClosed('static', 'primary', 'Back', s)).toBe(false);
  });
  it('opening a group stores nothing', () => {
    const s = mem(); writeGroupClosed('static', 'primary', 'Hips', true, s); writeGroupClosed('static', 'primary', 'Hips', false, s);
    expect(s.m.size).toBe(0);
  });
  it('treats any stored value but 1 as open', () => {
    const s = mem(); s.setItem('ironlog:grpfold:static:primary:Hips', 'true'); s.setItem('ironlog:grpfold:static:primary:Back', '');
    expect(readGroupClosed('static', 'primary', 'Hips', s)).toBe(false);
    expect(readGroupClosed('static', 'primary', 'Back', s)).toBe(false);
  });
  it('keeps a name with odd characters whole', () => {
    const s = mem();
    for (const g of ['Hips: deep', 'a/b', 'Ünï 🧘', 'ironlog:grpfold:x', ' spaced ']) { writeGroupClosed('dynamic', 'primary', g, true, s); expect(readGroupClosed('dynamic', 'primary', g, s)).toBe(true); }
    expect(s.m.size).toBe(5);
    expect(groupKey('dynamic', 'primary', 'a/b')).toBe('dynamic:primary:a%2Fb');
  });
  it('never throws when storage is blocked and reads open', () => {
    expect(readGroupClosed('static', 'primary', 'Hips', broken)).toBe(false);
    expect(() => writeGroupClosed('static', 'primary', 'Hips', true, broken)).not.toThrow();
  });
  it('ignores an empty name or an unknown section', () => {
    const s = mem(); writeGroupClosed('static', 'primary', '', true, s); writeGroupClosed('nope' as never, 'primary', 'Hips', true, s);
    expect(s.m.size).toBe(0);
    expect(readGroupClosed('static', 'primary', '', s)).toBe(false);
  });
});

describe('group tiers and broken names', () => {
  it('keeps Every day and Occasional apart for the same name', () => {
    const s = mem(); writeGroupClosed('static', 'primary', 'Squatting', true, s);
    expect(readGroupClosed('static', 'secondary', 'Squatting', s)).toBe(false);
    expect(readGroupClosed('static', 'primary', 'Squatting', s)).toBe(true);
  });
  it('never throws on a lone surrogate, and gives it a key', () => {
    expect(() => groupKey('static', 'primary', 'Hips\uD800')).not.toThrow();
    expect(() => groupKey('static', 'primary', '\uDC00x')).not.toThrow();
    const s = mem(); writeGroupClosed('static', 'primary', 'Hips\uD800', true, s);
    expect(readGroupClosed('static', 'primary', 'Hips\uD800', s)).toBe(true);
  });
});

describe('group element ids', () => {
  it('leave a plain name alone and hold no space or odd character', () => {
    expect(groupDomId('Warm-up')).toBe('Warm-up');
    expect(groupDomId('On stomach')).toBe('On_20stomach');
    expect(groupDomId('a/b "c"')).not.toMatch(/[\s/"]/);
  });
  it('keep two different names apart', () => expect(groupDomId('A b')).not.toBe(groupDomId('A_b')));
});

describe('group header count', () => {
  it('says stretch for one and stretches for the rest', () => {
    expect(groupCount(1)).toEqual({ count: '1', word: ' stretch' });
    expect(groupCount(3)).toEqual({ count: '3', word: ' stretches' });
  });
});

describe('Collapse all / Expand all', () => {
  it('is nothing without groups', () => expect(foldAllAction([], () => false)).toBeNull());
  it('collapses while any group is open', () => expect(foldAllAction(['a', 'b'], k => k === 'a')).toEqual({ label: 'Collapse all', close: true }));
  it('expands when every group is shut', () => expect(foldAllAction(['a', 'b'], () => true)).toEqual({ label: 'Expand all', close: false }));
});
