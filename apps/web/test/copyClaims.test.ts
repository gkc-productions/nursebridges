import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

// Public copy must not make claims that lack evidence. Sources:
// docs/product/experience-spec.md ("Copy And Tone") and
// docs/product/rn-appointment-companion-decision-review.md (launch gates).
const forbidden: { pattern: RegExp; reason: string }[] = [
  { pattern: /hipaa/i, reason: "privacy-law compliance claim" },
  { pattern: /background[- ]check/i, reason: "screening claim" },
  { pattern: /\blicensed\b/i, reason: "licensing claim" },
  { pattern: /\b(insured|bonded)\b/i, reason: "insurance claim" },
  { pattern: /\bverified (nurses?|rns?)\b/i, reason: "verification claim" },
  { pattern: /\b(vetted|certified)\b/i, reason: "screening/certification claim" },
  { pattern: /(?<!(not|n't) )\bguarantee/i, reason: "guarantee claim" },
  { pattern: /\b(affiliated|partner(ed)? with) .*(hospital|health system)/i, reason: "affiliation claim" },
  { pattern: /\bbook (now|a nurse)\b|\bhire now\b|\bgig\b(?! marketplace)/i, reason: "marketplace tone" },
  { pattern: /\bsign up\b|(?<!(not|n't) )\bcreate (an|your) account\b/i, reason: "open sign-up" }
];

// Comment lines are excluded; whitespace is collapsed so JSX line wrapping
// cannot hide a phrase or break a negation such as "doesn't create an account".
function copyText(file: string): string {
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => !line.trim().startsWith("//"))
    .join(" ")
    .replace(/\s+/g, " ");
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "api" ? [] : sourceFiles(path);
    return /\.(tsx|ts)$/.test(name) ? [path] : [];
  });
}

describe("public copy claims", () => {
  const files = sourceFiles(join(process.cwd(), "app"));

  it("scans the site's pages", () => {
    assert.ok(files.some((file) => file.endsWith("page.tsx")));
  });

  for (const { pattern, reason } of forbidden) {
    it(`contains no ${reason} (${pattern})`, () => {
      const global = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);
      const hits = files.flatMap((file) =>
        [...copyText(file).matchAll(global)].map((match) => `${file}: …${match.input.slice(Math.max(0, match.index - 40), match.index + 60)}…`)
      );
      assert.deepEqual(hits, []);
    });
  }

  // Statements that were once written as current fact but describe planned or
  // unbuilt operations (see apps/web/README.md, "Claims audit").
  const unqualified = [
    /your nurse records each step/i,
    /anyone you authorize can follow along/i,
    /no open request feed/i,
    /you see the pay for a visit before/i,
    /our team reviews early-access requests/i,
    /closed, invitation-only beta/i,
    /we'll contact you if/i
  ];
  for (const pattern of unqualified) {
    it(`does not state planned operations as fact (${pattern})`, () => {
      const hits = files.filter((file) => pattern.test(copyText(file)));
      assert.deepEqual(hits, []);
    });
  }

  it("labels photographs as illustrative whenever pages use them", () => {
    const all = files.map((file) => readFileSync(file, "utf8")).join("\n");
    if (/\/images\//.test(all)) assert.match(copyText(join(process.cwd(), "app", "layout.tsx")), /Photos are illustrative and do not show NurseBridges nurses or patients/);
  });

  it("states that the service is pre-launch and not for emergencies", () => {
    const all = files.map((file) => readFileSync(file, "utf8")).join("\n");
    assert.match(all, /Pre-launch/);
    assert.match(all, /not yet providing services/);
    assert.match(all, /call 911/);
  });
});
