import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-429', feature: 'AI assistant', title: 'New conversation clears the chat, and closing the sheet resumes it, with the answer kept in History on the account', persona: 'assistant-tester', brief: 'ai-assistant',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the Assistant sheet (press the round assistant button at the bottom-right). Note there is no "New conversation" button yet.',
    'Press the suggestion "Which exercises have stalled?" and wait for the answer.',
    'Press "New conversation".',
    'Ask the same suggestion again, wait for the answer, press "Close the assistant", then press the assistant button again.',
    'Press the "History" button in the sheet header.',
  ],
  expected: [
    'Step 1: no "New conversation" button is shown, and the sheet shows "Try one of these".',
    'Step 2: the question and answer show, and the button "New conversation" (with a plus icon) appears at the right of the heading row.',
    'Step 3: the conversation is gone, "Try one of these" is back, and the box "Your question" is ready.',
    'Step 4: the reopened sheet shows the same question and answer again (closing the sheet keeps the conversation until a reload or New conversation) (the second conversation).',
    'Step 5: History lists the first conversation (the one you cleared with "New conversation") and the second one, and the line at the bottom reads "Saved to your account and shown on all your devices. Up to 30 conversations."',
  ],
};

export default scenario;
