import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-465', feature: 'Stretches reference list', title: 'Help describes Stretches as a list to look up and the Warm-up entry no longer says tick or Add', persona: 'recipe-collector', brief: 'stretch-reference-list', edge: true,
  steps: [
    'Open Board and press Help at the top. Read the Board item under "Where things are", then find the "Warm-up" entry among the words.',
  ],
  expected: [
    'The Board item says "In Stretches, each day is a short list to look up: tap a group’s name to fold it, Collapse all folds every group, and the play icon opens the video. Nothing there is ticked." It no longer mentions a Skip box.',
    'The Warm-up entry says the stretches in a group named Warm-up come first on each day "as a group like the others", to tap a name to edit it and the play icon for the video, and to add one with + New stretch and the group Warm-up. The words "Tick" and "press Add on the card" are gone.',
  ],
};

export default scenario;
