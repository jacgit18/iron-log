import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-726', feature: 'AI assistant', title: 'Another account in the same browser sees none of the History, and it is still there on switching back', persona: 'assistant-tester', brief: 'assistant-history-sync', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). As Assistant tester open the assistant, press "New conversation" if shown, tick the box about Anthropic if it is not ticked, ask "Is a zebra squat a real exercise?" and wait for the answer.',
    'In the same browser switch to Paid, monthly with the QA picker (on QA the device is wiped by itself after a switch).',
    'Open the assistant and press "History".',
    'Switch back to Assistant tester with the QA picker, open the assistant and press "History".',
  ],
  expected: [
    'Step 3: the zebra conversation is not listed: Paid, monthly sees only its own History, or "Your conversations will show here".',
    'Step 4: the zebra conversation is listed again and opens with its question and answer (it comes from the account).',
  ],
};

export default scenario;
