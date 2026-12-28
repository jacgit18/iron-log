import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-547', feature: 'Cardio logging', title: 'A card that mixes Cardio with a lift is refused; a card of only Cardio saves as two rows', persona: 'paid-monthly', brief: 'cardio-logging', edge: true,
  steps: [
    'Open the Program tab and press "+ Add exercise". Tick only Day 5. Open "Type" and choose "Superset (A → B)".',
    'For A: type "Zone 2 bike" in the Exercise box and choose "Cardio" in "Program phase". For B: type "Mixed test lift" and choose "Hypertrophy" in "Program phase". Press "Save".',
    'Change B\'s "Program phase" to "Cardio" and press "Save".',
    'Open the Board, Day 5.',
  ],
  expected: [
    'Step 2: the sheet stays open and a notice reads "Cardio goes on a card of its own: make every exercise on this card Cardio, or none of them."; nothing is added to the Program.',
    'Step 3: the sheet closes with no error.',
    'Step 4: no workout card for either exercise; the Post-workout section has two thin rows, "Zone 2 bike" and "Mixed test lift".',
  ],
};

export default scenario;
