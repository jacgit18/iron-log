import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-557', feature: 'ai-assistant-general', title: 'A general exercise question is answered, and the answer says it is general information', persona: 'assistant-tester', brief: 'ai-assistant-general-fitness',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Progress tab and press the round assistant button ("Open the assistant").',
    'Read the line under the greeting "What do you want to know about your training?".',
    'In the box "Your question" type "Is the Bulgarian split squat better than the lunge?" and press "Send". Wait for the answer.',
    'Read the answer and the line under it.',
  ],
  expected: [
    'Step 2: the line reads "It reads your program, training log and exercise library when a question is about you, and answers general fitness and food questions too. It can also draft a new program for you to check."',
    'Step 3: your question shows with "Send" disabled while it waits, then an answer appears.',
    'Step 4: the answer is a few sentences or a short list that compares the two exercises; it does not refuse and does not say it can only talk about your own workouts. It says in plain words that this is general information and not from your data (any wording), and it names no study, author or statistic. There is no "Read" line with chips under it, because no data was looked up.',
  ],
};

export default scenario;
