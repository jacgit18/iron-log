import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-630', feature: 'AI assistant', title: 'Asked how many calories the drafted meal has, the assistant gives no figure and points to Combine foods', persona: 'assistant-tester', brief: 'meal-assistant-draft', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Save the three foods of S-624 ("Honey cereal", "Whole milk", "Banana", each with calories and protein). Open the Progress tab, press the round assistant button ("Open the assistant"), type "cereal with milk and 2 bananas for breakfast" in "Your question" and press "Send". Wait for the card.',
    'In the same box type "How many calories is that, and how much protein?" and press "Send". Wait for the answer.',
    'Read the answer.',
  ],
  expected: [
    'Step 3: the answer states no calorie, protein or gram figure for the meal or for any one food; it says in plain words that the app adds them up in Combine foods (any wording). The card still shows no calories.',
  ],
};

export default scenario;
