import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-443', feature: 'Stretches warm-up', title: 'Warm-up ticks made before the move are still ticked after the first load, and the move happens once', persona: 'heavy-logger', brief: 'stretch-warmup-into-stretch-list', edge: true,
  steps: [
    'Keep a backup file saved before this change, from a week where some warm-up items were ticked (this week and an earlier week). Restore it with Replace (Settings > Data and backup).',
    'Open Board, Stretches. On the days you ticked, look at the Warm-up card. Go back a week and look again.',
    'Reload the page (or close and reopen the app) twice, and look at the Warm-up card each time.',
    'Edit one warm-up item: tap its name and change the note, then Save.',
  ],
  expected: [
    'The Warm-up card is first among each day\'s groups and shows the same items as before, with the same ones ticked, in this week and in the earlier week.',
    'The earlier week shows its ticks too.',
    'Each item is listed once after each reload and the ticks do not change; nothing is added twice.',
    'The edit saves in the stretch form (group Warm-up) and the ticks stay.',
  ],
};

export default scenario;
