import type { Scenario } from '../scenarios.ts';

// ---- Terms ----
const scenario: Scenario = {
  id: 'S-357', feature: 'Terms', title: 'The email-code form cannot be used with the box unticked', persona: 'new-user', brief: 'terms-acceptance', edge: true,
  steps: [
    'On the sign-in page tick the box, press Sign in with email and type an address.',
    'Untick the box before pressing Send code.',
  ],
  expected: [
    'Send code (and Send a new code, once a code was asked for) is greyed out while the box is unticked and works again when it is ticked.',
  ],
};

export default scenario;
