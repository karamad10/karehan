import type { Metadata } from "next";
import { LegalPage } from "../../components/LegalPage";

export const metadata: Metadata = { title: "Terms of Service · TalentSouq" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="11 August 2026">
      <p>These Terms govern your use of TalentSouq. By creating an account or using the service, you agree to them. If you use TalentSouq for an organization, you confirm that you are authorized to bind that organization.</p>

      <section><h2>1. Eligibility and accounts</h2><p>You must be at least 16 and legally able to enter this agreement. Keep account details accurate and credentials secure. You are responsible for activity under your account and must promptly report suspected unauthorized access.</p></section>

      <section><h2>2. The service</h2><p>TalentSouq helps seekers discover and apply for jobs and helps employers publish roles and manage applicants. We are not an employer, recruitment agency, or party to agreements between users. We do not guarantee interviews, hires, candidates, job availability, or the accuracy of user content.</p></section>

      <section><h2>3. User responsibilities</h2><ul>
        <li>Provide lawful, accurate, and non-misleading content and only upload information you have the right to use.</li>
        <li>Do not discriminate unlawfully, impersonate others, scrape the service, send spam, introduce malware, evade access controls, or use TalentSouq for fraud or illegal activity.</li>
        <li>Employers are responsible for job-posting legality, hiring decisions, and all employment-related obligations.</li>
      </ul></section>

      <section><h2>4. Content and privacy</h2><p>You retain ownership of your content and grant TalentSouq a limited, worldwide licence to host, process, reproduce, and display it only as needed to provide, secure, and improve the service. Our <a href="/privacy">Privacy Policy</a> explains how personal data is handled.</p></section>

      <section><h2>5. Organization plans</h2><p>Certain employer features may require an eligible paid organization plan. Purchases and plan changes are not offered inside the mobile app. If your organization has acquired a plan through an authorized channel, its features become available when the entitlement is active. Applicable order terms control price, renewal, cancellation, taxes, and refunds.</p></section>

      <section><h2>6. Moderation and termination</h2><p>We may review, restrict, hide, or remove content and may suspend or terminate accounts that violate these Terms, create risk, or are required to be restricted by law. You may stop using the service and delete your account in the app.</p></section>

      <section><h2>7. Third-party services</h2><p>The service relies on providers including Supabase, Stripe, Expo, and Sentry and may link to third-party services. Their own terms and privacy practices apply. We are not responsible for third-party services outside our control.</p></section>

      <section><h2>8. Disclaimers and liability</h2><p>To the maximum extent permitted by law, TalentSouq is provided as is and as available without implied warranties. TalentSouq is not liable for indirect, incidental, special, consequential, or punitive loss, lost profits, lost opportunities, or user conduct. Our aggregate liability is limited to the greater of AED 500 or the fees you paid us in the 12 months before the claim. These limits do not apply where prohibited by law.</p></section>

      <section><h2>9. Governing law and changes</h2><p>These Terms are governed by the laws of the United Arab Emirates, without regard to conflict-of-law rules, subject to mandatory consumer protections that apply where you live. We may update these Terms and will post the revised date. Material changes may also be communicated in the service.</p></section>

      <section><h2>10. Contact</h2><p>Questions can be sent to <a href="mailto:privacy@talentsouq.it.com">privacy@talentsouq.it.com</a>. Triovate Management Consultancies L.L.C, Office 08, Sheikh Shuaib R-190SH, Bur Dubai, Dubai, United Arab Emirates (trade licence no. 1547905).</p></section>
    </LegalPage>
  );
}
