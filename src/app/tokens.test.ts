import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const design = readFileSync("DESIGN.md", "utf8");

function token(name: string) {
  const value = css.match(new RegExp(`--color-${name}: (#[0-9a-f]{6});`))?.[1];
  if (!value) throw new Error(`No token called ${name}`);
  return value;
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [dark, light] = [luminance(token(a)), luminance(token(b))].sort(
    (x, y) => x - y,
  );
  return (light + 0.05) / (dark + 0.05);
}

const designColours = [
  ...design.matchAll(/^\| `([a-z-]+)` \| `(#[0-9A-F]{6})` \|/gm),
].map(([, name, value]) => [name, value.toLowerCase()]);

test("the DESIGN.md colour table was found", () => {
  expect(designColours).toHaveLength(12);
});

test.each(designColours)("%s matches DESIGN.md", (name, value) => {
  expect(token(name)).toBe(value);
});

test("the gradient and the glow match DESIGN.md", () => {
  expect(design).toContain("`#FF7DBB` to `#FF9F5A`");
  expect([token("accent-from"), token("accent-to")]).toEqual([
    "#ff7dbb",
    "#ff9f5a",
  ]);
  expect(design).toContain("`#7C3AED` at 25% opacity");
  expect(css).toContain("--color-stage-glow: rgb(124 58 237 / 25%);");
});

const backgrounds = ["bg", "surface", "surface-raised"];

test.each(["text", "text-muted", "violet", "gold", "green", "danger"])(
  "%s is readable on every background",
  (name) => {
    for (const background of backgrounds)
      expect(contrast(name, background)).toBeGreaterThanOrEqual(6);
  },
);

test("control outlines are visible on every background", () => {
  for (const background of backgrounds)
    expect(contrast("border-control", background)).toBeGreaterThanOrEqual(3.9);
});

test("text on accents is readable", () => {
  for (const accent of [
    "accent-from",
    "accent-to",
    "gold",
    "green",
    "danger",
    "violet",
  ])
    expect(contrast("on-accent", accent)).toBeGreaterThanOrEqual(7.2);
});

const rawColour =
  /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color)a?\(|\bstyle=/i;

test("the raw colour check catches raw colours", () => {
  expect("bg-[#ff0000]").toMatch(rawColour);
  expect("text-[rgb(1,2,3)]").toMatch(rawColour);
  expect("bg-surface text-text").not.toMatch(rawColour);
});

const screens = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".tsx") && !file.endsWith(".test.tsx"))
  .map((file) => join("src", file));

test.each(screens)("%s uses tokens only", (file) => {
  expect(readFileSync(file, "utf8")).not.toMatch(rawColour);
});
