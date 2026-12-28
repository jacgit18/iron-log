import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-544', feature: 'AI assistant', title: 'A conversation with a saved draft card reopens from History with a "Draft" tag and the card shown as saved, with no second Save', persona: 'assistant-tester', brief: 'ai-assistant-chat-restyle-history', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers. Open the assistant, press "Draft a program", fill the form and ask for a draft. When the draft card shows, save it with the card\'s save button. Note the program name on the card.',
    'Press "New conversation", press "History" and look at the list.',
    'Press the row with the "Draft" tag.',
    'Look at the draft card in the chat.',
  ],
  expected: [
    'Step 1: the card shows as saved. (draft: labels not checked; the Draft a program form fields and the card\'s save wording must be taken from the build)',
    'Step 2: the row has the "Draft" tag next to its title.',
    'Step 3: the chat shows the conversation again, with the draft card in it.',
    'Step 4: the card shows as saved, with the same program name and the rows it showed when saved; there is no button to save it a second time. The new program is not duplicated in the Program tab.',
  ],
};

export default scenario;
