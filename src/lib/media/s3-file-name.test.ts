import {
  basenameFromPathOrUrl,
  resolvePresignedObjectFileName,
} from './s3-file-name';

describe('resolvePresignedObjectFileName', () => {
  it('keeps a dot-less object name exactly as stored (CDN serves it; the dotted name 403s)', () => {
    expect(
      resolvePresignedObjectFileName({
        s3FileName: 'ignoredpng',
        path: 'reels/blog19_1795674935png',
      }),
    ).toBe('blog19_1795674935png');
  });

  it('falls back to the presigned URL path, then s3_file_name', () => {
    expect(
      resolvePresignedObjectFileName({
        presignedUrl: 'https://bucket.s3.test/reels/clip_1.mp4?X-Amz-Signature=x',
        s3FileName: 'other.mp4',
      }),
    ).toBe('clip_1.mp4');
    expect(resolvePresignedObjectFileName({ s3FileName: ' cover_9png ' })).toBe(
      'cover_9png',
    );
  });
});

describe('basenameFromPathOrUrl', () => {
  it('decodes URL basenames and ignores query strings', () => {
    expect(
      basenameFromPathOrUrl('https://cdn.test/reels/my%20clip.mp4?sig=1'),
    ).toBe('my clip.mp4');
    expect(basenameFromPathOrUrl('blogs/blog_images/a.webp')).toBe('a.webp');
    expect(basenameFromPathOrUrl('')).toBeNull();
  });
});
