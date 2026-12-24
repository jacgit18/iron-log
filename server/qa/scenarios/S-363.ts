import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-363', feature: 'Stretch progression steps', title: 'Type the steps of a stretch, then move through them on the Stretches board', persona: 'superset-builder', brief: 'stretches-board-consistency',
  steps: [
    'Program > Stretches > + New stretch. Name it "Pistol Squat Program". In Progression steps type five lines (Box Elevated Lowering, Box Elevated Raising, Hand-on-wall, TRX Assisted, Barbell). Save.',
    'Board > Stretches. Find Pistol Squat Program on a day. Read the pill, then press Next twice.',
    'Press All steps. Then tick the stretch on that day.',
    'Reload the page.',
  ],
  expected: [
    'The new stretch is saved and Edit shows the five lines again.',
    'The pill first reads "Step 1 of 5 · Box Elevated Lowering" with a thin bar and Back disabled, then "Step 3 of 5 · Hand-on-wall"; the bar is longer.',
    'All five steps are listed with step 3 highlighted; ticking the day does not change the step, and every other day shows the same step.',
    'After the reload the pill still reads Step 3 of 5.',
  ],
};

export default scenario;
