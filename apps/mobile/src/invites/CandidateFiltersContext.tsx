import { createContext, useContext, useState, type ReactNode } from "react";
import type { CandidateFilterInput } from "@talentsouq/shared";

const Ctx = createContext<{
  filters: CandidateFilterInput;
  setFilters: (f: CandidateFilterInput) => void;
} | null>(null);

export function CandidateFiltersProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState<CandidateFilterInput>({});
  return <Ctx.Provider value={{ filters, setFilters }}>{children}</Ctx.Provider>;
}

export function useCandidateFilters() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCandidateFilters must be used within CandidateFiltersProvider");
  return c;
}
