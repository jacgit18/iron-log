import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-385', feature: 'Exercise progression steps', title: 'Add an exercise with five progression steps and find them again', persona: 'superset-builder', brief: 'exercise-progression-steps',
  steps: [
    'Program tab. Press + Add exercise. In the Exercise box type "Pull-up Progression".',
    'Find the bar "Progression steps (optional)" in the form. Read the count at its right, then tap the bar.',
    'Type the names Dead hang, Scapular pull-up, Negative pull-up, Band-assisted pull-up and Pull-up into the step boxes. Press Add step for steps 3, 4 and 5.',
    'Read the count on the bar again, then press Save.',
    'Press + Add exercise again and type "Pull-up Progression" in the Exercise box. Look at the bar.',
    'Press Cancel. Reload the page, open Settings > Your exercises, press Edit Pull-up Progression and look at the bar.',
  ],
  expected: [
    'The bar is closed and shows "None". After the tap it opens with two empty rows, "Step 1 name" and "Step 2 name", each with a video link box and Up, Down and Remove buttons.',
    'After the five names the bar shows "5 steps". Up on step 1 and Down on step 5 are disabled.',
    'The form closes on Save. In the second form the bar opens by itself and shows "5 steps", with the five names in order.',
    'After the reload, the Edit form of the exercise shows the bar open with "5 steps" and the same five names in the same order.',
  ],
};

export default scenario;
