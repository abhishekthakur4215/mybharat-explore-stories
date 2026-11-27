export const REEL_IMAGES_FOLDER = 'reels/reel_images';
export const REEL_VIDEOS_FOLDER = 'reels/reel_videos';

/** Reel videos go to `reels/reel_videos`; thumbnails and creator images to `reels/reel_images`. */
export function reelUploadFolder(file: { type?: string; name?: string }): string {
  const isVideo =
    (file.type ?? '').startsWith('video/') ||
    /\.(mp4|mov|webm|m4v|ogg)$/i.test(file.name ?? '');
  return isVideo ? REEL_VIDEOS_FOLDER : REEL_IMAGES_FOLDER;
}
