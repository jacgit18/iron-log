import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-629', feature: 'AI assistant', title: 'Discard removes the Meal draft card, the conversation text stays and nothing is logged', persona: 'assistant-tester', brief: 'meal-assistant-draft', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY) and the three saved foods of S-624 ("Honey cereal", "Whole milk", "Banana"). Open the Progress tab, press the round assistant button ("Open the assistant"), type "cereal with milk and 2 bananas for breakfast" in "Your question" and press "Send". Wait for the card.',
    'On the card press "Discard".',
    'Close the assistant, open Daily, Nutrition and look at the Breakfast heading row.',
  ],
  expected: [
    'Step 2: the "Meal draft" card disappears; your sentence and the assistant\u2019s reply stay in the conversation.',
    'Step 3: nothing was logged: Breakfast has no new entry.',
  ],
};

export default scenario;
