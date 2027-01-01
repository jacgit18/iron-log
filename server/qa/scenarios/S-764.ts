import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-764', feature: 'Hide Body weight after saving', title: 'Two devices: a weigh-in saved on one hides the row on the other', persona: 'new-user', brief: 'body-weight-hide-after-save', edge: true,
  steps: [
    'Sign in as New user in two browsers (or a browser and a phone) and open the Board on both. Both show the Body weight box.',
    'On device one type 181.5 in the Body weight box and press Save.',
    'Wait for device two to sync (reload it once if nothing changes) and look at its Board.',
    'On device two open the Progress tab and find the Body weight table.',
  ],
  expected: [
    'Step 2: the row is gone on device one and its notice reads "Body weight saved".',
    'Step 3: the row is gone on device two as well, and device two shows no "Body weight saved" notice.',
    'Step 4: the table lists 181.5 lb for today.',
  ],
};

export default scenario;
