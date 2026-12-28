import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-529', feature: 'Assistant button', title: 'A draft card survives closing and reopening the chat, with its Save state', persona: 'assistant-tester', brief: 'ai-assistant-floating-button', edge: true,
  steps: [
    'Needs the assistant key set on QA; this spends real model money (about $0.10). Open the Program tab, press the round assistant button, press "Draft a program", choose Days a week 3 and press "Draft it". Wait for the card.',
    'Close the chat without pressing anything on the card, open the Progress tab and press the round button again.',
    'Press "Save as a new program" on the card, close the chat and press the round button again.',
  ],
  expected: [
    'Step 1: a card appears with "Save as a new program" and "Discard", and the line "Not saved yet".',
    'Step 2: the same card is there, still not saved (the Save and Discard buttons are present), and no second draft was made.',
    'Step 3: the card shows the saved state ("Saved as ..." with "Open in the editor"); no Save button; Program, Saved has exactly one more program, not two.',
  ],
};

export default scenario;
