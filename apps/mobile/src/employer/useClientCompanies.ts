import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useOrganization } from "./useOrganization";

export type ClientCompany = { id: string; name: string; logo_url: string | null };

/**
 * The organisation's active clients (managed on the website's agency
 * workspace). Empty for an ordinary employer, which hides the "Posting for"
 * choice on the job form.
 */
export function useClientCompanies() {
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: ["client-companies", organizationId],
    enabled: !!organizationId,
    queryFn: async (): Promise<ClientCompany[]> => {
      const { data, error } = await supabase
        .from("client_companies")
        .select("id, name, logo_url")
        .eq("organization_id", organizationId!)
        .eq("status", "active")
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
}
