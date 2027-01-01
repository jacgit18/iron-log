import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-729', feature: 'AI assistant', title: 'A chat deleted elsewhere clears from the open chat and stays deleted', persona: 'assistant-tester', brief: 'assistant-history-sync', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Sign in as Assistant tester in two browsers (1 and 2). In browser 1 tick the box about Anthropic if it is not ticked, ask "How long should I rest between heavy sets?" in a new conversation, wait for the answer, and leave the chat open.',
    'Reload browser 2, open the assistant, press "History" and delete that conversation.',
    'Back in browser 1, without reloading, wait up to two minutes (or switch away from the tab and back), then look at the open chat and ask "And between light sets?".',
    'Reload browser 2, open the assistant and press "History".',
  ],
  expected: [
    'Step 2: the row goes from browser 2.',
    'Step 3: the open chat is empty before the question is asked; the question starts a new conversation.',
    'Step 4: only "And between light sets?" is listed; the deleted question and its answer are nowhere.',
  ],
};

export default scenario;
