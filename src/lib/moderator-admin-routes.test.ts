import {
  isModeratorAdminPath,
  MODERATOR_ADMIN_ROUTES,
} from './moderator-admin-routes';

describe('isModeratorAdminPath', () => {
  it.each(MODERATOR_ADMIN_ROUTES)(
    'matches the admin route %s with or without a trailing slash',
    (route) => {
      expect(isModeratorAdminPath(route)).toBe(true);
      expect(isModeratorAdminPath(`${route}///`)).toBe(true);
    },
  );

  it('matches dynamic review routes but not similarly prefixed routes', () => {
    expect(isModeratorAdminPath('/review-submission/article/42')).toBe(true);
    expect(isModeratorAdminPath('/review-submission/')).toBe(false);
    expect(isModeratorAdminPath('/review-submissions/article/42')).toBe(false);
    expect(isModeratorAdminPath('/pending-submissions/extra')).toBe(false);
  });

  it('rejects unset and unrelated paths', () => {
    expect(isModeratorAdminPath(null)).toBe(false);
    expect(isModeratorAdminPath(undefined)).toBe(false);
    expect(isModeratorAdminPath('/')).toBe(false);
    expect(isModeratorAdminPath('/stories/42')).toBe(false);
  });
});
