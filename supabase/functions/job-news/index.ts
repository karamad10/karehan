import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { providerUrl } from "../_shared/providers.ts";
import { withOps } from "../_shared/ops.ts";

const FEED_URL = providerUrl("jobNews");

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'");
}

function stripHtml(value: string) {
  return decodeXml(value.replace(/<[^>]*>/g, "")).trim();
}

function readTag(block: string, tag: string) {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return match ? stripHtml(match[1]) : null;
}

Deno.serve(withOps("job-news", async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const response = await fetch(FEED_URL, {
      headers: { "User-Agent": "TalentSouq/1.0 job-news" },
    });
    if (!response.ok) {
      return jsonResponse({ error: "The news source is unavailable right now." }, 502);
    }

    const xml = await response.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)]
      .slice(0, 12)
      .map((match) => {
        const block = match[1];
        const source = readTag(block, "source");
        return {
          id: readTag(block, "guid") ?? readTag(block, "link") ?? crypto.randomUUID(),
          title: readTag(block, "title") ?? "Jobs news",
          url: readTag(block, "link"),
          source: source ?? "Google News",
          publishedAt: readTag(block, "pubDate"),
        };
      })
      .filter((item) => item.url);

    return jsonResponse({ items }, 200);
  } catch (error) {
    return jsonResponse({ error: String(error) }, 500);
  }
}));
