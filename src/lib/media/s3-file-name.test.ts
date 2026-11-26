import {
  ensureDotBeforeExtension,
  repairMediaUrlMissingExtensionDot,
  resolvePresignedObjectFileName,
} from './s3-file-name';

describe('ensureDotBeforeExtension', () => {
  it('inserts a missing dot before a glued png extension', () => {
    expect(ensureDotBeforeExtension('blog19_1795674935png', 'png')).toBe(
      'blog19_1795674935.png',
    );
  });

  it('leaves already-correct names alone', () => {
    expect(
      ensureDotBeforeExtension(
        '1778169629833_1221158546-clip-60kb.jpg',
        'jpg',
      ),
    ).toBe('1778169629833_1221158546-clip-60kb.jpg');
  });

  it('detects glued extensions without an explicit preferred extension', () => {
    expect(ensureDotBeforeExtension('reel_thumb_123jpeg')).toBe(
      'reel_thumb_123.jpeg',
    );
  });
});

describe('resolvePresignedObjectFileName', () => {
  it('prefers path basename and repairs missing dots', () => {
    expect(
      resolvePresignedObjectFileName({
        s3FileName: 'ignoredpng',
        path: 'reels/blog19_1795674935png',
        extension: 'png',
      }),
    ).toBe('blog19_1795674935.png');
  });
});

describe('repairMediaUrlMissingExtensionDot', () => {
  it('repairs CDN thumbnail URLs missing the extension dot', () => {
    expect(
      repairMediaUrlMissingExtensionDot(
        'https://cdn-beta.mybharats.in/reels/blog19_1795674935png',
      ),
    ).toBe('https://cdn-beta.mybharats.in/reels/blog19_1795674935.png');
  });

  it('does not alter correct URLs', () => {
    expect(
      repairMediaUrlMissingExtensionDot(
        'https://cdn-beta.mybharats.in/users/clip-60kb.jpg',
      ),
    ).toBe('https://cdn-beta.mybharats.in/users/clip-60kb.jpg');
  });
});
