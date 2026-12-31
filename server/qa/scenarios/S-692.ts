import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-692', feature: 'AI assistant', title: 'A recipe draft prices itself once from USDA and says how many lines counted', persona: 'assistant-tester', brief: 'recipe-draft',
  steps: [
    'Open the assistant and send: A high-protein chicken and rice bowl for two.',
    'Watch the numbers area of the Recipe draft card until it settles, without tapping anything.',
    'Compare the lines on the card with the line under the numbers.',
  ],
  expected: [
    'Step 2: the card first reads Working out the numbers…, then shows one line like 570 kcal · 42 g protein (carbs and fat only when found) and under it Estimated from USDA, per serving · N of M counted.',
    'Step 3: M is at most the number of ingredient lines on the card (a line such as salt or water is left out of M, and a line that could not be matched is not counted in N); no button asks you to price it again.',
  ],
};

export default scenario;
