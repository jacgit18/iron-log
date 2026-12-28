import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-522', feature: 'Assistant button', title: 'On the Board the Rest timer pill sits left of the assistant button; on a phone the + New program pill does too', persona: 'assistant-tester', brief: 'ai-assistant-floating-button',
  steps: [
    'Open the Board on a phone, or a browser window narrower than 700 px, and look at the bottom-right corner.',
    'Open the Program tab (same narrow width) and look at the bottom-right corner.',
    'Widen the window to a desktop width and open the Board again.',
    'Still wide, open the Program tab.',
  ],
  expected: [
    'Step 1: the "Rest timer" pill is fully visible, to the left of the round assistant button, with a small gap and no overlap; neither covers the tab bar.',
    'Step 2: the "+ New program" pill is fully visible to the left of the round button, with no overlap and its text on one line.',
    'Step 3: the "Rest timer" pill still sits left of the round button and the button is at the bottom-right corner of the screen.',
    'Step 4: no floating "+ New program" pill (the header card has the button instead) and the round button is still at the bottom-right.',
  ],
};

export default scenario;
