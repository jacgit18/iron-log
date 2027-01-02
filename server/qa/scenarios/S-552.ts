import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-552', feature: 'AI assistant', title: 'Open a past conversation from History, read it and keep chatting; the one you left stays in History', persona: 'assistant-tester', brief: 'ai-assistant-chat-restyle-history',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the assistant. History syncs with the account, so chats from earlier runs may be there: first press "History", and if "Clear all" is shown press it, then "Clear all history", then "Back to the chat". Then ask "Which exercises have stalled?" and wait for the answer. Press "New conversation", then ask "How many sets did I do for chest this month?" and wait for the answer.',
    'Press "History" and press the row "Which exercises have stalled?".',
    'Look at the chat.',
    'Type "Thanks, and which one is closest to moving?" in the box "Your question" and press "Send". Wait for the answer.',
    'Press "History".',
  ],
  expected: [
    'Step 1: History will hold two conversations. (draft: labels not checked)',
    'Step 2: the view swaps back to the chat with the first conversation in it.',
    'Step 3: your first question and its answer show as they were, in the same bubbles; the box is empty and "Send" works.',
    'Step 4: your new question and a new answer are added under the old ones.',
    'Step 5: still two rows under "Today", not three: the stalled-lifts conversation (now with the follow-up) and the chest one, which you left and which was not lost.',
  ],
};

export default scenario;
