import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-534', feature: 'Assistant dictation', title: 'The mic button in the chat box starts and stops dictation by tap; the words land after what is typed and nothing is sent', persona: 'assistant-tester', brief: 'ai-assistant-voice-dictation',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY), Chrome or Safari with a microphone, and a connection. Open the Progress tab, press the round assistant button ("Open the assistant") and look at the question box and the buttons beside it.',
    'Type "How often" in the box "Your question".',
    'Press the mic button ("Dictate"), allow the microphone if the browser asks, and say "have I trained this month".',
    'While it listens, look at the mic button, the line above the box and the box.',
    'Press the mic button again ("Stop dictating").',
    'Look at the box and at the conversation above it, then fix one word by typing in the box.',
  ],
  expected: [
    'Step 1: the box shows the hint "Type, or hold the star and talk"; a round mic button ("Dictate") sits between the box text and "Send". (In a browser with no speech recognition, such as Firefox, there is no mic button and the hint reads "Ask about your training, food or exercises".)',
    'Step 3: the browser may ask for the microphone once; after you allow it, listening starts.',
    'Step 4: the line "Listening… tap the mic to stop" shows above the box, the mic button is pressed and now named "Stop dictating", and your words appear in the box live after "How often", with one space between.',
    'Step 5: listening stops; the line goes away and the button is named "Dictate" again; the words stay in the box.',
    'Step 6: the box holds "How often have I trained this month" (or what the browser heard); nothing was sent (the conversation is still empty, with "Try one of these"); typing edits the words and "Send" is enabled.',
  ],
};

export default scenario;
