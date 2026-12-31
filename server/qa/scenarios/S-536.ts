import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-536', feature: 'Assistant dictation', title: 'The chat tells you that the browser\'s speech service hears the audio, and the mic is not drawn where the browser cannot do speech', persona: 'assistant-tester', brief: 'ai-assistant-voice-dictation',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). In Chrome or Safari open the Progress tab, press the round assistant button ("Open the assistant") and read the small print under the box "Your question".',
    'Close the chat, open the same QA page in Firefox (no speech recognition), sign in as the same account and open the chat.',
  ],
  expected: [
    'Step 1: two small lines show: "Your questions and the data each answer needs are sent to Anthropic; your name and email are not. Anything you type, such as what you ate, is sent too. For a nutrition question it sends only day totals and targets, never the names of what you ate." and "The mic uses your browser’s own speech service (for example Google in Chrome and Apple in Safari), which hears your voice; this app never receives or stores the audio."',
    'Step 2: there is no mic button, the second line is not shown and the box hint reads "Ask about your training, food or exercises".',
  ],
};

export default scenario;
