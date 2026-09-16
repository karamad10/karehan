import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { toEmbedUrl } from "@talentsouq/shared";
import Link from "next/link";

// Public career page (spec Section 7, "Career Page").
//
// Outside the (dashboard) group, so it is NOT behind the admin auth check — a
// candidate reading this is not logged in and may not have the app. It reads
// through the ANON key on purpose: RLS exposes only rows the employer has
// published (`career_page_enabled` / `is_published`), so this route cannot leak
// an unpublished page even if the slug is guessed.

const ORIGIN = "https://talentsouq.it.com";

type Company = {
  profile_id: string;
  company_name: string | null;
  description: string | null;
  logo_url: string | null;
  cover_image_url: string | null;
  industry: string | null;
  hq_location: string | null;
  website: string | null;
  career_page_headline: string | null;
  career_page_intro: string | null;
};

type Media = {
  id: string;
  kind: "story" | "video";
  title: string;
  body: string | null;
  image_url: string | null;
  video_url: string | null;
  author_name: string | null;
  author_role: string | null;
};

type Job = {
  id: string;
  title: string;
  employment_type: string | null;
  location_mode: string | null;
  location_text: string | null;
  application_deadline: string | null;
};

async function rest<T>(path: string): Promise<T[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  try {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      next: { revalidate: 300 },
    });
    if (!res.ok) return [];
    return (await res.json()) as T[];
  } catch {
    return [];
  }
}

async function fetchCompany(slug: string): Promise<Company | null> {
  const rows = await rest<Company>(
    `employer_profiles?career_page_slug=eq.${encodeURIComponent(slug)}` +
      `&career_page_enabled=is.true&select=profile_id,company_name,description,logo_url,` +
      `cover_image_url,industry,hq_location,website,career_page_headline,career_page_intro&limit=1`,
  );
  return rows[0] ?? null;
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> },
): Promise<Metadata> {
  const { slug } = await params;
  const company = await fetchCompany(slug);
  if (!company) return { title: "Careers · TalentSouq" };
  const name = company.company_name ?? "Careers";
  const description =
    company.career_page_intro ?? company.description ?? `Open roles at ${name}.`;
  return {
    title: `Careers at ${name} · TalentSouq`,
    description,
    openGraph: {
      title: `Careers at ${name}`,
      description,
      url: `${ORIGIN}/careers/${slug}`,
      images: company.cover_image_url ? [company.cover_image_url] : undefined,
    },
  };
}

export default async function CareerPage(
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const company = await fetchCompany(slug);
  if (!company) notFound();

  const [media, jobs] = await Promise.all([
    rest<Media>(
      `company_media?organization_id=eq.${company.profile_id}&is_published=is.true` +
        `&select=id,kind,title,body,image_url,video_url,author_name,author_role&order=position.asc`,
    ),
    rest<Job>(
      `jobs?employer_id=eq.${company.profile_id}&status=eq.active` +
        `&select=id,title,employment_type,location_mode,location_text,application_deadline` +
        `&order=created_at.desc&limit=50`,
    ),
  ]);

  const stories = media.filter((m) => m.kind === "story");
  const videos = media.filter((m) => m.kind === "video");
  // The deadline is a date, so compare dates — an offer closing today is open.
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const openJobs = jobs.filter(
    (j) => !j.application_deadline || new Date(j.application_deadline) >= today,
  );

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-5 py-12 sm:px-8">
      <header className="flex items-center gap-4">
        {company.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote logo, no loader configured
          <img
            src={company.logo_url}
            alt=""
            className="h-16 w-16 rounded-2xl border border-line object-cover"
          />
        ) : null}
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            {company.company_name ?? "Careers"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {[company.industry, company.hq_location].filter(Boolean).join(" · ")}
          </p>
        </div>
      </header>

      {company.career_page_headline ? (
        <p className="mt-8 text-xl font-semibold leading-snug tracking-tight text-ink">
          {company.career_page_headline}
        </p>
      ) : null}
      {company.career_page_intro ?? company.description ? (
        <p className="mt-3 whitespace-pre-line text-[15px] leading-7 text-ink">
          {company.career_page_intro ?? company.description}
        </p>
      ) : null}

      <section className="mt-12">
        <h2 className="text-xl font-bold tracking-tight text-ink">
          Open roles{openJobs.length ? ` (${openJobs.length})` : ""}
        </h2>
        {openJobs.length === 0 ? (
          <p className="mt-3 text-[15px] text-muted">
            No open roles right now. Check back soon.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {openJobs.map((job) => (
              <li key={job.id}>
                <a
                  href={`/jobs/${job.id}`}
                  className="block rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:border-indigo"
                >
                  <span className="block font-semibold text-ink">{job.title}</span>
                  <span className="mt-1 block text-sm text-muted">
                    {[
                      job.employment_type?.replace("_", " "),
                      job.location_mode?.replace("_", " "),
                      job.location_text,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {stories.length ? (
        <section className="mt-12">
          <h2 className="text-xl font-bold tracking-tight text-ink">Life here</h2>
          <div className="mt-4 space-y-4">
            {stories.map((s) => (
              <article key={s.id} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
                <h3 className="font-semibold text-ink">{s.title}</h3>
                {s.body ? (
                  <p className="mt-2 whitespace-pre-line text-[15px] leading-7 text-ink">{s.body}</p>
                ) : null}
                {s.author_name ? (
                  <p className="mt-3 text-sm text-muted">
                    {s.author_name}
                    {s.author_role ? `, ${s.author_role}` : ""}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {videos.length ? (
        <section className="mt-12">
          <h2 className="text-xl font-bold tracking-tight text-ink">Videos</h2>
          <div className="mt-4 space-y-6">
            {videos.map((v) => {
              // Never embed a URL the shared validator does not recognise.
              const embed = v.video_url ? toEmbedUrl(v.video_url) : null;
              if (!embed) return null;
              return (
                <figure key={v.id}>
                  <div className="aspect-video overflow-hidden rounded-2xl border border-line bg-black">
                    <iframe
                      src={embed}
                      title={v.title}
                      allow="accelerometer; clipboard-write; encrypted-media; picture-in-picture"
                      allowFullScreen
                      loading="lazy"
                      className="h-full w-full"
                    />
                  </div>
                  <figcaption className="mt-2 text-sm text-muted">{v.title}</figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      ) : null}

      <footer className="mt-14 border-t border-line pt-6 text-sm text-muted">
        {company.website ? (
          <a href={company.website} rel="noopener noreferrer nofollow" target="_blank" className="text-indigo underline">
            {company.website}
          </a>
        ) : null}
        <p className="mt-2">
          Powered by <Link href="/" className="text-indigo underline">TalentSouq</Link> — By Triovate
        </p>
      </footer>
    </main>
  );
}
