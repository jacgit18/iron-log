import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-440', feature: 'Stretches warm-up', title: 'Restoring a backup file made before the move puts its warm-up in the Warm-up group', persona: 'heavy-logger', brief: 'stretch-warmup-into-stretch-list', edge: true,
  steps: [
    'Keep a backup file that was saved before this change and has a warm-up list (Settings > Data and backup, the file you saved earlier).',
    'In Settings > Data and backup, restore that file with Replace.',
    'Open Board > Stretches. Restore the same file again with Replace, then look again.'],
  expected: [
    'The restore finishes without an error.',
    'The Warm-up group card is first on each day and holds the file\u2019s warm-up items with their days and notes; the stretches from the file are in their own groups.',
    'Nothing is listed twice after the second restore.',
  ],
};

export default scenario;
