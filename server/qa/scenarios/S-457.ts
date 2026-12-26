import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-457', feature: 'Stretches reference list', title: 'A stretch row is its name, its note and a play link: the name opens the edit form, the play link opens the video', persona: 'recipe-collector', brief: 'stretch-reference-list',
  steps: [
    'Press Reset on Recipe collector first (switch to another account to do it), then switch back. It has a stretch with a video link (Hamstring stretch, under Post-workout, group Legs). The link goes to a placeholder video, so a YouTube error page is expected: only that a tab opens is checked.',
    'Open Board, Stretches and find Hamstring stretch on Monday. Look at the row.',
    'Tap the play icon on the row.',
    'Tap the name Hamstring stretch, change its Note, press Save and read the row.',
  ],
  expected: [
    'The row holds the stretch name, its note under it if it has one, and a round play icon at the right. Nothing else: no tick box. The row is at least 44 px tall, with a hairline between rows.',
    'The video opens in a new tab. The icon is at least 44 px and a screen reader announces the site and the stretch name.',
    'The form opens titled Edit stretch. After Save the new note shows under the name on every day the stretch is on.',
  ],
};

export default scenario;
