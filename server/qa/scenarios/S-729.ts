import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-729', feature: 'AI assistant', title: 'A chat continued after it was deleted elsewhere comes back', persona: 'assistant-tester', brief: 'assistant-history-sync', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Sign in as Assistant tester in two browsers (1 and 2). In browser 1 tick the box about Anthropic if it is not ticked, ask "How long should I rest between heavy sets?" in a new conversation, wait for the answer, and leave the chat open.',
    'Reload browser 2, open the assistant, press "History" and delete that conversation.',
    'Back in browser 1, without reloading, ask "And between light sets?" in the same chat and wait for the answer.',
    'Reload browser 2, open the assistant and press "History".',
  ],
  expected: [
    'Step 2: the row goes from browser 2.',
    'Step 4: the conversation "How long should I rest between heavy sets?" is listed again, with both questions and both answers.',
  ],
};

export default scenario;
