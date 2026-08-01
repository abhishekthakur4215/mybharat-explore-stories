import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SuccessStoriesManagement } from '@/components/admin/management/SuccessStoriesManagement';
import { listArticles } from '@/lib/api/articles';
import { getPodcastApiItems } from '@/lib/api/podcasts';
import { fetchPodcastEpisodesInBrowser } from '@/lib/api/podcasts-browser';

jest.mock('@/lib/api/articles', () => ({
  listArticles: jest.fn(),
}));

jest.mock('@/lib/api/podcasts', () => ({
  getPodcastApiItems: jest.fn(),
}));

jest.mock('@/lib/api/podcasts-browser', () => ({
  fetchPodcastEpisodesInBrowser: jest.fn(),
}));

const mockListArticles = listArticles as jest.MockedFunction<typeof listArticles>;
const mockGetPodcastApiItems = getPodcastApiItems as jest.MockedFunction<
  typeof getPodcastApiItems
>;
const mockFetchPodcastEpisodesInBrowser =
  fetchPodcastEpisodesInBrowser as jest.MockedFunction<
    typeof fetchPodcastEpisodesInBrowser
  >;

const sampleArticle = {
  id: 'article-uuid',
  title: 'A Journey of Community Leadership',
  summary: 'Short',
  content: '<p>Body</p>',
  status: 'published',
  tags: ['leadership'],
  category: 'Youth Stories',
  authorName: 'Aishwarya Singh',
  publishedAt: '2026-07-17T10:30:00.000Z',
  createdAt: '2026-07-17T10:00:00.000Z',
};

const samplePodcast = {
  slug: 'my-journey',
  title: 'My Journey with MY Bharat',
  categories: ['Volunteering'],
  interviewer_name: 'Host',
  publish_date: '2026-07-15T10:00:00.000Z',
  status: 'active',
  views: 1200,
  likes: 300,
};

describe('SuccessStoriesManagement', () => {
  beforeEach(() => {
    mockListArticles.mockResolvedValue({
      data: [sampleArticle],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    mockGetPodcastApiItems.mockResolvedValue([samplePodcast]);
    mockFetchPodcastEpisodesInBrowser.mockResolvedValue([]);
  });

  it('renders title and article rows from the API', async () => {
    render(<SuccessStoriesManagement />);
    expect(
      screen.getByRole('heading', { name: /Success Stories Management/i }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
    });

    expect(mockListArticles).toHaveBeenCalled();
  });

  it('applies additive UX4G classes on create CTA, table, status, and actions', async () => {
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
    });

    const createBtn = screen.getByRole('button', { name: /Create New Story/i });
    expect(createBtn.className).toMatch(/ux4g-btn/);
    expect(createBtn.className).toMatch(/ux4g-btn-primary/);
    expect(createBtn.className).toMatch(/ux4g-btn-md/);

    const contentTypeFilter = screen.getByRole('button', {
      name: /Content Type/i,
    });
    expect(contentTypeFilter.className).toMatch(/ux4g-btn-outline-primary/);

    const heading = screen.getByRole('heading', {
      name: /Success Stories Management/i,
    });
    expect(heading.className).toMatch(/ux4g-text/);
    expect(heading.className).toMatch(/ux4g-fs-28/);

    const table = screen.getByRole('table', { name: /Success stories list/i });
    expect(table.className).toMatch(/ux4g-table/);
    expect(table.parentElement?.className).toMatch(/ux4g-table-responsive/);

    const firstStatus = screen.getAllByText('Published')[0];
    expect(firstStatus.className).toMatch(/ux4g-tag-tonal-neutral/);

    const viewBtn = screen.getByRole('link', {
      name: `View ${sampleArticle.title}`,
    });
    expect(viewBtn.className).toMatch(/ux4g-icon-btn/);
    expect(viewBtn.className).toMatch(/ux4g-icon-btn-outline-primary/);
    expect(viewBtn.className).toMatch(/ux4g-icon-btn-sm/);

    const pageSizeSelect = screen.getByLabelText(/Items per page/i);
    expect(
      pageSizeSelect.closest('.ux4g-page-size-select-wrapper'),
    ).not.toBeNull();
  });

  it('loads live podcasts and shows them when Content Type is Podcast', async () => {
    const user = userEvent.setup();
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Content Type/i }));
    const menu = screen.getByRole('group', { name: 'Content Type' });
    await user.click(within(menu).getByText('Podcast'));

    await waitFor(() => {
      expect(screen.queryByText(sampleArticle.title)).not.toBeInTheDocument();
      expect(screen.getByText(samplePodcast.title)).toBeInTheDocument();
    });

    const viewLink = screen.getByRole('link', {
      name: `View ${samplePodcast.title}`,
    });
    expect(viewLink).toHaveAttribute(
      'href',
      '/podcasts/my-journey?from=management',
    );
  });
});
