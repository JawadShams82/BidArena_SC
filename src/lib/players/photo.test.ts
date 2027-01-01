import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { fitWithin, isPhotoPath, photoProblem, photoTypes } from "./photo";

const limit = 2097152;

test.each(["image/jpeg", "image/png", "image/webp"])("%s is accepted", (type) => {
  expect(photoProblem({ type, size: limit })).toBeUndefined();
});

test.each(["image/gif", "image/svg+xml", "image/heic", "application/pdf", ""])(
  "type %j is refused",
  (type) => {
    expect(photoProblem({ type, size: 10 })).toBe("PHOTO_TYPE");
  },
);

test("one byte over 2 MB is refused", () => {
  expect(photoProblem({ type: "image/png", size: limit + 1 })).toBe(
    "PHOTO_TOO_LARGE",
  );
});

test("the storage bucket has the same limits", () => {
  const sql = readdirSync("supabase/migrations")
    .map((file) => readFileSync(`supabase/migrations/${file}`, "utf8"))
    .find((text) => text.includes("insert into storage.buckets"));
  expect(sql).toContain(String(limit));
  for (const type of photoTypes) expect(sql).toContain(`'${type}'`);
});

test.each([
  [4000, 3000, 1000, 750],
  [3000, 4000, 750, 1000],
  [400, 500, 400, 500],
  [5000, 1, 1000, 1],
])("%i x %i becomes %i x %i", (width, height, newWidth, newHeight) => {
  expect(fitWithin(width, height)).toEqual({ width: newWidth, height: newHeight });
});

test("only paths made by the app, for the same auction, are accepted", () => {
  const auction = "a0000000-0000-4000-8000-000000000001";
  const photo = "b0000000-0000-4000-8000-000000000002";
  expect(isPhotoPath(`${auction}/${photo}.jpg`, auction)).toBe(true);
  expect(isPhotoPath(`${photo}/${photo}.jpg`, auction)).toBe(false);
  expect(isPhotoPath(`${auction}/../${photo}.jpg`, auction)).toBe(false);
  expect(isPhotoPath(`${auction}/${photo}.svg`, auction)).toBe(false);
});
