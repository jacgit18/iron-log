import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-380', feature: 'Stretches board', title: 'Program tab has no Stretches section, and the old address opens the Stretches board', persona: 'superset-builder', brief: 'stretch-board-add-no-library', edge: true,
  steps: [
    'Open the Program tab and read the section tabs.',
    'In the address bar change the end to #/program/stretches and press Enter.',
  ],
  expected: [
    'The tabs are Programs, Exercises, Saved, Compare, Tips on a computer (Programs, Exercises, Tips on a phone). There is no Stretches tab.',
    'The Board opens on Stretches and the address now ends in #/board/stretches.',
  ],
};

export default scenario;
