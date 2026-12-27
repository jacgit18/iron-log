import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-463', feature: 'Stretches reference list', title: 'On a phone the Occasional row shows a stretch count, and the groups inside it fold like any other', persona: 'recipe-collector', brief: 'stretch-reference-list', edge: true,
  steps: [
    'Make the window phone width (375 px). Open Board, Stretches and pick a day. Look at the end of Post-workout.',
    'Tap the Occasional row.',
    'Tap the header of one group inside it, then tap the Occasional row to close it and open it again.',
  ],
  expected: [
    'One closed row reads Occasional with a plain number (for example 6) and an arrow: no "0/6" and no "done".',
    'The row opens and lists the occasional groups, each with a header showing its name and stretch count, and no Occasional pill.',
    'The group shuts to its header. Closing and opening the Occasional row keeps that group shut.',
  ],
};

export default scenario;
