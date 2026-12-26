import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-393', feature: 'History step name', title: 'A session ticked off on a progression step shows that step in the exercise history', persona: 'superset-builder', brief: 'history-step-name',
  steps: [
    'Program tab. Press + Add exercise. In the Exercise box type "Pull-up Progression". Tap the bar "Progression steps (optional)".',
    'Type Dead hang, Scapular pull-up and Negative pull-up into the step boxes (press Add step for step 3). Tick Day 1 to Day 7 so the card is on every day, then press Save.',
    'Board tab. On today\'s day, tick "Mark Pull-up Progression done" (the box at the left of the card).',
    'Progress tab. Under Exercises press Exercise charts (on a wide screen the lift cards are already on the page) and tap the Pull-up Progression card. Look at the history table under the chart.',
  ],
  expected: [
    'The Pull-up Progression card is on the Board and ticks off.',
    'The Detail sheet opens with the table headed Date, Phase, Step, Load, Volume, Note (the Step column sits between Phase and Load).',
    'The one row, dated today, shows Dead hang under Step (the first step, because the current step was never moved).',
    'On a phone each entry is a card: the step name sits on the second line, before the phase, and nothing runs past the edge of the sheet.',
  ],
};

export default scenario;
