"use client";

import { AuthShell } from "@/components/AuthShell";
import { ErrorActions, useReportError } from "@/components/PageError";
import "./globals.css";

/** Shown when a page breaks completely. Replaces the root layout, so it brings its own <html>. */
export default function GlobalError({ error }: { error: unknown }) {
  useReportError(error);

  return (
    <html lang="en">
      <body>
        <title>Something went wrong</title>
        <AuthShell title="Something went wrong" intro="This page couldn't load. The problem has been reported. Try again, or go back to the start.">
          <ErrorActions home="/" />
        </AuthShell>
      </body>
    </html>
  );
}
