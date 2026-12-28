import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-540', feature: 'Cardio logging', title: 'Cardio is not offered as a phase for a lift, but is for a Program exercise', persona: 'paid-monthly', brief: 'cardio-logging', edge: true,
  steps: [
    'Open the Board and find a workout card. Open the list labelled "Phase for <exercise name>, this week only" on it (on a phone it may sit under the card\'s name) and read its options. Close it without changing anything.',
    'Open the Program tab, press "+ Add exercise" and open "Program phase". Read its options, then press "Cancel".',
  ],
  expected: [
    'Step 1: the options are the lift phases only; "Cardio" is not among them.',
    'Step 2: the options include "Cardio" as well as the lift phases.',
  ],
};

export default scenario;
