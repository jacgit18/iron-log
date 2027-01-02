import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-639', feature: 'AI assistant', title: 'The privacy page (version 1.28) says the assistant is sent day totals and targets, never the names of what you ate', persona: 'assistant-tester', brief: 'assistant-nutrition-read', edge: true,
  steps: [
    'Open the Privacy Policy (the link in Settings under Usage, or the address /privacy.html), read the line under the title and find the section "The assistant (optional)".',
  ],
  expected: [
    'Step 1: the line under the title reads "Last updated: 1 January 2027 \u00b7 Version 1.28". The section says the app does not send your saved notes, "the names of what you ate" (and that the meal plan is sent only when you ask about it), and that when you ask about your own nutrition the server works out your totals itself and sends only the results: for a day or a week the calories, protein, carbs and fat you ate, the calories and protein you planned but have not eaten, your daily targets and what is left, and which saved foods would fit what is left (names, units and usual amounts only). It says it never sends the names of what you ate, or your vitamins and minerals, and does not send your body weight as such, but that when you have not typed a target the daily targets it sends are worked out from your goal weight and latest weight, so they can reveal those numbers; and that the assistant cannot log anything or add anything to Shopping, and cannot change your plan by itself.',
  ],
};

export default scenario;
