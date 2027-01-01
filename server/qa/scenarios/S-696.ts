import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-696', feature: 'Assistant button', title: 'An account that is not an admin has the round assistant button on every tab except Settings, and it opens the chat', persona: 'heavy-logger', brief: 'ai-assistant-floating-button',
  steps: [
    'On a phone, or a window narrower than 700 px, open the Board and look at the bottom-right corner.',
    'Open Daily, Progress and Program in turn and look at the same corner.',
    'Open Settings and look at the same corner.',
    'Go back to Progress and press the round button ("Open the assistant").',
    'Press the X at the top right of the chat ("Close the assistant").',
  ],
  expected: [
    'Step 1: a round button with an icon and no words sits at the bottom-right, with the "Rest timer" pill to its left and no overlap.',
    'Step 2: the button is there on all three tabs; on Program the "+ New program" pill sits to its left.',
    'Step 3: there is no round button on Settings.',
    'Step 4: the chat opens over Progress with the heading "Assistant", the line "Asking from Progress", the box "Your question" and the rows under "Try one of these". It does not say you are not allowed and shows no "not available" notice (needs the assistant key set on QA).',
    'Step 5: the chat closes and you are still on Progress.',
  ],
};

export default scenario;
