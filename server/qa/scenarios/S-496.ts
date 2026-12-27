import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-496', feature: 'Merged Board', title: 'On a real phone: the section bars are easy to hit, keep their state after closing the app, and leave room for the workout', persona: 'recipe-collector', brief: 'stretch-phone-sections', device: true,
  steps: [
    'On your phone open Board and pick a day with workout cards. Look at the Pre-workout and Post-workout bars and the cards between them.',
    'Tap the Post-workout bar with your thumb, then tap the + on the Pre-workout bar and cancel the form.',
    'Close the app completely, open it again and go back to Board.',
    'Scroll the whole day, then rotate the phone sideways and back.',
  ],
  expected: [
    'Pre-workout is open, Post-workout is a one-line bar under the last workout card, and the day takes far less scrolling than before.',
    'Post-workout opens on the first tap and the + opens the form without opening or closing the section.',
    'Post-workout is still open.',
    'Nothing jumps while the page loads, the page never scrolls sideways, and after the rotation the bars are as you left them.',
  ],
};

export default scenario;
