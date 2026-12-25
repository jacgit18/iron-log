import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-373', feature: 'Stretches skip and links', title: 'Skipped day edge cases: a day with no warm-up items, and the warm-up sheet on a skipped day', persona: 'superset-builder', brief: 'stretch-skip-links-steps', edge: true,
  steps: [
    'Open Board, Stretches. On a day that has warm-up items, tap one item\'s name, set How often to Pick days, make sure every day except Sat is pressed and Sat is not (press or clear days as needed), and press Save.',
    'Go to Saturday and tick its Skip box.',
    'On the first day (which has warm-up items), tick Skip, then tap a warm-up item\'s name.',
    'Press Cancel, then untick Skip.',
  ],
  expected: [
    'The item is missing from Saturday\'s Warm-up and still shows on the days you left on.',
    'If nothing is on Saturday the Warm-up says "Nothing on Saturday. Tap a warm-up name to change its days." There is no "Skipped with the day" text, because there is nothing to show.',
    'Edit warm-up opens on the skipped day and its fields all work (name, description, How often, Remove); the card keeps "Skipped with the day" behind the sheet.',
    'Back on the card the items are ticked and dimmed again while the day is skipped. After unticking Skip they show the ticks stored before.',
  ],
};

export default scenario;
