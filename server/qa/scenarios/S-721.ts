import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-721', feature: 'AI assistant', title: 'On a real phone and a desktop, a chat started on one is there on the other', persona: 'assistant-tester', brief: 'assistant-history-sync', device: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Sign in as Assistant tester on a real phone and on a desktop browser.',
    'On the phone open the assistant, tick the box about Anthropic if it is not ticked, type "How should I warm up before squats?" in "Your question", press "Send" and wait for the answer.',
    'On the desktop reload, open the assistant, press "History" and press the row with that question.',
    'On the desktop press "New conversation", ask "How long should I rest between heavy sets?" and wait for the answer.',
    'On the phone close the app, open it again, open the assistant and press "History".',
  ],
  expected: [
    'Step 3: the desktop shows the phone\'s question and answer.',
    'Step 5: the phone lists both conversations under "Today", and the desktop\'s one opens with its question and answer.',
  ],
};

export default scenario;
