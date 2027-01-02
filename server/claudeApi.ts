// The Claude API, the only place that knows the vendor (moved out of scan.ts; the label, receipt and bottle scans and the ingredient resolver all call it).
// Raw fetch, no SDK package.

const API_URL = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';
const TIMEOUT_MS = 30_000;
/** The scans may think and then write up to ~7,000 tokens, so they wait longer than the resolver; under the 120 s Cloud Run request limit (scripts/deploy-cloud-run.sh), so the server answers "not available" before the platform cuts the request. */
export const SCAN_TIMEOUT_MS = 90_000;

/** Models that take `output_config.effort` (claude-api skill, checked 2026-11-16: Claude 5 family, effort `low` to `max`). An older model (Haiku 4.5, Sonnet 4.5) rejects the field with a 400, so a `SCAN_*_MODEL` set to one gets no effort setting. */
export const takesEffort = (model: string): boolean => /^claude-(haiku|sonnet|opus|fable|mythos)-5(-\d+)?$/.test(model);
/** Effort of the scans: below the default of Sonnet 5.5 (`high`) and Haiku 5.5 (`medium`), so thinking is bounded, above the resolver's `low` because a scan reads dense print and is not yet measured lower. */
export const SCAN_EFFORT = 'medium';
/** Effort of the one retry after a reply with no text block: lower, because thinking that used up the output is the likely cause, so the same request would likely come back empty again. */
const RETRY_EFFORT = 'low';

const tokensOf = (body: { usage?: { input_tokens?: unknown; output_tokens?: unknown } }) => {
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return { inputTokens: n(body.usage?.input_tokens), outputTokens: n(body.usage?.output_tokens) };
};

/** The one vendor call (an image in, text out). Throws on any failure or a cut-off reply (`stop_reason` is not `end_turn`, e.g. `stopped: max_tokens`); an error for a reply that did come back has `spent` (its tokens, paid for even when cut off); the caller turns that into "not available". Thinking is bounded by `SCAN_EFFORT` where the model takes it.
 *  A reply that ends normally but has no `text` block (thinking only; seen in production on a receipt, 2026-11-17) is asked for once more at `low` effort inside the same `SCAN_TIMEOUT_MS` budget (an error on that call, such as the timeout, still carries the first call's tokens in `spent`); a second empty reply throws `no text in reply` with both calls' tokens in `spent`. The block types (names only, never text) are logged so a repeat explains itself. */
export async function askModel(ask: typeof fetch, key: string, model: string, image: string, p: { system: string; text: string; maxTokens: number }): Promise<string> {
  const signal = AbortSignal.timeout(SCAN_TIMEOUT_MS);
  const bodyFor = (effort: string) => JSON.stringify({
    model,
    max_tokens: p.maxTokens,
    system: p.system,
    ...(takesEffort(model) ? { output_config: { effort } } : {}),
    messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } }, { type: 'text', text: p.text }] }],
  });
  let inputTokens = 0;
  let outputTokens = 0;
  // An error from the call itself (a status, the shared timeout) on the retry still carries what the first call cost.
  const withSpent = (e: unknown) => (inputTokens + outputTokens > 0 && !(e instanceof Error && 'spent' in e) ? Object.assign(e instanceof Error ? e : new Error(String(e)), { spent: { inputTokens, outputTokens } }) : e);
  for (let attempt = 1; ; attempt++) {
    let reply: { stop_reason?: unknown; content?: { type?: string; text?: unknown }[]; usage?: { input_tokens?: unknown; output_tokens?: unknown } };
    try {
      const r = await ask(API_URL, { method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': API_VERSION }, body: bodyFor(attempt === 1 ? SCAN_EFFORT : RETRY_EFFORT) });
      if (!r.ok) throw new Error(`upstream ${r.status}`);
      reply = (await r.json()) as typeof reply;
    } catch (e) { throw withSpent(e); }
    const t = tokensOf(reply);
    inputTokens += t.inputTokens;
    outputTokens += t.outputTokens;
    const paidFor = (message: string) => Object.assign(new Error(message), { spent: { inputTokens, outputTokens } });
    if (reply.stop_reason !== 'end_turn') throw paidFor(`stopped: ${typeof reply.stop_reason === 'string' ? reply.stop_reason : 'unknown'}`);
    const first = reply.content?.find(part => part?.type === 'text');
    if (typeof first?.text === 'string') return first.text;
    console.warn(JSON.stringify({ msg: 'scan reply had no text block', attempt, blocks: (reply.content ?? []).map(part => (typeof part?.type === 'string' ? part.type : 'unknown')) }));
    if (attempt >= 2) throw paidFor('no text in reply');
  }
}

export interface TextReply { text: string; inputTokens: number; outputTokens: number }

/** A text-only call whose reply is one JSON object that matches `schema` (structured output, effort low). Throws on any failure, a refusal or a cut-off reply (`stop_reason` is not `end_turn`); an error for a reply that did come back has `spent` (its tokens);
 *  the caller turns that into "not available". The user turn is data: the system prompt says so. */
export async function askModelJson(ask: typeof fetch, key: string, model: string, p: { system: string; user: string; schema: Record<string, unknown>; maxTokens: number; timeoutMs?: number; effort?: string; signal?: AbortSignal }): Promise<TextReply> {
  // `timeoutMs` (default 30 s), `effort` (default `low`) and `signal` (an outer deadline or the person leaving) are optional: the assistant's draft call needs longer and more thinking (ADR 163); every other caller is unchanged.
  const timeout = AbortSignal.timeout(p.timeoutMs ?? TIMEOUT_MS);
  const r = await ask(API_URL, {
    method: 'POST',
    signal: p.signal ? AbortSignal.any([timeout, p.signal]) : timeout,
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': API_VERSION },
    body: JSON.stringify({
      model,
      max_tokens: p.maxTokens,
      system: p.system,
      output_config: { effort: p.effort ?? 'low', format: { type: 'json_schema', schema: p.schema } },
      messages: [{ role: 'user', content: p.user }],
    }),
  });
  if (!r.ok) throw new Error(`upstream ${r.status}`);
  const body = (await r.json()) as { stop_reason?: unknown; content?: { type?: string; text?: unknown }[]; usage?: { input_tokens?: unknown; output_tokens?: unknown } };
  const spent = tokensOf(body);
  // A reply that came back was paid for, usable or not (a cut-off one up to the whole limit): the error carries its tokens so a caller that counts spend does not lose them.
  const paidFor = (message: string) => Object.assign(new Error(message), { spent });
  if (body.stop_reason !== 'end_turn') throw paidFor(`stopped: ${typeof body.stop_reason === 'string' ? body.stop_reason : 'unknown'}`);
  const first = body.content?.find(part => part?.type === 'text');
  if (typeof first?.text !== 'string') throw paidFor('no text in reply');
  return { text: first.text, ...spent };
}

export interface ModelUsage { inputTokens: number; outputTokens: number; cacheWriteTokens: number; cacheReadTokens: number }
export interface ContentBlock { type: string; [key: string]: unknown }
export interface ToolsReply { content: ContentBlock[]; stopReason: 'end_turn' | 'tool_use' | 'max_tokens'; usage: ModelUsage }

const usageOf = (body: { usage?: Record<string, unknown> }): ModelUsage => {
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return { inputTokens: n(body.usage?.input_tokens), outputTokens: n(body.usage?.output_tokens), cacheWriteTokens: n(body.usage?.cache_creation_input_tokens), cacheReadTokens: n(body.usage?.cache_read_input_tokens) };
};

/** One turn of a conversation that may call tools (the assistant, ADR 162): `messages` in the API's own shape, `tools` as definitions. Returns the reply's content blocks to be sent back as they are
 *  (thinking blocks carry a signature) and why it stopped: `tool_use` (run the tools, ask again) or `end_turn`. Throws on any failure or a refusal; a reply cut off at `max_tokens` comes back as such (the caller shows its text as "cut short" or fails it); an error for a reply
 *  that did come back has `spent` (its tokens, paid for even when unusable). The system prompt is cached (a five-minute prefix); effort is `low` where the model takes it. */
export async function askModelWithTools(ask: typeof fetch, key: string, model: string, p: { system: string; /** A second system block after the cached one (the person's saved kitchen), so the shared cache is untouched. */ extra?: string; messages: unknown[]; tools: unknown[]; maxTokens: number; signal: AbortSignal }): Promise<ToolsReply> {
  const r = await ask(API_URL, {
    method: 'POST',
    signal: p.signal,
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': API_VERSION },
    body: JSON.stringify({
      model,
      max_tokens: p.maxTokens,
      system: [{ type: 'text', text: p.system, cache_control: { type: 'ephemeral' } }, ...(p.extra ? [{ type: 'text', text: p.extra }] : [])],
      ...(takesEffort(model) ? { output_config: { effort: 'low' } } : {}),
      tools: p.tools,
      messages: p.messages,
    }),
  });
  if (!r.ok) throw new Error(`upstream ${r.status}`);
  const body = (await r.json()) as { stop_reason?: unknown; content?: ContentBlock[]; usage?: Record<string, unknown> };
  const usage = usageOf(body);
  const paidFor = (message: string) => Object.assign(new Error(message), { spent: usage });
  if (body.stop_reason !== 'end_turn' && body.stop_reason !== 'tool_use' && body.stop_reason !== 'max_tokens') throw paidFor(`stopped: ${typeof body.stop_reason === 'string' ? body.stop_reason : 'unknown'}`);
  if (!Array.isArray(body.content)) throw paidFor('no content in reply');
  return { content: body.content, stopReason: body.stop_reason, usage };
}
