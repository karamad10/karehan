import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safeNext";
import { supabaseServer } from "@/lib/supabaseServer";

/**
 * Exchanges a Supabase recovery/OAuth `code` for a session.
 *
 * This has to be a Route Handler rather than a page: `supabaseServer()` can
 * only persist auth cookies from a handler or an action, and silently drops
 * them during a Server Component render.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"), request.url);

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=invalid", request.url));
  }

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL("/reset-password?error=expired", request.url));
  }

  return NextResponse.redirect(next);
}
