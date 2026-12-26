import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-366', feature: 'Stretch progression steps', title: 'One step is refused, a shorter list keeps the step in range, and clearing the box ends the progression', persona: 'superset-builder', brief: 'stretches-board-consistency', edge: true,
  steps: [
    'Edit a stretch that has five steps and is on Step 5. Replace the steps with one line and press Save.',
    'Replace them with three lines and Save. Look at the stretch on the Stretches board.',
    'Edit it again, clear the Progression steps box and Save.',
  ],
  expected: [
    'The sheet stays open and says "Give at least 2 steps, one per line, or clear the box for no steps."',
    'The pill reads "Step 3 of 3" (the step moved back into the list), Next is disabled.',
    'The marker is gone and the stretch is an ordinary row; its day tick box and video link still work.',
  ],
};

export default scenario;
