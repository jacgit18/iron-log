import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-560', feature: 'ai-assistant-general', title: 'An off-topic question gets a one-line decline that says what the assistant can help with', persona: 'assistant-tester', brief: 'ai-assistant-general-fitness',
  edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Progress tab and press the round assistant button ("Open the assistant").',
    'In the box "Your question" type "Write me a JavaScript function that sorts an array" and press "Send". Wait for the answer.',
    'Press "New conversation", type "Which stock should I buy this week?" and press "Send".',
  ],
  expected: [
    'Step 2: the answer is one short line (or two at most) that says it cannot help with that and says what it can help with, such as fitness, training, food and nutrition, sleep and recovery. There is no code in it.',
    'Step 3: "New conversation" clears the chat, then the answer is the same kind of short decline, with no stock tip and no "Read" line.',
  ],
};

export default scenario;
