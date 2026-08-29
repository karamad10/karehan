// Shared AI-provider helpers for the Edge Functions: Claude (Anthropic) for text
// and structured output, and Voyage for embeddings. Centralising these keeps the
// request shapes, models, and error handling identical across functions.

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const VOYAGE_URL = "https://api.voyageai.com/v1/embeddings";

export const EMBEDDING_MODEL = "voyage-3"; // 1024 dims — matches the vector(1024) columns

/**
 * Model ids, in one place so a bump is a single edit rather than a grep.
 * TEXT_MODEL is the current Opus generation; CHEAP_MODEL handles short,
 * well-specified extraction where the larger model earns nothing.
 */
export const TEXT_MODEL = "claude-opus-5";
export const CHEAP_MODEL = "claude-haiku-4-5";

type ClaudeParams = {
  apiKey: string;
  model: string;
  system: string;
  content: string;
  maxTokens?: number;
  /** JSON Schema for structured output. Omit for free text. */
  schema?: Record<string, unknown>;
  /** Effort hint for the model (low keeps cost/latency down). */
  effort?: "low" | "medium" | "high";
};

/**
 * Call Claude with a single user message and return the text block. When a
 * `schema` is given, the text block is the structured JSON (parse it yourself).
 * Throws on HTTP errors and refusals so callers can fall back.
 */
export async function callClaude(p: ClaudeParams): Promise<string> {
  const outputConfig: Record<string, unknown> = {};
  if (p.effort) outputConfig.effort = p.effort;
  if (p.schema) outputConfig.format = { type: "json_schema", schema: p.schema };

  const res = await fetch(ANTHROPIC_URL, {
    method: "POST",
    headers: { "x-api-key": p.apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: p.model,
      max_tokens: p.maxTokens ?? 1024,
      system: p.system,
      ...(Object.keys(outputConfig).length ? { output_config: outputConfig } : {}),
      messages: [{ role: "user", content: p.content }],
    }),
  });
  if (!res.ok) throw new Error(`anthropic ${res.status}: ${await res.text()}`);
  const body = await res.json();
  if (body.stop_reason === "refusal") throw new Error("anthropic refused");
  const block = (body.content ?? []).find((b: { type: string }) => b.type === "text");
  if (!block?.text) throw new Error("anthropic returned no text block");
  return block.text as string;
}

/** Embed a single string with Voyage; returns the 1024-dim vector. */
export async function embed(apiKey: string, text: string): Promise<number[]> {
  const res = await fetch(VOYAGE_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({ input: [text], model: EMBEDDING_MODEL, input_type: "document" }),
  });
  if (!res.ok) throw new Error(`voyage ${res.status}: ${await res.text()}`);
  const body = await res.json();
  const vec = body?.data?.[0]?.embedding;
  if (!Array.isArray(vec)) throw new Error("voyage returned no embedding");
  return vec;
}
