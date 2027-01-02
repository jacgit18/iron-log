import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-710', feature: 'AI assistant', title: 'The privacy page (version 1.28) says what is sent when you ask what your groceries cost', persona: 'assistant-tester', brief: 'assistant-grocery-prices',
  steps: [
    'Open the address /privacy.html, read the line under the title and find the section "The assistant (optional)".',
  ],
  expected: [
    'Step 1: the line under the title reads "Last updated: 1 January 2027 \u00b7 Version 1.28". The section says that when you ask what your groceries cost, the server reads your Shopping list and up to 24 months of what you ticked bought, and sends each bought item\u2019s name, store, date and time, count and price (or that it has none), up to three earlier prices for it, the price now saved on the item when a purchase has none, the sums, and any sales tax or receipt credit recorded for the store; it never sends who you share with, who paid, or your notes; and a price the assistant guesses is a guess, not your data.',
  ],
};

export default scenario;
