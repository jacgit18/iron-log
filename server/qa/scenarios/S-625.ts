import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-625', feature: 'AI assistant', title: 'Change an amount in the drafted meal and tap Log: the sheet says it logged one entry of three foods and Undo removes it', persona: 'assistant-tester', brief: 'meal-assistant-draft',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY) and the three saved foods of S-624 ("Honey cereal", "Whole milk", "Banana", each with calories and protein). Open the Progress tab, press the round assistant button ("Open the assistant"), type "cereal with milk and 2 bananas for breakfast" in "Your question" and press "Send".',
    'On the card press "Review in Combine foods".',
    'Press "More Whole milk" once and read the "Total" line before and after.',
    'Press "Log to Breakfast".',
    'Read the sheet, then press "Undo".',
    'Press "Done", open Daily, Nutrition and look at the Breakfast heading row.',
  ],
  expected: [
    'Step 3: the milk amount goes up by half a cup and the "Total" line goes up by half of the milk\u2019s calories (the person can change what the assistant drafted).',
    'Step 4: the sheet stays titled "Combine foods" and a status line reads "Logged Honey cereal with Whole milk and Banana, 3 foods." with the buttons "Undo" and "Done".',
    'Step 5: the status line reads "Removed it." and "Undo" is gone.',
    'Step 6: Breakfast has no new entry. (Before pressing Undo the same row showed one entry named "Honey cereal with Whole milk and Banana", that is one entry for the whole meal, not three.)',
  ],
};

export default scenario;
