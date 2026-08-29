import { useMemo } from "react";
import { buildFunnel, type AtsFunnel } from "@talentsouq/shared";
import { useEmployerApplications } from "./useEmployerApplications";

/**
 * The five bubble counts for the ATS pipeline (spec Section 3).
 * Derived client-side from the single employer-applications fetch; the mapping
 * itself lives in `@talentsouq/shared` so the seeker app and any future admin
 * view roll statuses up identically.
 */
export function useAtsFunnel() {
  const query = useEmployerApplications();
  const funnel: AtsFunnel = useMemo(
    () => buildFunnel((query.data ?? []).map((a) => a.status)),
    [query.data],
  );
  const total = Object.values(funnel).reduce((a, b) => a + b, 0);
  return { ...query, funnel, total };
}
