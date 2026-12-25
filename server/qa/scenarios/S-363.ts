import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-363', feature: 'Stretches warm-up', title: 'A new account has no Warm-up card; a stretch in the group Warm-up starts it', persona: 'new-user', brief: 'stretch-warmup-into-stretch-list',
  steps: [
    'Sign in with a new account, open Board and press Stretches. Look at the top of a day for a Warm-up card.',
    'Press + New stretch. Type a Name, then look at the Group box and its suggestions. Set Group to Warm-up and press Save.',
    'Look at the top of every day, then press Add in the Warm-up card header.',
  ],
  expected: [
    'There is no Shadow box or any other warm-up item and no Warm-up card; the day shows only the stretch groups.',
    'The Group box offers Warm-up among its suggestions. After Save the stretch is saved.',
    'The Warm-up card is the first card on every day, with the new item, a count such as 0/1 and an Add button. Add opens the New stretch sheet with Group already set to Warm-up.',
  ],
};

export default scenario;
