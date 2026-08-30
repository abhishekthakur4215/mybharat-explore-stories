import {
  createEmptyGuest,
  guestIdFromClickTarget,
  MAX_PODCAST_GUESTS,
  removeGuestAtIndex,
  removeGuestById,
} from '@/data/podcast-form';

describe('createEmptyGuest', () => {
  it('creates guest with provided id', () => {
    const guest = createEmptyGuest('guest-1');
    expect(guest.id).toBe('guest-1');
    expect(guest.name).toBe('');
    expect(guest.location).toBe('');
  });

  it('generates unique ids when omitted', () => {
    const a = createEmptyGuest();
    const b = createEmptyGuest();
    expect(a.id).toMatch(/^guest-/);
    expect(b.id).not.toBe(a.id);
  });

  it('caps guests at 5', () => {
    expect(MAX_PODCAST_GUESTS).toBe(5);
  });
});

describe('removeGuestAtIndex', () => {
  const guests = [
    { ...createEmptyGuest('a'), name: 'First' },
    { ...createEmptyGuest('b'), name: 'Second' },
    { ...createEmptyGuest('c'), name: 'Third' },
  ];

  it('removes the clicked guest, not the last one', () => {
    const next = removeGuestAtIndex(guests, 1);
    expect(next.map((guest) => guest.name)).toEqual(['First', 'Third']);
  });

  it('removes the last guest when that row is clicked', () => {
    const next = removeGuestAtIndex(guests, 2);
    expect(next.map((guest) => guest.name)).toEqual(['First', 'Second']);
  });

  it('removes by id even when list order would suggest the last row', () => {
    const next = removeGuestById(guests, 'b');
    expect(next.map((guest) => guest.name)).toEqual(['First', 'Third']);
  });

  it('keeps a blank row when the only guest is removed', () => {
    const next = removeGuestAtIndex([{ ...createEmptyGuest('only'), name: 'Solo' }], 0);
    expect(next).toHaveLength(1);
    expect(next[0].name).toBe('');
  });

  it('does not remove other guests when ids are unique', () => {
    const next = removeGuestById(guests, 'c');
    expect(next.map((guest) => guest.id)).toEqual(['a', 'b']);
    expect(next.map((guest) => guest.name)).toEqual(['First', 'Second']);
  });

  it('removes seeta and keeps geeta', () => {
    const list = [
      { ...createEmptyGuest('g1'), name: '' },
      { ...createEmptyGuest('g2'), name: 'ram' },
      { ...createEmptyGuest('g3'), name: 'shyam' },
      { ...createEmptyGuest('g4'), name: 'seeta' },
      { ...createEmptyGuest('g5'), name: 'geeta' },
    ];
    const next = removeGuestById(list, 'g4');
    expect(next.map((guest) => guest.name)).toEqual(['', 'ram', 'shyam', 'geeta']);
  });
});

describe('guestIdFromClickTarget', () => {
  it('reads the guest id from the clicked control, not a parent loop index', () => {
    const root = document.createElement('div');
    root.innerHTML = `
      <span data-remove-guest="g4">Remove</span>
      <span data-remove-guest="g5">Remove</span>
    `;
    const seetaBtn = root.querySelector('[data-remove-guest="g4"]');
    expect(guestIdFromClickTarget(seetaBtn)).toBe('g4');
  });
});
