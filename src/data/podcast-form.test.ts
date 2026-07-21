import { createEmptyGuest } from '@/data/podcast-form';

describe('createEmptyGuest', () => {
  it('creates guest with provided id', () => {
    const guest = createEmptyGuest('guest-1');
    expect(guest.id).toBe('guest-1');
    expect(guest.name).toBe('');
    expect(guest.location).toBe('');
  });

  it('generates id when omitted', () => {
    expect(createEmptyGuest().id).toMatch(/^guest-/);
  });
});
