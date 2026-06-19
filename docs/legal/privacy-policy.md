<!--
  DRAFT TEMPLATE — NOT LEGAL ADVICE.
  Fill every [BRACKETED] placeholder, then have a lawyer review before publishing.
  Host the final version at a public URL (no login) and use that URL in the
  App Store Connect "Privacy Policy URL" and Google Play "Privacy Policy" fields,
  and link it from the app Account/Profile area before review.
  Markets to confirm coverage for: Saudi PDPL, UAE PDPL (and GDPR if you serve EU users).

  App implementation notes as of 2026-06-16:
  - Account deletion exists in seeker and employer Profile screens.
  - Push notifications are permission-based and category preferences exist.
  - Employer payments are handled by Stripe hosted checkout/portal.
  - CV PDFs, avatars, company logos, profiles, jobs, applications, messages,
    notifications, and subscription mirrors are stored in Supabase.
-->

# TalentSouq — Privacy Policy

**Last updated:** 16 June 2026

This Privacy Policy explains how **TalentSouq L.L.C** ("TalentSouq", "we", "us") collects, uses, shares, and protects your personal information when you use the TalentSouq mobile application and related services (the "Service") — a recruitment marketplace connecting job seekers and employers.

By creating an account or using the Service, you agree to this Policy. If you do not agree, please do not use the Service.

- **Data controller:** TalentSouq L.L.C, Amsterdam, Netherlands.
- **Contact:** privacy@talentsouq.com (privacy enquiries and data-rights requests).

---

## 1. Who this applies to

The Service has three types of user:
- **Job seekers** — individuals creating a profile and applying to jobs.
- **Employers** — organisations (and their representatives) posting jobs and reviewing applicants.
- **Administrators** — our staff who moderate content and operate the Service.

You must be at least **18 years old** (or the age of majority in your jurisdiction) to use the Service. We do not knowingly collect data from children.

---

## 2. Information we collect

### 2.1 Information you provide
- **Account:** email address, password (stored only as a secure hash by our authentication provider), name, and the role you select (job seeker or employer). If you sign in with Google or Apple, we receive your name and email from that provider.
- **Job-seeker profile:** profile photo, headline, bio, location, phone number, **CV/résumé file (PDF)**, work experience, education, skills, and external links (e.g. LinkedIn, GitHub, personal website).
- **Employer profile:** company name, logo, industry, size, headquarters location, website, and business contact name/email/phone.
- **Applications:** the jobs you apply to, optional cover letters, and the data shared between seeker and employer as part of an application.
- **Content you submit:** job postings, messages, and any other content you create.
- **Support communications:** information you send us when you contact support.

### 2.2 Information collected automatically
- **Device & push tokens:** if you enable notifications, a push notification token and basic device/platform information, used to deliver notifications.
- **Usage data:** app interactions and diagnostic/technical data needed to operate, secure, and improve the Service.

### 2.3 Payment information (employers)
Employer subscription payments are processed by **Stripe**. We do **not** collect or store your full card details on our servers; Stripe handles payment data directly. We store a Stripe customer identifier and your subscription status/plan so we can provide paid features. See Stripe's privacy policy: https://stripe.com/privacy.

---

## 3. How we use your information

We use personal information to:
- Create and manage your account and authenticate you.
- Operate the core marketplace: show jobs to seekers, show applicants to the employers they applied to, and enable applications.
- Process employer subscriptions and provide paid features.
- Send service and notification messages you've enabled (e.g. application updates, new applicants, billing alerts, and occasional administrator broadcasts).
- Moderate content, prevent fraud and abuse, and enforce our terms (including suspending accounts that violate them).
- Provide support and improve, secure, and maintain the Service.
- Comply with legal obligations.

**Legal bases (where applicable, e.g. GDPR):** performance of a contract (providing the Service), your consent (e.g. push notifications), our legitimate interests (security, improvement, fraud prevention), and legal compliance.

---

## 4. How information is shared

- **Between users, by design:** when you apply to a job, the employer for that job can view your profile and CV. Employer company information is shown to seekers. Only share what you're comfortable making visible to the other side of the marketplace.
- **Service providers (processors)** who operate the Service on our behalf:
  - **Supabase** — database, authentication, and file storage (your profile data, CVs, and logos are stored here). https://supabase.com/privacy
  - **Stripe** — payment processing for employer subscriptions. https://stripe.com/privacy
  - **Expo** — push-notification delivery. https://expo.dev/privacy
  - **Sentry** — crash reporting and error monitoring (non-personal diagnostic data only). https://sentry.io/privacy
- **Legal & safety:** we may disclose information if required by law, or to protect the rights, safety, and security of users, the public, or TalentSouq.
- **Business transfers:** if TalentSouq is involved in a merger, acquisition, or asset sale, information may be transferred as part of that transaction.

We do **not** sell your personal information.

---

## 5. International transfers

Our service providers (Supabase, Stripe, Expo, Sentry) may process and store data in countries outside your own, including outside the GCC region. Where required, we rely on appropriate safeguards for such transfers. By using the Service you acknowledge that your information may be processed in these locations.

---

## 6. Data retention

We keep personal information for as long as your account is active or as needed to provide the Service, comply with legal obligations, resolve disputes, and enforce agreements. When you delete your account (see Section 8), we delete or anonymise your personal data, except where we must retain certain records (e.g. for legal, tax, or fraud-prevention purposes).

---

## 7. Security

We use industry-standard measures to protect your information, including encrypted transport, hashed passwords, access controls, and row-level security on our database so users can only access their own data (and employers only access applicant data for jobs those applicants applied to). No method of transmission or storage is 100% secure, and we cannot guarantee absolute security.

---

## 8. Your rights and choices

Depending on your jurisdiction (including under the Saudi PDPL, UAE PDPL, and GDPR where applicable), you may have the right to:
- **Access** the personal data we hold about you.
- **Correct** inaccurate data — most profile data is editable directly in the app.
- **Delete your account and data** — you can delete your account at any time from **Profile → Account → Delete account** in the app; this permanently removes your profile, applications/postings, and associated data (subject to limited legal retention).
- **Withdraw consent** — e.g. disable push notifications in your device or in Notification settings.
- **Object to or restrict** certain processing, and request **data portability**.

To exercise any right, contact us at **privacy@talentsouq.com**. We will respond within the period required by applicable law. You may also have the right to lodge a complaint with your local data-protection authority.

---

## 9. Notifications

With your permission, we send push notifications (application updates, new applicants, billing alerts, and administrator announcements). You can turn these off per category in the app's Notification settings, or disable them entirely in your device settings.

---

## 10. Third-party links

The Service may link to third-party sites or services (e.g. Stripe checkout, external profile links). Their privacy practices are governed by their own policies; we are not responsible for them.

---

## 11. Changes to this Policy

We may update this Policy from time to time. We will update the "Last updated" date and, for material changes, provide notice in the app or by email. Continued use of the Service after changes take effect constitutes acceptance.

---

## 12. Contact us

Questions or requests about this Policy or your data:
- **Email:** privacy@talentsouq.com
- **Postal:** TalentSouq L.L.C, Amsterdam, Netherlands

---

## Store-review implementation checklist

Before publishing this policy:

- Replace every bracketed placeholder.
- Host the policy at a public HTTPS URL that does not require login.
- Add the URL to Google Play Console and App Store Connect.
- Link the policy from the mobile app Account/Profile area.
- Use this policy to complete Google Play Data safety and Apple App Privacy disclosures.
- ✅ Sentry crash reporting is integrated — already reflected in Section 4 (service providers) and Section 5 (international transfers). Update the Google Play Data safety and Apple App Privacy forms accordingly.
