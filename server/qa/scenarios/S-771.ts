import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-771', feature: 'Planned-sets label and less text', title: 'Settings App panels drop the saved-on-this-device lines; the usage counts text is unchanged', persona: 'superset-builder', brief: 'ui-copy-trim',
  steps: [
    'Open Settings and press App in the row of group buttons.',
    'Read the panels Text spacing, Rest timer alert (not drawn in a browser that cannot show notifications) and Alerts when Loadbearer is closed, down to the last line of each.',
    'Read the panel Usage counts (optional).',
  ],
  expected: [
    'None of the three panels in step 2 has the line "Saved on this device only."; their checkboxes and other text are still there.',
    'The Usage counts paragraph still starts "Off unless you turn it on." and still has "Saved on this device only." just before the Privacy Policy link.',
  ],
};

export default scenario;
