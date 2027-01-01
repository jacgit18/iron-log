import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-699', feature: 'AI assistant', title: 'Signing out removes the assistant conversations kept on this device', persona: 'heavy-logger', brief: 'ai-assistant-chat-restyle-history', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the Progress tab, press the round assistant button ("Open the assistant"), press "What are my recent personal bests?" and wait for the answer. Press "History" and check the conversation is listed.',
    'Close the chat, open the account menu at the top right and press "Sign out".',
    'Sign in again in the same browser, switch back to Heavy logger, open the assistant and press "History".',
  ],
  expected: [
    'Step 1: History lists the conversation.',
    'Step 2: you are signed out.',
    'Step 3: History shows "Your conversations will show here"; the earlier question is not there.',
  ],
};

export default scenario;
