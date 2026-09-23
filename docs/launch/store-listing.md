# TalentSouq — Store Listing Copy And Assets

Draft copy for App Store Connect and Google Play Console. Review the final text, localize it into Arabic for the GCC market, and verify store character limits at submission time.

Positioning: TalentSouq is a dual-sided recruitment marketplace for the Gulf/GCC. Job seekers find and apply to roles; employers post jobs and manage applicants. Keep claims honest. Do not promise guaranteed jobs, guaranteed hires, or guaranteed income.

## Shared Store Basics

- App name/title: `TalentSouq: Jobs & Hiring`
- Primary category: Business
- Secondary category: Productivity or Business, depending on store options
- Default language: English
- Recommended localization: Arabic (`ar`)
- Android package: `com.karehan.app`
- iOS bundle identifier: `com.karehan.app`
- Support URL/email: `[SUPPORT URL OR EMAIL]`
- Marketing URL: `[MARKETING SITE, OPTIONAL]`
- Privacy Policy URL: `[HOSTED PRIVACY POLICY URL]`
- Terms URL: `[HOSTED TERMS URL]`

The final privacy policy and terms drafts live in:

- ✅ Resolved 2026-09-16: entity is Triovate Management Consultancies L.L.C
  (Dubai, UAE, trade licence 1547905). The live `/privacy` and `/terms` pages,
  hardcoded in `apps/admin/app/privacy/page.tsx` and `terms/page.tsx`, carry
  this entity and remain governed by UAE law.
- `docs/legal/privacy-policy.md` and `docs/legal/terms-of-service.md` are a
  superseded generic template, not published — see the flag header in either
  file.

## Apple App Store

App name, max 30 characters:

```text
TalentSouq: Jobs & Hiring
```

Subtitle, max 30 characters:

```text
Find jobs. Hire talent.
```

Promotional text, max 170 characters:

```text
Your next role or your next hire, in one place. Browse Gulf jobs, apply in a tap, and track every application — or post a job and review applicants fast.
```

Description:

```text
TalentSouq is a recruitment marketplace built for the Gulf — connecting job seekers with employers in one clean, fast app.

FOR JOB SEEKERS
• Build a profile that stands out — headline, experience, education, skills, and a PDF CV.
• Browse and search active jobs, filter by type and location, and save the ones you like.
• Apply in a tap, add a cover letter, and track every application's status — from submitted to shortlisted to hired.
• Get notified when an employer moves your application forward.

FOR EMPLOYERS
• Post jobs in minutes and manage them from a simple dashboard.
• Review applicants with their full profile and CV in one place.
• Move candidates through hiring stages and keep everyone in sync.
• Upgrade to Pro for more active listings and featured placement.

WHY TALENTSOUQ
• Built for the Gulf job market.
• Clean, focused design.
• Real-time updates so nothing slips through the cracks.
• Your data is yours — manage notifications and delete your account anytime.

Download TalentSouq and take the next step — whether that's your next role or your next great hire.
```

Keywords, max 100 characters, comma-separated:

```text
jobs,job search,hiring,recruitment,careers,employer,apply,CV,resume,vacancies,Gulf,GCC,hire
```

What's New:

```text
First release of TalentSouq — find jobs, apply, and track your applications; post jobs and manage applicants. We'd love your feedback.
```

## Google Play

App title, max 30 characters:

```text
TalentSouq: Jobs & Hiring
```

Short description, max 80 characters:

```text
Find Gulf jobs and apply in a tap, or post a job and manage applicants.
```

Full description:

```text
TalentSouq is a recruitment marketplace built for the Gulf — connecting job seekers with employers in one clean, fast app.

For job seekers, TalentSouq helps you build a profile, upload your CV, browse jobs, save interesting roles, apply quickly, and track every application in one place.

For employers, TalentSouq helps you post jobs, review applicants, manage hiring stages, and upgrade to Pro for more active listings and featured placement.

Whether you're looking for your next role or your next hire, TalentSouq keeps the process focused and organized.
```

## Required Assets

- App icon: 1024 x 1024 PNG, no alpha/transparency for Apple.
- Android adaptive icons: already referenced in `apps/mobile/app.json`.
- Google Play feature graphic: 1024 x 500 PNG or JPG.
- Android screenshots: at least 2, up to 8. Recommended 1080 x 1920 or similar phone portrait.
- iPhone screenshots: 6.7" and 6.5" sets for broad App Store coverage.
- Optional app preview/video.

Recommended screenshot set:

1. Seeker home/jobs feed.
2. Job detail with Apply.
3. Applications tracker.
4. Profile/CV screen.
5. Employer post-job screen.
6. Employer applicants pipeline.
7. Messages or notifications.
8. Billing/Pro, if shown during review.

Use real app screens with seeded review-safe data. Avoid fake claims, fake salaries that look deceptive, or identifying real people without permission.

## Google Play App Content

Complete these before review:

- App access: provide demo seeker and employer credentials if login is required.
- Ads declaration: answer based on the final app behavior.
- Content rating questionnaire.
- Target audience and content.
- Data safety form using the final privacy policy.
- Privacy policy URL.
- Government apps/news/financial features declarations if shown by Play Console.
- Closed/internal testing setup if the account requires it.

## Review Accounts

Create production-backend demo accounts before submission:

- Seeker: `[DEMO SEEKER EMAIL]`
- Employer: `[DEMO EMPLOYER EMAIL]`
- Admin, only if reviewers need admin access: `[DEMO ADMIN EMAIL]`

Seed both seeker and employer with enough data to exercise the app without reviewers needing to create real job/profile content from scratch.

## Arabic Localization — ar (ar-SA)

Paste each block into the Arabic locale fields in App Store Connect and Google Play Console.
Direction: RTL. Review character limits in the store dashboards — they count Unicode code points.

### Apple App Store — Arabic

App name, max 30 characters:

```text
TalentSouq: وظائف وتوظيف
```

Subtitle, max 30 characters:

```text
ابحث عن عمل. وظِّف المواهب.
```

Promotional text, max 170 characters:

```text
وظيفتك القادمة أو موظفك القادم، في مكان واحد. تصفَّح وظائف الخليج، وتقدَّم بلمسة واحدة، وتابع كل طلب — أو انشر وظيفتك واستعرض المتقدمين بسرعة.
```

Description:

```text
تالنت سوق هو سوق توظيف مبني لمنطقة الخليج — يربط الباحثين عن عمل بأصحاب العمل في تطبيق واحد نظيف وسريع.

للباحثين عن عمل
• أنشئ ملفًا شخصيًا مميزًا — العنوان، والخبرات، والتعليم، والمهارات، وسيرة ذاتية بصيغة PDF.
• تصفَّح الوظائف النشطة وابحث فيها، وصفِّها حسب النوع والموقع، واحفظ ما يناسبك.
• تقدَّم بلمسة واحدة، أضف خطاب تقديم، وتابع حالة كل طلب — من الإرسال إلى الاختيار إلى التوظيف.
• احصل على إشعار فور تحديث صاحب العمل لحالة طلبك.

لأصحاب العمل
• انشر الوظائف في دقائق وأدِرها من لوحة تحكم بسيطة.
• راجع المتقدمين مع ملفاتهم الشخصية وسيرهم الذاتية في مكان واحد.
• حرِّك المرشحين عبر مراحل التوظيف وابقِ الجميع على اطلاع.
• اشترك في Pro للحصول على مزيد من الإعلانات النشطة والتمييز المميز.

لماذا تالنت سوق؟
• مبني لسوق العمل في الخليج.
• تصميم نظيف ومركَّز.
• تحديثات فورية حتى لا يفوتك شيء.
• بياناتك ملكك — أدِر الإشعارات واحذف حسابك في أي وقت.

حمِّل تالنت سوق واتخذ خطوتك القادمة — سواء كانت وظيفتك أو موظفك المثالي.
```

Keywords, max 100 characters, comma-separated:

```text
وظائف,بحث عمل,توظيف,مسار مهني,تقديم,سيرة ذاتية,شواغر,خليج,خليجي,عمل
```

What's New:

```text
الإصدار الأول من تالنت سوق — ابحث عن وظائف وتقدَّم إليها وتابع طلباتك؛ أو انشر وظيفة وأدِر المتقدمين. نرحب بملاحظاتك.
```

### Google Play — Arabic

App title, max 30 characters:

```text
TalentSouq: وظائف وتوظيف
```

Short description, max 80 characters:

```text
ابحث عن وظائف الخليج وتقدَّم بلمسة، أو انشر وظيفة وأدِر المتقدمين.
```

Full description:

```text
تالنت سوق هو سوق توظيف مبني لمنطقة الخليج — يربط الباحثين عن عمل بأصحاب العمل في تطبيق واحد نظيف وسريع.

للباحثين عن عمل: يساعدك تالنت سوق على إنشاء ملفك الشخصي، ورفع سيرتك الذاتية، وتصفح الوظائف، وحفظ الفرص المناسبة، والتقديم بسرعة، ومتابعة كل طلب في مكان واحد.

لأصحاب العمل: يساعدك تالنت سوق على نشر الوظائف، ومراجعة المتقدمين، وإدارة مراحل التوظيف، والترقية إلى Pro للحصول على مزيد من الإعلانات النشطة والتمييز المميز.

سواء كنت تبحث عن فرصتك القادمة أو موظفك المثالي، يبقيك تالنت سوق منظمًا ومركَّزًا.
```

## Copy Rules

- Do not use "guaranteed job", "guaranteed hire", "official government", or similar claims.
- Do not imply TalentSouq is the employer or recruiter of record.
- Mention subscriptions only in language that matches the final Pro feature set and pricing.
- Arabic listing is complete — paste into ar-SA locale in both stores.
