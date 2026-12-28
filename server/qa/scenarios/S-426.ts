import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-426', feature: 'AI assistant', title: 'Ask whether the weekly volume is balanced and how many sets you did for a muscle; the answer shows its numbers and what it read', persona: 'assistant-tester', brief: 'ai-assistant',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Assistant page (press the round assistant button at the bottom-right).',
    'Press the suggestion "Is my weekly volume balanced?" and read the answer and the "Read:" chips.',
    'Press "New conversation", then press the suggestion "How many sets did I do for back last month?" and read the answer.',
  ],
  expected: [
    'Step 2: the answer gives set counts per muscle for the week (numbers, not only adjectives) and the "Read:" line has the chip "sets by muscle".',
    'Step 3: the answer gives one number of sets for back over last month, and the "Read:" line has the chip "sets by muscle". Write the number down: it is the owner\u2019s check against the Progress muscle breakdown for the same month.',
  ],
};

export default scenario;
