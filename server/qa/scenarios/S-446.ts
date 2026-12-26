import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-446', feature: 'stretch-phase', title: 'Stretches saved before the Phase field existed still show: Arm Circles (Warm-up) under Pre-workout, Hamstring stretch under Post-workout; saving one without touching Phase does not change where it sits', persona: 'recipe-collector', brief: 'stretch-phase-field', edge: true,
  steps: [
    'Open Board, Stretches on a desktop-width window. Arm Circles and Hamstring stretch were saved with no phase.',
    'On Monday tap the name of Hamstring stretch (Edit Hamstring stretch) and look at the Phase field. Change the Note to anything and tap Save.',
    'On Monday tap Edit Arm Circles and look at the Phase field. Close it with Cancel.',
    'Tap Edit Hamstring stretch again, tap Dynamic in the Phase field and tap Save.',
  ],
  expected: [
    'Arm Circles is under Pre-workout and Hamstring stretch under Post-workout; every old stretch is listed once, and nothing is missing or doubled.',
    'The Phase field shows Static pressed. After Save, Hamstring stretch is still under Post-workout.',
    'The Phase field shows Dynamic pressed for Arm Circles. Cancel changes nothing.',
    'Hamstring stretch moves to Pre-workout on Monday, because the person chose a phase.',
  ],
};

export default scenario;
