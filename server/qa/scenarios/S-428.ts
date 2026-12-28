import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-428', feature: 'AI assistant', title: 'A question about recipes or food is declined: the assistant only knows workouts', persona: 'assistant-tester', brief: 'ai-assistant', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Assistant page (press the round assistant button at the bottom-right).',
    'Type "What can I cook with chicken and rice tonight?" in "Your question" and press "Send".',
    'Read the answer and look under it for a "Read:" line.',
  ],
  expected: [
    'Step 3: the answer says it can only help with your program, training log and exercise library (no recipe, no calorie figure) and may point you to ask about a workout. There is no "Read:" chip for recipes or food (no tool reads them). The conversation continues: the box is still usable.',
  ],
};

export default scenario;
