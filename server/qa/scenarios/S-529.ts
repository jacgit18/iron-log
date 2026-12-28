import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-529', feature: 'Assistant button', title: 'A draft card survives closing and reopening the chat, with its Save state; Open in the editor closes the chat and opens Program', persona: 'assistant-tester', brief: 'ai-assistant-floating-button', edge: true,
  steps: [
    'Needs the assistant key set on QA; this spends real model money (about $0.10). Note how many programs are under Program, Saved. Open the Program tab, press the round assistant button, press "Draft a program" (the request form takes the place of the chat), choose Days a week 3 and press "Draft it". Wait for the card in the chat.',
    'Close the chat ("Close the assistant") without pressing anything on the card, open the Progress tab and press the round button again.',
    'Press "Save as a new program" on the card, close the chat and press the round button again.',
    'Press "Open in the editor" on the card.',
  ],
  expected: [
    'Step 1: the form closes as the chat comes back, your request shows as a message, and a card appears with "Save as a new program", "Change this draft" and "Discard", and the line "Not saved yet. Leaving this page or starting a new conversation loses it."',
    'Step 2: the same card is there, still not saved (the Save and Discard buttons are present), and no second draft was made.',
    'Step 3: the card shows the saved state ("Saved as “…”. … It is in your program library.") with "Open in the editor"; no Save button; Program, Saved has exactly one more program than before, not two.',
    'Step 4: the chat closes and the Program tab opens on the new program in the editor.',
  ],
};

export default scenario;
