import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-700', feature: 'AI assistant', title: 'Nothing is sent to the assistant until the box about Anthropic is ticked', persona: 'new-user', brief: 'ai-assistant', edge: true,
  steps: [
    'Use a browser where the box has not been ticked. Open the Progress tab, press the round assistant button ("Open the assistant") and look at the box above "Try one of these".',
    'Type a question in "Your question" without ticking the box.',
    'Tick the box, then close the chat, reload the page and open the chat again.',
    'Untick the box.',
  ],
  expected: [
    'Step 1: an unticked box says your questions and health information are sent to Anthropic, with a Privacy Policy link; the suggested questions are greyed out.',
    'Step 2: Send stays off and a line says to tick the box about Anthropic to send.',
    'Step 3: the box is still ticked and the suggested questions can be pressed.',
    'Step 4: the suggested questions and Send are off again.',
  ],
};

export default scenario;
