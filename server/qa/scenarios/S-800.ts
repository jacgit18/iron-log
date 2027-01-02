import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-800', feature: 'AI assistant', title: 'The privacy page says the saved kitchen goes to Anthropic with each question', persona: 'founder', brief: 'assistant-my-kitchen',
  steps: [
    'Open the address /privacy.html, read the line under the title and find the section "The assistant (optional)".',
  ],
  expected: [
    'Step 1: the version in the line under the title is higher than 1.28. The section says that the kitchen you saved (appliances, their modes and your note) is sent to Anthropic with every assistant question, general ones included.',
  ],
};

export default scenario;
