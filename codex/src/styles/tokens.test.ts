import { describe, expect, it } from "vitest";
import { GRID_GAP } from "@/constants/grid";
import css from "./tokens.css?raw";

type Rgb = readonly [number, number, number];

const SPLIT = "@media (prefers-color-scheme: light)";
const [darkText = "", lightText = ""] = css.split(SPLIT);
const DECL = /(--[a-z0-9-]+)\s*:\s*([^;]+);/g;

function declarations(text: string): Map<string, string> {
  return new Map([...text.matchAll(DECL)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));
}

const DARK = declarations(darkText);
const LIGHT = new Map([...DARK, ...declarations(lightText)]);
const SCHEMES = [
  ["dark", DARK],
  ["light", LIGHT],
] as const;

function resolve(name: string, decls: Map<string, string>, depth = 0): string {
  const value = decls.get(name);
  if (value === undefined) throw new Error(`${name} is not defined`);
  const ref = /^var\((--[a-z0-9-]+)\)$/.exec(value);
  if (!ref?.[1]) return value;
  if (depth >= 10) throw new Error(`${name}: var() chain deeper than 10`);
  return resolve(ref[1], decls, depth + 1);
}

function toRgb(color: string): Rgb {
  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(color);
  if (!hex) throw new Error(`not a #rrggbb colour: ${color}`);
  const byte = (i: number) => Number.parseInt(hex[i] ?? "", 16);
  return [byte(1), byte(2), byte(3)];
}

function luminance([r, g, b]: Rgb): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function contrast(fg: string, bg: string, decls: Map<string, string>): number {
  return ratio(toRgb(resolve(fg, decls)), toRgb(resolve(bg, decls)));
}

// Text needs 4.5 (WCAG 1.4.3); controls, focus and accent edges need 3 (WCAG 1.4.11).
// A filled accent button's label is text, so it is held to 4.5 (DES-08).
// --color-border is a decorative separator and is exempt.
const GROUNDS = [
  "--color-mica",
  "--color-bg",
  "--color-surface",
  "--color-surface-hover",
  "--color-surface-selected",
] as const;

const PAIRS = [
  ...GROUNDS.flatMap((bg) => [
    ["--color-text", bg, 4.5] as const,
    ["--color-text-muted", bg, 4.5] as const,
  ]),
  ["--color-border-strong", "--color-mica", 3],
  ["--color-border-strong", "--color-bg", 3],
  ["--color-border-strong", "--color-surface", 3],
  ["--color-focus", "--color-mica", 3],
  ["--color-focus", "--color-bg", 3],
  ["--color-focus", "--color-surface", 3],
  ["--color-accent", "--color-bg", 3],
  ["--color-accent", "--color-surface", 3],
  ["--color-on-accent", "--color-accent", 4.5],
  ["--color-on-accent", "--color-accent-hover", 4.5],
  ["--color-danger", "--color-bg", 4.5],
  ["--color-danger", "--color-surface", 4.5],
] as const;

describe.each(SCHEMES)("tokens.css %s scheme", (_scheme, decls) => {
  it.each(PAIRS)("%s on %s is at least %s:1", (fg, bg, min) => {
    expect(contrast(fg, bg, decls)).toBeGreaterThanOrEqual(min);
  });
});

describe("tokens.css structure", () => {
  it("defines the same --color-* names in both schemes", () => {
    const names = (text: string) =>
      [...declarations(text).keys()].filter((n) => n.startsWith("--color-")).sort();
    expect(names(lightText)).toEqual(names(darkText));
  });

  it("keeps --space-4 equal to GRID_GAP", () => {
    expect(DARK.get("--space-4")).toBe(`${GRID_GAP}px`);
  });
});
