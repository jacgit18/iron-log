import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-407', feature: 'Log sheet phase hint', title: 'A phase with no session of its own says what you last lifted in another phase; the target stays the program weight', persona: 'paid-monthly', brief: 'feature-map',
  steps: [
    'In the Program tab add an exercise "QA rear delt fly" to Day 1 with Program phase Hypertrophy and Weight 15, and the same exercise to Day 2 with Program phase Strength and Weight 20. Save each.',
    'On the Board open Day 1, press Log on "QA rear delt fly", look at the line under Target, change nothing else, set every set weight to 25 and press Save.',
    'Open Day 2, press Log on "QA rear delt fly" and look at the lines under Target.',
    'In that sheet change the Phase dropdown to Hypertrophy, then back to Strength.',
    'Save the Day 2 log (Strength) at 40 lb, then press Log on "QA rear delt fly" on Day 2 again (Edit if it says so) and look under Target.',
  ],
  expected: [
    'Step 2: no extra line under Target (nothing is logged in any phase yet).',
    'Step 3: Target shows 20 lb with "program", and a second note line reads "Last in Hypertrophy: 25 lb".',
    'Step 4: with Hypertrophy shown the "Last in" line is gone (that phase has a session) and Target reads 25 lb, last session; back on Strength it returns.',
    'Step 5: once Strength has a session of its own, the "Last in" line is gone.',
  ],
};

export default scenario;
