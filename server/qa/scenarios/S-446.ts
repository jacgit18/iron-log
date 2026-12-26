import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-446', feature: 'stretch-phase', title: 'Stretches saved before the Phase field existed still show: the Warm-up ones under Pre-workout, all others under Post-workout', persona: 'heavy-logger', brief: 'stretch-phase-field', edge: true,
  steps: [
    'Open Board, Stretches on a desktop-width window. These stretches were saved before the Phase field, so none was given a phase by hand.',
    'Look at which section each stretch group is in on Monday, and whether the Warm-up group (if the account has one) is in Pre-workout.',
    'Tap the name of an old stretch that is not in Warm-up (Edit <name>) and look at the Phase field. Close the form with Cancel.',
    'Tap the name of an old stretch in the Warm-up group, if any, and look at the Phase field. Close it with Cancel.',
  ],
  expected: [
    'Every old stretch is listed, once each, and nothing is missing or doubled.',
    'Warm-up stretches are under Pre-workout, first card; every other group is under Post-workout.',
    'The Phase field shows Static pressed for the non-Warm-up stretch.',
    'The Phase field shows Dynamic pressed for the Warm-up stretch. Cancel changes nothing.',
  ],
};

export default scenario;
