import type { Metadata } from "next";

// Landing page for organization invitation links (spec Section 9).
//
// Outside the (dashboard) group, so it is public — the invitee has no admin
// account and may not have the app. It never reads or redeems the token
// itself: redemption happens in-app through accept_organization_invite(),
// which verifies the signed-in user's email matches the invitation.

export const metadata: Metadata = {
  title: "Your TalentSouq invitation",
  robots: { index: false, follow: false },
};

const APP_STORE_URL = "https://apps.apple.com/app/id6778230487";
const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.karehan.app";

export default async function InvitePage(
  { searchParams }: { searchParams: Promise<{ token?: string }> },
) {
  const { token } = await searchParams;
  const deepLink = token ? `talentsouq://invite?token=${encodeURIComponent(token)}` : null;

  return (
    <main className="mx-auto min-h-screen max-w-xl px-5 py-16 sm:px-8">
      <article className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-10">
        <p className="text-sm font-semibold text-primary">TalentSouq</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink">
          You&rsquo;ve been invited to join a hiring team
        </h1>

        {!token ? (
          <p className="mt-4 text-[15px] leading-7 text-ink">
            This link is missing its invitation code. Open the link from your invitation
            email exactly as it was sent, or ask whoever invited you to send a new one.
          </p>
        ) : (
          <>
            <p className="mt-4 text-[15px] leading-7 text-ink">
              Open this on your phone with the TalentSouq app installed. Sign in with the
              email address the invitation was sent to and you&rsquo;ll be added to the team
              automatically.
            </p>
            <p className="mt-6">
              <a
                href={deepLink!}
                className="inline-block rounded-lg bg-primary px-6 py-3 font-semibold text-white no-underline"
              >
                Open in the app
              </a>
            </p>
            <p className="mt-6 text-sm text-muted">
              Don&rsquo;t have the app yet?{" "}
              <a href={APP_STORE_URL} className="text-primary underline">iPhone</a>
              {" · "}
              <a href={PLAY_STORE_URL} className="text-primary underline">Android</a>
              . Install it, sign in with the invited email, then tap the link again.
            </p>
            <p className="mt-6 text-sm text-muted">
              Invitations expire, and each one only works for the address it was sent to.
            </p>
          </>
        )}
      </article>
    </main>
  );
}
