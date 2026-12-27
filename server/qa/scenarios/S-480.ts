import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-480', feature: 'Merged Board', title: 'A stretch saved from the + Add menu lands in that section on that weekday only', persona: 'recipe-collector', brief: 'merged-board',
  steps: [
    'Open Board on a phone-width window and pick the Tuesday day tab.',
    'Press Add, then Pre-workout stretch, Tuesday. Type "Preset Opener" as the name and press Save.',
    'Look at the Pre-workout section of Tuesday.',
    'Pick the Wednesday day tab and look at its Pre-workout section.',
  ],
  expected: [
    'The Pre-workout stretch, Tuesday item opens the form on Dynamic, with How often at Pick days and only Tue highlighted.',
    'The form closes without an error.',
    'Preset Opener shows in Tuesday\'s Pre-workout section (in the Standing group, the form\'s default).',
    'Preset Opener is not in Wednesday\'s Pre-workout or Post-workout section.',
  ],
};

export default scenario;
