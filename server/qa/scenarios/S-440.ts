import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-440', feature: 'AI assistant', title: 'Draft a program: the fourth draft in a conversation is refused in words', persona: 'assistant-tester', brief: 'ai-assistant-phase-2',
  steps: [
    'Needs the assistant key set on QA; this spends real model money (3 drafts). Make three drafts in one conversation (the form, or "Draft me a 3-day program" three times).',
    'Ask for a fourth.'
  ],
  expected: [
    'Step 1: three cards appear.',
    'Step 2: the assistant answers "You have made 3 drafts in this conversation. Start a new conversation to make another." and no new card appears. The "Draft a program" button is disabled.'
  ],
};

export default scenario;
