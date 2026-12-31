import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-636', feature: 'AI assistant', title: 'With no food logged and no targets set, the assistant says nothing is logged and no target is set, and offers no meal', persona: 'assistant-tester', brief: 'assistant-nutrition-read', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. The account starts with no diet targets and no food logged: do not set anything in Nutrition.',
    'Press the round assistant button ("Open the assistant"), type "How am I doing on protein today, and what should I eat for the rest of today?" in "Your question" and press "Send". Wait for the answer.',
  ],
  expected: [
    'Step 2: the answer says nothing is logged today (it does not say you ate 0 calories or are far under) and that no target is set, and points to Nutrition settings or Foods; it guesses no target. No "Meal draft" card appears.',
  ],
};

export default scenario;
