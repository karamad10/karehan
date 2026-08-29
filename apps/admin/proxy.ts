import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { CookieOptions } from "@supabase/ssr";

export async function proxy(req: NextRequest) {
  const res = NextResponse.next();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (toSet: { name: string; value: string; options: CookieOptions }[]) =>
          toSet.forEach(({ name, value, options }) => res.cookies.set(name, value, options)),
      },
    },
  );
  const { data: { user } } = await supabase.auth.getUser();
  const path = req.nextUrl.pathname;
  const isLogin = path === "/login";
  if (!user && !isLogin) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return res;
}

export const config = {
  // This is only the optimistic authenticated-user gate. `requireAdmin()` in
  // the dashboard layout and each page remains the authoritative role check.
  // `jobs` (public job deep-link fallback), `careers` (public employer career
  // pages, spec Section 7) and `.well-known` (App Links /
  // Universal Links association files) MUST stay public — Apple forbids a
  // redirect on the AASA, and recipients without the app need the fallback
  // page (audit #17).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|login$|jobs|careers|invite|privacy$|terms$|\\.well-known).*)"],
};
