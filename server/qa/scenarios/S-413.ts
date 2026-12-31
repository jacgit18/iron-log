import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-413', feature: 'Tips library', title: 'The Tag filter appears above six tips and combines with search', persona: 'new-user', brief: 'tips-library',
  edge: true,
  steps: [
    'Open Program, then Exercises, then press Tips · n in the Library | Tips switch. Add six tips titled "Tip 1" to "Tip 6", each with the Tag General and any text.',
    'Look for a Tag filter above the list.',
    'Add a seventh tip "Tip 7" with the Tag Hypertrophy (the Tag options are General, Strength, Isometric, Hypertrophy, Explosive, Mobility), any text.',
    'Pick Hypertrophy in the select labelled Tag (first option All tags).',
    'With the filter still set, type "Tip" in the search box, then clear the filter.',
  ],
  expected: [
    'With six tips there is no Tag filter.',
    'With seven tips a Tag filter shows above the list.',
    'Filtering by Hypertrophy lists only "Tip 7".',
    'Search and the Tag filter combine: with both set the list is "Tip 7" and the count reads "1 of 7 tips"; choosing All tags lists all seven tips that match "Tip". Searching a word no tip has ("kettle") with the filter set shows "No tips match." and Clear filters resets both.',
  ],
};

export default scenario;
