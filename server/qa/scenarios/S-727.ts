import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-727', feature: 'AI assistant', title: 'History and the privacy page say chats are saved to the account and shown on all devices', persona: 'assistant-tester', brief: 'assistant-history-sync',
  steps: [
    'Open the assistant, press "History" and read the line at the bottom of the view.',
    'If "Clear all" is shown, press it, then "Clear all history", and read the empty view.',
    'Open the address /privacy.html, read the line under the title, and find "Your History." in the section "The assistant (optional)".',
    'On the same page read the row about assistant History in "How long we keep it".',
  ],
  expected: [
    'Step 1: the line reads "Saved to your account and shown on all your devices. Up to 30 conversations."; nothing says history is kept on this device only.',
    'Step 2: under "Your conversations will show here" it reads "Each chat is saved to your account after every answer and shows on your devices."',
    'Step 3: the line reads "Last updated: 1 January 2027 · Version 1.28". The paragraph says conversations are saved to your account on the servers, can hold health figures, are kept up to 30, that deleting or clearing removes their words from the servers straight away (backups within 30 days) and from other devices at their next sync, and that History is not in the export file or the backup copies.',
    'Step 4: the row says a conversation is kept until you delete it, it drops out of the latest 30, you erase your data or you delete your account.',
  ],
};

export default scenario;
