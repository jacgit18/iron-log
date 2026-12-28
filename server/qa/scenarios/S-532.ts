import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-532', feature: 'Assistant button', title: 'Offline, the chat still opens and shows the earlier conversation and the offline notice', persona: 'assistant-tester', brief: 'ai-assistant-floating-button', edge: true,
  steps: [
    'Needs the assistant key set on QA. Open the chat, ask "Which exercises have stalled?" and wait for the answer. Close the chat ("Close the assistant").',
    'Switch the browser to offline (DevTools Network, Offline) and press the round assistant button ("Open the assistant").',
    'Look at the conversation and the question box.',
  ],
  expected: [
    'Step 2: the button is still there and the chat opens.',
    'Step 3: the earlier question and answer are readable, the notice "The assistant needs a connection. That question was not counted." is shown, the box "Your question" is disabled with the hint "The assistant needs a connection" and "Send" is disabled. (If the notice does not show, the status check was answered by the cache: note it.)',
  ],
};

export default scenario;
