import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-387', feature: 'Exercise progression steps', title: 'One named step, a link without a name and a bad link are refused', persona: 'superset-builder', brief: 'exercise-progression-steps', edge: true,
  steps: [
    'Settings > Your exercises. Press + New exercise. In Name type "Row Progression". Tap the bar "Progression steps (optional)".',
    'Type "Table row" as step 1 and leave step 2 empty. Press Save.',
    'Type "https://youtu.be/abc123" in "Step 2 video link" and leave "Step 2 name" empty. Press Save.',
    'Type "Ring row" as step 2 and replace the link with "not a link". Look under the rows, then press Save.',
    'Press Cancel. Look for Row Progression in the Exercises list.',
  ],
  expected: [
    'First Save: the message "Give at least 2 steps, or remove them all for no steps." and the form stays open.',
    'Second Save: "Give step 2 a name."',
    'With the bad link, a line under the rows reads "Step 2: video link should start with http:// or https://" before you press Save, and Save shows the same message.',
    'After Cancel, Row Progression is not in the Exercises list.',
  ],
};

export default scenario;
