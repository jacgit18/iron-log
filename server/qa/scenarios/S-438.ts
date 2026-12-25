import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-438', feature: 'AI assistant', title: 'Draft a program: the privacy page and the page note name drafting', persona: 'assistant-tester', brief: 'ai-assistant-phase-2',
  steps: [
    'Open the Assistant page and read the grey note under the heading.',
    'Open the Privacy Policy (the link in Settings under Usage, or the address /privacy.html) and find the section "The assistant (a test feature, not open to most accounts)".'
  ],
  expected: [
    'Step 1: the note says it can also draft a program from your own library, which you may save or discard, and that a draft request sends your library\'s exercise names and the answers you give.',
    'Step 2: the section says the assistant can read your data and draft a program for you to look at, that it saves nothing unless you tap Save, and what a draft request sends.'
  ],
};

export default scenario;
