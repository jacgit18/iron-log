import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-724', feature: 'AI assistant', title: 'Deleting a chat, or clearing all History, removes it in the other browser too', persona: 'assistant-tester', brief: 'assistant-history-sync',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Sign in as Assistant tester in two browsers (1 and 2). In browser 1 open the assistant, tick the box about Anthropic if it is not ticked, and make two conversations, pressing "New conversation" between them: "How should I warm up before squats?" and "How long should I rest between heavy sets?".',
    'Reload browser 2, open the assistant and press "History"; check both rows are there.',
    'In browser 2 press the delete button of the warm-up row ("Delete How should I warm up before squats?") and let the "Deleted" notice go away without pressing "Undo".',
    'Reload browser 1, open the assistant and press "History".',
    'In browser 1 press "Clear all", read the question, and press "Clear all history".',
    'Reload browser 2, open the assistant and press "History".',
  ],
  expected: [
    'Step 3: the row goes, and a notice starting "Deleted" with "Undo" shows for about 5 seconds.',
    'Step 4: the warm-up conversation is gone; the rest one is still listed.',
    'Step 5: the question reads "Clear all history? This removes every saved conversation from all your devices." and the list empties.',
    'Step 6: browser 2 shows "Your conversations will show here"; none of the deleted conversations is back, also after another reload.',
  ],
};

export default scenario;
