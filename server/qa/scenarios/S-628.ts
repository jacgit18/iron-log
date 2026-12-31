import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-628', feature: 'AI assistant', title: 'With no saved foods the assistant says so and shows no Meal draft card', persona: 'assistant-tester', brief: 'meal-assistant-draft', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Run this before saving any food on this account (it starts with none); if foods are already saved, use a freshly reset account. Open the Progress tab and press the round assistant button ("Open the assistant").',
    'In "Your question" type "cereal with milk and a banana" and press "Send". Wait for the answer.',
    'Read the answer and look under it.',
  ],
  expected: [
    'Step 3: the answer says in plain words that none of those foods are saved (or that no foods are saved yet) and that you can add them in Foods; it gives no calorie figure and it does not make up a meal. No "Meal draft" card and no "Review in Combine foods" button show.',
  ],
};

export default scenario;
