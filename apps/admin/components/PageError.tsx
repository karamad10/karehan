"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

/** Reports the error once. An error with a digest happened on the server, which has already reported it. */
export function useReportError(error: unknown) {
  useEffect(() => {
    const fromServer = typeof error === "object" && error !== null && "digest" in error && Boolean(error.digest);
    if (!fromServer) Sentry.captureException(error);
  }, [error]);
}

/** Shown inside the menu when one page breaks, so the rest of the site stays within reach. */
export function PageError({ error, home }: { error: unknown; home: string }) {
  useReportError(error);
  return (
    <div role="alert" className="mx-auto mt-10 max-w-md rounded-2xl bg-surface p-6 shadow-card">
      <h1 className="font-display text-2xl text-ink">
        This page couldn&apos;t load
        <span className="text-accent">.</span>
      </h1>
      <p className="mt-1.5 text-sm text-muted">
        The problem has been reported. If you were saving something, check whether it was saved before you do it again.
      </p>
      <ErrorActions home={home} />
    </div>
  );
}

/**
 * Both are full page loads on purpose. A file missing after a new release is a
 * common cause, and only a full load fetches the new files.
 */
export function ErrorActions({ home }: { home: string }) {
  return (
    <div className="mt-5 flex flex-wrap gap-3">
      <button type="button" className="btn-primary" onClick={() => window.location.reload()}>Try again</button>
      <a className="btn-secondary" href={home}>Back to the start</a>
    </div>
  );
}
