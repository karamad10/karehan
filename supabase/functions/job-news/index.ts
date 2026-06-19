const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const FEED_URL = Deno.env.get("JOB_NEWS_RSS_URL")
  ?? "https://news.google.com/rss/search?q=jobs%20hiring%20employment%20workforce&hl=en&gl=US&ceid=US:en";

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const response = await fetch(FEED_URL, {
      headers: { "User-Agent": "TalentSouq/1.0 job-news" },
    });
    if (!response.ok) {
      return new Response("news source unavailable", { status: 502, headers: corsHeaders });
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

    return new Response(JSON.stringify({ items }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(String(error), { status: 500, headers: corsHeaders });
  }
});
