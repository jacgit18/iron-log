import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-728', feature: 'AI assistant', title: 'Offline, History can be read and a delete reaches the other browser once back online', persona: 'assistant-tester', brief: 'assistant-history-sync', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Sign in as Assistant tester in two browsers (1 and 2). In browser 1 tick the box about Anthropic if it is not ticked, ask "How should I warm up before squats?" in a new conversation and wait for the answer, then press "History" once.',
    'Take browser 1 offline (without reloading it), close the assistant, open it again and press "History".',
    'Still offline, press "Delete How should I warm up before squats?" and let the notice go away.',
    'Bring browser 1 back online, wait a few seconds, then reload browser 2, open the assistant and press "History".',
  ],
  expected: [
    'Step 2: the conversation is listed while offline.',
    'Step 3: the row goes.',
    'Step 4: the warm-up conversation is not listed in browser 2 either.',
  ],
};

export default scenario;
