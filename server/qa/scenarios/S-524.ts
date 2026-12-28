import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-524', feature: 'Assistant button', title: 'The Ask chips are gone from Program and Progress, and the button hides while a sheet is open', persona: 'assistant-tester', brief: 'ai-assistant-floating-button', edge: true,
  steps: [
    'Open the Program tab and look under the program header card.',
    'Open the Progress tab and look at the top of the overview (wide screen) or above the first chart (phone).',
    'On the Board, on a phone or a window narrower than 700 px, press the "Sort" button in the week card and look at the bottom-right corner.',
    'Press "Show cards" to close the sheet.',
  ],
  expected: [
    'Step 1: there is no "Ask the assistant" button; the only way in is the round button.',
    'Step 2: there is no "Ask the assistant" button there either.',
    'Step 3: the sheet "Sort & filter" opens and, while it is open, the round button is not drawn (the "Rest timer" pill is back at the right edge).',
    'Step 4: the round button is back at the bottom-right.',
  ],
};

export default scenario;
