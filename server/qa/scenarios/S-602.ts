import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-602', feature: 'Goes with combine', title: 'A plan, or a food with no pairing, offers no chip', persona: 'meal-planner', brief: 'goes-with-combine', edge: true,
  steps: [
    'Open Chili, press "Plan…", pick a day after today and press "Plan". Read under the message.',
    'Open a recipe that has no pairing, press Log and Log again. Read under the message.',
  ],
  expected: [
    'Step 1: planning offers no "Goes with it:" row (only a log does).',
    'Step 2: no "Goes with it:" row appears for a recipe with no pairing.',
  ],
};

export default scenario;
