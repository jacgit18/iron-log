// Holds the CI worker count of the sharded browser tests (CI audit, 2026-12-01). Local runs keep Playwright's default.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('playwright.config.js', () => {
  it('uses 3 workers on CI and the default elsewhere', () => {
    expect(readFileSync('playwright.config.js', 'utf8')).toContain('workers: process.env.CI ? 3 : undefined,');
  });
});
