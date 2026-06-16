export type UserPost = {
  id: string;
  author_id: string;
  author_role: "job_seeker" | "employer" | "admin";
  author_name: string | null;
  author_avatar_url: string | null;
  body: string;
  image_url: string | null;
  image_layout: "cropped" | "large";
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
