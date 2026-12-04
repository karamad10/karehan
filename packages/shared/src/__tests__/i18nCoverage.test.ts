import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { APPLICATION_STATUSES, statusMeta } from "../application-status";
import { PLANS, planLabel } from "../plans";
import { ORG_ROLES, roleDescription, roleLabel } from "../org-roles";
import { EMPLOYMENT_TYPE_LABELS, LOCATION_MODE_LABELS } from "../job-labels";
import {
  EDUCATION_LEVEL_LABELS,
  EXPERIENCE_LEVEL_LABELS,
  GENDER_LABELS,
  LANGUAGE_LEVEL_LABELS,
  NOTICE_PERIOD_LABELS,
  SALARY_BRACKETS,
  VISA_STATUS_LABELS,
} from "../seeker-attributes";
import { CANDIDATE_SORT_LABELS } from "../candidate-query";
import { missingSections, pendingSections } from "../completeness";
import { GRADE_CLASSES, GRADE_SYSTEM_OPTIONS } from "../grading";
import { ASSESSMENT_KINDS, ASSESSMENT_STATUSES, assessmentKindLabel, assessmentStatusLabel } from "../assessments";
import { ATS_STAGES, stageLabel } from "../ats";
import {
  AI_FEATURES,
  CREDIT_TYPES,
  TOPUP_PACKS,
  aiFeatureLabel,
  creditLabel,
  creditPeriodLabel,
  topupPackLabel,
} from "../credits";
import { PREMIUM_MODULES, premiumModuleDescription, premiumModuleLabel } from "../premium-modules";
import { SEEDED_JOB_CATEGORIES, SEEDED_LANGUAGES } from "../taxonomy";

/**
 * Every UI string in the mobile app must have an Arabic entry.
 *
 * Report RPT-2026-014 §7 found "Talent search", "Submitted", "Browse jobs" and a
 * dozen more English phrases inside the Arabic app. Each was a one-line miss at
 * a call site that no review caught, so this is a scan of the source, not a
 * review: add a string without Arabic and this fails, naming the string and the
 * file.
 *
 * Lives here rather than in apps/mobile for the same reason uiConsistency does:
 * it reads the filesystem, and the mobile tsconfig has no node types.
 */
const ROOT = join(__dirname, "../../../../apps/mobile");

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "__tests__" || entry === ".expo") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) sources(full, out);
    else if (/\.tsx?$/.test(full) && !full.endsWith(".d.ts")) out.push(full);
  }
  return out;
}

/** Never rendered in a release build (guarded by `__DEV__`), so never seen in Arabic. */
const DEV_ONLY = ["src/auth/DevQuickLogin.tsx"];

const FILES = [...sources(join(ROOT, "src")), ...sources(join(ROOT, "app"))].filter(
  // The table itself, and the allowlist, are data — not UI.
  (f) =>
    !f.endsWith("i18n/translations.ts") &&
    !f.endsWith("i18n/untranslatable.ts") &&
    !DEV_ONLY.some((d) => f.endsWith(d)),
);
const rel = (f: string) => f.slice(ROOT.length + 1);
const parse = (f: string) =>
  ts.createSourceFile(f, readFileSync(f, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

/** Props whose string value is shown to the user (or read by a screen reader). */
const UI_PROPS = new Set([
  "label", "title", "body", "subtitle", "eyebrow", "hint", "placeholder", "quietLabel", "action",
  "actionLabel", "message", "searchPlaceholder", "retryLabel", "note", "accessibilityLabel",
  "accessibilityHint", "sub", "cityLabel", "countryLabel", "nextLabel", "description", "name",
  "emptyTitle", "emptyBody", "confirmLabel", "cancelLabel", "caption",
]);
/** Object keys whose string value is shown to the user. */
const UI_KEYS = new Set(["label", "title", "text", "description", "hint", "body", "subtitle", "eyebrow", "message", "placeholder", "error"]);
/**
 * Module-level copy tables are named for what they hold — `TIER_FEATURES`,
 * `COMPANY_INDUSTRIES`, `INTERVIEW_STATUS_LABELS` — and rendered through `t()`
 * from a variable. Every string inside a constant named like this is UI copy.
 */
const COPY_CONST = /^[A-Z][A-Z0-9_]*(LABELS?|TITLES?|COPY|TIPS|STEPS|OPTIONS|FEATURES|REASONS|INDUSTRIES|EXCLUDES)$/;
/** Components whose string children are run through `t()` unless marked `raw`. */
const TRANSLATING = new Set(["Text", "Display"]);

const ENTITIES: Record<string, string> = { "&amp;": "&", "&apos;": "'", "&quot;": '"', "&lt;": "<", "&gt;": ">", "&nbsp;": " " };
const decode = (s: string) => s.replace(/&(amp|apos|quot|lt|gt|nbsp);/g, (m) => ENTITIES[m]!);

/** JSX whitespace rules: trim each line, drop blank ones, join with a space. */
function jsxText(raw: string): string {
  return decode(
    raw
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .join(" "),
  );
}

/** Is this string something a user reads, rather than an id, a URL or a style value? */
function isUiString(s: string): boolean {
  const v = s.trim();
  if (!v || !/[A-Za-z]/.test(v)) return false;
  if (!/\s/.test(v) && /:\/\/|^mailto:|^tel:/.test(v)) return false;
  if (/^[#/(.]/.test(v)) return false;
  if (/^\S+@\S+\.\S+$/.test(v)) return false;
  // A single lowercase token is an identifier, a route or an enum value.
  if (!/\s/.test(v) && /^[a-z]/.test(v)) return false;
  // snake_case / dotted / slashed tokens are identifiers even when capitalised.
  if (!/\s/.test(v) && /[_./\\]/.test(v)) return false;
  return true;
}

type Hit = { text: string; file: string };

function scan() {
  const found = new Map<string, string>(); // string → first file
  const literals = new Set<string>(); // every string literal in the app, any context
  const composites: Hit[] = [];
  const rawAlerts: Hit[] = [];
  const add = (text: string, file: string) => {
    const v = text.trim();
    if (isUiString(v) && !found.has(v)) found.set(v, file);
  };

  for (const f of FILES) {
    const file = rel(f);
    const sf = parse(f);

    /** Collect the string values an expression can evaluate to. */
    const collect = (n: ts.Node | undefined): void => {
      if (!n) return;
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return add(n.text, file);
      if (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n)) return collect(n.expression);
      if (ts.isConditionalExpression(n)) {
        collect(n.whenTrue);
        collect(n.whenFalse);
        return;
      }
      if (ts.isBinaryExpression(n)) {
        const op = n.operatorToken.kind;
        if (op === ts.SyntaxKind.AmpersandAmpersandToken) return collect(n.right);
        if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.PlusToken) {
          collect(n.left);
          collect(n.right);
        }
        return; // comparisons and the rest are not values shown to anyone
      }
      if (ts.isTemplateExpression(n)) {
        const staticText = [n.head.text, ...n.templateSpans.map((s) => s.literal.text)].join(" ");
        // A Latin word in the fixed part of a template is English being glued
        // to a value ("Sent · 3", "Buy 25 credits"): no table entry can match
        // it. It needs an interpolated key, or SectionCard's `count`.
        if (/[A-Za-z]{2,}/.test(staticText)) composites.push({ text: n.getText(), file });
        return;
      }
      if (ts.isArrayLiteralExpression(n)) n.elements.forEach(collect);
      // t({ remote: "Work away…", … }[value])
      if (ts.isElementAccessExpression(n)) collect(n.expression);
      if (ts.isObjectLiteralExpression(n)) {
        for (const p of n.properties) if (ts.isPropertyAssignment(p)) collect(p.initializer);
      }
    };

    /** `e.message` / `e?.message ?? …` not wrapped in a translating call. */
    const readsMessageUntranslated = (e: ts.Node): boolean => {
      if (ts.isCallExpression(e)) return false; // t(…), errorText(…), String(…)
      if (ts.isPropertyAccessExpression(e) && e.name.text === "message") return true;
      let hit = false;
      ts.forEachChild(e, (c) => {
        if (!hit && readsMessageUntranslated(c)) hit = true;
      });
      return hit;
    };

    /** Only literal copy, not ids: a returned "Good morning", never "primary". */
    const returnsCopy = (e: ts.Expression): boolean => {
      if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return /^[A-Z]/.test(e.text) && /[a-z]/.test(e.text);
      if (ts.isParenthesizedExpression(e)) return returnsCopy(e.expression);
      if (ts.isConditionalExpression(e)) return returnsCopy(e.whenTrue) || returnsCopy(e.whenFalse);
      return false;
    };

    const isTranslateCall = (n: ts.CallExpression) => {
      const c = n.expression;
      if (ts.isIdentifier(c)) {
        if (["t", "tr"].includes(c.text)) return 0;
        // `translate(language, key)` from i18n/translate.ts, or a screen's own
        // `const translate = i18n.t` alias called with the key first.
        if (c.text === "translate") return n.arguments.length > 1 && !ts.isStringLiteralLike(n.arguments[0]!) ? 1 : 0;
      }
      else if (ts.isPropertyAccessExpression(c) && c.name.text === "t") return 0;
      return -1;
    };

    const isTranslated = (e: ts.Expression) => ts.isCallExpression(e) && isTranslateCall(e) >= 0;
    /** A number or name dropped into a sentence, as opposed to a whole translated phrase. */
    const isValue = (e: ts.Expression) =>
      !isTranslated(e) && !ts.isJsxElement(e) && !ts.isJsxSelfClosingElement(e) && !ts.isStringLiteralLike(e);

    const visit = (n: ts.Node): void => {
      if (ts.isStringLiteralLike(n)) literals.add(n.text);
      // `${t("You have")} ${n} ${t("of the top")}` — fragments glued with a
      // plain space around a value keep English word order in Arabic. Joins
      // on a separator (`${label} · ${count}`) are lists, and are fine.
      if (ts.isTemplateExpression(n)) {
        const parts: (ts.Expression | string)[] = [n.head.text];
        for (const sp of n.templateSpans) parts.push(sp.expression, sp.literal.text);
        for (let i = 1; i < parts.length - 2; i += 2) {
          const a = parts[i] as ts.Expression, gap = parts[i + 1] as string, b = parts[i + 2] as ts.Expression;
          if (/^ +$/.test(gap) && ((isTranslated(a) && isValue(b)) || (isValue(a) && isTranslated(b)))) {
            composites.push({ text: n.getText(), file });
            break;
          }
        }
      }
      if (ts.isJsxText(n)) literals.add(jsxText(n.text));
      // t("…"), tr("…"), i18n.t("…"), translate(language, "…")
      if (ts.isCallExpression(n)) {
        const argIndex = isTranslateCall(n);
        if (argIndex >= 0) {
          const key = n.arguments[argIndex];
          if (key && ts.isTemplateExpression(key)) composites.push({ text: key.getText(), file });
          else collect(key);
        }
        // Alert.alert("Title", "Message", [{ text: "OK" }])
        const c = n.expression;
        if (ts.isPropertyAccessExpression(c) && c.name.text === "alert" && c.expression.getText() === "Alert") {
          collect(n.arguments[0]);
          collect(n.arguments[1]);
          // Alert does not translate. An error's `message` handed to it
          // directly reaches an Arabic user in English; `errorText()` fixes that.
          for (const a of n.arguments.slice(0, 2)) if (readsMessageUntranslated(a)) rawAlerts.push({ text: a.getText(), file });
        }
      }

      // Errors thrown from hooks surface through ServerError, FormNotice or
      // `errorText()`, all of which translate them.
      if (ts.isNewExpression(n) && ["Error", "UserError"].includes(n.expression.getText())) {
        const key = n.arguments?.[0];
        if (key && ts.isTemplateExpression(key)) composites.push({ text: key.getText(), file });
        else collect(key);
      }

      // Label helpers (`matchLabel`, `greetingLabel`) return the key the call
      // site then passes to `t()` — the literal only exists at the return.
      if (ts.isReturnStatement(n) && n.expression && returnsCopy(n.expression)) collect(n.expression);
      if (ts.isArrowFunction(n) && !ts.isBlock(n.body) && returnsCopy(n.body)) collect(n.body);

      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && COPY_CONST.test(n.name.text) && n.initializer) {
        const deep = (c: ts.Node): void => {
          if (ts.isStringLiteralLike(c)) add(c.text, file);
          else if (!ts.isPropertyName(c) || !ts.isPropertyAssignment(c.parent) || c.parent.name !== c) ts.forEachChild(c, deep);
        };
        deep(n.initializer);
      }

      // Defaults for UI props: `body = "We couldn't load this right now."`
      if ((ts.isParameter(n) || ts.isBindingElement(n)) && n.initializer && UI_PROPS.has(n.name.getText())) collect(n.initializer);

      if (ts.isJsxAttribute(n) && UI_PROPS.has(n.name.getText()) && n.initializer) {
        const init = n.initializer;
        // SectionCard renders a "Eyebrow — Title" label as two lines, each
        // looked up on its own.
        const tag = ts.isJsxAttributes(n.parent) ? n.parent.parent.tagName.getText() : "";
        if (ts.isStringLiteral(init)) {
          const v = decode(init.text);
          if (tag === "SectionCard" && n.name.getText() === "label" && v.includes(" — ")) v.split(" — ").forEach((p) => add(p, file));
          else add(v, file);
        } else if (ts.isJsxExpression(init)) collect(init.expression);
      }

      if (ts.isJsxElement(n)) {
        const tag = n.openingElement.tagName.getText();
        const raw = n.openingElement.attributes.properties.some((p) => ts.isJsxAttribute(p) && p.name.getText() === "raw");
        if (TRANSLATING.has(tag) && !raw) {
          for (const child of n.children) {
            if (ts.isJsxText(child)) add(jsxText(child.text), file);
            else if (ts.isJsxExpression(child)) collect(child.expression);
          }
        }
        // <Text>{count} {t("min")}</Text>: a value and a translated word
        // separated by a plain space are a sentence in English word order.
        if (TRANSLATING.has(tag)) {
          const kids = n.children.filter((c) => !(ts.isJsxText(c) && c.text.includes("\n") && !c.text.trim()));
          for (let i = 1; i < kids.length - 1; i++) {
            const gap = kids[i]!;
            if (!ts.isJsxText(gap) || gap.text !== " ") continue;
            const a = kids[i - 1]!, b = kids[i + 1]!;
            const kinds = [a, b].map((k) => (ts.isJsxExpression(k) && k.expression ? (isTranslated(k.expression) ? "t" : isValue(k.expression) ? "v" : "") : ""));
            if (kinds.includes("t") && kinds.includes("v")) composites.push({ text: n.getText().slice(0, 160), file });
          }
        }
      }

      if (ts.isPropertyAssignment(n) && UI_KEYS.has(n.name.getText().replace(/["']/g, ""))) {
        const v = n.initializer;
        if ((ts.isStringLiteral(v) || ts.isNoSubstitutionTemplateLiteral(v)) && /^[A-Z]/.test(v.text)) add(v.text, file);
        else if (ts.isConditionalExpression(v) || ts.isTemplateExpression(v)) collect(v);
      }

      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  return { found, composites, literals, rawAlerts };
}

/** Modules whose returned strings are messages the app shows (auth errors, grade validation). */
const FORM_MESSAGE_FILES = ["auth-errors.ts", "grading.ts"];

/** zod checks whose last string argument is the message a form shows under a field. */
const ZOD_CHECKS = new Set(["min", "max", "length", "regex", "int", "positive", "nonnegative", "refine", "email", "url", "nonempty"]);

/**
 * Copy the app shows that is written in this package: zod validation messages
 * (rendered under inputs) and the friendly auth errors (rendered in ServerError).
 */
function scanShared(): string[] {
  const dir = join(__dirname, "..");
  const out: string[] = [];
  const isCopy = (n: ts.Node): n is ts.StringLiteral => ts.isStringLiteral(n) && /^[A-Z]/.test(n.text) && /\s/.test(n.text);
  for (const entry of readdirSync(dir)) {
    if (!entry.endsWith(".ts") || entry === "database.types.ts") continue;
    const sf = parse(join(dir, entry));
    const visit = (n: ts.Node): void => {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ZOD_CHECKS.has(n.expression.name.text)) {
        for (const a of n.arguments) if (isCopy(a)) out.push(a.text);
      }
      if (ts.isPropertyAssignment(n) && n.name.getText() === "message" && isCopy(n.initializer)) out.push(n.initializer.text);
      if (ts.isPropertyAssignment(n) && n.name.getText() === "rangeMessage" && isCopy(n.initializer)) out.push(n.initializer.text);
      if (FORM_MESSAGE_FILES.includes(entry) && ts.isReturnStatement(n) && n.expression) {
        const e = n.expression;
        const candidates = ts.isConditionalExpression(e) ? [e.whenTrue, e.whenFalse] : ts.isBinaryExpression(e) ? [e.right] : [e];
        for (const c of candidates) if (isCopy(c)) out.push(c.text);
      }
      if (FORM_MESSAGE_FILES.includes(entry) && ts.isVariableDeclaration(n) && n.initializer && isCopy(n.initializer)) out.push(n.initializer.text);
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  return out;
}

/** Reads `translations.ar` (and the allowlist) from source, without importing RN code. */
function readTable(): Map<string, string> {
  const sf = parse(join(ROOT, "src/i18n/translations.ts"));
  const table = new Map<string, string>();
  const visit = (n: ts.Node): void => {
    if (ts.isPropertyAssignment(n) && n.name.getText() === "ar" && ts.isObjectLiteralExpression(n.initializer)) {
      for (const p of n.initializer.properties) {
        if (ts.isPropertyAssignment(p) && ts.isStringLiteral(p.initializer)) {
          const key = ts.isStringLiteral(p.name) ? p.name.text : p.name.getText();
          table.set(key, p.initializer.text);
        }
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return table;
}

function readAllowlist(): string[] {
  const sf = parse(join(ROOT, "src/i18n/untranslatable.ts"));
  const out: string[] = [];
  const visit = (n: ts.Node): void => {
    if (ts.isArrayLiteralExpression(n)) for (const e of n.elements) if (ts.isStringLiteral(e)) out.push(e.text);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

/**
 * Labels that come out of @talentsouq/shared and are rendered through `t()`
 * from a variable, so no source scan can see the literal at the call site.
 */
const DYNAMIC: string[] = [
  ...APPLICATION_STATUSES.map((s) => statusMeta(s).label),
  ...PLANS.map(planLabel),
  ...ORG_ROLES.map(roleLabel),
  ...ORG_ROLES.map(roleDescription),
  ...Object.values(EMPLOYMENT_TYPE_LABELS),
  ...Object.values(LOCATION_MODE_LABELS),
  ...Object.values(GENDER_LABELS),
  ...Object.values(VISA_STATUS_LABELS),
  ...Object.values(NOTICE_PERIOD_LABELS),
  ...Object.values(EDUCATION_LEVEL_LABELS),
  ...Object.values(LANGUAGE_LEVEL_LABELS),
  ...Object.values(EXPERIENCE_LEVEL_LABELS),
  ...Object.values(CANDIDATE_SORT_LABELS),
  ...SALARY_BRACKETS.map((b) => b.label),
  ...GRADE_SYSTEM_OPTIONS.map((o) => o.label),
  ...GRADE_CLASSES,
  ...missingSections({
    experienceCount: 0, educationCount: 0, skillCount: 0,
    hasPhoto: false, hasBio: false, hasCv: false, hasHeadline: false,
  }),
  // The button on each pending action ("Add photo").
  ...pendingSections({
    experienceCount: 0, educationCount: 0, skillCount: 0,
    hasPhoto: false, hasBio: false, hasCv: false, hasHeadline: false,
  }).map((p) => p.action),
  ...ASSESSMENT_KINDS.map(assessmentKindLabel),
  ...ASSESSMENT_STATUSES.map(assessmentStatusLabel),
  ...ATS_STAGES.map(stageLabel),
  ...CREDIT_TYPES.map(creditLabel),
  ...CREDIT_TYPES.map(creditPeriodLabel),
  ...TOPUP_PACKS.map(topupPackLabel),
  ...AI_FEATURES.map(aiFeatureLabel),
  ...PREMIUM_MODULES.map(premiumModuleLabel),
  ...PREMIUM_MODULES.map(premiumModuleDescription),
  "External", "Easy Apply", "New", "Closing soon", // jobBadges()
  ...SEEDED_JOB_CATEGORIES,
  ...SEEDED_LANGUAGES,
  ...scanShared(),
].filter(isUiString);

const { found, composites, literals, rawAlerts } = scan();
const AR = readTable();
const ALLOW = readAllowlist();
const allow = new Set(ALLOW);

describe("Arabic coverage", () => {
  it("every UI string has an Arabic translation", () => {
    const missing = [...found]
      .filter(([s]) => !AR.has(s) && !allow.has(s))
      .map(([s, file]) => `${JSON.stringify(s)}  ← ${file}`)
      .sort();
    expect(missing).toEqual([]);
  });

  it("every label rendered from the shared package has an Arabic translation", () => {
    expect([...new Set(DYNAMIC)].filter((s) => !AR.has(s) && !allow.has(s)).sort()).toEqual([]);
  });

  it("builds no English sentence from a template literal", () => {
    expect(composites.map((c) => `${c.text}  ← ${c.file}`)).toEqual([]);
  });

  it("shows no error message in an Alert without translating it", () => {
    expect(rawAlerts.map((c) => `${c.text}  ← ${c.file}`)).toEqual([]);
  });

  it("has no Arabic entry that is empty or still English", () => {
    const bad = [...AR].filter(([, v]) => !v.trim() || !/[؀-ۿ]/.test(v)).map(([k]) => k);
    expect(bad).toEqual([]);
  });

  it("the allowlist has no stale entries", () => {
    expect(ALLOW.filter((s) => !found.has(s) && !DYNAMIC.includes(s))).toEqual([]);
  });

  // A key counts as used if its text appears as a literal anywhere in the app:
  // precise enough to catch copy that was deleted from every screen, without
  // having to model every way a string reaches `t()`.
  it("the table has no dead keys", () => {
    const used = new Set([...found.keys(), ...literals, ...DYNAMIC]);
    expect([...AR.keys()].filter((k) => !used.has(k)).sort()).toEqual([]);
  });
});
