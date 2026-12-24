import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-361', feature: 'Stretches board', title: 'Group headers show a count only, and a video link is the play icon', persona: 'superset-builder', brief: 'stretches-board-consistency', edge: true,
  steps: [
    'On the Board press Stretches and look at a group header (Bands, Back) and at a stretch that has a video.',
    'On a phone, swipe a group card to the right; swipe it back.',
    'Tap the play icon on a stretch.',
  ],
  expected: [
    'A group header has its name and a count such as 0/2, with no tick box. Each stretch has only its own tick box.',
    'The swipe right ticks the whole group and the swipe back puts it back.',
    'The video opens in a new tab. The icon is easy to hit (44 px) and a screen reader announces the site and the stretch name.',
  ],
};

export default scenario;
