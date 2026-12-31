import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-661', feature: 'Picker filters', title: 'Clearing a filter restores the list, and typed text and filters combine', persona: 'heavy-logger', brief: 'picker-muscle-equipment-filters',
  steps: [
    'Draft: labels not checked. Sign in as Heavy logger on QA and open the picker that adds an exercise (Program tab, Add exercise). Note the first few rows with nothing set.',
    'Choose a muscle in Muscle, then an equipment in Equipment. Note the rows.',
    'Type part of a name that matches one of those rows. Then type a name that belongs to another muscle.',
    'Clear the text, then set Equipment back to its empty choice, then Muscle.',
  ],
  expected: [
    'With both filters set, only exercises with that muscle and that equipment show.',
    'The typed name narrows within the filtered rows; a name from another muscle shows no row (the "No match" line).',
    'Clearing each filter widens the list again, and with both empty and no text the list is the same as at the start.',
  ],
};

export default scenario;
