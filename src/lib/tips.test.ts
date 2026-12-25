import { describe, expect, it } from 'vitest';
import { activeTag, atTipCap, cleanTag, filterTips, groupTips, showTagFilter, tagLabel, tagsPresent, tipExercise, tipPreview, tipTitle, TIP_MAX, TIP_TAG_OPTIONS, TIP_TITLE_MAX } from './tips.js';
import type { Tip } from '../types.ts';

const tips: Tip[] = [
  { id: 'a', t: 'Rest between sets', body: 'About 1 minute.', tag: 'strength', pin: true },
  { id: 'b', t: 'Breathing', body: 'Exhale on the lift.', tag: 'gen' },
  { id: 'c', t: 'Bands', body: 'Clip several bands together for REST of the day', tag: 'exp', pin: true },
  { id: 'd', t: 'Fist', body: 'Steadies you.' },
];

describe('tips', () => {
  it('puts Pinned first, each group in stored order', () => {
    const g = groupTips(tips);
    expect(g.pinned.map(t => t.id)).toEqual(['a', 'c']);
    expect(g.rest.map(t => t.id)).toEqual(['b', 'd']);
  });
  it('search matches the title and the text, ignoring case and spacing', () => {
    expect(filterTips(tips, 'rest', '').map(t => t.id)).toEqual(['a', 'c']);
    expect(filterTips(tips, '  exhale  ON', '').map(t => t.id)).toEqual(['b']);
    expect(filterTips(tips, 'kettlebell', '')).toEqual([]);
    expect(filterTips(tips, '', '').length).toBe(4);
  });
  it('the tag filter combines with search', () => {
    expect(filterTips(tips, '', 'gen').map(t => t.id)).toEqual(['b']);
    expect(filterTips(tips, 'rest', 'exp').map(t => t.id)).toEqual(['c']);
    expect(filterTips(tips, 'breath', 'exp')).toEqual([]);
  });
  it('the Tag filter shows above six tips only, and offers the tags in use', () => {
    expect(showTagFilter(6)).toBe(false); expect(showTagFilter(7)).toBe(true);
    expect(tagsPresent(tips).map(o => o.value)).toEqual(['gen', 'strength', 'exp']);
  });
  it('a tag choice applies only while the Tag filter shows and some tip has the tag', () => {
    const many: Tip[] = Array.from({ length: 7 }, (_, i) => ({ id: 'i' + i, t: 't' + i, body: 'b', ...(i === 0 ? { tag: 'hyp' } : {}) }));
    expect(activeTag(many, 'hyp')).toBe('hyp');
    expect(activeTag(many, 'gen')).toBe(''); // no tip has it
    expect(activeTag(many.slice(0, 6), 'hyp')).toBe(''); // filter hidden at six tips
    expect(activeTag(many, '')).toBe('');
  });
  it('tags are General and the phases', () => {
    expect(TIP_TAG_OPTIONS[0]).toEqual({ value: 'gen', label: 'General' });
    expect(tagLabel('mob')).toBe('Mobility'); expect(tagLabel('zzz')).toBe(''); expect(tagLabel(undefined)).toBe('');
    expect(cleanTag('hyp')).toBe('hyp'); expect(cleanTag('zzz')).toBe('');
  });
  it('trims and caps the title, collapses the preview, caps the list', () => {
    expect(tipTitle('  ' + 'x'.repeat(200))).toHaveLength(TIP_TITLE_MAX);
    expect(tipPreview('a\n\n  b   c')).toBe('a b c');
    expect(atTipCap(Array.from({ length: TIP_MAX }, (_, i) => ({ id: String(i), t: 't', body: 'b' })))).toBe(true);
  });
  it('a tip whose exercise left the library keeps its text and drops the link', () => {
    const t: Tip = { id: 'x', t: 'T', body: 'B', ex: 'pull' };
    expect(tipExercise({ ex: { pull: { n: 'Pull-up' } } } as never, t)).toBe('pull');
    expect(tipExercise({ ex: {} } as never, t)).toBe('');
  });
});
