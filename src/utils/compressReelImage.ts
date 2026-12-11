/**
 * Client-side image compression for reel thumbnails / creator images.
 * Ported from mybharat_megaevents_frontend (AddMediaModal.jsx `compressImage`):
 * fit inside 1920x1080, always re-encode as JPEG at quality 0.7.
 */

const MAX_WIDTH = 1920;
const MAX_HEIGHT = 1080;
const QUALITY = 0.7;
const MIME = 'image/jpeg';

function readFileAsImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Returns the original file if it is not an image or compression fails. */
export async function compressReelImage(file: File): Promise<File> {
  if (typeof window === 'undefined') return file;
  if (!file.type.startsWith('image/')) return file;

  try {
    const img = await readFileAsImage(file);

    let { width, height } = img;
    const aspect = width / height;
    if (width > MAX_WIDTH || height > MAX_HEIGHT) {
      if (width / MAX_WIDTH > height / MAX_HEIGHT) {
        width = MAX_WIDTH;
        height = Math.round(MAX_WIDTH / aspect);
      } else {
        height = MAX_HEIGHT;
        width = Math.round(MAX_HEIGHT * aspect);
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, MIME, QUALITY),
    );
    if (!blob || blob.size === 0) return file;

    return new File([blob], file.name.replace(/\.(png|jpe?g|webp)$/i, '.jpg'), {
      type: MIME,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}
