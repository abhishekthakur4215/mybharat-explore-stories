import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { WrittenStoryStepAuthor } from './WrittenStoryStepAuthor';
import type { UseWrittenStoryFormResult } from './useWrittenStoryForm';

function buildForm(
  overrides: Partial<UseWrittenStoryFormResult> = {},
): UseWrittenStoryFormResult {
  return {
    step: 3,
    isEditMode: false,
    invalidToken: false,
    isBlog: false,
    myStoriesHref: '/my-stories',
    loadingArticle: false,
    loadError: null,
    submitting: false,
    isSavingDraft: false,
    isSubmitting: false,
    submitError: null,
    successToast: null,
    draftSaved: false,
    isDraftDisabled: false,
    ids: {
      title: 'title',
      shortDesc: 'short',
      cover: 'cover',
      authorBio: 'bio',
      authorBioError: 'bio-err',
      body: 'body',
      bodyError: 'body-err',
      author: 'author',
      authorType: 'author-type',
      state: 'state',
      district: 'district',
      publishDate: 'publish',
      tags: 'tags',
      tagsMenu: 'tags-menu',
      category: 'category',
    },
    errors: {},
    setErrors: jest.fn(),
    statesLoading: false,
    districtsLoading: false,
    stateLocked: false,
    districtLocked: false,
    storyCategories: [],
    stateOptions: [
      { id: 8, label: 'Delhi' },
      { id: 35, label: 'Uttar Pradesh' },
    ],
    districtOptions: [
      { id: 193, label: 'Central Delhi' },
      { id: 200, label: 'New Delhi' },
    ],
    categoryTagOptions: [],
    tagsTriggerLabel: 'Select tags',
    storyType: 'Article',
    setStoryType: jest.fn(),
    title: '',
    setTitle: jest.fn(),
    shortDescription: '',
    setShortDescription: jest.fn(),
    category: '',
    tags: [],
    tagsMenuOpen: false,
    tagsControlRef: { current: null },
    coverFiles: [],
    setCoverFiles: jest.fn(),
    setArticleUploadPath: jest.fn(),
    blogCoverImagePath: '',
    coverUploading: false,
    handleCoverFilesChange: jest.fn(),
    authorBio: '',
    setAuthorBio: jest.fn(),
    authorBioPlain: '',
    setAuthorBioPlain: jest.fn(),
    body: '',
    setBody: jest.fn(),
    authorName: 'Aishwarya singh',
    authorType: 'youth',
    state: '',
    district: '',
    onStateChange: jest.fn(),
    onDistrictChange: jest.fn(),
    publishDate: '2026-08-21',
    clearFieldError: jest.fn(),
    toggleTag: jest.fn(),
    selectCategory: jest.fn(),
    setTags: jest.fn(),
    setTagsMenuOpen: jest.fn(),
    goBack: jest.fn(),
    goNext: jest.fn(),
    onPublish: jest.fn(),
    onSaveDraft: jest.fn(),
    setSubmitError: jest.fn(),
    setSuccessToast: jest.fn(),
    ...overrides,
  };
}

describe('WrittenStoryStepAuthor location locks', () => {
  it('enables State and District when unlocked (empty profile/edit location)', async () => {
    const user = userEvent.setup();
    const onStateChange = jest.fn();
    const onDistrictChange = jest.fn();

    render(
      <WrittenStoryStepAuthor
        form={buildForm({
          stateLocked: false,
          districtLocked: false,
          state: '8',
          onStateChange,
          onDistrictChange,
        })}
      />,
    );

    expect(
      screen.getByText(
        /State and district can be selected when not available on your profile/i,
      ),
    ).toBeInTheDocument();

    const stateSelect = screen.getByLabelText(/^State/i);
    const districtSelect = screen.getByLabelText(/^District/i);
    expect(stateSelect).toBeEnabled();
    expect(districtSelect).toBeEnabled();

    await user.selectOptions(stateSelect, '35');
    expect(onStateChange).toHaveBeenCalledWith('35');

    await user.selectOptions(districtSelect, '200');
    expect(onDistrictChange).toHaveBeenCalledWith('200');
  });

  it('keeps State and District disabled when locked from profile/edit', () => {
    render(
      <WrittenStoryStepAuthor
        form={buildForm({
          stateLocked: true,
          districtLocked: true,
          state: '8',
          district: '193',
        })}
      />,
    );

    expect(
      screen.getByText(
        /These details are auto-filled from your profile and cannot be edited/i,
      ),
    ).toBeInTheDocument();

    expect(screen.getByLabelText(/^State/i)).toBeDisabled();
    expect(screen.getByLabelText(/^District/i)).toBeDisabled();
  });

  it('allows selecting District when only State is locked', async () => {
    const user = userEvent.setup();
    const onDistrictChange = jest.fn();

    render(
      <WrittenStoryStepAuthor
        form={buildForm({
          stateLocked: true,
          districtLocked: false,
          state: '8',
          onDistrictChange,
        })}
      />,
    );

    expect(screen.getByLabelText(/^State/i)).toBeDisabled();
    const districtSelect = screen.getByLabelText(/^District/i);
    expect(districtSelect).toBeEnabled();

    await user.selectOptions(districtSelect, '193');
    expect(onDistrictChange).toHaveBeenCalledWith('193');
  });

  it('shows submit copy in a success toast', () => {
    render(
      <WrittenStoryStepAuthor
        form={buildForm({
          successToast: 'Blog submitted for review successfully.',
        })}
      />,
    );

    expect(
      screen.getByText('Blog submitted for review successfully.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
