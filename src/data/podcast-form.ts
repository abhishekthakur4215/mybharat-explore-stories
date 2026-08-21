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

export function createEmptyGuest(id?: string): PodcastGuest {
  return {
    id: id ?? `guest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    location: '',
    designation: '',
    imageName: undefined,
    imagePreviewUrl: undefined,
  };
}
