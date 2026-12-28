import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-537', feature: 'Assistant dictation', title: 'With the microphone blocked, or when nothing is said for 8 seconds, dictation says what happened and leaves the box as it was', persona: 'assistant-tester', brief: 'ai-assistant-voice-dictation', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY), Chrome with a microphone and a connection. In the browser\'s site settings for the QA address set Microphone to Block. Open the chat, type "Hello" in the box "Your question" and press the mic button ("Dictate").',
    'Press the mic button again.',
    'Set Microphone back to Allow and reload. Open the chat, type "Hello" and press "Dictate", then stay silent for about 10 seconds.',
  ],
  expected: [
    'Step 1: the notice "The microphone is blocked. Allow it for this site in your browser’s settings, then try again." shows above the box, nothing keeps listening and the box still reads "Hello".',
    'Step 2: the same notice shows again (asking again is the browser\'s rule).',
    'Step 3: after about 8 seconds listening stops by itself with "I didn’t hear anything. Try again, or type your question."; the box still reads "Hello" and typing works.',
  ],
};

export default scenario;
