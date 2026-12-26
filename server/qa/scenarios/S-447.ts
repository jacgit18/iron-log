import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-447', feature: 'stretch-phase', title: 'A day with nothing Pre-workout keeps its Pre-workout section with a one-line note; a skipped day hides both sections', persona: 'recipe-collector', brief: 'stretch-phase-field', edge: true,
  steps: [
    'Open Board, Stretches and look at Sunday. (Arm Circles is on Mon, Wed and Fri and Leg Swings on Tue and Thu, so Sunday has no Pre-workout stretch.)',
    'Tick Skip at the right end of the Sunday header.',
    'Untick Skip again.',
  ],
  expected: [
    'Sunday shows the Pre-workout header with the line "Nothing pre-workout on Sunday" under it, with no Warm-up or Leg Swings card. Only the Occasional Lunge Reach shows there (a card with an Occasional pill on a desktop-width window, a closed Occasional row on a phone). Post-workout shows its groups.',
    'The header reads Skipped, and Sunday shows "Skipped. It doesn’t count for or against this week." with neither Pre-workout nor Post-workout.',
    'Both sections come back as they were.',
  ],
};

export default scenario;
