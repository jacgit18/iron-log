import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-600', feature: 'To-do goals', title: 'The hub tile counts only open goals: empty reads 0 open, ticking a goal lowers it, Undo raises it', persona: 'new-user', brief: 'progress-goals-and-tips-cleanup', edge: true,
  steps: [
    'On a phone (a window under 1280 px) open Progress and read the To-do goals tile on a fresh account.',
    'Press the tile and read the sentence under the add box.',
    'Add "Jump rope" and "Strict pull-up", press Back (the Progress button) and read the tile.',
    'Press the tile, tick "Jump rope" and press Back; read the tile.',
    'Press the tile, open the Done list, untick "Jump rope" and press Back; read the tile.',
  ],
  expected: [
    'The tile reads "0 open".',
    'The empty page says what the list is for and to type a goal above and press Enter; there is no Done list.',
    'After adding two goals the tile reads "2 open".',
    'After ticking "Jump rope" the tile reads "1 open" (done goals are not counted).',
    'After unticking it in the Done list the tile reads "2 open" again.',
  ],
};

export default scenario;
