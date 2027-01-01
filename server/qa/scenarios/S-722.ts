import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-722', feature: 'AI assistant', title: 'A chat a phone kept before the update is added to the account on its first sync and shows on a desktop', persona: 'assistant-tester', brief: 'assistant-history-sync', device: true,
  steps: [
    'Can only be run once, around the release of this change: needs a real phone still running the build from before it (do not open or reload the app there after the deploy until step 2), signed in as Assistant tester, with at least one conversation under "History". Note the row titles. If no such phone exists, record it as not run.',
    'After the deploy, make one new chat on a desktop signed in to the same account ("How should I warm up before squats?"). Then open the app on the phone, let it update and sync (reload once if it says to update), open the assistant and press "History".',
    'On the desktop reload, open the assistant and press "History".',
  ],
  expected: [
    'Step 2: the phone lists its old conversations together with the desktop\'s one; none of them is missing or shown twice.',
    'Step 3: the desktop lists the same conversations, and an old phone one opens with its questions and answers.',
  ],
};

export default scenario;
