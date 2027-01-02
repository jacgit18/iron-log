import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-803', feature: 'Assistant button', title: 'The idle Rest timer is a small round button with a timer icon and starts a rest', persona: 'superset-builder', brief: 'floating-buttons',
  steps: [
    'On a phone (or a window below 700 px), open the Board and look at the bottom-right corner.',
    'Press the gold round button with the timer icon (named "Rest timer").',
    'Press "Stop" on the timer bar.',
    'Widen the window to a desktop width and look at the bottom-right corner of the Board.',
  ],
  expected: [
    'Step 1: a small gold circle with a timer icon and no words sits to the left of the round assistant button, without overlapping it or the tab bar.',
    'Step 2: the circle is replaced by the timer bar, labelled "Rest", counting down.',
    'Step 3: the bar goes and the gold circle is back.',
    'Step 4: the Rest timer is the same gold circle, still beside the assistant button with no overlap.',
  ],
};

export default scenario;
