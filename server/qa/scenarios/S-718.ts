import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-718', feature: 'AI assistant', title: 'A recipe card reopened from History keeps the typed usual amount and asks for numbers only on a tap', persona: 'new-user', brief: 'assistant-recipe-gaps', edge: true,
  steps: [
    'Ask the assistant for a recipe for 2 lb of bone-in chicken wings, counted by the wing, and wait for the numbers. If the card does not say "Makes N wings", ask again and say to count it in wings.',
    'On the card, type 6 in Usual amount (wings). Do not save.',
    'Reload the page, open the assistant, press History and open that conversation.',
    'Tap Work out the numbers on the card.',
  ],
  expected: [
    'Step 3: the card is back with Usual amount (wings) at 6, the line "The numbers are not worked out yet." and a Work out the numbers button; no numbers appear by themselves.',
    'Step 4: the numbers come back and Usual amount (wings) is still 6.',
  ],
};

export default scenario;
