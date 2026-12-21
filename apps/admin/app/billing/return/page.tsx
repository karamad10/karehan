import type { Metadata } from "next";
import { BillingReturnRedirect } from "./BillingReturnRedirect";

// Where Stripe sends the customer back to after checkout or the billing portal.
//
// It exists because Stripe will not accept an app scheme: `success_url`,
// `cancel_url` and the portal's `return_url` are validated as http(s) URLs, so
// `talentsouq://billing` was rejected at session creation and checkout could
// never open at all. This page is the https hop that hands the customer back to
// the app — and the page desktop buyers land on, where there is no app to open.

export const metadata: Metadata = {
  title: "Back to TalentSouq",
  robots: { index: false, follow: false },
};

const APP_STORE_URL = "https://apps.apple.com/app/id6778230487";
const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.karehan.app";

export default async function BillingReturnPage(
  { searchParams }: { searchParams: Promise<{ status?: string }> },
) {
  const { status } = await searchParams;
  const canceled = status === "cancel";
  const deepLink = `talentsouq://billing${status ? `?status=${encodeURIComponent(status)}` : ""}`;

  return (
    <main className="mx-auto min-h-screen max-w-xl px-5 py-16 sm:px-8">
      <article className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-10">
        <p className="text-sm font-semibold text-primary">TalentSouq</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink">
          {canceled ? "Checkout canceled" : "You're all set"}
        </h1>
        <p className="mt-4 text-[15px] leading-7 text-ink">
          {canceled
            ? "Nothing was charged. You can pick a package again from Plans & billing in the app."
            : "Your payment went through. Your package and its allowances are updated in the app — open it to see them."}
        </p>

        <BillingReturnRedirect deepLink={deepLink} />

        <p className="mt-6">
          <a
            href={deepLink}
            className="inline-block rounded-lg bg-primary px-6 py-3 font-semibold text-white no-underline"
          >
            Open the app
          </a>
        </p>
        <p className="mt-6 text-sm text-muted">
          On a computer? Just open TalentSouq on your phone —{" "}
          <a href={APP_STORE_URL} className="text-primary underline">iPhone</a>
          {" · "}
          <a href={PLAY_STORE_URL} className="text-primary underline">Android</a>.
          {canceled ? "" : " A subscription can take a few seconds to appear."}
        </p>
      </article>
    </main>
  );
}
