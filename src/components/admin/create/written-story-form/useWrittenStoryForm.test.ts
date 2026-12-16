import { act, renderHook, waitFor } from '@testing-library/react';

import {
  fetchMasterDistricts,
  fetchMasterStates,
} from '@/lib/api/states-districts';
import { getWrittenStoryCategoryTagsMap } from '@/lib/api/written-story-categories';

import {
  useWrittenStoryForm,
  type UseWrittenStoryFormResult,
} from './useWrittenStoryForm';

jest.mock('@/contexts/context', () => ({
  useApp: () => ({ user: null }),
}));

jest.mock('@/lib/api/states-districts', () => ({
  fetchMasterDistricts: jest.fn(),
  fetchMasterStates: jest.fn(),
  formatMasterName: (name: string) => name,
}));

jest.mock('@/lib/api/written-story-categories', () => ({
  getWrittenStoryCategoryTagsMap: jest.fn(),
}));

const fetchStatesMock = jest.mocked(fetchMasterStates);
const fetchDistrictsMock = jest.mocked(fetchMasterDistricts);
const fetchCategoriesMock = jest.mocked(getWrittenStoryCategoryTagsMap);

describe('useWrittenStoryForm', () => {
  beforeEach(() => {
    fetchStatesMock.mockReset().mockResolvedValue([]);
    fetchDistrictsMock.mockReset().mockResolvedValue([]);
    fetchCategoriesMock.mockReset().mockResolvedValue({
      Community: ['Featured'],
    });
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
    });
    expect(result.current.title).toHaveLength(100);
    expect(result.current.shortDescription).toHaveLength(250);
  });

  it('switches story type and clears category/tag validation state on selection', async () => {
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
    expect(result.current.tags).toEqual(['Featured']);
    act(() => result.current.toggleTag('Featured'));
    expect(result.current.tags).toEqual([]);
  });

  it('keeps state and district selections editable when no profile locks them', async () => {
    const { result } = renderHook(() => useWrittenStoryForm());
    await waitForReferenceData(result);

    act(() => {
      result.current.onStateChange('8');
      result.current.onDistrictChange('52');
    });
    await waitFor(() =>
      expect(fetchDistrictsMock).toHaveBeenCalledWith(8),
    );

    expect(result.current).toMatchObject({
      state: '8',
      district: '52',
      stateLocked: false,
      districtLocked: false,
    });
  });
});
