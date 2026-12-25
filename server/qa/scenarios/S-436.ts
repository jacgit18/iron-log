import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-436', feature: 'Stretches warm-up', title: 'The warm-up sheet: Add warm-up, then tap the name to edit it, with How often limited to Every day or Pick days', persona: 'heavy-logger', brief: 'stretch-warmup-group-occasional',
  steps: [
    'Board > Stretches, pick a day, press Add in the Warm-up header.',
    'Press Save with Name empty. Then type "Band pull-apart", Description "15 reps", read the How often choices and press Save.',
    'Tap the name "Band pull-apart" in the Warm-up card. Set How often to Pick days, press Save without choosing a day, then press Mon and Wed and Save.',
    'Open a day that is not Mon or Wed, then open Mon.',
  ],
  expected: [
    'A sheet titled Add warm-up opens with Name, Description (optional) and How often, and the line "The warm-up list is the same in every program."',
    'An empty name shows "Enter a name." and the sheet stays open. How often offers Every day and Pick days only (no Occasional). After Save the item is in the Warm-up on that day with its note "15 reps".',
    'The sheet is titled Edit warm-up and has a Remove button. With no day pressed it says "Pick at least one day." and stays open. After Mon and Wed it saves.',
    'The other day\'s Warm-up has no Band pull-apart (it says "Nothing on" that day only if it has no other items); Mon shows it.',
  ],
};

export default scenario;
