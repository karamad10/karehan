#!/usr/bin/env node
// Local stand-ins for TalentSouq's outside services, for tests only.
//
// The Edge Functions reach these through supabase/functions/_shared/providers.ts
// when E2E_MOCK_PROVIDERS_URL is set AND Supabase is local. Nothing here is ever
// called in production.
//
//   POST /anthropic   Claude Messages API. Structured calls (output_config.format
//                     json_schema) get a valid instance generated from the schema;
//                     free-text calls get a short sentence. A queued script wins.
//   POST /voyage      Embeddings: a deterministic 1024-dim bag-of-words vector,
//                     so similar texts score as similar and results are stable.
//   POST /resend      Accepts an email, returns { id }.
//   POST /expoPush    Accepts push messages, returns one "ok" ticket each.
//   POST /ntfy        Accepts a phone alert, returns { id }.
//   GET  /site        Stands in for our own web pages in the ops-alert check.
//   GET  /jobNews     A small fixed RSS feed.
//
// Test controls (JSON):
//   GET  /__mock/requests?provider=resend   every recorded request, oldest first
//   POST /__mock/script {provider, status?, body}  queue the next response
//   POST /__mock/fail {provider, status}    make every call fail until reset
//   POST /__mock/reset                      clear requests, scripts and failures
//   GET  /__mock/health                     liveness
//
// With a LOCAL Supabase URL and service key (E2E_SUPABASE_URL, E2E_SERVICE_ROLE_KEY)
// it also serves /__fixtures/* (users, jobs, emails, rows): see fixtures.mjs.
//
// Usage: node tools/e2e-mocks/server.mjs [--port 54400]

import http from "node:http";
import { pathToFileURL } from "node:url";
import { createFixtures } from "./fixtures.mjs";

export const EMBEDDING_DIMENSIONS = 1024;

/** Build a value that satisfies `schema` (the subset of JSON Schema our functions use). */
export function sampleFromSchema(schema, name = "value", depth = 0) {
  if (!schema || typeof schema !== "object" || depth > 12) return null;
  if (schema.const !== undefined) return schema.const;
  if (Array.isArray(schema.enum) && schema.enum.length) return schema.enum[0];
  if (Array.isArray(schema.anyOf) && schema.anyOf.length) {
    const nonNull = schema.anyOf.find((s) => s && s.type !== "null") ?? schema.anyOf[0];
    return sampleFromSchema(nonNull, name, depth + 1);
  }
  if (Array.isArray(schema.oneOf) && schema.oneOf.length) return sampleFromSchema(schema.oneOf[0], name, depth + 1);
  const type = Array.isArray(schema.type) ? schema.type.find((t) => t !== "null") ?? schema.type[0] : schema.type;
  switch (type) {
    case "object": {
      const out = {};
      for (const [key, child] of Object.entries(schema.properties ?? {})) {
        out[key] = sampleFromSchema(child, key, depth + 1);
      }
      return out;
    }
    case "array":
      return [0, 1].map((i) => sampleFromSchema(schema.items ?? { type: "string" }, `${name} ${i + 1}`, depth + 1));
    case "integer":
      return 3;
    case "number":
      return 0.8;
    case "boolean":
      return true;
    case "null":
      return null;
    case "string":
    default:
      if (schema.format === "date") return "2027-01-15";
      if (schema.format === "date-time") return "2027-01-15T09:00:00Z";
      if (schema.format === "email") return "mock@talentsouq.test";
      if (schema.format === "uri") return "https://talentsouq.test/mock";
      return `Mock ${String(name).replace(/_/g, " ")}`;
  }
}

function hashWord(word) {
  let h = 2166136261;
  for (let i = 0; i < word.length; i++) {
    h ^= word.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic unit vector: words hash into buckets, so shared words mean high cosine similarity. */
export function embedText(text) {
  const vec = new Array(EMBEDDING_DIMENSIONS).fill(0);
  const words = String(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? ["empty"];
  for (const word of words) vec[hashWord(word) % EMBEDDING_DIMENSIONS] += 1;
  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

const NEWS_RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Mock job news</title>
<item><title>UAE hiring rises in tech roles</title><link>https://talentsouq.test/news/1</link><pubDate>Mon, 21 Dec 2026 08:00:00 GMT</pubDate><source url="https://talentsouq.test">Mock Wire</source></item>
<item><title>GCC employers expand graduate programmes</title><link>https://talentsouq.test/news/2</link><pubDate>Sun, 20 Dec 2026 08:00:00 GMT</pubDate><source url="https://talentsouq.test">Mock Wire</source></item>
</channel></rss>`;

export function createMockServer({ fixtures = null } = {}) {
  const state = { requests: [], scripts: {}, failures: {} };
  let counter = 0;

  const send = (res, status, body, type = "application/json") => {
    res.writeHead(status, { "content-type": type });
    res.end(type === "application/json" ? JSON.stringify(body) : body);
  };

  const handlers = {
    anthropic(body) {
      const format = body?.output_config?.format;
      const text = format?.type === "json_schema"
        ? JSON.stringify(sampleFromSchema(format.schema))
        : "This is a mock reply from the test AI service.";
      return {
        id: `msg_mock_${++counter}`,
        type: "message",
        role: "assistant",
        model: body?.model ?? "mock",
        stop_reason: "end_turn",
        content: [{ type: "text", text }],
        usage: { input_tokens: 10, output_tokens: 10 },
      };
    },
    voyage(body) {
      const inputs = Array.isArray(body?.input) ? body.input : [body?.input ?? ""];
      return {
        object: "list",
        model: body?.model ?? "mock",
        data: inputs.map((text, index) => ({ object: "embedding", index, embedding: embedText(text) })),
        usage: { total_tokens: inputs.length },
      };
    },
    resend() {
      return { id: `email_mock_${++counter}` };
    },
    ntfy() {
      return { id: `ntfy_mock_${++counter}` };
    },
    site() {
      return { ok: true };
    },
    expoPush(body) {
      const messages = Array.isArray(body) ? body : [body];
      return { data: messages.map(() => ({ status: "ok", id: `push_mock_${++counter}` })) };
    },
  };

  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const url = new URL(req.url ?? "/", "http://mock");
      const raw = Buffer.concat(chunks).toString("utf8");
      let body = null;
      try { body = raw ? JSON.parse(raw) : null; } catch { body = raw; }
      const provider = url.pathname.replace(/^\/+/, "").split("/")[0];

      if (provider === "__fixtures") {
        if (!fixtures) return send(res, 503, { error: "fixtures need E2E_SUPABASE_URL and E2E_SERVICE_ROLE_KEY" });
        fixtures.handle(req.method, url, body).then(([status, payload]) => send(res, status, payload));
        return;
      }

      if (provider === "__mock") {
        const action = url.pathname.split("/")[2];
        if (action === "health") return send(res, 200, { ok: true });
        if (action === "requests") {
          const only = url.searchParams.get("provider");
          return send(res, 200, state.requests.filter((r) => !only || r.provider === only));
        }
        if (action === "script" && req.method === "POST") {
          (state.scripts[body.provider] ??= []).push({ status: body.status ?? 200, body: body.body });
          return send(res, 200, { queued: state.scripts[body.provider].length });
        }
        if (action === "fail" && req.method === "POST") {
          state.failures[body.provider] = body.status ?? 500;
          return send(res, 200, { failing: body.provider });
        }
        if (action === "reset" && req.method === "POST") {
          state.requests = []; state.scripts = {}; state.failures = {};
          return send(res, 200, { reset: true });
        }
        return send(res, 404, { error: "unknown mock control" });
      }

      if (provider === "jobNews") {
        state.requests.push({ provider, method: req.method, path: url.pathname, body: null, at: new Date().toISOString() });
        return send(res, 200, NEWS_RSS, "application/rss+xml");
      }
      if (!(provider in handlers)) return send(res, 404, { error: `no mock for ${provider}` });

      state.requests.push({
        provider,
        method: req.method,
        path: url.pathname,
        headers: { authorization: req.headers.authorization ? "present" : "absent" },
        body,
        at: new Date().toISOString(),
      });
      if (state.failures[provider]) return send(res, state.failures[provider], { error: { message: `mock ${provider} failure` } });
      const scripted = state.scripts[provider]?.shift();
      if (scripted) return send(res, scripted.status, scripted.body);
      return send(res, 200, handlers[provider](body));
    });
  });

  return { server, state };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const portArg = process.argv.indexOf("--port");
  const port = Number(portArg > -1 ? process.argv[portArg + 1] : process.env.E2E_MOCKS_PORT ?? 54400);
  const fixtures = createFixtures({
    supabaseUrl: process.env.E2E_SUPABASE_URL,
    serviceKey: process.env.E2E_SERVICE_ROLE_KEY,
    mailpitUrl: process.env.E2E_MAILPIT_URL,
  });
  const { server } = createMockServer({ fixtures });
  server.listen(port, "0.0.0.0", () => console.log(`e2e mocks listening on http://0.0.0.0:${port}`));
}
