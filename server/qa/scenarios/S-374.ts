import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-374', feature: 'Stretch progression steps', title: 'The step marker is one calm block: caption, step name with play button and round arrows, track, All steps', persona: 'superset-builder', brief: 'stretch-skip-links-steps',
  steps: [
    'Open Program, Stretches, and edit a stretch (or add one). Under "Progression steps" press Add step three times, name the rows, and give the second a video link. Save.',
    'Open Board, Stretches and find the stretch. Press the round Next arrow once.',
    'Press All steps.',
    'Press All steps again to close the list, then reload the page.',
  ],
  expected: [
    'The marker shows the caption "STEP 1 OF 3" (small capitals), the first step\'s name as the headline with the round Back and Next arrows on its right, and a track of three segments with the first one coloured. Back is greyed out.',
    'The caption reads "STEP 2 OF 3", the headline is the second step\'s name with a round play button before the arrows, and the track has the first segment filled darker and the second coloured.',
    'The button keeps the name "All steps" and its arrow turns up. A numbered list opens: step 1 shows a check mark, step 2 is highlighted, step 3 shows its number; only the second line has a play button.',
    'The list closes and the button reads "All steps" again. After the reload the stretch is still on step 2.',
  ],
};

export default scenario;
