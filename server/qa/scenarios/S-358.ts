import type { Scenario } from '../scenarios.ts';

// ---- Terms ----
const scenario: Scenario = {
  id: 'S-358', feature: 'Terms', title: 'A first sign-in records the acceptance and opens the app', persona: 'new-user', brief: 'terms-acceptance',
  steps: [
    'On the sign-in page tick the box and press Sign in with Google with an account that has never used the app. (Test accounts count as accepted, so use a real sign-in.)',
    'When Google sends you back, look at what opens.',
  ],
  expected: [
    'The app opens straight away with no "Before you continue" screen: the tick made on the sign-in page was recorded on return.',
    'Signing out and in again later does not ask again.',
  ],
};

export default scenario;
