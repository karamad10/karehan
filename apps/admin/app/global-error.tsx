"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import "./globals.css";

/** Shown when a page breaks completely. Replaces the root layout, so it brings its own <html>. */
export default function GlobalError({ error, reset }: { error: unknown; reset: () => void }) {
  useEffect(() => {
    // An error with a digest happened on the server, which has already reported it.
    const fromServer = typeof error === "object" && error !== null && "digest" in error && Boolean(error.digest);
    if (!fromServer) Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <title>Something went wrong</title>
        <main className="mx-auto flex min-h-screen max-w-md flex-col items-start justify-center gap-4 px-6">
          <h1 className="text-2xl">Something went wrong</h1>
          <p>This page couldn&apos;t load. The problem has been reported. Try again, or go back to the start.</p>
          <div className="flex gap-4">
            <button type="button" className="font-medium underline" onClick={reset}>Try again</button>
            {/* A full page load on purpose: the app's own navigation may be what broke. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className="font-medium underline" href="/">Back to the start</a>
          </div>
        </main>
      </body>
    </html>
  );
}
