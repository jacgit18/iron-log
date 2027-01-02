import { describe, expect, it } from 'vitest';
import { BOARD_PROMPT, systemPrompt } from './assistant.ts';

describe('the Nutrition board rules in the system prompt', () => {
  it('is part of the prompt', () => {
    expect(systemPrompt('2027-01-01')).toContain(BOARD_PROMPT);
  });
  it('names the two states, how to set Keep handy, and what reaches Shopping', () => {
    for (const w of ['planned or available', 'tap Ate (today only) or Plan', 'Plan the food on a day after today', 'open that card, tap Repeat…, choose Keep handy, then save with the Keep handy button', 'open the card again and tap Remove', 'does not mean the Available section is empty', 'eaten food stays on its meal', 'not drinks or saved meals', 'Add missing to Shopping', 'leaves out Keep handy foods', 'get_week_plan does not list Keep handy foods', 'say you do not know']) expect(BOARD_PROMPT, w).toContain(w);
  });
});
