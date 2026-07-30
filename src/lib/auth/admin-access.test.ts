import {
  getAdminUserAllowlist,
  isAdminUser,
  parseAdminUserIds,
} from '@/lib/auth/admin-access';
import type { User } from '@/types/ui/user';

describe('admin-access', () => {
  const sampleUser: User = {
    name: 'Admin User',
    type: 2,
    userId: 66737235,
    my_bharat_id: '66737235',
  };

  it('parses comma-separated admin ids', () => {
    expect(parseAdminUserIds('66737235, 67220047 ,67220076')).toEqual(
      new Set(['66737235', '67220047', '67220076']),
    );
  });

  it('allows users matching userId or my_bharat_id', () => {
    const allowlist = parseAdminUserIds('66737235');
    expect(isAdminUser(sampleUser, allowlist)).toBe(true);
    expect(
      isAdminUser(
        { ...sampleUser, userId: 999, my_bharat_id: '66737235' },
        allowlist,
      ),
    ).toBe(true);
    expect(
      isAdminUser({ ...sampleUser, userId: 999, my_bharat_id: 'other' }, allowlist),
    ).toBe(false);
  });

  it('reads allowlist from NEXT_PUBLIC_ADMIN_USER_IDS', () => {
    const previous = process.env.NEXT_PUBLIC_ADMIN_USER_IDS;
    process.env.NEXT_PUBLIC_ADMIN_USER_IDS = '66737235,67220047';
    expect(getAdminUserAllowlist()).toEqual(
      new Set(['66737235', '67220047']),
    );
    process.env.NEXT_PUBLIC_ADMIN_USER_IDS = previous;
  });
});
