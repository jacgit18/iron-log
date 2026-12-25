import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-435', feature: 'AI assistant', title: 'Draft a program: Save adds exactly one new program; the Board, Program A and B and the log are unchanged and there is no Load button', persona: 'assistant-tester', brief: 'ai-assistant-phase-2',
  steps: [
    'Needs a draft card (scenario S-434). First note what the Board shows for this week and how many programs are under Program, Saved.',
    'On the card press "Save as a new program".',
    'Press "Open in the editor", then look at Program, Saved and the Board.'
  ],
  expected: [
    'Step 1: you have the Board and the saved count to compare with.',
    'Step 2: the card says "Saved as “<title> (draft)”. It is in your program library." and shows only "Open in the editor"; there is no Load into A or B button and no Save button.',
    'Step 3: the Program tab opens on the new program; Saved has exactly one more program than before; the Board, Program A and Program B look exactly as before. A weight appears on a card only for an exercise you have logged before; otherwise it is empty.'
  ],
};

export default scenario;
