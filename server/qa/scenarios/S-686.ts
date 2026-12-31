import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-686', feature: 'AI assistant', title: 'The assistant drafts a week of lunches and dinners; nothing changes until Add to plan', persona: 'assistant-tester', brief: 'assistant-week-draft',
  steps: [
    'Open Nutrition and note which days of the next week already have lunch or dinner planned.',
    'Open the assistant and send: Plan my lunches and dinners for the week.',
    'Read the Week draft card, then open Nutrition without tapping anything on the card.',
    'Go back to the assistant and tap Add to plan, then open Nutrition again.',
  ],
  expected: [
    'Step 2: the assistant replies in one or two short sentences with counts and shows a Week draft card; the card has lunch and dinner lines only, from foods you saved, and a calories and protein line per day.',
    'Step 3: Nutrition is exactly as it was.',
    'Step 4: the card says Added N to your plan with an Undo button; each drafted meal appears on its day, marked planned, and the day totals on the board match the card.',
  ],
};

export default scenario;
