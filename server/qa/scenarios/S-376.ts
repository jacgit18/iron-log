import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-376', feature: 'Stretches skip and links', title: 'Every video link on Stretches is the same round play button', persona: 'recipe-collector', brief: 'stretch-skip-links-steps',
  steps: [
    'Open Board, Stretches and find "Hamstring stretch" on its day. Look at the link beside its name.',
    'Open Program, Stretches, edit "Hamstring stretch", under "Progression steps" press Add step twice, name them and give the first a video link, then Save. Back on the board, look at the step\'s play button.',
    'Press All steps and look at the play button on the list line.',
    'Tap each play button.',
  ],
  expected: [
    'The link is a round play button, with no underlined text link.',
    'The step\'s play button looks and measures the same as the one on the stretch row (round, 44 px).',
    'The list line has a round play button of the same size.',
    'The video opens in a new tab. A screen reader announces the site and the stretch or step name.',
  ],
};

export default scenario;
