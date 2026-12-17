import { act, renderHook, waitFor } from '@testing-library/react';

import { createArticle, getArticle, updateArticle } from '@/lib/api/articles';
import {
  BLOG_MODERATION_STATUS,
  fetchWrittenStoryDetails,
  postBlog,
  updateBlogContent,
} from '@/lib/api/blog-moderation';
import { uploadArticleImageToS3, uploadBlogImageToS3 } from '@/lib/api/blogs';
import {
  fetchMasterDistricts,
  fetchMasterStates,
} from '@/lib/api/states-districts';
import { getWrittenStoryCategoryTagsMap } from '@/lib/api/written-story-categories';
import { encodeArticleIdParam, encodeBlogIdParam } from '@/lib/id-crypto';

import {
  useWrittenStoryForm,
  type UseWrittenStoryFormResult,
} from './useWrittenStoryForm';

const mockReplace = jest.fn();
let mockSearchParams = new URLSearchParams();

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: mockReplace,
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
  useSearchParams: () => mockSearchParams,
}));

let mockUser: {
  name?: string;
  type?: number;
  state_id?: number;
  district_id?: number;
  city_id?: number;
} | null = null;

jest.mock('@/contexts/context', () => ({
  useApp: () => ({ user: mockUser }),
}));

jest.mock('@/lib/api/states-districts', () => ({
  fetchMasterDistricts: jest.fn(),
  fetchMasterStates: jest.fn(),
  formatMasterName: (name: string) => name,
}));

jest.mock('@/lib/api/written-story-categories', () => ({
  getWrittenStoryCategoryTagsMap: jest.fn(),
}));

jest.mock('@/lib/api/articles', () => ({
  createArticle: jest.fn(),
  getArticle: jest.fn(),
  updateArticle: jest.fn(),
}));

jest.mock('@/lib/api/blog-moderation', () => ({
  BLOG_MODERATION_STATUS: {
    unpublished: 0,
    published: 1,
    rejected: 2,
    pending: 3,
    draft: 4,
  },
  toPersistedDraftBlogStatus: (s: number) => (s === 3 || s === 4 ? s : 0),
  fetchWrittenStoryDetails: jest.fn(),
  postBlog: jest.fn(),
  updateBlogContent: jest.fn(),
}));

jest.mock('@/lib/api/blogs', () => ({
  uploadArticleImageToS3: jest.fn(),
  uploadBlogImageToS3: jest.fn(),
}));

const fetchStatesMock = jest.mocked(fetchMasterStates);
const fetchDistrictsMock = jest.mocked(fetchMasterDistricts);
const fetchCategoriesMock = jest.mocked(getWrittenStoryCategoryTagsMap);
const createArticleMock = jest.mocked(createArticle);
const getArticleMock = jest.mocked(getArticle);
const updateArticleMock = jest.mocked(updateArticle);
const fetchWrittenDetailsMock = jest.mocked(fetchWrittenStoryDetails);
const postBlogMock = jest.mocked(postBlog);
const updateBlogContentMock = jest.mocked(updateBlogContent);
const uploadArticleImgMock = jest.mocked(uploadArticleImageToS3);
const uploadBlogImgMock = jest.mocked(uploadBlogImageToS3);

describe('useWrittenStoryForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    mockUser = null;
    fetchStatesMock.mockResolvedValue([
      { id: 8, name: 'Maharashtra', lgdcode: 27 },
    ]);
    fetchDistrictsMock.mockResolvedValue([
      { id: 52, name: 'Pune', state_id: 8, lgdcode: 521 },
    ]);
    fetchCategoriesMock.mockResolvedValue({
      Community: ['Featured', 'Leadership'],
    });
    createArticleMock.mockResolvedValue({ id: 'new-art' } as never);
    updateArticleMock.mockResolvedValue({ id: 'upd-art' } as never);
    postBlogMock.mockResolvedValue({} as never);
    updateBlogContentMock.mockResolvedValue({} as never);
    uploadArticleImgMock.mockResolvedValue('/s3/art-cover.jpg');
    uploadBlogImgMock.mockResolvedValue('/s3/blog-cover.jpg');
  });

  async function waitForReferenceData(result: { current: UseWrittenStoryFormResult }) {
    await waitFor(() => {
      expect(result.current.statesLoading).toBe(false);
      expect(result.current.storyCategories).toEqual(['Community']);
    });
  }

  it('initializes a new article form, loads reference data, and enforces article limits', async () => {
    const { result } = renderHook(() => useWrittenStoryForm());

    expect(result.current).toMatchObject({
      step: 1,
      isEditMode: false,
      invalidToken: false,
      storyType: 'Article',
      title: '',
      shortDescription: '',
      statesLoading: true,
    });

    await waitForReferenceData(result);
    expect(fetchStatesMock).toHaveBeenCalledTimes(1);
    expect(fetchCategoriesMock).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.setTitle('T'.repeat(120));
      result.current.setShortDescription('D'.repeat(270));
      result.current.setAuthorBio('<p>Author bio content</p>');
    });
    expect(result.current.title).toHaveLength(100);
    expect(result.current.shortDescription).toHaveLength(250);
    expect(result.current.authorBio).toBe('Author bio content');
  });

  it('switches story type, counts multi-tag labels, and closes tag menu on Escape/outside click', async () => {
    const { result } = renderHook(() => useWrittenStoryForm());
    await waitForReferenceData(result);

    act(() => {
      result.current.setStoryType('Blog');
      result.current.setErrors({
        title: 'Required',
        category: 'Required',
        tags: 'Required',
      });
      result.current.setTags(['Existing']);
      result.current.setTagsMenuOpen(true);
      result.current.selectCategory('Community');
    });

    expect(result.current).toMatchObject({
      isBlog: true,
      storyType: 'Blog',
      category: 'Community',
      tags: [],
      tagsMenuOpen: false,
      errors: { title: 'Required' },
    });

    act(() => result.current.toggleTag('Featured'));
    expect(result.current.tagsTriggerLabel).toBe('Featured');
    act(() => result.current.toggleTag('Leadership'));
    expect(result.current.tagsTriggerLabel).toBe('2 tags selected');

    act(() => result.current.setTagsMenuOpen(true));
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(result.current.tagsMenuOpen).toBe(false);

    act(() => result.current.toggleTag('Featured'));
    act(() => result.current.toggleTag('Leadership'));
    expect(result.current.tags).toEqual([]);
  });

  it('locks matched profile state/district and unlocks mismatched profile ids', async () => {
    mockUser = { name: 'Asha', type: 6, state_id: 8, district_id: 52 };
    const rLocked = renderHook(() => useWrittenStoryForm());
    await waitFor(() => {
      expect(rLocked.result.current.stateLocked).toBe(true);
      expect(rLocked.result.current.districtLocked).toBe(true);
    });
    act(() => {
      rLocked.result.current.onStateChange('99');
      rLocked.result.current.onDistrictChange('999');
    });
    expect(rLocked.result.current.state).toBe('8');
    expect(rLocked.result.current.district).toBe('52');
    rLocked.unmount();

    mockUser = { name: 'Asha', type: 6, state_id: 999, district_id: 888 };
    const rUnlocked = renderHook(() => useWrittenStoryForm());
    await waitFor(() => {
      expect(rUnlocked.result.current.statesLoading).toBe(false);
    });
    expect(rUnlocked.result.current.stateLocked).toBe(false);
    rUnlocked.unmount();

    fetchStatesMock.mockRejectedValueOnce(new Error('states err'));
    fetchDistrictsMock.mockRejectedValueOnce(new Error('districts err'));
    mockUser = null;
    const rErr = renderHook(() => useWrittenStoryForm());
    await waitFor(() => {
      expect(rErr.result.current.statesLoading).toBe(false);
    });
    act(() => rErr.result.current.onStateChange('8'));
    await waitFor(() => {
      expect(rErr.result.current.districtsLoading).toBe(false);
    });
    rErr.unmount();
  });

  it('handles cover uploads, clear, and upload failures for Article and Blog', async () => {
    const { result } = renderHook(() => useWrittenStoryForm());
    await waitForReferenceData(result);

    const file = new File(['abc'], 'cover.png', { type: 'image/png' });
    act(() => {
      result.current.handleCoverFilesChange([
        { id: 'c1', name: 'cover.png', sizeLabel: '1 KB', file, previewUrl: 'blob:1' },
      ]);
    });
    await waitFor(() => expect(result.current.coverUploading).toBe(false));
    expect(uploadArticleImgMock).toHaveBeenCalledWith(file);

    uploadArticleImgMock.mockRejectedValueOnce('raw upload err');
    act(() => {
      result.current.handleCoverFilesChange([
        { id: 'c2', name: 'cover.png', sizeLabel: '1 KB', file },
      ]);
    });
    await waitFor(() => expect(result.current.coverUploading).toBe(false));
    expect(result.current.errors.cover).toBe('Image upload failed. Please try again.');

    act(() => {
      result.current.setStoryType('Blog');
      result.current.handleCoverFilesChange([
        { id: 'c3', name: 'existing.png', sizeLabel: '1 KB' },
      ]);
      result.current.handleCoverFilesChange([]);
    });
    expect(result.current.blogCoverImagePath).toBe('');

    uploadBlogImgMock.mockRejectedValueOnce(new Error('Blog upload failed'));
    act(() => {
      result.current.handleCoverFilesChange([
        { id: 'c4', name: 'cover.png', sizeLabel: '1 KB', file },
      ]);
    });
    await waitFor(() => expect(result.current.coverUploading).toBe(false));
    expect(result.current.errors.cover).toBe('Blog upload failed');

    act(() => {
      result.current.handleCoverFilesChange([
        { id: 'c5', name: 'cover.png', sizeLabel: '1 KB', file },
      ]);
    });
    await waitFor(() => expect(result.current.coverUploading).toBe(false));
    expect(result.current.blogCoverImagePath).toBe('/s3/blog-cover.jpg');
  });

  it('validates multi-step navigation and creates Article and Blog drafts/submissions', async () => {
    mockUser = { name: 'Asha Kumari', type: 6, state_id: 8, district_id: 52 };
    const { result } = renderHook(() => useWrittenStoryForm());
    await waitFor(() => {
      expect(result.current.stateLocked).toBe(true);
      expect(result.current.districtLocked).toBe(true);
    });

    // Step 1 validation failure
    act(() => result.current.goNext());
    expect(result.current.step).toBe(1);
    expect(result.current.errors.title).toBeTruthy();

    // Fill Step 1 Article fields + save draft failure then success
    act(() => {
      result.current.setTitle('Inspiring Journey Title');
      result.current.setShortDescription('Short summary longer than twenty characters for validation.');
      result.current.selectCategory('Community');
      result.current.toggleTag('Featured');
      result.current.setCoverFiles([{ id: 'c1', name: 'c.jpg', sizeLabel: '1 MB' }]);
      result.current.setArticleUploadPath('/s3/art-cover.jpg');
    });

    act(() => result.current.goNext());
    expect(result.current.step).toBe(2);

    // Step 2 validation failure
    act(() => result.current.goNext());
    expect(result.current.errors.body).toBeTruthy();

    act(() => result.current.goBack());
    expect(result.current.step).toBe(1);
    act(() => result.current.goNext());
    expect(result.current.step).toBe(2);

    act(() => result.current.setBody(`<p>${'Rich article story content '.repeat(10)}</p>`));
    act(() => result.current.goNext());
    expect(result.current.step).toBe(3);

    createArticleMock.mockRejectedValueOnce(new Error('API failed'));
    await act(async () => {
      result.current.onPublish();
    });
    await waitFor(() => expect(result.current.submitError).toBe('API failed'));

    await act(async () => {
      result.current.onPublish();
    });
    await waitFor(() => {
      expect(result.current.isDraftDisabled).toBe(true);
      expect(mockReplace).toHaveBeenCalledWith(
        expect.stringContaining('Article%20submitted%20for%20review%20successfully.'),
      );
    });

    // Blog draft & publish creation + fallback non-Error catch
    act(() => {
      result.current.setStoryType('Blog');
      result.current.setBody(`<p>${'Story paragraph '.repeat(20)}</p>`);
      result.current.handleCoverFilesChange([{ id: 'bc', name: 'b.jpg', sizeLabel: '1 MB' }]);
    });

    await act(async () => {
      result.current.onSaveDraft();
    });
    await waitFor(() => {
      expect(postBlogMock).toHaveBeenCalled();
      expect(result.current.draftSaved).toBe(true);
    });

    postBlogMock.mockRejectedValueOnce('raw fail');
    await act(async () => {
      result.current.onPublish();
    });
    await waitFor(() => {
      expect(result.current.submitError).toBe('Failed to submit blog. Please try again.');
    });
  });

  it('handles edit mode for invalid tokens, Article updates, and Blog updates/errors', async () => {
    mockSearchParams = new URLSearchParams('id=invalid-token');
    const rBad = renderHook(() => useWrittenStoryForm());
    expect(rBad.result.current.invalidToken).toBe(true);
    rBad.unmount();

    // Edit Blog: missing details & rejection
    mockSearchParams = new URLSearchParams(`id=${encodeBlogIdParam(15)}&type=written`);
    fetchWrittenDetailsMock.mockResolvedValueOnce(null);
    const rBlogNull = renderHook(() => useWrittenStoryForm());
    await waitFor(() => {
      expect(rBlogNull.result.current.loadError).toBe('Failed to load blog for editing.');
    });
    rBlogNull.unmount();

    fetchWrittenDetailsMock.mockRejectedValueOnce(new Error('Network down'));
    const rBlogErr = renderHook(() => useWrittenStoryForm());
    await waitFor(() => {
      expect(rBlogErr.result.current.loadError).toBe('Network down');
    });
    rBlogErr.unmount();

    // Edit Blog happy path with name-resolved state/district and updateBlogContent
    fetchWrittenDetailsMock.mockResolvedValueOnce({
      blog: {
        blog_id: 15,
        blog_title: 'Editable Blog Story',
        blog_description: `<p>${'Long blog content '.repeat(20)}</p>`,
        category_name: 'Community',
        tag_name: 'Featured',
        author_bio: '<p>Plain author bio</p>',
        author_name: 'Riya',
        author_country: 'India',
        state: 'Maharashtra',
        district: 'Pune',
        blog_status: BLOG_MODERATION_STATUS.draft,
        blog_cover_image: '/blog/c.jpg',
        author_state_id: 0,
        author_city_id: 0,
      },
    } as never);

    const rBlogOk = renderHook(() => useWrittenStoryForm());
    await waitFor(() => {
      expect(rBlogOk.result.current.loadingArticle).toBe(false);
      expect(rBlogOk.result.current.title).toBe('Editable Blog Story');
    });
    await act(async () => {
      rBlogOk.result.current.onPublish();
    });
    await waitFor(() => expect(updateBlogContentMock).toHaveBeenCalled());
    rBlogOk.unmount();

    // Edit Article happy path (published -> isDraftDisabled) & updateArticle & error
    mockSearchParams = new URLSearchParams(`id=${encodeArticleIdParam(27)}&type=article`);
    getArticleMock.mockRejectedValueOnce(new Error('Article load err'));
    const rArtErr = renderHook(() => useWrittenStoryForm());
    await waitFor(() => {
      expect(rArtErr.result.current.loadError).toBe('Article load err');
    });
    rArtErr.unmount();

    getArticleMock.mockResolvedValueOnce({
      id: 'art-27',
      article_id: 27,
      article_title: 'Editable Article Story',
      title: 'Editable Article Story',
      article_summary: 'Valid summary description for editing article',
      summary: 'Valid summary description for editing article',
      author_bio: 'Bio text',
      article_description: `<p>${'Article body content '.repeat(12)}</p>`,
      content: `<p>${'Article body content '.repeat(12)}</p>`,
      category_name: 'Community',
      category: 'Community',
      tags: ['Featured'],
      author_name: 'Asha Kumari',
      authorName: 'Asha Kumari',
      author_type: 'Youth',
      authorType: 'Youth',
      posted_date: '2026-07-01',
      publishDate: '2026-07-01',
      article_status: 1,
      status: 'published',
      author_state_id: 8,
      author_district_id: 52,
      article_upload_path: '/art/c.jpg',
    } as never);

    const rArtOk = renderHook(() => useWrittenStoryForm());
    await waitFor(() => {
      expect(rArtOk.result.current.loadingArticle).toBe(false);
      expect(rArtOk.result.current.isDraftDisabled).toBe(true);
      expect(rArtOk.result.current.category).toBe('Community');
      expect(rArtOk.result.current.state).toBe('8');
      expect(rArtOk.result.current.district).toBe('52');
    });
    await act(async () => {
      rArtOk.result.current.onPublish();
    });
    expect(rArtOk.result.current.errors).toEqual({});
    expect(rArtOk.result.current.submitError).toBeNull();
    await waitFor(() => expect(updateArticleMock).toHaveBeenCalled());
    rArtOk.unmount();
  });
});
