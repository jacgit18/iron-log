import { describe, expect, it } from 'vitest';
import { systemPrompt } from './assistant.ts';
import { COOKING_PROMPT } from './assistantCooking.ts';

describe('cooking rules (brief assistant-cooking-help)', () => {
  const p = systemPrompt('2027-01-01');

  it('are in the system prompt once, as one block the eval can take out', () => {
    expect(p.split(COOKING_PROMPT)).toHaveLength(2);
    expect(p.replace(` ${COOKING_PROMPT}`, '')).not.toContain('Safe minimum internal temperatures');
  });

  it('state the safe temperatures', () => {
    for (const s of ['ground beef, pork, veal and lamb 160°F', 'ground poultry included, 165°F', '145°F with a 3 minute rest', 'fish 145°F', 'egg dishes 160°F', 'reheated leftovers 165°F']) expect(COOKING_PROMPT).toContain(s);
  });

  it('keep the nutrition estimate away from the person’s own figures and the medical rule in force', () => {
    expect(COOKING_PROMPT).toContain('This never applies to their log, plan, saved foods');
    expect(COOKING_PROMPT).toContain('medical and very low calorie topics still apply');
  });

  it('limit a lower doneness to whole cuts and eggs', () => {
    expect(COOKING_PROMPT).toContain('Only for a whole steak or chop, or for eggs');
    expect(COOKING_PROMPT).toContain('Never give a lower doneness for poultry or ground meat');
  });

  it('do not force an oven or air fryer on food that needs a pot', () => {
    expect(COOKING_PROMPT).toContain('use the usual method for that food');
  });

  it('use only the modes the person named and stay with their appliance', () => {
    expect(COOKING_PROMPT).toContain('only the modes they say it has');
    expect(COOKING_PROMPT).toContain('do not move them to a skillet or stovetop');
  });
});
