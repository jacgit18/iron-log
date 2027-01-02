import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-554', feature: 'AI assistant', title: 'Search History, delete one conversation and bring it back with Undo, then delete it for good and see it stay gone after a reload', persona: 'assistant-tester', brief: 'ai-assistant-chat-restyle-history',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY) and two saved conversations (as in the previous scenarios: one that starts "Which exercises have stalled?", one that starts "How many sets did I do for chest this month?"). Open the assistant and press "History". History syncs with the account: if it holds other chats, delete them first.',
    'Type "chest" in the box "Search conversations".',
    'Clear the search box. Press the delete button of the stalled-lifts row ("Delete Which exercises have stalled?").',
    'Press "Undo" within 5 seconds.',
    'Press "Delete Which exercises have stalled?" again and wait about 6 seconds without pressing anything.',
    'Close the sheet, reload the page, open the assistant and press "History".',
  ],
  expected: [
    'Step 1: both rows under "Today". (draft: labels not checked)',
    'Step 2: only the chest row stays in the list.',
    'Step 3: the row goes and a notice "Deleted “Which exercises have stalled?”." with an "Undo" button shows for 5 seconds.',
    'Step 4: the row is back where it was.',
    'Step 5: the row goes, the notice shows and then disappears; the row does not come back.',
    'Step 6: only the chest row is listed; the deleted one is still gone.',
  ],
};

export default scenario;
