import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-466', feature: 'Stretches reference list', title: 'On a real phone: look up a stretch, fold a group, keep it folded, open a video and add a stretch', persona: 'recipe-collector', brief: 'stretch-reference-list', device: true,
  steps: [
    'On your phone open Board, Stretches. Look at the day tabs and the list.',
    'Tap a group header to fold it. Close the app completely, open it again and go back to Board, Stretches.',
    'Tap the play icon on Hamstring stretch, then come back.',
    'Press + New stretch, name it "Hip Opener", press Save, and find it on the list.',
    'Scroll the day and tap a group header and a row name with your thumb.',
  ],
  expected: [
    'Today\'s tab is marked and selected, nothing has a tick box, and the groups are short rows you can read at a glance.',
    'The group is still folded after reopening the app.',
    'The video opens in a new tab or the video app.',
    'Hip Opener is in the list under a group, with a play icon only if you gave it a link.',
    'Every header, name and play icon is easy to hit and the page never scrolls sideways.',
  ],
};

export default scenario;
