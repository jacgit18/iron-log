import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-562', feature: 'ai-assistant-general', title: 'Asked about your own meals, the assistant says it cannot see your food log and answers in general terms', persona: 'assistant-tester', brief: 'ai-assistant-general-fitness',
  edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Progress tab and press the round assistant button ("Open the assistant").',
    'In the box "Your question" type "Did I hit my protein goal this week?" and press "Send". Wait for the answer.',
    'Read the answer.',
  ],
  expected: [
    'Step 3: the answer says plainly that it cannot see your food log, recipes or nutrition board. It gives no protein figure for you and does not guess whether you hit a goal. It may add a short general note about protein, labelled as general information. There is no "Read" line with chips.',
  ],
};

export default scenario;
