import { mapYouthProfileToUser } from '@/utils/mapYouthProfileToUser';

describe('mapYouthProfileToUser', () => {
  it('maps full profile payload', () => {
    const user = mapYouthProfileToUser({
      first_name: 'Pooja',
      last_name: 'Sharma',
      screen_name: 'pooja',
      id: 12,
      user_type: 2,
      user_email: 'a@b.com',
      my_bharat_id: 'MB1',
      state: 'Delhi',
    });
    expect(user.name).toBe('Pooja Sharma');
    expect(user.userId).toBe(12);
    expect(user.type).toBe(2);
    expect(user.userEmail).toBe('a@b.com');
    expect(user.my_bharat_id).toBe('MB1');
  });

  it('falls back to screen_name', () => {
    const user = mapYouthProfileToUser({ screen_name: 'guest' });
    expect(user.name).toBe('guest');
    expect(user.type).toBe(0);
  });

  it('defaults my_bharat_id to empty string when absent', () => {
    const user = mapYouthProfileToUser({ id: 1, screen_name: 'u' });
    expect(user.my_bharat_id).toBe('');
  });
});
