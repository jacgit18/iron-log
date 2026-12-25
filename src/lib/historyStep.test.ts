import { describe, expect, it } from 'vitest';
import { showStepColumn, stepNameOf } from './historyStep.js';

describe('stepNameOf', () => {
  it('reads the stored name, trimmed', () => {
    expect(stepNameOf({ stepName: 'Negative pull-up' })).toBe('Negative pull-up');
    expect(stepNameOf({ stepName: '  Pull-up ' })).toBe('Pull-up');
  });
  it('is empty for no name, a blank name or a non-string', () => {
    expect(stepNameOf({})).toBe('');
    expect(stepNameOf({ stepName: '   ' })).toBe('');
    expect(stepNameOf({ stepName: 5 as unknown as string })).toBe('');
  });
  it('keeps markup as plain text', () => {
    expect(stepNameOf({ stepName: '<b>x</b>' })).toBe('<b>x</b>');
  });
});

describe('showStepColumn', () => {
  it('is off for an exercise whose entries have no step', () => {
    expect(showStepColumn([])).toBe(false);
    expect(showStepColumn([{}, { stepName: '' }, { stepName: ' ' }])).toBe(false);
  });
  it('is on when any entry has one, including a mixed exercise', () => {
    expect(showStepColumn([{}, { stepName: 'Pull-up' }])).toBe(true);
  });
});
