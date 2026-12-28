import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-530', feature: 'Assistant button', title: 'The chat names the screen you asked from and offers suggestions that fit it', persona: 'assistant-tester', brief: 'ai-assistant-floating-button',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the Progress tab, press the round assistant button ("Open the assistant") and read the line under the heading "Assistant" and the "Try one of these" buttons. Close the chat.',
    'Open the Program tab, press the round button and read the same line and buttons. Close the chat.',
    'Open the Board and do the same.',
    'Open the Progress tab again, open the chat and press one suggestion.',
  ],
  expected: [
    'Step 1: the line reads "Asking from Progress" and the suggestions are "Which exercises have stalled?", "What are my recent personal bests?" and "How often have I trained this month?", then "Draft a program".',
    'Step 2: the line reads "Asking from Program" and the suggestions are "Is my program balanced across muscle groups?", "How many sets per week do I do for each muscle?" and "Which exercises in my program have I not logged lately?", then "Draft a program".',
    'Step 3: the line reads "Asking from the Board" and the suggestions are "What is on my program this week?", "Which exercises have stalled?" and "What did I lift last session for my first exercise today?", then "Draft a program".',
    'Step 4: the question is asked as written; the line is only a label and the answer is the same kind as before (nothing new is sent to the model).',
  ],
};

export default scenario;
