/**
 * Phone photos are often 3–8 MB. Before upload, scale photos down to at most 1600 px on the
 * long side and re-save as JPEG. That keeps uploads fast on mobile data and under the host's
 * request limit (4.5 MB on Vercel). Small images, PNG signatures/logos and anything the browser
 * can't decode (e.g. HEIC outside Safari) are sent unchanged.
 */
const MAX_SIDE = 1600;
const SKIP_BELOW = 600 * 1024;

export async function shrinkImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|jpg|webp|heic|heif)$/i.test(file.type) || file.size < SKIP_BELOW) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;
  }
}

/** The same form with every photo in it shrunk. */
export async function shrinkForm(form: FormData): Promise<FormData> {
  const out = new FormData();
  for (const [key, value] of form.entries()) {
    if (value instanceof File) {
      const f = await shrinkImage(value);
      out.append(key, f, f.name);
    } else out.append(key, value);
  }
  return out;
}
