import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-417', feature: 'Tips library', title: 'A web address in a tip is a link that opens in a new tab; a long tip shows one line closed and all of it open', persona: 'new-user', brief: 'tips-library',
  edge: true,
  steps: [
    'Open Program, then Exercises, then press Tips · n in the Library | Tips switch, and press New tip.',
    'Type the Title "Rest times" and, in Tip, a long text of several lines that ends with https://example.com/rest, then press Save.',
    'Look at the row, then press the row\'s title to open it.',
    'Press the web address in the opened tip.',
    'Press the row\'s title again.',
  ],
  expected: [
    'The closed row shows the text as one line (line breaks collapsed) under the title.',
    'The opened row shows the whole text with https://example.com/rest as a link, and the Pin and Edit buttons.',
    'The link opens https://example.com/rest in a new tab and the app stays where it was.',
    'The second press closes the row back to its one-line preview.',
  ],
};

export default scenario;
