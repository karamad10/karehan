export type RecommendationSignals = {
  location?: string | null;
  headline?: string | null;
  skills?: string[];
};

export type RecommendationJob = {
  title?: string | null;
  category?: string | null;
  description?: string | null;
  location_text?: string | null;
  location_mode?: string | null;
  created_at?: string | null;
  is_featured?: boolean | null;
  employer_profiles?: { is_featured_employer?: boolean | null } | null;
  job_skills?: { skills?: { name?: string | null } | null }[] | null;
};

const STOP_WORDS = new Set([
  "and",
  "for",
  "from",
  "job",
  "jobs",
  "role",
  "the",
  "with",
  "work",
]);

function normalize(value: unknown) {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function terms(value?: string | null) {
  return normalize(value).split(" ").filter((term) => term.length > 2 && !STOP_WORDS.has(term));
}

function skillNames(job: RecommendationJob) {
  return (job.job_skills ?? [])
    .map((row) => row.skills?.name)
    .filter((name): name is string => Boolean(name));
}

function daysOld(createdAt?: string | null) {
  if (!createdAt) return 999;
  return Math.max(0, (Date.now() - new Date(createdAt).getTime()) / 864e5);
}

export function scoreRecommendedJob(job: RecommendationJob, signals: RecommendationSignals, jitter = Math.random()) {
  const locationTerms = terms(signals.location);
  const profileTerms = [...terms(signals.headline), ...(signals.skills ?? []).flatMap(terms)];
  const jobTerms = normalize([job.title, job.category, job.description, skillNames(job).join(" ")].join(" "));
  const jobLocation = normalize(job.location_text);
  const reasons = new Set<string>();
  let score = jitter * 4;

  if (job.is_featured) score += 6;
  // Premium's "visibility boost across the platform" (bundle spec 2.5).
  // Deliberately smaller than a featured listing: the badge lifts everything a
  // Premium employer posts, so an equal weight would bury every other employer
  // rather than giving the tier an edge.
  if (job.employer_profiles?.is_featured_employer) score += 3;

  const age = daysOld(job.created_at);
  if (age <= 7) score += 4;
  else if (age <= 30) score += 2;

  if (locationTerms.length) {
    const hasLocationMatch = locationTerms.some((term) => jobLocation.includes(term));
    if (hasLocationMatch) {
      score += 14;
      reasons.add("Near you");
    } else if (job.location_mode === "remote") {
      score += 5;
      reasons.add("Remote option");
    } else if (job.location_mode === "hybrid") {
      score += 3;
    }
  } else if (job.location_mode === "remote") {
    score += 2;
  }

  const matchedProfileTerms = new Set(profileTerms.filter((term) => jobTerms.includes(term)));
  if (matchedProfileTerms.size) {
    score += Math.min(28, matchedProfileTerms.size * 7);
    reasons.add("Matches your profile");
  }

  if (!reasons.size) {
    reasons.add(age <= 14 ? "Fresh opening" : "Suggested role");
  }

  return { score, reason: Array.from(reasons)[0] };
}

export function rankRecommendedJobs<T extends RecommendationJob>(jobs: T[], signals: RecommendationSignals) {
  return jobs
    .map((job) => {
      const { score, reason } = scoreRecommendedJob(job, signals);
      return { ...job, recommendationReason: reason, recommendationScore: score };
    })
    .sort((a, b) => b.recommendationScore - a.recommendationScore);
}
