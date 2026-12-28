import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-546', feature: 'AI assistant', title: 'Clear all history asks first, then empties the list and shows the empty state', persona: 'assistant-tester', brief: 'ai-assistant-chat-restyle-history', edge: true,
  steps: [
    'Needs at least one saved conversation (see S-542). Open the assistant and press "History".',
    'Press "Clear all history", then cancel the question that follows.',
    'Press "Clear all history" again and confirm.',
    'Look at the History view, then press "Back to the chat" and ask any question. Wait for the answer and press "History".',
  ],
  expected: [
    'Step 2: a confirm question shows before anything is removed; after you cancel, the list is unchanged. (draft: labels not checked, including the confirm wording)',
    'Step 3: the list empties.',
    'Step 4: the empty state "Your conversations will show here" with a "New conversation" button; no error. After the new question, History shows one row under "Today" again.',
  ],
};

export default scenario;
