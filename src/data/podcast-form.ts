export type PodcastGuest = {
  id: string;
  name: string;
  location: string;
  designation: string;
  imageName?: string;
  /** Local object URL for thumbnail preview */
  imagePreviewUrl?: string;
  /** Local file for presigned upload on save */
  imageFile?: File;
  /** Existing remote guest image URL (edit prefill). */
  thumbUrl?: string;
};

/** Maximum guests / speakers on the upload-podcast form. */
export const MAX_PODCAST_GUESTS = 5;

let guestIdSeq = 0;

function newGuestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `guest-${crypto.randomUUID()}`;
  }
  guestIdSeq += 1;
  return `guest-${guestIdSeq}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createGuestId(): string {
  return newGuestId();
}

export function createEmptyGuest(id?: string): PodcastGuest {
  return {
    id: id ?? newGuestId(),
    name: '',
    location: '',
    designation: '',
    imageName: undefined,
    imagePreviewUrl: undefined,
  };
}

/** Remove the guest at `index`. Keeps one empty row when the list would be empty. */
export function removeGuestAtIndex(
  guests: PodcastGuest[],
  index: number,
): PodcastGuest[] {
  if (index < 0 || index >= guests.length) return guests;
  const target = guests[index];
  return removeGuestById(guests, target.id);
}

export function removeGuestById(
  guests: PodcastGuest[],
  guestId: string,
): PodcastGuest[] {
  if (!guestId) return guests;
  if (guests.length <= 1) {
    const [only] = guests;
    if (!only || only.id === guestId) {
      return [createEmptyGuest()];
    }
    return guests;
  }
  return guests.filter((guest) => guest.id !== guestId);
}

/** Resolve guest id from the actual clicked node (not a loop closure). */
export function guestIdFromClickTarget(target: EventTarget | null): string | null {
  const el =
    target instanceof Element
      ? target
      : target instanceof Node
        ? target.parentElement
        : null;
  return el?.closest('[data-remove-guest]')?.getAttribute('data-remove-guest') ?? null;
}
