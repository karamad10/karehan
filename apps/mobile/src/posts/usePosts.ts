import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { uploadPostImage } from "../profile/storage";
import type { UserPost } from "./types";

const PAGE_SIZE = 20;
const postsKey = ["posts-feed"];

export function usePosts() {
  return useInfiniteQuery({
    queryKey: postsKey,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const offset = pageParam as number;
      const { data, error } = await supabase
        .from("posts")
        .select("id, author_id, author_role, author_name, author_avatar_url, body, image_url, image_layout, is_highlighted, created_at")
        .order("is_highlighted", { ascending: false })
        .order("created_at", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) throw error;
      return (data ?? []) as UserPost[];
    },
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === PAGE_SIZE ? allPages.length * PAGE_SIZE : undefined,
  });
}

export function useCreatePost() {
  const { userId } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({
      body,
      imageUri,
      imageLayout,
      highlighted,
    }: {
      body: string;
      imageUri: string | null;
      imageLayout: "cropped" | "large";
      highlighted: boolean;
    }) => {
      if (!userId) throw new Error("You need to be signed in.");
      const imageUrl = imageUri ? await uploadPostImage(userId, imageUri) : null;
      const { error } = await supabase.from("posts").insert({
        author_id: userId,
        body: body.trim(),
        image_url: imageUrl,
        image_layout: imageUri ? imageLayout : "cropped",
        is_highlighted: highlighted,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: postsKey });
    },
  });
}
