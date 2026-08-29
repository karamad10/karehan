# TalentSouq rebrand — design spec

**Date:** 2026-08-29
**Status:** Stage 1 (tokens, fonts, assets, native config) **implemented and green**. Stages 2–5 pending.
**Scope:** `apps/mobile` — theme tokens, all 45 shared UI primitives, ~16 feature components, 60 route files, brand assets, native config

---

## 1. The problem

The owner's report: *"the app looks crowded and unprofessional."*

Eight read-only auditors covered all 60 screens; a ninth discarded every claim it could not verify from source. The counts below are ones re-run directly against the tree.

| Measure | Value |
|---|---|
| Spacing decisions made ad hoc | **237** raw literals across **20** distinct values (`1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,18,20,22,28,120`) vs 226 token references — **51%** |
| `fontSize` declarations | **300**, of which **77** are raw literals across **16** values — including `12.5` |
| Hardcoded `borderRadius` values | **16** distinct (2→38) against a 6-value scale |
| `SectionCard` vs `Card` adoption | **45 : 13** |
| Shadow declarations in the entire app | **2** — both inside `Card.tsx` |
| `variant="secondary"` buttons | **35**, all painted premium amber at **2.15:1** on white |
| `<Screen>` (1.16 MB photo background) | **21** files |
| `LinearGradient` / `t.gradient` uses | **0** |
| Legacy colour alias uses (`seeker`, `emerald`, `ochre`, …) | **0** of 12 |

### Root causes

1. **The design system is advisory, not structural.** `tokens.ts` is disciplined and well-documented; the screens simply do not obey it. Where a primitive should have constrained a screen, it is either missing, defective, or forces the wrong thing — so 60 screens improvised.

2. **The heading primitive is a no-op.** `PageTitle` accepts `title` and `eyebrow` and renders **neither** — only a 34px logo ([PageTitle.tsx:41-42](../../../apps/mobile/src/ui/PageTitle.tsx#L41-L42)). `TabScreen` makes it every tab header, so **no tab screen displays its own name and no type above 17px exists anywhere the user spends time.** The app has no focal point.

3. **Colour carries no meaning.** `primary` and `success` are byte-identical for seekers (`#10B981`), so an *Apply* button, a *92% match* and a *Hired* badge are the same colour. `accent` is documented "Premium / Featured only — never for actions" and is then used for the most common button in the app.

4. **The shouting component won.** `SectionCard` requires a 10px ALL-CAPS 1.4-tracked eyebrow on all 45 uses; nine stack down the seeker profile, and `job-applicants` labels every row "APPLICANT". `Card`, the quiet one, is used 13 times.

5. **A photograph sits behind body copy on 21 screens**, and it is one of two incompatible screen shells — four screens flip between them as data loads, swapping the entire background mid-render.

6. **Two type scales coexist.** `font.{sm,md,lg,xl}` and `font.size.{display,lg,title,body,meta,micro}` share no values and collide on the name `lg` (22 vs 20). `Text` and `Display` both default to the scale nobody else uses.

7. **Three brand generations are layered in one file.** `tokens.ts` comments describe a warm-editorial sand/paper theme with Fraunces; `Button.tsx` asserts "role accents are gone" beside a live `RoleThemeProvider`; the main tab bar is named `SageTabBar` after a palette that died two rebrands ago.

### Two defects found along the way

- **Arabic ships with no Arabic font.** `translations.ts` carries 6,317 Arabic codepoints across 448 lines with full RTL handling, but `fonts.ts` loads **Poppins only**, which has zero Arabic coverage. Every Arabic screen silently falls back to the platform font. Poppins also loads no regular weight, so *all* body copy in the app is set in Medium.
- **`CompletenessRing` is invisible in light mode.** It defaults to `#F1F7D4` — a colour in no theme — with a white track and white label, and its only caller renders it inside a white `Card`.

---

## 2. Decisions

| Decision | Choice |
|---|---|
| Direction | **Calm professional** — depth from spacing and type weight, not lines and shadows |
| Mode | **Light-first**, dark at full parity |
| Role colour | **One brand colour for all actions**; role identity survives only in `RoleBadge` and the tab-bar icon tint |
| Scope | **Full overhaul** — tokens → primitives → all 60 screens. No IA restructure |
| Brand hue | **Deep teal**, with the logo recut to match |
| Orange | Retained as `accent`, set to the real logo orange, used for **the Featured/Premium badge only** |

---

## 3. Colour

Every pair below is WCAG-computed, not estimated. Three of my first-pass values failed and were replaced.

### Light (default)

| Token | Value | Role | Contrast |
|---|---|---|---|
| `paper` | `#FAFBFC` | screen ground — **flat, no image** | — |
| `surface` | `#FFFFFF` | cards, sheets, tab bar | — |
| `surface2` | `#F1F4F5` | inset fields, nested blocks | — |
| `ink` | `#0B1B23` | primary text | 16.96:1 |
| `muted` | `#5C6B73` | secondary text | 5.33:1 |
| `subtle` | `#626D74` | tertiary text — still AA on every ground | 5.12 / 5.30 / 4.80:1 |
| `line` | `#E7EBED` | hairline dividers — **decorative only** | 1.20:1 by design |
| `fieldBorder` | `#7E8A90` | control boundaries. `line` is 1.20:1 and is illegal here per WCAG 1.4.11 | 3.54 / 3.21:1 |
| `primary` | `#0E6E63` | **all actions, both roles** | 5.91:1 on paper · 6.12:1 white-on-brand |
| `primaryTint` | `#E6F2F0` | selected chips, avatar ground | 5.34:1 |
| `primaryDeep` | `#0B5A51` | text on `primaryTint` | 7.06:1 |
| `onPrimary` | `#FFFFFF` | text on a `primary` fill | — |
| `success` | `#177344` | positive states — **no longer equal to brand** | 5.67:1 on paper |
| `successDeep` | `#14663D` | text on `successTint` | 6.09:1 |
| `successTint` | `#E6F2EB` | | |
| `accent` | `#EA7C20` | **the logo orange — Featured badge fill and the mark. Never an action, never an icon tint.** | — |
| `accentTint` | `#FDF1E6` | Featured badge ground | |
| `accentDeep` | `#8A4B0A` | Featured badge **text** (raw orange is 2.74:1 and must never carry text) | 6.11:1 on tint |
| `danger` | `#B42318` | | 6.35:1 |
| `dangerTint` | `#FDECEA` | | 5.75:1 |

### Dark (parity)

| Token | Value | Contrast |
|---|---|---|
| `paper` | `#0D1315` | — |
| `surface` | `#151D20` | — |
| `surface2` | `#1B2427` | — |
| `ink` | `#E8EDEE` | 15.86:1 on paper · 14.47:1 on surface |
| `muted` | `#93A1A6` | 7.04:1 |
| `subtle` | `#828F94` | 5.62 / 5.13 / 4.75:1 |
| `fieldBorder` | `#6E7C81` | 3.96 / 3.66:1 (UI 3:1) |
| `line` | `#232D31` | — |
| `primary` | `#2FA192` | 5.92:1 · 5.34:1 ink-on-primary |
| `onPrimary` | `#04211E` | — |
| `success` | `#35A167` | 5.75:1 |
| `successDeep` | `#4FBE85` | 6.72:1 on tint |
| `primaryDeep` | `#45B3A3` | 5.83:1 on tint |
| `primaryTint` | `#162B29` | |
| `accent` | `#EA7C20` | 6.60:1 |
| `danger` | `#EA6058` | 5.63 / 5.14 / 4.75:1 — lifted from `#E5534B`, which failed at 4.27:1 on `surface2` |

### Role tint — the only place roles differ

| Role | Tint | Text |
|---|---|---|
| Seeker | `#E6F2F0` | `#0E6E63` |
| Employer | `#ECEFF5` | `#3B4E7A` |

Used in **`RoleBadge` and the tab-bar icon tint only.** This retires `RoleThemeProvider`, `roleThemes`, and the seeker-teal/employer-violet fork — halving the theme surface and the QA matrix.

### Deleted from `tokens.ts`

- All **12 legacy aliases** (`seeker`, `employer`, `emerald`, `emeraldDeep`, `tint`, `indigo`, `indigoDeep`, `indigoTint`, `ochre`, `text`, `bg`, `border`) — 0 call sites.
- The entire **`gradient` group** including the "Dubai skyline gold" token — 0 call sites, and `expo-linear-gradient` is not installed.
- `radius.chip` — used once, in a dev-only component.

---

## 4. Type

One scale. `font.{sm,md,lg,xl}` is deleted outright.

| Token | Size / line-height | Weight | Use |
|---|---|---|---|
| `display` | 28 / 34, `-0.02em` | 700 | screen titles — **currently nonexistent** |

> React Native cannot synthesise a weight from a named font family, so there is no `650`. Emphasis is expressed by swapping `fontFamily`, never `fontWeight`.

| `lg` | 20 / 26, `-0.015em` | 600 | section headings |
| `heading` | 17 / 23 | 600 | card titles |
| `body` | 15 / 22 | 400 | body copy |
| `bodyStrong` | 15 / 22 | 600 | emphasis |
| `meta` | 13 / 18 | 400 | secondary metadata |
| `micro` | 11 / 15 | 600 | badges only |

**Rules**

- Every text style specifies `lineHeight`. The app's two longest paragraphs currently specify neither size nor line-height.
- **No ALL-CAPS + `letterSpacing` micro-labels.** Beyond the visual noise, `.toUpperCase()` is a no-op in Arabic and the tracking breaks cursive joining — 23 call sites.
- Emphasis is `fontFamily`, never `fontWeight` (6 sites use the latter and are inconsistent-by-construction with the other 107).

### Fonts

| Script | Family | Weights |
|---|---|---|
| Latin | **Inter** — already in `package.json`, currently unused | 400 / 500 / 600 / 700 |
| Arabic | **IBM Plex Sans Arabic** (`@expo-google-fonts/ibm-plex-sans-arabic@0.4.2`, verified available) | 400 / 500 / 600 / 700 |

Selected off `i18n.language`. Poppins, Fraunces and Hanken Grotesk are removed — all three are dead packages today.

**This is a bug fix, not a preference.** It restores Arabic rendering and gives the app a regular weight for the first time.

---

## 5. Spacing, radius, elevation

**Spacing:** `4 · 8 · 12 · 16 · 24 · 32 · 48`

`12` and `48` are new. Their absence is the mechanical cause of the 237 magic numbers — `10`, `11`, `14` and `20` are overwhelmingly reaches for a missing 12 or 16. Screen padding becomes **20**; the gap between unrelated blocks becomes **24**.

**Radius:** `8 · 10 · 14 · 999` — down from 6 tokens plus 16 hardcoded values.

**Elevation:** **no shadows in light mode.** Cards are `surface` + hairline. Shadow is reserved for genuinely floating surfaces (sheets, sticky bars). This resolves the flat-vs-lifted mismatch caused by `Card` holding the app's only 2 shadow declarations while 17 hand-rolled cards have none.

---

## 6. Brand assets — done

Mark: **"T-cap"** — a T whose crossbar and stem run down into the shoulder of an S built from two 48r arcs, with the orange dot at top-right. Editable SVG sources live in `apps/mobile/assets/brand/`, with `build_assets.py` regenerating every raster.

Rasterisation uses macOS `qlmanage` over white and over black, solving per pixel for true alpha (`a = 1 − (W−B)/255`, `C = B/a`) — anti-aliased edges with no white fringing.

| Asset | Size | Composition |
|---|---|---|
| `icon.png` | 1024 | teal ground, white mark, orange dot — opaque |
| `splash-icon.png` / `splash-icon-dark.png` | 1024 | transparent, teal / light-teal mark |
| `ts-mark.png` / `ts-mark-ondark.png` | 512 | transparent, 87.5% alpha-0 |
| `android-icon-foreground.png` | 1024 | transparent, mark at 70% for the adaptive safe zone |
| `android-icon-background.png` | 1024 | flat teal |
| `android-icon-monochrome.png` | 1024 | single-colour silhouette |

**`app.json` corrections** — its colours previously matched neither the artwork nor the theme:

- `adaptiveIcon.backgroundColor` `#0B1F3A` → `#0E6E63`
- splash `backgroundColor` `#ffffff` → `#FAFBFC`, plus a `dark` variant at `#0D1315` (there was none)
- notification `color` `#0B968B` — a value in no palette — → `#0E6E63`

---

## 7. Component system

*Pending the reconcile pass. Will specify, per component: verdict (keep / retune / rebuild / split / merge / delete), new TypeScript prop API, visual spec in the new tokens, truncation and overflow rules, sizing, accessibility, and migration cost.*

Already settled from the audit:

- **`PremiumBackground` — delete.** One flat screen shell.
- **`PageTitle` — rebuild.** A real 28px screen title. This single change gives every screen a focal point.
- **`Chip` — split** into `FilterChip` (interactive, tinted only when on) and `Tag` (flat, muted, never pressable). `selected` stops defaulting to `true`.
- **`Button` — retune.** Neutral outline secondary; amber stops meaning "Featured" and "Sign out" simultaneously.
- **`SectionCard` — label becomes optional** and stops shouting.
- **`CompletenessRing` — replace** with a slim labelled progress bar.
- **`SageTabBar` → `TabBar`**, 5 tabs per role; the employer `dashboard` tab (18 lines printing one number) folds into Jobs.
- **`ListRow` — make the whole row pressable**, removing 4 hand-rolled duplicates.
- **New `Prose`** for long descriptions: 15/22, collapsed with *Read more*.
- **Skill lists** — first 3 as tags, then "+N more".
- **Glyph characters** (`✕ × ‹ › ★ ▤ ⚙ ✓ ↓`) all routed through `Icon`.

---

## 8. Testing strategy

**Baseline established before any change: 22 suites / 58 tests, all passing.**

Note: the suite could not run at all when this work started — `react-native-keyboard-controller` was missing from `node_modules`. Fixed with `pnpm install`.

Because this is a deliberate rebrand, characterisation tests that pin the *old* colours would be counterproductive. The safety net is instead:

1. **Behavioural tests survive unchanged** — render, press, disabled, RTL, translation. These must stay green throughout.
2. **New invariant tests** that must hold before and after:
   - light and dark expose an identical key set;
   - every foreground/background pair the theme declares passes AA (this would have caught the 2.15:1 secondary button);
   - no component ships a raw hex outside `src/theme/`;
   - no spacing or radius literal outside the scale.
3. `tokens.test.ts` is **rewritten** — it currently asserts the legacy aliases, dark-by-default, and `/Poppins/`, all of which this spec deliberately reverses.

Per stage: run affected tests, then new tests, then `tsc --noEmit` and `expo lint`.

---

## 9. Staging

Each stage is independently reviewable and revertable.

| Stage | Content | Risk |
|---|---|---|
| 1 | Tokens, fonts, invariant tests, `tokens.test.ts` rewrite | Low — additive; screens still compile |
| 2 | Primitives rebuilt against new tokens | **Highest** — 45 components, all screens inherit |
| 3 | Seeker screens | Medium |
| 4 | Employer screens | Medium |
| 5 | Auth, onboarding, suspended, edges | Low |

Brand assets and `app.json` are already complete.

---

## 10. Risks

- **Stage 2 touches everything at once.** Mitigated by behavioural tests on primitives and by stage 1 landing the tokens first.
- **60 screens have no layout tests.** Visual regressions won't be caught by CI; stages 3–5 need device verification.
- **Removing `RoleThemeProvider`** is a structural change to how theming is delivered. It is imported by both role layouts and must be removed in the same commit as the token change.
- **`i18n`-driven font switching** is new behaviour and needs testing in both languages.
- **The store icon changes.** If listings or marketing are already live, the icon change is user-visible and should ship with a release note.
