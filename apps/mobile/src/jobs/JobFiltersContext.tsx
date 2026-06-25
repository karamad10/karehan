import { createContext, useContext, useState, type ReactNode } from "react";
import type { JobFilterInput } from "@talentsouq/shared";

const Ctx = createContext<{ filters: JobFilterInput; setFilters: (f: JobFilterInput) => void } | null>(null);

export function JobFiltersProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState<JobFilterInput>({});
  return <Ctx.Provider value={{ filters, setFilters }}>{children}</Ctx.Provider>;
}

export function useJobFilters() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useJobFilters must be used within JobFiltersProvider");
  return c;
}
