import { describe, it, expect } from 'vitest';
import { occKey, readOccOpen, writeOccOpen } from './occFoldOpen.js';

const mem = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };

describe('Occasional fold memory', () => {
  it('is all closed when nothing is stored', () => expect(readOccOpen(mem())).toEqual({}));
  it('keys one fold per section and day', () => {
    const s = mem();
    writeOccOpen('dynamic', 1, true, s);
    expect(s.m.has('ironlog:occfold:dynamic:1')).toBe(true);
    expect(readOccOpen(s)).toEqual({ [occKey('dynamic', 1)]: true });
  });
  it('opening one section opens neither the other section nor another day', () => {
    const s = mem();
    writeOccOpen('static', 3, true, s);
    const open = readOccOpen(s);
    expect(open[occKey('static', 3)]).toBe(true);
    expect(open[occKey('dynamic', 3)]).toBeUndefined();
    expect(open[occKey('static', 4)]).toBeUndefined();
  });
  it('closing a section stores nothing for it', () => {
    const s = mem();
    writeOccOpen('dynamic', 2, true, s); writeOccOpen('dynamic', 2, false, s);
    expect(s.m.size).toBe(0);
  });
  it('does not read the old per-day key: folds start closed once', () => {
    const s = mem(); s.setItem('ironlog:occfold:2', '1');
    expect(readOccOpen(s)).toEqual({});
  });
  it('treats garbage as closed', () => {
    const s = mem(); s.setItem('ironlog:occfold:dynamic:0', 'true'); s.setItem('ironlog:occfold:static:3', '{bad'); s.setItem('ironlog:occfold:static:4', '1');
    expect(readOccOpen(s)).toEqual({ [occKey('static', 4)]: true });
  });
  it('ignores a day outside the week or an unknown phase', () => {
    const s = mem();
    writeOccOpen('dynamic', -1, true, s); writeOccOpen('dynamic', 7, true, s); writeOccOpen('static', 1.5, true, s); writeOccOpen('both' as never, 1, true, s);
    expect(s.m.size).toBe(0);
  });
  it('never throws when storage is blocked', () => {
    expect(readOccOpen(broken)).toEqual({});
    expect(() => writeOccOpen('static', 1, true, broken)).not.toThrow();
  });
});
