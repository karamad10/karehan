# TalentSouq — Store Listing Copy And Assets

Copy for App Store Connect and Google Play Console, in English and Arabic. Verify store character limits at submission time.

Updated 2026-09-30 for report RPT-2026-014: Syria is part of the first-phase market, the listing carries the "by Triovate" signature, and plan names match the app (Free / Basic / Premium).

Updated 2026-10-19 after the launch review: support address is `support@`, TalentAI, messaging, interviews and verified employers are in the copy, the feature graphics exist, and the review accounts are filled in.

Positioning: TalentSouq by Triovate is a dual-sided recruitment marketplace for the Gulf and Syria. Job seekers find and apply to roles; employers post jobs and manage applicants. Keep claims honest. Do not promise guaranteed jobs, guaranteed hires, or guaranteed income.

## Shared Store Basics

- App name/title: `TalentSouq: Jobs & Hiring`
- Primary category: Business
- Secondary category: Productivity or Business, depending on store options
- Default language: English
- Recommended localization: Arabic (`ar`)
- Android package: `com.karehan.app`
- iOS bundle identifier: `com.karehan.app`
- Support email: `support@talentsouq.it.com` (the website footer shows it; needs MX records — see `TODO.md`)
- Marketing URL: `https://talentsouq.it.com`
- Privacy Policy URL: `https://talentsouq.it.com/privacy`
- Terms URL: `https://talentsouq.it.com/terms`
- Direct download (outside the stores): `https://talentsouq.it.com/download`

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
Your next role or your next hire, by Triovate. Browse jobs across the Gulf and Syria, apply in a tap, track every application — or post a job and hire.
```

Description:

```text
TalentSouq by Triovate is a recruitment marketplace built for the Gulf and Syria — connecting job seekers with employers in one clean, fast app, in Arabic and English.

FOR JOB SEEKERS
• Build a profile that stands out — headline, experience, education, skills, and your CV (PDF or Word).
• Browse and search active jobs, filter by type and location, and save the ones you like.
• Apply in a tap, add a cover letter, and track every application's status — from submitted to shortlisted to hired.
• Get notified when an employer moves your application forward, and message employers directly.
• TalentAI watches the market for you every week and suggests roles that fit your profile.

FOR EMPLOYERS
• Post jobs in minutes and manage them from a simple dashboard.
• Review applicants with their full profile and CV in one place.
• Move candidates through hiring stages, schedule interviews, and message candidates.
• TalentAI suggests candidates who fit your open roles.

WHY TALENTSOUQ
• Built for hiring across the Gulf and Syria, in Arabic and English.
• Employers vetted by Triovate carry a Verified badge.
• Clean, focused design.
• Real-time updates so nothing slips through the cracks.
• Your data is yours — manage notifications and delete your account anytime.

Download TalentSouq and take the next step — whether that's your next role or your next great hire.
```

Keywords, max 100 characters, comma-separated:

```text
jobs,job search,hiring,recruitment,careers,employer,apply,CV,resume,vacancies,Gulf,GCC,Syria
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
Find jobs in the Gulf and Syria and apply in a tap, or post a job and hire.
```

Full description:

```text
TalentSouq by Triovate is a recruitment marketplace built for the Gulf and Syria — connecting job seekers with employers in one clean, fast app, in Arabic and English.

For job seekers, TalentSouq helps you build a profile, upload your CV, browse jobs, save interesting roles, apply quickly, track every application in one place, and message employers. TalentAI suggests roles that fit your profile every week.

For employers, TalentSouq helps you post jobs, review applicants, manage hiring stages, schedule interviews, message candidates, and move to Basic or Premium for more job postings, CV search and featured placement.

Whether you're looking for your next role or your next hire, TalentSouq keeps the process focused and organized.
```

## Required Assets

- App icon: 1024 x 1024 PNG, no alpha/transparency for Apple.
- Android adaptive icons: already referenced in `apps/mobile/app.json`.
- Google Play feature graphic: 1024 x 500 PNG or JPG. ✅ `docs/launch/assets/play-feature-graphic-en.png` and `-ar.png` (ar-SA locale).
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
8. Plans & billing (Free / Basic / Premium), if shown during review.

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

The Rasm Studio demo accounts on production (passwords in `DEMO-ACCOUNTS.md`; they are kept out of the launch clean-up):

- Seeker: `designer.demo@talentsouq.it.com`
- Employer: `employer.demo@talentsouq.it.com` (Rasm Studio, verified, with live jobs)
- Admin is not needed by reviewers; do not hand it out.

Tell the reviewers in the notes: the addresses do not receive mail, so sign in with the password rather than an email code.

App Store review notes, ready to paste:

```text
Sign in with email and password (the demo addresses do not receive mail):
Job seeker: designer.demo@talentsouq.it.com / password in the credentials field
Employer: employer.demo@talentsouq.it.com / same password

The app sells nothing. Employer plans are B2B subscriptions bought by companies on talentsouq.it.com; the app shows an employer its current plan only, with no prices, purchase buttons or links to buy. Account deletion: Profile → Account → Delete account.
```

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
وظيفتك القادمة أو موظفك القادم، by Triovate. تصفَّح الوظائف في الخليج وسوريا، وتقدَّم بلمسة واحدة، وتابع كل طلب — أو انشر وظيفتك ووظِّف بسرعة.
```

Description:

```text
تالنت سوق by Triovate هو سوق توظيف مبني للخليج وسوريا — يربط الباحثين عن عمل بأصحاب العمل في تطبيق واحد نظيف وسريع، بالعربية والإنجليزية.

للباحثين عن عمل
• أنشئ ملفًا شخصيًا مميزًا — العنوان، والخبرات، والتعليم، والمهارات، وسيرتك الذاتية (PDF أو Word).
• تصفَّح الوظائف النشطة وابحث فيها، وصفِّها حسب النوع والموقع، واحفظ ما يناسبك.
• تقدَّم بلمسة واحدة، أضف خطاب تقديم، وتابع حالة كل طلب — من الإرسال إلى الاختيار إلى التوظيف.
• احصل على إشعار فور تحديث صاحب العمل لحالة طلبك، وراسل أصحاب العمل مباشرة.
• يتابع TalentAI السوق لك كل أسبوع ويقترح وظائف تناسب ملفك.

لأصحاب العمل
• انشر الوظائف في دقائق وأدِرها من لوحة تحكم بسيطة.
• راجع المتقدمين مع ملفاتهم الشخصية وسيرهم الذاتية في مكان واحد.
• حرِّك المرشحين عبر مراحل التوظيف، وحدِّد المقابلات، وراسل المرشحين.
• يقترح TalentAI مرشحين يناسبون وظائفك المفتوحة.

لماذا تالنت سوق؟
• مبني للتوظيف في الخليج وسوريا، بالعربية والإنجليزية.
• أصحاب العمل الذين تحققت منهم Triovate يحملون شارة «موثّق».
• تصميم نظيف ومركَّز.
• تحديثات فورية حتى لا يفوتك شيء.
• بياناتك ملكك — أدِر الإشعارات واحذف حسابك في أي وقت.

حمِّل تالنت سوق واتخذ خطوتك القادمة — سواء كانت وظيفتك أو موظفك المثالي.
```

Keywords, max 100 characters, comma-separated:

```text
وظائف,بحث عمل,توظيف,مسار مهني,تقديم,سيرة ذاتية,شواغر,خليج,سوريا,عمل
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
ابحث عن وظائف في الخليج وسوريا وتقدَّم بلمسة، أو انشر وظيفة ووظِّف.
```

Full description:

```text
تالنت سوق by Triovate هو سوق توظيف مبني للخليج وسوريا — يربط الباحثين عن عمل بأصحاب العمل في تطبيق واحد نظيف وسريع، بالعربية والإنجليزية.

للباحثين عن عمل: يساعدك تالنت سوق على إنشاء ملفك الشخصي، ورفع سيرتك الذاتية، وتصفح الوظائف، وحفظ الفرص المناسبة، والتقديم بسرعة، ومتابعة كل طلب في مكان واحد، ومراسلة أصحاب العمل. ويقترح TalentAI كل أسبوع وظائف تناسب ملفك.

لأصحاب العمل: يساعدك تالنت سوق على نشر الوظائف، ومراجعة المتقدمين، وإدارة مراحل التوظيف، وتحديد المقابلات، ومراسلة المرشحين، والانتقال إلى الباقة الأساسية أو المميزة لمزيد من الإعلانات والبحث في السير الذاتية والتمييز.

سواء كنت تبحث عن فرصتك القادمة أو موظفك المثالي، يبقيك تالنت سوق منظمًا ومركَّزًا.
```

## Copy Rules

- Do not use "guaranteed job", "guaranteed hire", "official government", or similar claims.
- Do not imply TalentSouq is the employer or recruiter of record.
- Mention subscriptions only in language that matches the plans in the app (Free / Basic / Premium).
- The package id `com.karehan.app` appears in the Play URL and cannot change after release (report §7) — accepted.
- Arabic listing is complete — paste into ar-SA locale in both stores.
