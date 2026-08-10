/**
 * Client-side compression before S3 upload for blog images.
 * Ported from mybharat_blog_frontend.
 */

const IMAGE_MAX_EDGE = 1920;

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), type, quality);
  });
}

function baseName(file: File): string {
  const n = file.name.trim() || 'file';
  const i = n.lastIndexOf('.');
  return i > 0 ? n.slice(0, i) : n;
}

/**
 * Resizes large images and picks the smallest of WebP / JPEG / PNG blobs
 * that beats the original size.
 */
export async function compressImageForUpload(file: File): Promise<File> {
  if (typeof window === 'undefined') return file;
  if (!file.type.startsWith('image/')) return file;

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    let w = bitmap.width;
    let h = bitmap.height;
    const longest = Math.max(w, h);
    if (longest > IMAGE_MAX_EDGE) {
      const scale = IMAGE_MAX_EDGE / longest;
      w = Math.round(w * scale);
      h = Math.round(h * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    bitmap = null;

    const candidates: { blob: Blob; ext: string; mime: string }[] = [];
    const webp = await canvasToBlob(canvas, 'image/webp', 0.92);
    if (webp && webp.size > 0) {
      candidates.push({ blob: webp, ext: '.webp', mime: 'image/webp' });
    }
    const jpeg = await canvasToBlob(canvas, 'image/jpeg', 0.92);
    if (jpeg && jpeg.size > 0) {
      candidates.push({ blob: jpeg, ext: '.jpg', mime: 'image/jpeg' });
    }
    const png = await canvasToBlob(canvas, 'image/png');
    if (png && png.size > 0) {
      candidates.push({ blob: png, ext: '.png', mime: 'image/png' });
    }

    if (candidates.length === 0) return file;

    const smaller = candidates.filter((c) => c.blob.size < file.size * 0.99);
    const pool = smaller.length > 0 ? smaller : candidates;
    pool.sort((a, b) => a.blob.size - b.blob.size);
    const best = pool[0];
    if (best.blob.size >= file.size) return file;

    const name = `${baseName(file).replace(/[\\ ./]/g, '-') || 'image'}${best.ext}`;
    return new File([best.blob], name, {
      type: best.mime,
      lastModified: Date.now(),
    });
  } catch {
    bitmap?.close();
    return file;
  }
}
