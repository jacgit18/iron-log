import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-411', feature: 'Tips library', title: 'Pin a tip and it moves to the Pinned section; unpin puts it back; a reload keeps it', persona: 'new-user', brief: 'tips-library',
  steps: [
    'Open Program, then Exercises, then press Tips · n in the Library | Tips switch. Add three tips titled "Alpha", "Bravo" and "Charlie" (any text).',
    'Open "Charlie", press Edit: Charlie, tick "Pin to the top" and save (or open the row and press Pin).',
    'Reload the page and open Program, then Exercises, then press Tips · n.',
    'Open "Charlie", press Edit: Charlie, untick "Pin to the top" and save.',
  ],
  expected: [
    'After pinning, a "Pinned" heading at the top holds "Charlie" and the other two tips are listed under an "All tips" heading (newest first).',
    'After the reload "Charlie" is still under Pinned.',
    'After unpinning there is no Pinned or All tips heading and "Charlie" is back in the ordinary list.',
  ],
};

export default scenario;
