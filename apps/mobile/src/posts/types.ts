// Server enforces the same cap (posts_body_check). Audit #16a.
export const POST_MAX_CHARS = 5000;
export const POST_MAX_IMAGES = 5;

export type PostImage = { url: string; position: number };

export type UserPost = {
  id: string;
  author_id: string;
  author_role: "job_seeker" | "employer" | "admin";
  author_name: string | null;
  author_avatar_url: string | null;
  body: string;
  image_url: string | null;
  image_layout: "cropped" | "large";
  // Multiple images (audit #16); ordered by position. Falls back to image_url
  // for legacy rows via the query mapping.
  images: PostImage[];
  is_highlighted: boolean;
  created_at: string;
};

export type JobNewsItem = {
  id: string;
  title: string;
  url: string;
  source: string;
  publishedAt: string | null;
};
