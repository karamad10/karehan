"use client";

import { PageError } from "@/components/PageError";

/** One admin page broke: the menu stays. */
export default function DashboardError({ error }: { error: unknown }) {
  return <PageError error={error} home="/" />;
}
