import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-434', feature: 'AI assistant', title: 'Draft a program: a 4-day request gives a card made only of your own exercises, with no repeat in a day', persona: 'assistant-tester', brief: 'ai-assistant-phase-2',
  steps: [
    'Needs the assistant key set on QA; this scenario spends real model money (about $0.10). Open the Assistant page and press "Draft a program".',
    'Choose Days a week 4, Session length 60 minutes, type the goal "build muscle" and press "Draft it".',
    'Wait for the card (up to about a minute). Open each day on the card.'
  ],
  expected: [
    'Step 1: the form opens.',
    'Step 2: your request appears as a message and the line "Drafting from your exercise library…" shows while it works.',
    'Step 3: a card titled with the draft\'s name says "4 days, N exercises, from your own library." Each "Day n: title" button opens a list of exercises you own, each with a prescription like "3 × 8" or "2 × 30 s", no exercise twice in a day. The first day starts open. The card says "Not saved yet. Leaving this page or starting a new conversation loses it." and has "Save as a new program" and "Discard". If something was left out the card says "I left out ...".'
  ],
};

export default scenario;
