import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-601', feature: 'Goes with combine', title: 'Undo puts the single food back; closing the sheet without Log changes nothing', persona: 'meal-planner', brief: 'goes-with-combine', edge: true,
  steps: [
    'Log Chili from Recipes, press "+ Rice" under "Goes with it:", then press Done in the Combine foods sheet without pressing Log. Open Daily, Nutrition and read today\'s rows.',
    'Log Chili again from Recipes, press "+ Rice", press "Log", then press "Undo" in the sheet. Close it and read today\'s rows.',
  ],
  expected: [
    'Step 1: today still has only the single Chili row (no Rice, no combined row).',
    'Step 2: after Undo the sheet says the single entry was put back; today has the Chili rows as before and no "Chili with Rice" row. If you edited the combined row before pressing Undo, Undo says it was changed and leaves both as they are.',
  ],
};

export default scenario;
