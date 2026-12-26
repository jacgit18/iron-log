import { describe, it, expect } from 'vitest';
import { showThisWeek, stretchTabs } from './stretchTabs.js';

describe('Stretches day tabs', () => {
  it('are the seven weekdays, Sunday first, with no count', () => {
    const t = stretchTabs(null);
    expect(t.map(x => x.id)).toEqual(['0', '1', '2', '3', '4', '5', '6']);
    expect(t.map(x => x.head)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(t.every(x => x.sub === '' && !x.done)).toBe(true);
  });
  it('mark today only, and say so in the name', () => {
    const t = stretchTabs(3);
    expect(t.filter(x => x.today).map(x => x.id)).toEqual(['3']);
    expect(t[3]!.label).toBe('Wed: Wednesday, today');
    expect(t[2]!.label).toBe('Tue: Tuesday');
  });
  it('mark nothing in another week', () => expect(stretchTabs(null).some(x => x.today)).toBe(false));
  it('names start with the visible text', () => stretchTabs(0).forEach(x => expect(x.label.startsWith(x.head)).toBe(true)));
  it('shows This week only when another week is open', () => { expect(showThisWeek(true)).toBe(false); expect(showThisWeek(false)).toBe(true); });
});
