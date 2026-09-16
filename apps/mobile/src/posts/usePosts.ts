import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { uploadPostImage } from "../profile/storage";
import type { PostImage, UserPost } from "./types";

const PAGE_SIZE = 20;
const postsKey = ["posts-feed"];
const myPostsKey = (uid?: string) => ["my-posts", uid];

const SELECT =
  "id, author_id, author_role, author_name, author_avatar_url, body, image_url, image_layout, is_highlighted, created_at, post_images(url, position)";

// Normalize the joined post_images into an ordered array, falling back to the
// legacy single image_url for rows that predate the gallery.
function mapPost(row: any): UserPost {
  const joined: PostImage[] = (row.post_images ?? [])
    .map((i: any) => ({ url: i.url as string, position: i.position as number }))
    .sort((a: PostImage, b: PostImage) => a.position - b.position);
  const images = joined.length ? joined : row.image_url ? [{ url: row.image_url, position: 0 }] : [];
  return { ...row, images } as UserPost;
}

export function usePosts() {
  return useInfiniteQuery({
    queryKey: postsKey,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const offset = pageParam as number;
      // Strictly newest-first.
      //
      // This used to sort `is_highlighted desc` first, which pinned every
      // premium post above every normal one permanently — not "boosted", but
      // parked at the top of the feed forever. With enough highlighted posts to
      // fill a page, a post you just wrote was on page 2 and looked like it had
      // never been published.
      //
      // Premium keeps its prominence through the highlight treatment on the row
      // itself (tinted card + Premium badge), which is visible wherever the post
      // lands. Ordering stays predictable: what you just posted is at the top.
      const { data, error } = await supabase
        .from("posts")
        .select(SELECT)
        .order("created_at", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) throw error;
      return (data ?? []).map(mapPost);
    },
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === PAGE_SIZE ? allPages.length * PAGE_SIZE : undefined,
  });
}

export function useMyPosts() {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  return useQuery({
    queryKey: myPostsKey(uid),
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("posts")
        .select(SELECT)
        .eq("author_id", uid!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map(mapPost);
    },
  });
}

export function useCreatePost() {
  const { userId } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({
      body,
      imageUris,
      imageLayout,
      highlighted,
      onProgress,
    }: {
      body: string;
      imageUris: string[];
      imageLayout: "cropped" | "large";
      highlighted: boolean;
      onProgress?: (done: number, total: number) => void;
    }) => {
      if (!userId) throw new Error("You need to be signed in.");
      // Upload all image files FIRST (the slow, failure-prone step). If any fail
      // we throw before creating the post, so a failure never leaves a partial
      // post live and the caller keeps the draft.
      const uris = imageUris.slice(0, 5);
      const urls: string[] = [];
      for (let i = 0; i < uris.length; i++) {
        urls.push(await uploadPostImage(userId, uris[i]));
        onProgress?.(i + 1, uris.length);
      }
      const { data: inserted, error } = await supabase
        .from("posts")
        .insert({
          author_id: userId,
          body: body.trim(),
          image_layout: urls.length ? imageLayout : "cropped",
          is_highlighted: highlighted,
          // author_role / author_name / author_avatar_url are NOT NULL with no
          // default, so the generated types demand them — but the
          // `posts_set_author_snapshot` BEFORE trigger fills all three from the
          // profile. Sending them from the client would let a caller lie about
          // who authored a post, which is the reason the trigger exists.
        } as never)
        .select("id")
        .single();
      if (error) throw error;
      if (urls.length) {
        const { error: imgError } = await supabase
          .from("post_images")
          .insert(urls.map((url, i) => ({ post_id: inserted.id, url, position: i })));
        if (imgError) throw imgError;
      }
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: postsKey });
      await qc.invalidateQueries({ queryKey: ["my-posts"] });
    },
  });
}

export function useUpdatePost() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: string }) => {
      const { error } = await supabase.from("posts").update({ body: body.trim() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: postsKey });
      await qc.invalidateQueries({ queryKey: myPostsKey(userId ?? undefined) });
    },
  });
}

export function useDeletePost() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("posts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: postsKey });
      await qc.invalidateQueries({ queryKey: myPostsKey(userId ?? undefined) });
    },
  });
}
