import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-439', feature: 'Stretches warm-up', title: 'A warm-up item added on an older app build shows up in the Warm-up group on the new one', persona: 'heavy-logger', brief: 'stretch-warmup-into-stretch-list', edge: true,
  steps: [
    'On a second device still running the build from before this change (it has not updated yet), sign in as the same account, open Board > Stretches and add a warm-up item named "Old build item" with Add in its Warm-up card.',
    'On the updated device, wait for it to sync (or reload) and open Board > Stretches.',
    'Reload the updated device once more and look again.',
  ],
  expected: [
    'The older build shows the item in its Warm-up card as before.',
    'The updated device shows "Old build item" in the Warm-up group card on every day, first among the groups, and the old build\u2019s other warm-up items are there once each.',
    'Nothing is listed twice and nothing disappears.',
  ],
};

export default scenario;
