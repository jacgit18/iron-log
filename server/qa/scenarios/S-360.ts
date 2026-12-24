import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-360', feature: 'Stretches warm-up', title: 'A new account has no warm-up and the block says how to add one', persona: 'new-user', brief: 'stretches-board-consistency',
  steps: [
    'Sign in, open Board and press Stretches. Look at the top of a day, above the stretch groups.',
    'Press Edit on the warm-up.',
  ],
  expected: [
    'There is no Shadow box or any other warm-up item. The block says there is no warm-up yet and how to add one.',
    'Edit opens the add row (name, optional description, Add). Nothing is ticked or listed until an item is added.',
  ],
};

export default scenario;
