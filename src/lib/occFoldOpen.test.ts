import { describe, it, expect } from 'vitest';
import { readOccOpen, writeOccOpen } from './occFoldOpen.js';

const mem = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };

describe('Occasional fold memory', () => {
  it('is all closed when nothing is stored', () => expect(readOccOpen(mem())).toEqual({}));
  it('round-trips one day without opening the others', () => {
    const s = mem();
    writeOccOpen(1, true, s);
    expect(readOccOpen(s)).toEqual({ 1: true });
  });
  it('closing a day stores nothing for it', () => {
    const s = mem();
    writeOccOpen(2, true, s); writeOccOpen(2, false, s);
    expect(s.m.size).toBe(0);
  });
  it('treats garbage as closed', () => {
    const s = mem(); s.setItem('ironlog:occfold:0', 'true'); s.setItem('ironlog:occfold:3', '{bad'); s.setItem('ironlog:occfold:4', '1');
    expect(readOccOpen(s)).toEqual({ 4: true });
  });
  it('ignores a day outside the week', () => {
    const s = mem();
    writeOccOpen(-1, true, s); writeOccOpen(7, true, s); writeOccOpen(1.5, true, s);
    expect(s.m.size).toBe(0);
  });
  it('never throws when storage is blocked', () => {
    expect(readOccOpen(broken)).toEqual({});
    expect(() => writeOccOpen(1, true, broken)).not.toThrow();
  });
});
