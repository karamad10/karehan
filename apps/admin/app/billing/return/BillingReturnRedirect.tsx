"use client";

import { useEffect } from "react";

/**
 * Hands the customer straight back to the app.
 *
 * Deliberately a one-shot attempt with the visible "Open the app" button left
 * in place behind it: a phone without the app installed, or a desktop browser,
 * simply does nothing here rather than showing an error, and the page's own
 * copy still explains what happened.
 */
export function BillingReturnRedirect({ deepLink }: { deepLink: string }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      window.location.href = deepLink;
    }, 600);
    return () => clearTimeout(timer);
  }, [deepLink]);
  return null;
}
