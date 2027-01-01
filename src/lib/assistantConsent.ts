// The one-time agreement to send health data to Anthropic, asked before the first question (privacy policy section 5, Art. 9(2)(a)). Kept on this device only.
// Pure functions: the key is read and written by store/assistantChat.ts. A changed label that asks for more needs a higher version, so everyone is asked again.

export const CONSENT_KEY = 'assistant-consent';
export const CONSENT_VERSION = 1;
export const CONSENT_LABEL = 'I agree that my questions, and the health information an answer needs (training, food, body weight, and any injury or condition I type), are sent to Anthropic, an AI service.';

export const consentRecord = (owner: string | null) => ({ v: CONSENT_VERSION, ...(owner ? { owner } : {}) });

/** True when this device holds an agreement for this account. As with the chat history, one stored under another account does not count. */
export function consentGiven(stored: unknown, owner: string | null): boolean {
  if (typeof stored !== 'object' || stored === null) return false;
  const r = stored as { v?: unknown; owner?: unknown };
  return r.v === CONSENT_VERSION && !(typeof r.owner === 'string' && owner !== null && r.owner !== owner);
}
