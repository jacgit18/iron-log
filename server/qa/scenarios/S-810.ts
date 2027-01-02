import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-810', feature: 'AI assistant', title: 'New program offers "Describe what you want" at the top of Create a program', persona: 'new-user', brief: 'describe-a-program',
  steps: [
    'Open the Program tab and press New program.',
    'Read the top of the sheet, above "Start from".',
  ],
  expected: [
    'Step 1: the "Create a program" sheet opens.',
    'Step 2: under the title and above "Start from" there is a button "Describe what you want" with the line "The assistant drafts it. You review, then save." The choices under "Start from", the "Name" box, "Cancel" and "Create" are there as well.',
  ],
};

export default scenario;
