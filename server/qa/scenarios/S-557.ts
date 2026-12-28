import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-557', feature: 'AI assistant', title: 'Asking the assistant to change Program A when it holds a superset is refused in words, with no draft card', persona: 'assistant-tester', brief: 'ai-assistant-change-program', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model reads the request, so wording around the refusal may vary. This account\'s Program A has supersets and either/or cards. Open the Board, press the round assistant button ("Open the assistant") and press "Draft a program".',
    'In the form, choose "Program A" in "Start from".',
    'Look at the form.',
    'Type "drop a set from the first exercise on Day 1" in "What should change?" and press "Draft it".',
    'Wait for the answer and look at the chat.',
  ],
  expected: [
    'Step 2: "Start from" lists "New program", "Program A" and "Program B".',
    'Step 3: the first field now reads "What should change?" and the days, session length and equipment fields are gone; the note under the title says it reads Program A and that Program A stays as it is.',
    'Step 4: the form closes and your request shows in the chat as one message beginning "Change my Program A".',
    'Step 5: the assistant answers in plain words that Program A cannot be changed this way; expect "Program A has a superset or an either/or card, which a draft cannot hold yet; change it in the Program editor." (if another reason applies first, the sentence names that reason and also ends "change it in the Program editor."). No "Draft program" card shows and there is no Save button.',
  ],
};

export default scenario;
