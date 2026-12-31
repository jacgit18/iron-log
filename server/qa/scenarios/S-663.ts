import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-663', feature: 'Board tip of the day', title: 'A very long tip title and text stay on one line with an ellipsis', persona: 'new-user', brief: 'board-tip-of-the-day', edge: true,
  steps: [
    'On the Program tips list (address program/tips), add one tip whose title is about 120 characters and whose text is several sentences long, and pin it.',
    'Open the Board on a phone width and read the strip.',
    'Widen the window to a desktop width and read it again.',
    'Tap "See all" and open the tip.',
  ],
  expected: [
    'The title and text share one line cut with an ellipsis; the strip is the "Pinned tip" label plus that one line, and "See all" and the hide control stay visible and tappable.',
    'The page does not scroll sideways at either width.',
    'In the tips list the full title and text are still there, uncut.',
  ],
};

export default scenario;
