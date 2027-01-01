import { describe, expect, it } from 'vitest';
import { consentGiven, consentRecord } from './assistantConsent.js';

describe('assistant consent', () => {
  it('is not given until a record of this version is stored', () => {
    for (const bad of [null, undefined, true, 'yes', {}, { v: 0 }]) expect(consentGiven(bad, 'u1')).toBe(false);
    expect(consentGiven(consentRecord('u1'), 'u1')).toBe(true);
  });
  it('does not carry over to another account', () => {
    expect(consentGiven(consentRecord('u1'), 'u2')).toBe(false);
  });
});
