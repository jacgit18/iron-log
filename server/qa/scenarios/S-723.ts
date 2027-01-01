import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-723', feature: 'AI assistant', title: 'A saved draft card arrives in the other browser as saved, and a discarded one stays discarded', persona: 'assistant-tester', brief: 'assistant-history-sync', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers. Sign in as Assistant tester in two browsers (1 and 2). In browser 1 open the assistant, press "History", press "Clear all" and "Clear all history" if shown, and press "Back to the chat".',
    'In browser 1 press "New conversation" if shown, tick the box about Anthropic if it is not ticked, press "Draft a program", fill the form, press "Draft it", and on the draft card press "Save as a new program". Note the program name.',
    'In browser 1 press "New conversation", press "Draft a program" again, press "Draft it", and on the new card press "Discard".',
    'Reload browser 2 (again after a few seconds if needed), open the assistant, press "History" and open each of the two conversations in turn.',
  ],
  expected: [
    'Step 2: the card says "Saved as" with the program name and has "Open in the editor".',
    'Step 4: both rows are listed. The saved one has the "Draft" tag; opened, its card says "Saved as" with the same program name, has "Open in the editor" and no button to save it again.',
    'Step 4: the other conversation shows its messages with no draft card.',
    'Step 4: the Program tab in browser 2 has the saved program once.',
  ],
};

export default scenario;
