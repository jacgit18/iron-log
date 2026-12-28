import { describe, expect, it } from 'vitest';
import { useAssistantHold } from './assistantHold.js';

describe('useAssistantHold', () => {
  it('is up only while a finger is down after a hold, and starts down', () => {
    expect(useAssistantHold.getState().holding).toBe(false);
    useAssistantHold.getState().set(true);
    expect(useAssistantHold.getState().holding).toBe(true);
    useAssistantHold.getState().set(false);
    expect(useAssistantHold.getState().holding).toBe(false);
  });
});
