import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Cookies from 'js-cookie';

import { FeaturedContentView } from '@/components/moderation/FeaturedContentView';
import { AppProvider } from '@/contexts/context';
import { ModerationDecisionsProvider } from '@/contexts/ModerationDecisionsContext';
import {
  listAllFeatured,
  removeFeaturedPlacement,
  reorderFeatured,
} from '@/lib/api/featured';
import { getModerationFeaturedItems } from '@/lib/api/moderation';
import type { ModerationFeaturedItem } from '@/types/moderation';

const mockGetYouthProfile = jest.fn().mockResolvedValue(null);
jest.mock('@/services/user.service', () => ({
  getYouthProfile: () => mockGetYouthProfile(),
}));

jest.mock('@/lib/api/featured', () => ({
  ...jest.requireActual('@/lib/api/featured'),
  listAllFeatured: jest.fn(),
  reorderFeatured: jest.fn(),
  removeFeaturedPlacement: jest.fn(),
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

  it('handles load failure and empty state', async () => {
    const errSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    mockGetModerationFeaturedItems.mockRejectedValueOnce(new Error('load err'));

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

    await waitFor(() => {
      expect(screen.getByText('No featured items yet.')).toBeInTheDocument();
    });
    errSpy.mockRestore();
  });

  it('reorders via arrow buttons and drag-and-drop, and rejects items', async () => {
    Cookies.set('token', 'tok-1');
    mockGetYouthProfile.mockResolvedValue({ id: 99, first_name: 'Mod' });
    (listAllFeatured as jest.Mock).mockResolvedValue([
      { id: 1 },
      { id: 2 },
      { id: 99 },
    ]);
    (reorderFeatured as jest.Mock).mockResolvedValue([
      { id: 2, position: 1 },
      { id: 1, position: 2 },
    ]);
    (removeFeaturedPlacement as jest.Mock).mockResolvedValue(undefined);

    const itemTwo: ModerationFeaturedItem = {
      ...sampleItem,
      id: 'featured-2',
      featuredRecordId: 2,
      contentId: 102,
      title: 'Featured Story Two',
      position: 2,
      reviewHref: '#',
      userType: undefined,
      state: undefined,
      district: undefined,
      dateLabel: undefined,
    };

    const { container } = render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <FeaturedContentView
            title="Homepage featured content"
            subtitle="Manage featured content"
            items={[sampleItem, itemTwo]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    // Wait for signed-in user
    await waitFor(() => {
      expect(mockGetYouthProfile).toHaveBeenCalled();
    });

    // Move item 2 up
    fireEvent.click(
      screen.getByRole('button', { name: 'Move Featured Story Two up' }),
    );
    await waitFor(() => {
      expect(reorderFeatured).toHaveBeenCalled();
    });
    expect(screen.getByText('Featured order updated.')).toBeInTheDocument();

    // Move item down when reorder rejects
    (reorderFeatured as jest.Mock).mockRejectedValueOnce(
      new Error('reorder failed'),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Move Featured Story Two down' }),
    );
    await waitFor(() => {
      expect(screen.getByText('reorder failed')).toBeInTheDocument();
    });

    // Drag and drop item 1 onto item 2
    const dragBtn = screen.getByRole('button', {
      name: /Drag to reorder Featured Story One/i,
    });
    const row2 = screen
      .getByText('Featured Story Two')
      .closest('div[class*="featuredRow"]');
    const dataTransfer = {
      effectAllowed: '',
      dropEffect: '',
      setData: jest.fn(),
      getData: () => 'featured-1',
    };
    fireEvent.dragStart(dragBtn, { dataTransfer });
    if (row2) {
      fireEvent.dragOver(row2, { dataTransfer });
      fireEvent.dragLeave(row2);
      fireEvent.dragOver(row2, { dataTransfer });
      fireEvent.drop(row2, { dataTransfer });
    }
    fireEvent.dragEnd(dragBtn);
    await waitFor(() => {
      expect(reorderFeatured).toHaveBeenCalledTimes(3);
    });

    // Reject flow: open, cancel, reopen, select reason, submit
    fireEvent.click(
      screen.getByRole('button', { name: 'Reject Featured Story Two' }),
    );
    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Reject Featured Story Two' }),
    );
    const select = screen.getByRole('combobox');
    const firstVal =
      (select.querySelectorAll('option')[1] as HTMLOptionElement | undefined)
        ?.value ?? 'Other';
    fireEvent.change(select, { target: { value: firstVal } });
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Outdated item' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => {
      expect(removeFeaturedPlacement).toHaveBeenCalled();
    });

    // Reject API error branch
    (removeFeaturedPlacement as jest.Mock).mockRejectedValueOnce(
      new Error('remove failed'),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Reject Featured Story One' }),
    );
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: firstVal },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => {
      expect(screen.getByText('remove failed')).toBeInTheDocument();
    });
    Cookies.remove('token');
  });

  it('shows sign-in and missing-id guard messages on reorder', async () => {
    const noIdItem: ModerationFeaturedItem = {
      ...sampleItem,
      id: 'no-id',
      title: 'No ID Story',
      featuredRecordId: undefined,
      position: 2,
    };

    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <FeaturedContentView
            title="Homepage featured content"
            subtitle="Manage featured content"
            items={[sampleItem, noIdItem]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Move Featured Story One down' }),
    );
    expect(
      screen.getByText(/Sign in is required to reorder featured content/i),
    ).toBeInTheDocument();

    Cookies.set('token', 'tok-2');
    mockGetYouthProfile.mockResolvedValue({ id: 55, first_name: 'Mod2' });
    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <FeaturedContentView
            title="Homepage featured content"
            subtitle="Manage featured content"
            items={[sampleItem, noIdItem]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );
    await waitFor(() => {
      expect(mockGetYouthProfile).toHaveBeenCalled();
    });
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Move No ID Story up' })[1],
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Cannot reorder: missing featured placement ids/i),
      ).toBeInTheDocument();
    });
    Cookies.remove('token');
  });
});
