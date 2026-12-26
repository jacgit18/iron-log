import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-447', feature: 'stretch-phase', title: 'A day with nothing Pre-workout keeps its Pre-workout section with a one-line note; a skipped day hides both sections', persona: 'heavy-logger', brief: 'stretch-phase-field', edge: true,
  steps: [
    'Open Board, Stretches and look at Monday. Make sure no stretch on Monday is set to Dynamic and that none is in a Warm-up group.',
    'Tick Skip at the right end of the Monday header.',
    'Untick Skip again.',
  ],
  expected: [
    'Monday still shows the Pre-workout header, with the line "Nothing pre-workout on Monday" under it and no card. Post-workout shows its groups.',
    'The header reads Skipped, and Monday shows "Skipped. It doesn’t count for or against this week." with neither Pre-workout nor Post-workout.',
    'Both sections come back as they were.',
  ],
};

export default scenario;
