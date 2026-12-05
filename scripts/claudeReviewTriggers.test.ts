// Holds when the paid Claude review runs (owner, 2026-12-05): only when a person adds a review: label. Between 2026-11-08 and 11-22 the review that
// ran on every opened PR failed each time and left a "did not run" comment.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const yml = readFileSync('.github/workflows/claude-review.yml', 'utf8');

describe('claude-review workflow', () => {
  it('starts on a label and nothing else', () => {
    const on = yml.slice(yml.indexOf('\non:\n') + 1, yml.indexOf('\npermissions:'));
    expect(on.trim()).toBe('on:\n  pull_request:\n    types: [labeled]');
  });

  it('runs only for a review: label, on a same-repository pull request from a person', () => {
    expect(yml).toContain(
      "if: ${{ github.event.pull_request.head.repo.full_name == github.repository && !endsWith(github.event.pull_request.user.login, '[bot]') && startsWith(github.event.label.name, 'review:') }}",
    );
  });

  it('shares one group across review: labels, apart from other labels', () => {
    expect(yml).toContain(
      "group: claude-review-${{ github.event.pull_request.number }}-${{ startsWith(github.event.label.name, 'review:') && 'review' || github.event.label.name }}",
    );
  });
});
