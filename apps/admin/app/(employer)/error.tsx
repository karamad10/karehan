"use client";

import { PageError } from "@/components/PageError";

/** One employer console page broke: the menu stays. */
export default function EmployerError({ error }: { error: unknown }) {
  return <PageError error={error} home="/employer" />;
}
