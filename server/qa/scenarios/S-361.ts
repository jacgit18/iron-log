import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-361', feature: 'Stretches board', title: 'A group header is its name and a count button that ticks the whole group, with no box or dot before the name, and a video link is the play icon', persona: 'superset-builder', brief: 'stretches-board-consistency', edge: true,
  steps: [
    'On the Board press Stretches and look at a group header (Bands, Back) and at a stretch that has a video.',
    'On a phone, swipe a group card to the right; swipe it back.',
    'Tap the play icon on a stretch.',
  ],
  expected: [
    'A group header shows its name and, at the right end, a count such as 0/2. There is no tick box and no dot before the name. Each stretch has its own tick box. Stretches to try still shows its worded "Watch on ..." link.',
    'Pressing the count (or, on a phone, a swipe right) ticks the whole group and the count turns accent-coloured; pressing it again or swiping back puts it back.',
    'The video opens in a new tab. The icon is easy to hit (44 px) and a screen reader announces the site and the stretch name.',
  ],
};

export default scenario;
