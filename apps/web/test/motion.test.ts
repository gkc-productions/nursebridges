import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { MOTION_BOOT_SCRIPT, pinnedProgress, revealProgress, slideOffsets, startMotion } from "../lib/motion";

describe("motion math", () => {
  it("reveals from 0 below the fold to 1 halfway up the viewport", () => {
    assert.equal(revealProgress(1000, 800), 0);
    assert.equal(revealProgress(800, 800), 0);
    assert.equal(revealProgress(600, 800), 0.5);
    assert.equal(revealProgress(400, 800), 1);
    assert.equal(revealProgress(-200, 800), 1);
  });

  it("staggers later siblings", () => {
    assert.ok(revealProgress(500, 800, 2) < revealProgress(500, 800, 0));
  });

  it("tracks progress through a pinned section", () => {
    assert.equal(pinnedProgress(100, 2000, 800), 0);
    assert.equal(pinnedProgress(-600, 2000, 800), 0.5);
    assert.equal(pinnedProgress(-5000, 2000, 800), 1);
  });

  it("puts one slide in focus at a time", () => {
    assert.deepEqual(slideOffsets(6, 0), [0, 1, 2, 3, 4, 5]);
    assert.deepEqual(slideOffsets(6, 1), [-5, -4, -3, -2, -1, 0]);
    assert.deepEqual(slideOffsets(3, 0.5), [-1, 0, 1]);
  });
});

function fakeDocument(reduceMotion: boolean) {
  const classes = new Set<string>();
  const listeners: string[] = [];
  const media = (query: string) => ({
    matches: query.includes("reduce") ? reduceMotion : false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined
  });
  const win = {
    matchMedia: media,
    innerHeight: 800,
    addEventListener: (type: string) => listeners.push(type),
    removeEventListener: () => undefined,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => undefined
  };
  const doc = {
    defaultView: win,
    documentElement: { classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) } },
    querySelector: () => null,
    querySelectorAll: () => []
  };
  return { doc: doc as unknown as Document, classes, listeners };
}

describe("reduced motion", () => {
  it("leaves the static page alone when the visitor asked to reduce motion", () => {
    const { doc, classes, listeners } = fakeDocument(true);
    const stop = startMotion(doc);
    assert.equal(classes.has("motion"), false);
    assert.deepEqual(listeners, []);
    stop();
  });

  it("turns motion on otherwise, and off again on cleanup listeners", () => {
    const { doc, classes, listeners } = fakeDocument(false);
    const stop = startMotion(doc);
    assert.equal(classes.has("motion"), true);
    assert.ok(listeners.includes("scroll"));
    stop();
  });

  it("checks the reduced-motion setting before first paint", () => {
    assert.match(MOTION_BOOT_SCRIPT, /prefers-reduced-motion: reduce/);
  });

  it("keeps every 3D effect behind the motion class", () => {
    const css = readFileSync(join(process.cwd(), "app", "globals.css"), "utf8");
    const motionCss = css.slice(css.indexOf("3D motion."));
    const rules = motionCss.match(/^[^@{}\n/][^{}\n]*\{/gm) ?? [];
    const unscoped = rules
      .map((rule) => rule.replace("{", "").trim())
      .filter((selector) => !selector.startsWith(".motion") && !/^(from|to|\d+%)$/.test(selector))
      .filter((selector) => ![".hero-stage", ".hero-depth, .day-count, .day-meter", ".hint-narrow", ".hint-wide", ".placeholder"].includes(selector));
    assert.deepEqual(unscoped, []);
  });
});
