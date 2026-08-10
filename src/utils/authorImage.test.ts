import { authorImageDisplaySrc, extractUsersPathForApi } from './authorImage';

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

describe('extractUsersPathForApi', () => {
  it('extracts /users path from getYouthProfile CDN profile_pic', () => {
    expect(
      extractUsersPathForApi(
        'https://cdn-beta.mybharats.in/users/1778169629833_1221158546-clip-60kb.jpg',
      ),
    ).toBe('/users/1778169629833_1221158546-clip-60kb.jpg');
  });

  it('extracts /users path from CDN URLs with query string', () => {
    expect(
      extractUsersPathForApi('https://cdn.example.com/users/42/avatar.jpg?v=1'),
    ).toBe('/users/42/avatar.jpg');
  });

  it('extracts /users path when filename contains encoded spaces', () => {
    expect(
      extractUsersPathForApi(
        'https://cdn-beta.mybharats.in/users/1780638496416_Nitin%20Image1.jpeg',
      ),
    ).toBe('/users/1780638496416_Nitin%20Image1.jpeg');
  });

  it('returns plain /users paths unchanged', () => {
    expect(extractUsersPathForApi('/users/42/avatar.jpg')).toBe(
      '/users/42/avatar.jpg',
    );
  });
});
