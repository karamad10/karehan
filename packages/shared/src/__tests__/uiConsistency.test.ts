import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Consistency rules that no single component can enforce, checked against the
 * source itself.
 *
 * The app had accumulated nine icon sizes between 11 and 26 and six pill
 * geometries because each was a plausible one-line choice at the call site and
 * nothing ever compared them. These tests are that comparison.
 */
// Lives here rather than in apps/mobile because it reads the filesystem, and
// the mobile tsconfig deliberately has no node types — the same reason the
// edge-function contract test sits in this package.
const ROOT = join(__dirname, "../../../../apps/mobile");

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "__tests__" || entry === ".expo") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) sources(full, out);
    else if (full.endsWith(".tsx")) out.push(full);
  }
  return out;
}

const FILES = [...sources(join(ROOT, "src")), ...sources(join(ROOT, "app"))];
const rel = (f: string) => f.slice(ROOT.length + 1);

/** Strips comments so a size quoted in prose is not read as code. */
const code = (f: string) =>
  readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("icon sizes", () => {
  it("always come from the scale, never from a literal", () => {
    const offenders: string[] = [];
    for (const f of FILES) {
      const lines = code(f).split("\n");
      lines.forEach((line: string, i: number) => {
        // Avatar, the completeness ring and the skeleton take a `size` too, and
        // theirs are legitimately free numbers; only the small range that the
        // icon scale covers is policed.
        const m = line.match(/size=\{(\d+)\}/);
        if (m && Number(m[1]) <= 26) offenders.push(`${rel(f)}:${i + 1}  size={${m[1]}}`);
      });
    }
    expect(offenders).toEqual([]);
  });
});

describe("the pill radius", () => {
  // `radius.pill` is 999: correct for a circle, wrong for anything with a
  // label in it. Each entry below is a genuinely round thing.
  const CIRCLES = [
    "src/ui/IconButton.tsx",        // circular scrim behind a glyph
    "src/ui/HeaderIconButton.tsx",  // ditto
    "src/ui/Timeline.tsx",          // the node dot on the rail
    "src/ui/TabBar.tsx",            // the unread count dot
    "src/ui/HeroPanel.tsx",         // veil over a round decoration
    "src/posts/ComposerPrompt.tsx", // 40×40 icon button
    "src/posts/PostComposer.tsx",   // ditto
    "src/profile/ProfileHero.tsx",  // the avatar's edit badge
    "src/notifications/NotificationCentre.tsx", // the unread dot
  ];

  // An entry that has stopped using it should come off the list, or the list
  // slowly becomes a licence rather than a record.
  it("has no stale entries in its own allowlist", () => {
    const users = new Set(FILES.filter((f) => code(f).includes("radius.pill")).map(rel));
    expect(CIRCLES.filter((f) => !users.has(f))).toEqual([]);
  });


  it("is confined to things that are actually circles", () => {
    const offenders = FILES
      .filter((f) => code(f).includes("radius.pill"))
      .map(rel)
      .filter((f) => !CIRCLES.includes(f));
    expect(offenders).toEqual([]);
  });
});
