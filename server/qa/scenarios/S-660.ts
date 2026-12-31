import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-660', feature: 'Board tip of the day', title: 'The Board shows one pinned tip, and the next day shows the next one', persona: 'new-user', brief: 'board-tip-of-the-day',
  steps: [
    'On the Program tips list (address program/tips), add three tips with different titles and text, and pin all three. Note their order in the list.',
    'Open the Board and look under the week card (on a phone, under the day tabs).',
    'Read the strip: its label, the title and the line of text.',
    'Reload the page and read the strip again.',
    'Another day, open the Board again and read the strip.',
  ],
  expected: [
    'One strip under the week card is labelled "Pinned tip" and shows one pinned tip: its title in bold and one line of its text. Only one tip shows, not the three.',
    'After a reload, and any time the same day, the strip shows the same tip.',
    'The next calendar day it shows the next pinned tip in list order, and after the last one it goes back to the first.',
  ],
};

export default scenario;
