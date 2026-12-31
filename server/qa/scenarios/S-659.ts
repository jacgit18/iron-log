import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-659', feature: 'Picker filters', title: 'Choosing Muscle or Equipment in the Add exercise picker narrows your exercises and the catalog', persona: 'heavy-logger', brief: 'picker-muscle-equipment-filters',
  steps: [
    'Draft: labels not checked. Sign in as Heavy logger on QA (syncing on) and open the Program tab.',
    'Open the picker that adds an exercise to a day (Add exercise). Note the list, and that two filters, Muscle and Equipment, show above the results.',
    'Choose a muscle in Muscle (for example Back), with the text box empty.',
    'Clear Muscle, then choose an equipment in Equipment (for example Cable).',
    'Close the picker and open it again.',
  ],
  expected: [
    'Both filters are there, named Muscle and Equipment, and the stretch and supplement pickers show no such filters.',
    'With Muscle set, every row (yours and the catalog) has that muscle as its primary muscle; no row for another muscle stays.',
    'With Equipment set, every row uses that equipment; Muscle is back to its empty choice after clearing it.',
    'After closing and reopening, both filters are back to empty (nothing is remembered).',
  ],
};

export default scenario;
