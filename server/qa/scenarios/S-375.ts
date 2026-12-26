import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-375', feature: 'Stretch progression steps', title: 'Step marker ends: Back and Next stop at the first and last step, and a step with no link has no play button', persona: 'superset-builder', brief: 'stretch-skip-links-steps', edge: true,
  steps: [
    'Use a stretch with three steps where only the second step has a video link (see the previous scenario). On the board it is on step 1: press the Back arrow.',
    'Press Next twice to reach step 3, then press Next once more.',
    'Look at steps 1 and 3 against step 2.',
    'Edit the stretch and give it a very long step name (60 characters), then look at the board on a narrow phone width.',
  ],
  expected: [
    'Nothing happens; the caption stays "STEP 1 OF 3" and Back is dimmed.',
    'The caption reads "STEP 3 OF 3", all three track segments are filled, and the last press does nothing; Next is dimmed.',
    'On steps 1 and 3 there is only Back and Next on the name line; on step 2 a round play button sits beside them.',
    'The long name wraps onto more lines and nothing is cut off; the arrows stay round and at least 44 px.',
  ],
};

export default scenario;
