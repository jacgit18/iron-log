import { describe, expect, it } from 'vitest';
import { ideaTabLabel, readIdeaKind, stretchIdeaChips, stretchIdeaDays, stretchIdeaStatus } from './ideaKinds.js';

describe('ideaKinds', () => {
  it('reads the remembered tab, Exercises for anything else', () => {
    expect(readIdeaKind('stretches')).toBe('stretches');
    expect(readIdeaKind('exercises')).toBe('exercises');
    expect(readIdeaKind(null)).toBe('exercises');
    expect(readIdeaKind(7)).toBe('exercises');
  });
  it('labels the switch with the count', () => {
    expect(ideaTabLabel('exercises', 3)).toBe('Exercises · 3');
    expect(ideaTabLabel('stretches', 0)).toBe('Stretches · 0');
  });
  it('lists the days a stretch idea is on, once each, ascending', () => {
    const extra = [{ n: 'Cat', day: 6 }, { n: 'Cow', day: 1 }, { n: 'Cat', day: 4 }, { n: 'Cat', day: 4 }];
    expect(stretchIdeaDays(extra, 'Cat')).toEqual([4, 6]);
    expect(stretchIdeaDays(extra, 'Nope')).toEqual([]);
  });
  it('words the status line', () => {
    expect(stretchIdeaStatus([])).toBe('Not on a day yet');
    expect(stretchIdeaStatus([4, 6])).toBe('On Thu, Sat this week');
  });
  it('makes the chip text', () => {
    expect(stretchIdeaChips({})).toEqual([]);
    expect(stretchIdeaChips({ group: 'Hips' })).toEqual(['Hips']);
    expect(stretchIdeaChips({ group: 'Hips', fromLibrary: true })).toEqual(['Hips · moved from Library only']);
    expect(stretchIdeaChips({ fromLibrary: true })).toEqual(['moved from Library only']);
  });
});
