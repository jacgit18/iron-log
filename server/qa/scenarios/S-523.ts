import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-523', feature: 'Assistant button', title: 'With the rest timer running the assistant button floats above the timer bar and covers none of its buttons', persona: 'assistant-tester', brief: 'ai-assistant-floating-button',
  steps: [
    'On the Board, start the rest timer from the "Rest timer" pill.',
    'Look at the timer bar and the round assistant button.',
    'Press −15, +15 and Pause on the bar, then Stop.',
    'Start the timer again, open the Progress tab and look again.',
  ],
  expected: [
    'Step 1: the timer bar replaces the "Rest timer" pill.',
    'Step 2: the round button sits just above the bar at the right, and no bar button (−15, +15, Pause, Stop) is covered by it.',
    'Step 3: each bar button works when pressed (Pause then reads Resume), with the round button still above the bar; after Stop the bar goes and the button returns to its usual place.',
    'Step 4: the bar stays on Progress and the round button stays above it.',
  ],
};

export default scenario;
