import { supabaseEnv } from "@/lib/supabase/env";

// The storage bucket has the same limits and the final word (see the migration
// that creates it). These checks only explain a refusal sooner.
export const bucket = "player-photos";
export const photoTypes = ["image/jpeg", "image/png", "image/webp"];
const maxBytes = 2 * 1024 * 1024;

/** Large enough for the projector, small enough for a phone's connection. */
const maxEdge = 1000;

export function photoUrl(path: string) {
  return `${supabaseEnv().url}/storage/v1/object/public/${bucket}/${path}`;
}

export function photoProblem(file: { type: string; size: number }) {
  if (!photoTypes.includes(file.type)) return "PHOTO_TYPE";
  if (file.size > maxBytes) return "PHOTO_TOO_LARGE";
  return undefined;
}

export function fitWithin(width: number, height: number) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Redraws a photo at display size. This also drops what phones hide inside a
 * photo, such as where it was taken. Fails if the file is not really an image.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const canvas = document.createElement("canvas");
  Object.assign(canvas, fitWithin(image.width, image.height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw images.");

  // JPEG has no transparency; without this, clear areas would turn black.
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("No image made."))),
      "image/jpeg",
      0.85,
    ),
  );
}

const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** True for a path the app made itself for a photo in this auction. */
export function isPhotoPath(path: string, auctionId: string) {
  return new RegExp(`^${uuid}/${uuid}\\.jpg$`).test(path)
    && path.startsWith(`${auctionId}/`);
}
