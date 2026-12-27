import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-506', feature: 'AI assistant', title: 'Draft a program: asking to make Day 3 shorter gives a new, valid card', persona: 'assistant-tester', brief: 'ai-assistant-phase-2',
  steps: [
    'Needs a draft card with at least 3 days (scenario S-504). In the box type "Make Day 3 shorter" and press Send.',
    'Look at the new card.'
  ],
  expected: [
    'Step 1: "Drafting your program…" shows, then a second card.',
    'Step 2: the new card has the same days with Day 3 having fewer exercises, and every exercise still marked In your library, Catalog or New, check this. The first card is still there.'
  ],
};

export default scenario;
