"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

/**
 * A thin green bar across the top while the next page loads, so a click always
 * shows that something is happening. Starts on any same-site link click and
 * finishes when the URL actually changes.
 */
function Bar() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [active, setActive] = useState(false);

  // The URL changed: the new page is here. (Resetting state from an effect is the point.)
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setActive(false), [pathname, search]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target || link.hasAttribute("download") || link.origin !== window.location.origin) return;
      const next = new URL(link.href);
      if (next.pathname === window.location.pathname && next.search === window.location.search) return;
      setActive(true);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]">
      {active ? <div className="h-full origin-left animate-route-progress bg-accent" /> : null}
    </div>
  );
}

export function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
