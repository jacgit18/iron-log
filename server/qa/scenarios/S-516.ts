import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-516', feature: 'AI assistant', title: 'Ask a question: your message is a dark bubble you can read in light and dark, and the answer sits unboxed beside an avatar', persona: 'assistant-tester', brief: 'ai-assistant-chat-restyle-history',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Assistant page (Program tab, "Ask the assistant"). Use the colours button at the top of the screen so that its name reads "Colours: light. Switch to dark" (press it until it does).',
    'Look at the page before you ask anything.',
    'Press the suggestion "Which exercises have stalled?" and wait for the answer.',
    'Look at your message and at the answer in the light theme.',
    'Press the colours button until its name reads "Colours: dark. Switch to match this device", and look at your message and the answer again.',
    'Press the colours button once more to go back to your usual choice.',
  ],
  expected: [
    'Step 2: a round icon, the greeting "What do you want to know about your training?", one line under it about what the assistant reads, then "Try one of these" (no colon) with four question rows and a "Draft a program" row. Under the box there is one small line "Your questions and the data each answer needs are sent to Anthropic; your name and email are not." and a closed fold "What else it can do and send". There is no "New conversation" button and no long grey note under the title.',
    'Step 3: the greeting and the rows go away, your question shows, and the button "New conversation" appears at the right of the heading row.',
    'Step 4 (light): your question is white text on a dark slate bubble, with no yellow fill, easy to read. The answer is plain text with no box, beside a small round avatar, and under it a small "Read" line (no colon) with the chip "which lifts have stalled".',
    'Step 5 (dark): your question is near-white text on a slate bubble a little lighter than the page, still no yellow fill and easy to read; the answer text and avatar are readable on the dark page.',
    'Step 6: the colours button works and the page returns to that theme.',
  ],
};

export default scenario;
