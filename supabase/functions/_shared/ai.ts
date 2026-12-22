// Shared AI-provider helpers for the Edge Functions: Claude (Anthropic) for text
// and structured output, and Voyage for embeddings. Centralising these keeps the
// request shapes, models, and error handling identical across functions.

import { providerUrl } from "./providers.ts";
import { SAFETY_RULES } from "./ai-guard.ts";


export const EMBEDDING_MODEL = "voyage-3"; // 1024 dims — matches the vector(1024) columns

/**
 * Model ids, in one place so a bump is a single edit rather than a grep.
 * TEXT_MODEL is the current Opus generation; CHEAP_MODEL handles short,
 * well-specified extraction where the larger model earns nothing.
 */
export const TEXT_MODEL = "claude-opus-5";
export const CHEAP_MODEL = "claude-haiku-4-5";
/**
 * Reads CVs (CV Match) and turns a role into skills (Quick Hire). Haiku 5.5:
 * reads PDFs directly, and costs a tenth of Haiku 4.5 (Phase 2 report: about
 * $0.90 per 1,000 CVs).
 */
export const CV_MODEL = "claude-haiku-5-5";

type ClaudeParams = {
  apiKey: string;
  model: string;
  system: string;
  /** A plain user message, or content blocks (a PDF `document` block, then text). */
  content: string | unknown[];
  maxTokens?: number;
  /** Abort after this many milliseconds (the caller falls back). */
  timeoutMs?: number;
  /** JSON Schema for structured output. Omit for free text. */
  schema?: Record<string, unknown>;
  /** Effort hint for the model (low keeps cost/latency down). */
  effort?: "low" | "medium" | "high";
};

/**
 * JSON Schema keywords the structured-output API rejects outright.
 *
 * They look harmless — `maxItems` on an array is the obvious way to cap a list
 * — but sending one gets a flat 400 (`For 'array' type, property 'maxItems' is
 * not supported`), which every caller here turns into a 500. Two of the
 * employer's four AI generators were dead for a day for exactly this reason,
 * while the two schemas that happened not to use it kept working.
 *
 * Stripped rather than rejected, because the alternative is that one keyword in
 * one schema takes a whole feature down in production. Length limits belong in
 * the field descriptions and, where they must hold, in code after parsing.
 */
const UNSUPPORTED_SCHEMA_KEYWORDS = [
  "maxItems", "minItems", "uniqueItems",
  "minLength", "maxLength", "pattern",
  "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf",
  "minProperties", "maxProperties",
];

export function sanitizeSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(sanitizeSchema);
  if (!schema || typeof schema !== "object") return schema;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema as Record<string, unknown>)) {
    if (UNSUPPORTED_SCHEMA_KEYWORDS.includes(key)) {
      console.warn(`callClaude: dropped unsupported schema keyword "${key}"`);
      continue;
    }
    out[key] = sanitizeSchema(value);
  }
  return out;
}

/**
 * Call Claude with a single user message and return the text block. When a
 * `schema` is given, the text block is the structured JSON (parse it yourself).
 * Throws on HTTP errors and refusals so callers can fall back.
 */
export async function callClaude(p: ClaudeParams): Promise<string> {
  const outputConfig: Record<string, unknown> = {};
  if (p.effort) outputConfig.effort = p.effort;
  if (p.schema) outputConfig.format = { type: "json_schema", schema: sanitizeSchema(p.schema) };

  const res = await fetch(providerUrl("anthropic"), {
    method: "POST",
    ...(p.timeoutMs ? { signal: AbortSignal.timeout(p.timeoutMs) } : {}),
    headers: { "x-api-key": p.apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: p.model,
      max_tokens: p.maxTokens ?? 1024,
      // B5: every AI call carries the safety rules (untrusted input, no protected traits, no invented facts).
      system: `${p.system}\n${SAFETY_RULES}`,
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
  const [vec] = await embedMany(apiKey, [text]);
  return vec;
}

/**
 * Embed several texts in one Voyage request. The free tier allows 3 requests a
 * minute, so one request per job silently dropped all but three jobs in a
 * backfill. Batches of 32 keep each request well under the token limit.
 */
export async function embedMany(apiKey: string, texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 32) {
    const batch = texts.slice(i, i + 32);
    const res = await fetch(providerUrl("voyage"), {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ input: batch, model: EMBEDDING_MODEL, input_type: "document" }),
    });
    if (!res.ok) throw new Error(`voyage ${res.status}: ${await res.text()}`);
    const body = await res.json();
    const rows: { index: number; embedding: number[] }[] = body?.data ?? [];
    if (rows.length !== batch.length || rows.some((r) => !Array.isArray(r.embedding))) {
      throw new Error("voyage returned no embedding");
    }
    rows.sort((a, b) => a.index - b.index).forEach((r) => out.push(r.embedding));
  }
  return out;
}
