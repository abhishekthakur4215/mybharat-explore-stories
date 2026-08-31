import type { Dispatch, FormEvent, SetStateAction } from 'react';

import type { WrittenStoryErrors, WrittenStoryField } from '@/lib/validation/written-story';

export type WrittenStoryStep = 1 | 2 | 3;

export type WrittenStoryFormIds = {
  title: string;
  shortDesc: string;
  cover: string;
  authorBio: string;
  authorBioError: string;
  body: string;
  bodyError: string;
  author: string;
  authorType: string;
  state: string;
  district: string;
  publishDate: string;
  tags: string;
  tagsMenu: string;
  category: string;
};

export type WrittenStoryLocationOption = {
  id: number;
  label: string;
};

export type WrittenStoryFormActions = {
  clearFieldError: (field: WrittenStoryField) => void;
  toggleTag: (value: string) => void;
  selectCategory: (nextCategory: string) => void;
  setTags: Dispatch<SetStateAction<string[]>>;
  setTagsMenuOpen: Dispatch<SetStateAction<boolean>>;
  goBack: () => void;
  goNext: () => void;
  onPublish: () => void;
  onSaveDraft: (event?: FormEvent) => void;
};

export type WrittenStoryFormMeta = {
  step: WrittenStoryStep;
  isEditMode: boolean;
  invalidToken: boolean;
  isBlog: boolean;
  /** Filtered My Stories list href (`?type=article|written`). */
  myStoriesHref: string;
  loadingArticle: boolean;
  loadError: string | null;
  submitting: boolean;
  isSavingDraft: boolean;
  isSubmitting: boolean;
  submitError: string | null;
  successToast: string | null;
  draftSaved: boolean;
  isDraftDisabled: boolean;
  ids: WrittenStoryFormIds;
  errors: WrittenStoryErrors;
  statesLoading: boolean;
  districtsLoading: boolean;
  /** True when state came from youth profile or edit API (read-only). */
  stateLocked: boolean;
  /** True when district came from youth profile or edit API (read-only). */
  districtLocked: boolean;
  storyCategories: string[];
  stateOptions: WrittenStoryLocationOption[];
  districtOptions: WrittenStoryLocationOption[];
  categoryTagOptions: readonly string[];
  tagsTriggerLabel: string;
};
