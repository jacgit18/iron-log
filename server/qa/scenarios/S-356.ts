import type { Scenario } from '../scenarios.ts';

// ---- Terms ----
const scenario: Scenario = {
  id: 'S-356', feature: 'Terms', title: 'Both sign-in buttons stay off until the Terms box is ticked', persona: 'new-user', brief: 'terms-acceptance',
  steps: [
    'Sign out from the account menu so the sign-in page shows, and look under the headline.',
    'Without ticking anything, try Sign in with Google and Sign in with email.',
    'Tick "I agree to the Terms of Use ... and the Privacy Policy ...", then untick it, then tick it again.',
    'Press the Terms of Use link and the Privacy Policy link.',
    'Reload the page.',
  ],
  expected: [
    'The box is unticked and the line "Tick the box to sign in." sits under it; both sign-in buttons are greyed out and do nothing.',
    'Ticking turns both buttons on and removes the line; unticking turns them off again.',
    'Each link opens its page in a new tab and the sign-in page is still there, with your tick unchanged.',
    'After the reload the box is unticked again.',
  ],
};

export default scenario;
