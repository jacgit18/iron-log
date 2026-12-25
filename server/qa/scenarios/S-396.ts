import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-396', feature: 'History step name', title: 'A lift without steps keeps the same history table, with no Step column', persona: 'heavy-logger', brief: 'history-step-name', edge: true,
  steps: [
    'Progress tab. Under Exercises press Exercise charts (on a wide screen the lift cards are already on the page).',
    'Tap any lift card. Look at the history table under the chart: the column headings (on a phone, the line of each entry card).',
    'Close the sheet and open two more lifts the same way.',
  ],
  expected: [
    'The table is headed Date, Phase, Load, Volume, Note, with Edit and Delete buttons on each row.',
    'There is no Step heading and no empty cell where a step would be.',
    'On a phone the entry cards show date, load, volume, phase and note as before, with no extra blank space on line 2.',
    'The same holds for all three lifts.',
  ],
};

export default scenario;
