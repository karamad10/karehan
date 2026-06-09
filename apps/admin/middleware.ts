import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { CookieOptions } from "@supabase/ssr";

export async function middleware(req: NextRequest) {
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
  // Note: this is a first gate (authenticated?) only. `requireAdmin()` in the
  // dashboard layout AND each page is the authoritative admin-role check.
  matcher: ["/((?!monitoring|_next/static|_next/image|favicon.ico|login$).*)"],
};
