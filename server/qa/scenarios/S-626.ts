import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-626', feature: 'AI assistant', title: 'A food you have not saved is named as "Not saved yet" on the card and in the reply, and is never added as a line', persona: 'assistant-tester', brief: 'meal-assistant-draft', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY) and the three saved foods of S-624 ("Honey cereal", "Whole milk", "Banana"); "Kimchi" must not be saved. Open the Progress tab and press the round assistant button ("Open the assistant").',
    'In "Your question" type "cereal with milk, a banana and some kimchi" and press "Send". Wait for the answer.',
    'Read the answer and the card.',
    'Press "Review in Combine foods" and read the list "Foods in this meal".',
  ],
  expected: [
    'Step 3: the answer says in plain words that kimchi is not saved yet (wording varies) and gives no calorie figure. The card "Meal draft" lists only the three saved foods and has the line "Not saved yet: kimchi. Add it in Foods, then ask again."',
    'Step 4: the sheet holds the three saved foods only; there is no Kimchi line and nothing was guessed in its place.',
  ],
};

export default scenario;
