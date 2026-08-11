import type { Metadata } from "next";

// Public web fallback for shared job links (audit #17). Recipients without the
// app land here; those with it open the app directly via universal / App Links.
// This route is OUTSIDE the (dashboard) group, so it is not behind the admin
// auth check.

const APP_STORE_URL = "https://apps.apple.com/app/id6778230487";
const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.karehan.app";
const ORIGIN = "https://talentsouq.it.com";

type JobPreview = { title: string | null; title_ar: string | null; description: string | null; description_ar: string | null };

// Best-effort public read for a rich preview. If jobs aren't anon-readable (RLS)
// or anything fails, we fall back to generic copy — never throws.
async function fetchJob(id: string): Promise<JobPreview | null> {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return null;
    const res = await fetch(
      `${url}/rest/v1/jobs?id=eq.${encodeURIComponent(id)}&select=title,title_ar,description,description_ar`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` }, next: { revalidate: 300 } },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as JobPreview[];
    return rows?.[0] ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const job = await fetchJob(id);
  const title = job?.title ? `${job.title} · TalentSouq` : "Job on TalentSouq";
  const description = (job?.description ?? "View this job and apply in the TalentSouq app.").slice(0, 200);
  const url = `${ORIGIN}/jobs/${id}`;
  return {
    title,
    description,
    openGraph: { title, description, url, siteName: "TalentSouq", type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function JobFallback({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await fetchJob(id);
  const title = job?.title ?? "A job on TalentSouq";

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
        background: "#F7F5EF",
        color: "#12211C",
      }}
    >
      <div style={{ maxWidth: 460, width: "100%", background: "#fff", borderRadius: 20, padding: 28, boxShadow: "0 10px 40px rgba(0,0,0,0.08)" }}>
        <p style={{ letterSpacing: 1.4, fontSize: 12, fontWeight: 700, color: "#2F5D50", margin: 0 }}>TALENTSOUQ</p>
        <h1 style={{ fontSize: 24, lineHeight: 1.25, margin: "10px 0 6px" }}>{title}</h1>
        {job?.description ? (
          <p style={{ color: "#5a6a63", fontSize: 15, lineHeight: 1.5, margin: "0 0 20px" }}>
            {job.description.slice(0, 220)}
            {job.description.length > 220 ? "…" : ""}
          </p>
        ) : (
          <p style={{ color: "#5a6a63", fontSize: 15, lineHeight: 1.5, margin: "0 0 20px" }}>
            Open this job in the TalentSouq app to see the full details and apply.
          </p>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <a
            href={`${ORIGIN}/jobs/${id}`}
            style={{ textAlign: "center", background: "#2F5D50", color: "#fff", padding: "13px 18px", borderRadius: 12, fontWeight: 700, textDecoration: "none" }}
          >
            Open in the app
          </a>
          <div style={{ display: "flex", gap: 10 }}>
            <a href={APP_STORE_URL} style={{ flex: 1, textAlign: "center", border: "1.5px solid #d8d2c4", padding: "12px 14px", borderRadius: 12, textDecoration: "none", color: "#12211C", fontWeight: 600 }}>
              App Store
            </a>
            <a href={PLAY_STORE_URL} style={{ flex: 1, textAlign: "center", border: "1.5px solid #d8d2c4", padding: "12px 14px", borderRadius: 12, textDecoration: "none", color: "#12211C", fontWeight: 600 }}>
              Google Play
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
