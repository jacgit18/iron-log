import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-508', feature: 'AI assistant', title: 'Draft a program: the privacy page and the sheet note name drafting', persona: 'assistant-tester', brief: 'ai-assistant-phase-2',
  steps: [
    'Open the Assistant sheet and read the small note at the bottom of the conversation (visible with no fold).',
    'Open the Privacy Policy (the link in Settings under Usage, or the address /privacy.html) and find the section "The assistant (a test feature, not open to most accounts)".'
  ],
  expected: [
    'Step 1: the note says it can draft a program using your library, the exercise catalog and a few new exercises it proposes, which you may save or discard, and that a draft request sends your library\'s exercise names, the words it searches the catalog for and the answers you give.',
    'Step 2: the section says the assistant can read your data and draft a program for you to look at, that it saves nothing unless you tap Save, and what a draft request sends.'
  ],
};

export default scenario;
