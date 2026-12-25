import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-363', feature: 'Stretches warm-up', title: 'A new account has no warm-up and the card says how to add one', persona: 'new-user', brief: 'stretches-board-consistency',
  steps: [
    'Sign in, open Board and press Stretches. Look at the Warm-up card at the top of a day, above the stretch groups.',
    'Press Add in the Warm-up card header.',
    'Press Cancel and look at the card again.',
  ],
  expected: [
    'There is no Shadow box or any other warm-up item. The card says "No warm-up yet. Use Add to add one." and has an Add button; there is no count button.',
    'A sheet titled Add warm-up opens with Name, Description (optional) and How often (Every day). Nothing is ticked or listed until it is saved.',
    'The sheet closes and the card still says "No warm-up yet. Use Add to add one." with no item added.',
  ],
};

export default scenario;
