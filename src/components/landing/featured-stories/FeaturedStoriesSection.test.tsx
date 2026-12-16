import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import type { BlogStoryCard } from '@/types/blog';

let mockHasBeenVisible = false;
const mockLoadFeaturedStoriesStrip = jest.fn();
const mockRememberFocus = jest.fn();

jest.mock('@/hooks/useSectionInView', () => ({
  useSectionInView: () => ({
    ref: jest.fn(),
    hasBeenVisible: mockHasBeenVisible,
  }),
}));

jest.mock('@/lib/api/landing-sections', () => ({
  loadFeaturedStoriesStrip: (...args: unknown[]) =>
    mockLoadFeaturedStoriesStrip(...args),
}));

jest.mock('@/lib/id-crypto/storyListFocus', () => ({
  listFocusElementIdFromHref: (href: string) =>
    href.includes('1') ? 'story-1' : null,
  rememberStoryListFocus: (...args: unknown[]) => mockRememberFocus(...args),
}));

jest.mock('@/components/landing/shared/ScrollToJourneysCta', () => ({
  ScrollToJourneysCta: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href="#journeys" className={className}>
      {children}
    </a>
  ),
}));

import { FeaturedStoriesSection } from './FeaturedStoriesSection';
import { FeaturedStoryCard } from './FeaturedStoryCard';

const sampleStories: BlogStoryCard[] = [
  {
    id: '1',
    title: 'Story One',
    description: 'Desc One',
    tag: 'Education',
    author: 'Asha',
    location: 'Delhi',
    date: '10 Oct 2026',
    imageSrc: '/img/s1.jpg',
    imageAlt: 'S1',
    href: '/stories/1',
  },
  {
    id: '2',
    title: 'Story Two',
    description: '',
    tag: 'Health',
    author: 'Ravi',
    location: '',
    date: '11 Oct 2026',
    imageSrc: '',
    imageAlt: 'S2',
    href: '/stories/2',
  },
  {
    id: '3',
    title: 'Story Three',
    description: 'Desc Three',
    tag: 'Sports',
    author: 'Meera',
    location: 'Pune',
    date: '12 Oct 2026',
    imageSrc: '/img/s3.jpg',
    imageAlt: 'S3',
    href: '/stories/3',
  },
];

describe('FeaturedStoriesSection & FeaturedStoryCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHasBeenVisible = false;
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1280,
    });
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      writable: true,
      value: 800,
    });
  });

  it('returns null for empty controlled stories and fetches lazily when visible', async () => {
    const { container } = render(<FeaturedStoriesSection stories={[]} />);
    expect(container.firstChild).toBeNull();

    // Uncontrolled, not yet visible -> placeholder section
    const { unmount } = render(<FeaturedStoriesSection />);
    expect(
      screen.getByRole('heading', { name: /Featured/i }),
    ).toBeInTheDocument();
    unmount();

    // Visible -> loads stories
    mockHasBeenVisible = true;
    mockLoadFeaturedStoriesStrip.mockResolvedValueOnce(sampleStories);
    render(<FeaturedStoriesSection />);
    await waitFor(() => {
      expect(screen.getByText('Story One')).toBeInTheDocument();
    });

    // Empty lazy fetch -> returns null after loading
    mockLoadFeaturedStoriesStrip.mockResolvedValueOnce([]);
    const emptyLazy = render(<FeaturedStoriesSection />);
    await waitFor(() => {
      expect(emptyLazy.container.firstChild).toBeNull();
    });
  });

  it('handles desktop scroll pin modes (before, fixed, after) and mobile stack mode', () => {
    jest.useFakeTimers();
    const { container, rerender } = render(
      <FeaturedStoriesSection stories={sampleStories} />,
    );

    const section = container.querySelector('#featured-stories') as HTMLElement;
    const origRect = section.getBoundingClientRect;

    // 1. Before pin
    section.getBoundingClientRect = () =>
      ({ top: 100, bottom: 2500, height: 2400 } as DOMRect);
    act(() => {
      fireEvent(window, new Event('scroll'));
      jest.advanceTimersByTime(30);
    });
    expect(section).toHaveAttribute('data-pin-mode', 'before');

    // 2. Fixed mid-scroll (transition > 0.01 -> entering)
    section.getBoundingClientRect = () =>
      ({ top: -400, bottom: 2000, height: 2400 } as DOMRect);
    act(() => {
      fireEvent(window, new Event('scroll'));
      jest.advanceTimersByTime(30);
    });
    expect(section).toHaveAttribute('data-pin-mode', 'fixed');

    // 3. After scroll
    section.getBoundingClientRect = () =>
      ({ top: -1800, bottom: 700, height: 2400 } as DOMRect);
    act(() => {
      fireEvent(window, new Event('resize'));
      jest.advanceTimersByTime(30);
    });
    expect(section).toHaveAttribute('data-pin-mode', 'after');

    // 4. Mobile breakpoint
    window.innerWidth = 500;
    act(() => {
      fireEvent(window, new Event('resize'));
      jest.advanceTimersByTime(30);
    });
    rerender(<FeaturedStoriesSection stories={sampleStories} />);
    expect(screen.getByText('Story Two')).toBeInTheDocument();

    section.getBoundingClientRect = origRect;
    jest.useRealTimers();
  });

  it('renders FeaturedStoryCard states, image error fallback, and click focus tracking', () => {
    const { rerender } = render(
      <FeaturedStoryCard story={sampleStories[0]} state="active" priority />,
    );

    const img = screen.getByAltText('S1');
    fireEvent.error(img);
    fireEvent.click(screen.getByRole('link', { name: /Read Story/i }));
    expect(mockRememberFocus).toHaveBeenCalledWith('/stories/1', '1');

    rerender(
      <FeaturedStoryCard story={sampleStories[1]} state="entering" />,
    );
    rerender(
      <FeaturedStoryCard story={sampleStories[1]} state="queued" />,
    );
    rerender(
      <FeaturedStoryCard story={sampleStories[1]} state="prev" />,
    );
    rerender(
      <FeaturedStoryCard story={sampleStories[1]} state="next" isMobile />,
    );
    expect(screen.getByText('Story Two')).toBeInTheDocument();
  });
});
