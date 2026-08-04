import { authorImageDisplaySrc } from './authorImage';

describe('authorImageDisplaySrc', () => {
  const cdn = 'https://cdn-beta.mybharats.in';

  it('returns empty for blank input', () => {
    expect(authorImageDisplaySrc('', cdn)).toBe('');
    expect(authorImageDisplaySrc(null, cdn)).toBe('');
  });

  it('prefixes CDN for /users paths', () => {
    expect(
      authorImageDisplaySrc('/users/42/avatar.jpg', cdn),
    ).toBe('https://cdn-beta.mybharats.in/users/42/avatar.jpg');
  });

  it('rewrites full URLs that contain /users/ onto CDN host', () => {
    expect(
      authorImageDisplaySrc(
        'https://other.host/users/42/avatar.png?v=1',
        cdn,
      ),
    ).toBe('https://cdn-beta.mybharats.in/users/42/avatar.png');
  });
});
