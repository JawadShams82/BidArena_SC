import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const files = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
  .map((file) => join("src", file).replaceAll("\\", "/"));

const pagesIn = (folder: string) =>
  files.filter(
    (file) => file.startsWith(`src/app/${folder}/`) && file.endsWith("/page.tsx"),
  );

// Catches a new page that forgets the check.
test.each([
  ...pagesIn("admin").map((file) => [file, "admin"]),
  ...pagesIn("team").map((file) => [file, "manager"]),
])("%s starts by checking for the %s role", (file, role) => {
  const body = readFileSync(file, "utf8").split(/export default async function \w+\(.*\{\n/)[1];
  expect(body?.trimStart()).toMatch(
    new RegExp(`^(const \\w+ = )?await requireRole\\("${role}"\\);`),
  );
});

test("there are admin and manager pages to check", () => {
  expect(pagesIn("admin").length).toBeGreaterThan(0);
  expect(pagesIn("team").length).toBeGreaterThan(0);
});

test("the app has no sign-up path", () => {
  for (const file of files) {
    expect(file).not.toMatch(/sign-?up|register/i);
    expect(readFileSync(file, "utf8")).not.toMatch(
      /\bsignUp\b|signInAnonymously|signInWithOtp|signInWithOAuth/,
    );
  }
});

test("the local login service refuses sign-ups, like the hosted ones", () => {
  const config = readFileSync("supabase/config.jsonc", "utf8");
  expect(config.match(/"enable_signup": \w+/g)).toEqual([
    '"enable_signup": false',
  ]);
  expect(config).toContain('"enable_anonymous_sign_ins": false');
});
