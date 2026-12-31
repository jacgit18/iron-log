import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-662', feature: 'Picker filters', title: 'Not syncing: the filters still narrow your own exercises and no catalog is asked for', persona: 'superset-builder', brief: 'picker-muscle-equipment-filters', edge: true,
  steps: [
    'Draft: labels not checked; how a tester runs the app not syncing on QA is not confirmed (see the report). Open the app with syncing off (signed out, in local mode) so it has its own program and exercises and no catalog.',
    'Open the picker that adds an exercise (Program tab, Add exercise).',
    'Choose a muscle in Muscle, then clear it and choose an equipment in Equipment.',
    'Type a few letters of one of your own exercise names while a filter is set.',
  ],
  expected: [
    'Muscle and Equipment show and work on your own exercises; each row has the chosen muscle or equipment.',
    'No catalog results, spinner or catalog error shows, and nothing about the catalog is asked for (in the browser Network tab no catalog request goes out).',
    'The typed name and the filter combine; with no match the line reads "No match. Clear a filter, or create a new exercise."',
  ],
};

export default scenario;
