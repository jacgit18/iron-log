import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-634', feature: 'AI assistant', title: 'Asked what is left to eat today, the assistant quotes the Nutrition board\u2019s own calories and protein, counting what is planned and not yet eaten', persona: 'assistant-tester', brief: 'assistant-nutrition-read',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. The account starts with no food data: in Nutrition set daily calorie and protein targets (for example 2,000 calories and 150 g protein), log two foods with calories and protein for today, and plan one more food for today without ticking it eaten. Write down the day\u2019s eaten calories and protein shown on the Nutrition screen.',
    'Open the Daily tab (the Nutrition screen is in it), press the round assistant button ("Open the assistant"). In the starter list press "What is left for me to eat today?" (the Daily list; if that button is not there, type the same words in "Your question" and press "Send"). Wait for the answer.',
    'Read the answer and the small "Read" line under it.',
  ],
  expected: [
    'Step 3: the answer gives a calories-left and a protein-left figure that equal your target minus what you logged minus the planned food that is not yet eaten, and it quotes the eaten figures exactly as the Nutrition screen shows them (it does not round differently or add a figure the app did not show). It does not name the foods you ate.',
    'Step 3: the "Read" line shows "your day\u2019s nutrition". Nothing was logged or changed: Nutrition shows the same entries as before the question.',
  ],
};

export default scenario;
