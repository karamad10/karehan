"use client";

import { AuthShell } from "@/components/AuthShell";
import { ErrorActions, useReportError } from "@/components/PageError";

/** A page without a menu broke (sign-in, public pages), or the menu itself did. */
export default function RootError({ error }: { error: unknown }) {
  useReportError(error);
  return (
    <AuthShell title="This page couldn't load" intro="The problem has been reported. Try again, or go back to the start.">
      <ErrorActions home="/" />
    </AuthShell>
  );
}
