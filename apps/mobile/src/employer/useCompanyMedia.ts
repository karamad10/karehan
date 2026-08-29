import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isSupportedVideoUrl, type MediaKind } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { useOrganization } from "./useOrganization";

export type CompanyMediaItem = {
  id: string;
  kind: MediaKind;
  title: string;
  body: string | null;
  image_url: string | null;
  video_url: string | null;
  author_name: string | null;
  author_role: string | null;
  position: number;
  is_published: boolean;
};

/** Employee Stories and Corporate Videos (spec Section 7). */
export function useCompanyMedia(kind?: MediaKind) {
  const { organizationId } = useOrganization();
  const qc = useQueryClient();
  const key = ["company-media", organizationId, kind ?? "all"];

  const query = useQuery({
    queryKey: key,
    enabled: !!organizationId,
    queryFn: async (): Promise<CompanyMediaItem[]> => {
      let q = supabase
        .from("company_media")
        .select("id, kind, title, body, image_url, video_url, author_name, author_role, position, is_published")
        .eq("organization_id", organizationId!)
        .order("position", { ascending: true });
      if (kind) q = q.eq("kind", kind);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as CompanyMediaItem[];
    },
  });

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["company-media", organizationId], exact: false });

  async function create(input: {
    kind: MediaKind;
    title: string;
    body?: string;
    video_url?: string;
    image_url?: string;
    author_name?: string;
    author_role?: string;
  }) {
    if (!organizationId) throw new Error("No organization.");
    // Validated here and again by a CHECK constraint; an unrecognised host is
    // rejected rather than embedded blind on the public career page.
    if (input.kind === "video" && (!input.video_url || !isSupportedVideoUrl(input.video_url))) {
      throw new Error("Paste a YouTube or Vimeo link.");
    }
    if (input.kind === "story" && !input.body?.trim()) {
      throw new Error("A story needs some text.");
    }
    const { error } = await supabase.from("company_media").insert({
      ...input, organization_id: organizationId,
    });
    if (error) throw error;
    invalidate();
  }

  async function update(id: string, patch: Partial<CompanyMediaItem>) {
    const { error } = await supabase.from("company_media").update(patch).eq("id", id);
    if (error) throw error;
    invalidate();
  }

  async function remove(id: string) {
    const { error } = await supabase.from("company_media").delete().eq("id", id);
    if (error) throw error;
    invalidate();
  }

  async function setPublished(id: string, is_published: boolean) {
    return update(id, { is_published });
  }

  return { ...query, items: query.data ?? [], create, update, remove, setPublished, invalidate };
}

/** The career-page settings on the company profile itself. */
export function useCareerPage() {
  const { organizationId } = useOrganization();
  const qc = useQueryClient();
  const key = ["career-page", organizationId];

  const query = useQuery({
    queryKey: key,
    enabled: !!organizationId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("employer_profiles")
        .select("career_page_enabled, career_page_slug, career_page_headline, career_page_intro, cover_image_url")
        .eq("profile_id", organizationId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  async function save(patch: {
    career_page_enabled?: boolean;
    career_page_slug?: string | null;
    career_page_headline?: string | null;
    career_page_intro?: string | null;
  }) {
    if (!organizationId) throw new Error("No organization.");
    const { error } = await supabase
      .from("employer_profiles").update(patch).eq("profile_id", organizationId);
    if (error) {
      // The slug is UNIQUE; turn the constraint violation into something a
      // person can act on.
      if ((error as any).code === "23505") throw new Error("That web address is already taken.");
      throw error;
    }
    qc.invalidateQueries({ queryKey: key });
  }

  return { ...query, settings: query.data ?? null, save };
}
