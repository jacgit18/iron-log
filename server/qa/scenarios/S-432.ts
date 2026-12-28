import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-432', feature: 'AI assistant', title: 'A question is capped at 1,000 characters, and Send stays off for an empty or blank box', persona: 'assistant-tester', brief: 'ai-assistant', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); nothing is sent in this scenario. Open the Assistant page (press the round assistant button at the bottom-right).',
    'Click "Your question", type three spaces and look at "Send".',
    'Select all, then paste a block of text longer than 1,000 characters (copy any long page text first) and look at the line under the box.',
    'Delete the text.',
  ],
  expected: [
    'Step 2: "Send" is disabled (spaces alone are not a question).',
    'Step 3: the box takes only the first 1,000 characters and the line under it reads "0 characters left".',
    'Step 4: the count disappears again (it first appears at 50 left or fewer) and "Send" is disabled.',
  ],
};

export default scenario;
