import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-801', feature: 'Program tab clarity', title: 'On a 320 px screen the header buttons fit with a very long program name', persona: 'new-user', brief: 'floating-buttons', edge: true,
  steps: [
    'In a 320 px wide window (or on the narrowest phone you have), open the Program tab and look at the top card.',
    'Press "+ New" in the card, choose "A blank program", type "Supercalifragilisticexpialidocious strength block 60c here" in "Name" and press "Create".',
    'Press "Not yet".',
    'Look at the top card again and try to scroll the page sideways.',
  ],
  expected: [
    'Step 1: the button reads "+ New" and sits beside "Tips · n" on the "You are editing" line.',
    'Step 4: the card shows the "Saved program" pill; the long name wraps inside the card, both buttons stay inside it on one row, and the page does not scroll sideways.',
  ],
};

export default scenario;
