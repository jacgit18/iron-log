import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-656', feature: 'Machine max weight', title: 'In the Explosive phase the card shows At max but no advice line', persona: 'heavy-logger', brief: 'machine-max-weight', edge: true,
  steps: [
    'Sign in as Heavy logger, open the Board on Day 2 and press Log on Kneeling Cable Ab Crunch.',
    'In the sheet change the phase to Explosive, set 1 to 100 lb and 10 reps, press "Exercise setup", type 100 in "Machine max (lb)", tick "Make this phase the default for this slot", untick "Check off the card" and press Save set.',
    'Look at the card.',
  ],
  expected: [
    'Step 3: the card is in the Explosive phase, shows an "At max" badge beside 100 lb, and has no advice line under it (Explosive never suggests weight, so there is nothing to advise).',
  ],
};

export default scenario;
