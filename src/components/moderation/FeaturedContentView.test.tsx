import { render, screen, waitFor } from '@testing-library/react';

import { FeaturedContentView } from '@/components/moderation/FeaturedContentView';
import { AppProvider } from '@/contexts/context';
import { ModerationDecisionsProvider } from '@/contexts/ModerationDecisionsContext';
import { getModerationFeaturedItems } from '@/lib/api/moderation';
import type { ModerationFeaturedItem } from '@/types/moderation';

jest.mock('@/services/user.service', () => ({
  getYouthProfile: jest.fn().mockResolvedValue(null),
}));

jest.mock('@/lib/api/moderation', () => ({
  MODERATION_PATHS: {
    pending: '/pending-submissions',
    approved: '/approved-submissions',
    featured: '/featured-content',
    management: '/my-stories',
    reviewPattern: '/review-submission/{contentType}/{id}',
  },
  getModerationFeaturedItems: jest.fn(),
}));

const mockGetModerationFeaturedItems =
  getModerationFeaturedItems as jest.MockedFunction<
    typeof getModerationFeaturedItems
  >;

const sampleItem: ModerationFeaturedItem = {
  id: 'featured-1',
  featuredRecordId: 1,
  contentId: 101,
  title: 'Featured Story One',
  contentType: 'written',
  typeLabel: 'Written Story',
  submittedBy: 'Sneha Verma',
  position: 1,
  reviewHref: '/review-submission/written/1',
  userType: 'Youth',
  state: 'DELHI',
  district: 'New Delhi',
  dateIso: '2026-07-15',
  dateLabel: '15 Jul 2026',
};

describe('FeaturedContentView', () => {
  beforeEach(() => {
    mockGetModerationFeaturedItems.mockReset();
  });

  it('loads featured items in the browser when items prop is omitted', async () => {
    mockGetModerationFeaturedItems.mockResolvedValue([sampleItem]);

    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <FeaturedContentView
            title="Homepage featured content"
            subtitle="Manage featured content"
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    expect(screen.getByText('Loading featured content...')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Featured Story One')).toBeInTheDocument();
    });

    expect(
      screen.queryByText('No featured items yet.'),
    ).not.toBeInTheDocument();
    expect(mockGetModerationFeaturedItems).toHaveBeenCalledTimes(1);
  });

  it('hides Filters and applies UX4G classes on list wrap and row actions', () => {
    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <FeaturedContentView
            title="Homepage featured content"
            subtitle="Manage featured content"
            items={[sampleItem]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    const filterBtn = screen.queryByRole('button', { name: /Filters/i });
    expect(filterBtn).toBeNull();

    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByRole('tab', { name: /Article/i })).toBeNull();

    expect(
      screen.getByText(
        /You can feature up to 3 items on the homepage \(positions 1–3\)/i,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Info')).toBeInTheDocument();

    const heading = screen.getByRole('heading', {
      name: /Homepage featured content/i,
    });
    expect(heading.className).toMatch(/ux4g-text/);
    expect(heading.className).toMatch(/ux4g-fs-28/);

    expect(screen.getByText('Featured Story One')).toBeInTheDocument();

    const list = document.querySelector('.ux4g-table-responsive');
    expect(list).not.toBeNull();
    expect(list?.className).toMatch(/ux4g-card/);

    const reviewLink = screen.getByRole('link', {
      name: /View Featured Story One/i,
    });
    expect(reviewLink).toHaveAttribute(
      'href',
      '/review-submission/written/1?from=featured',
    );
    expect(reviewLink.className).toMatch(/ux4g-icon-btn/);
    expect(reviewLink.className).toMatch(/ux4g-icon-btn-sm/);

    const rejectBtn = screen.getByRole('button', {
      name: /Reject Featured Story One/i,
    });
    expect(rejectBtn.className).toMatch(/ux4g-icon-btn/);
    expect(rejectBtn.className).toMatch(/ux4g-icon-btn-sm/);

    const moveUp = screen.getByRole('button', {
      name: /Move Featured Story One up/i,
    });
    expect(moveUp.className).toMatch(/ux4g-icon-btn/);
    expect(moveUp.className).toMatch(/ux4g-icon-btn-sm/);

    const moveDown = screen.getByRole('button', {
      name: /Move Featured Story One down/i,
    });
    expect(moveDown.className).toMatch(/ux4g-icon-btn/);
  });

  it('opens articles on the same moderator review page as written blogs', () => {
    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <FeaturedContentView
            title="Homepage featured content"
            subtitle="Manage featured content"
            items={[
              {
                ...sampleItem,
                id: 'article-13',
                contentId: 13,
                title: 'Defence Minister Rajnath Singh',
                contentType: 'article',
                typeLabel: 'Article',
                reviewHref: '/review-submission/article/13',
              },
            ]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    const viewLink = screen.getByRole('link', {
      name: /View Defence Minister Rajnath Singh/i,
    });
    expect(viewLink).toHaveAttribute(
      'href',
      '/review-submission/article/13?from=featured',
    );
  });
});
