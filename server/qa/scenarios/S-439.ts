import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-439', feature: 'AI assistant', title: 'Draft a program: Discard, a reload and New conversation keep no draft', persona: 'assistant-tester', brief: 'ai-assistant-phase-2',
  steps: [
    'Needs a draft card (scenario S-434). Press "Discard".',
    'Make another draft, then reload the page.',
    'Make another draft and press "New conversation".'
  ],
  expected: [
    'Step 1: the card disappears and nothing was saved (Program, Saved is unchanged).',
    'Step 2: after the reload the page is empty; there is no card.',
    'Step 3: the conversation and the card are gone.'
  ],
};

export default scenario;
