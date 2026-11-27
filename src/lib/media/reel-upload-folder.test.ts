import {
  REEL_IMAGES_FOLDER,
  REEL_VIDEOS_FOLDER,
  reelUploadFolder,
} from './reel-upload-folder';

describe('reelUploadFolder', () => {
  it('sends videos to reels/reel_videos', () => {
    expect(REEL_VIDEOS_FOLDER).toBe('reels/reel_videos');
    expect(reelUploadFolder({ type: 'video/mp4', name: 'clip.mp4' })).toBe(
      REEL_VIDEOS_FOLDER,
    );
    // Some browsers leave `type` empty; fall back to the extension.
    expect(reelUploadFolder({ type: '', name: 'clip.MOV' })).toBe(REEL_VIDEOS_FOLDER);
  });

  it('sends thumbnails and creator images to reels/reel_images', () => {
    expect(REEL_IMAGES_FOLDER).toBe('reels/reel_images');
    expect(reelUploadFolder({ type: 'image/png', name: 'thumb.png' })).toBe(
      REEL_IMAGES_FOLDER,
    );
    expect(reelUploadFolder({ type: 'image/webp', name: 'me.webp' })).toBe(
      REEL_IMAGES_FOLDER,
    );
  });
});
