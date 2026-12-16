import type { Metadata } from "next";
import { LegalPage } from "../../components/LegalPage";

export const metadata: Metadata = { title: "Privacy Policy · TalentSouq" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="16 December 2026">
      <p>TalentSouq (TalentSouq, we, us) is operated by Triovate Management Consultancies L.L.C, a company licensed in Dubai, United Arab Emirates. This policy explains what data we collect, why we use it, and the choices available to you.</p>

      <section><h2>1. Data we collect</h2><ul>
        <li>Account and contact information, including name, email address, optional phone number, role, and authentication records.</li>
        <li>Profile and recruitment content, including photos, company details, CVs, job posts, applications, cover letters, skills, and messages.</li>
        <li>Subscription records, including Stripe customer identifiers, plan, status, and billing cycle. TalentSouq does not receive or store full payment-card details.</li>
        <li>Technical data needed to operate and secure the service, including push tokens, app interactions, crash reports, diagnostics, and security logs.</li>
      </ul></section>

      <section><h2>2. How we use data</h2><ul>
        <li>Provide accounts, profiles, job discovery, applications, messaging, notifications, and employer features.</li>
        <li>Authenticate users, prevent abuse, secure the service, provide support, and diagnose reliability issues.</li>
        <li>Process employer subscriptions, maintain plan entitlements, comply with law, and enforce our Terms.</li>
      </ul></section>

      <section><h2>3. When data is shared</h2><p>Recruitment content is shared with other users only as the service requires—for example, an employer can see information a seeker submits with an application, and seekers can see published employer and job information. We use Supabase for authentication, database, and file storage; Resend for email; Stripe for payment processing; Expo for push delivery; and Sentry for crash diagnostics. When you use our AI features (such as CV import, CV Match, TalentAI, and job matching), the CV, profile, and job text involved is sent to Anthropic, which reads and summarises it, and to Voyage AI, which turns it into data used to match people with jobs. Both are based in the United States and process this data only to provide these features to us. We do not sell personal data or share it for third-party advertising.</p></section>

      <section><h2>4. Legal bases and international transfers</h2><p>Depending on where you live, we process data to perform our contract with you, pursue legitimate interests such as security and service improvement, comply with legal obligations, and act on consent where required. Service providers may process data outside your country. Where applicable, we use contractual and other safeguards required for international transfers.</p></section>

      <section><h2>5. Retention and security</h2><p>We retain information while your account is active and as needed for the purposes above. After deletion, limited records may be retained where legally required or necessary to resolve disputes and prevent fraud. We use access controls, encryption in transit, row-level database policies, and other reasonable safeguards, but no system can guarantee absolute security.</p></section>

      <section><h2>6. Your choices and rights</h2><p>You can update profile information and notification preferences in the app. You can delete your account from Profile → Account → Delete account. Depending on your location, you may also request access, correction, deletion, restriction, portability, or object to processing, and may complain to your local data-protection authority.</p></section>

      <section><h2>7. Children</h2><p>TalentSouq is not intended for children under 16. We do not knowingly collect personal data from children under 16.</p></section>

      <section><h2>8. Changes and contact</h2><p>We may update this policy and will post the revised date here. Questions or privacy requests can be sent to <a href="mailto:privacy@talentsouq.it.com">privacy@talentsouq.it.com</a>. The responsible entity is Triovate Management Consultancies L.L.C, Office 08, Sheikh Shuaib R-190SH, Bur Dubai, Dubai, United Arab Emirates (trade licence no. 1547905).</p></section>
    </LegalPage>
  );
}
