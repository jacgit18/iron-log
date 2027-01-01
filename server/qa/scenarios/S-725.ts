import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-725', feature: 'AI assistant', title: 'History is not in the export file, and Erase everything removes it in both browsers', persona: 'new-user', brief: 'assistant-history-sync',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Sign in as New user in two browsers (1 and 2). In browser 1 open the assistant, tick the box about Anthropic, ask "Is a zebra squat a real exercise?" and wait for the answer.',
    'Reload browser 2, open the assistant and press "History" to check the row is there.',
    'In browser 1 open Settings, Sync, backups & data, unfold "Save or load a file yourself", press "Export all data" and search the downloaded file for "zebra" (a Runner needs the owner\'s yes to download: without it, record this step as not run).',
    'In browser 1 go to Delete my data, type ERASE under "Erase everything in my account" and press "Erase everything permanently".',
    'After the reload, get back into the app in browser 1 (accept the terms if asked), open the assistant and press "History". Reload browser 2 and do the same.',
    'Afterwards reset New user in the QA picker.',
  ],
  expected: [
    'Step 3: the file does not contain "zebra": no assistant conversation is in it.',
    'Step 4: the page reloads, still signed in, with the note "Everything in your account was erased."',
    'Step 5: both browsers show "Your conversations will show here" and the zebra conversation is gone.',
  ],
};

export default scenario;
