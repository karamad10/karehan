"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

// Catches errors in the root layout and otherwise-uncaught render errors.
// Renders a minimal inline fallback (avoids next/error, whose API changed in
// Next 16).
export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 48, textAlign: "center" }}>
        <h2 style={{ fontSize: 18, fontWeight: 700 }}>Something went wrong</h2>
        <p style={{ color: "#666" }}>An unexpected error occurred. Please try again.</p>
      </body>
    </html>
  );
}
