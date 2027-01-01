import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-344', feature: 'Joined week and day tabs', title: 'Board on a phone: a typed body weight survives a rotation, and Undo after Save brings it back', persona: 'heavy-logger', brief: 'board-card-filters-weight', edge: true,
  steps: [
    'On a phone (375 px wide) open Board, press Next week so Body weight has no entry yet, and type a weight in the Body weight box in the card without saving.',
    'Rotate the phone to landscape (or widen the window past 700 px) and back.',
    'Press Save.',
    'In the "Body weight saved" notice press Undo.',
  ],
  expected: [
    'The box is under the day tabs inside the card.',
    'The half-typed number is still in the box after turning the phone and back; no second Body weight row appears anywhere on the Board.',
    'The Body weight row leaves the card with no empty gap, and the notice offers Undo. There is no saved line and no Edit button.',
    'The box comes back with the typed number in it, and the weigh-in is gone.',
  ],
};

export default scenario;
