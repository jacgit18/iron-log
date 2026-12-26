import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-436', feature: 'Stretches warm-up', title: 'The stretch form for the Warm-up: Add on the card starts it in the group, and tapping a name edits it', persona: 'heavy-logger', brief: 'stretch-warmup-into-stretch-list',
  steps: [
    'Board > Stretches, pick a day and press Add in the Warm-up header.',
    'Press Save with Name empty. Then type "Band pull-apart", Note "15 reps", read the How often choices and press Save.',
    'Tap the name "Band pull-apart" in the Warm-up card. Set How often to Pick days, press Save without choosing a day, then press Mon and Wed and Save.',
    'Open a day that is not Mon or Wed, then open Mon.',
  ],
  expected: [
    'A sheet titled New stretch opens with the Group box already set to Warm-up, plus Name, Note, link, steps and How often (Every day, Occasional, Pick days).',
    'An empty name shows "Give the stretch a name." and the sheet stays open. After Save the item is in the Warm-up card on that day with its note "15 reps".',
    'The sheet is titled Edit stretch and has a Delete button. With no day pressed it says "Pick at least one day." and stays open. After Mon and Wed it saves.',
    'The other day\'s Warm-up card has no Band pull-apart; Mon shows it.',
  ],
};

export default scenario;
