import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Cookies from 'js-cookie';

import type { BlogStoryCard, ChangeStorySideCard } from '@/types/blog';

let mockHasBeenVisible = false;
const mockLoadChangeSectionStories = jest.fn();
const mockRememberFocus = jest.fn();
const mockPush = jest.fn();
const mockRedirectRegister = jest.fn();
const mockMarkReturnParent = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('@/hooks/useSectionInView', () => ({
  useSectionInView: () => ({
    ref: jest.fn(),
    hasBeenVisible: mockHasBeenVisible,
  }),
}));

jest.mock('@/lib/api/landing-sections', () => ({
  loadChangeSectionStories: () => mockLoadChangeSectionStories(),
}));

jest.mock('@/lib/id-crypto/storyListFocus', () => ({
  listFocusElementIdFromHref: (href: string) =>
    href.includes('1') ? 'change-1' : null,
  rememberStoryListFocus: (...args: unknown[]) => mockRememberFocus(...args),
}));

jest.mock('@/lib/auth/route-guard', () => ({
  redirectToPlatformRegister: () => mockRedirectRegister(),
}));

jest.mock('@/lib/navigation/return-nav', () => ({
  markReturnParent: (...args: unknown[]) => mockMarkReturnParent(...args),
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

import { StoriesCreatingChangeSection } from './StoriesCreatingChangeSection';
import { ChangeStoryMeta } from './ChangeStoryMeta';
import { HeroShareCta } from '../hero/HeroShareCta';

const largeStory: BlogStoryCard = {
  id: '1',
  title: 'Lead Change',
  description: 'Big desc',
  tag: 'Environment',
  author: 'Ananya',
  location: 'Jaipur',
  date: '05 Oct 2026',
  imageSrc: '/img/c1.jpg',
  imageAlt: 'C1',
  href: '/change/1',
};

const sideStories: ChangeStorySideCard[] = [
  {
    id: '2',
    title: 'Side Lavender',
    description: 'Side desc',
    tag: 'Water',
    author: 'Kiran',
    location: '',
    date: '06 Oct 2026',
    imageSrc: '/img/c2.jpg',
    imageAlt: 'C2',
    href: '/change/2',
    variant: 'lavender',
  },
  {
    id: '3',
    title: 'Side Blue',
    description: '',
    tag: 'Solar',
    author: '',
    location: 'Surat',
    date: '07 Oct 2026',
    imageSrc: '/img/c3.jpg',
    imageAlt: 'C3',
    href: '/change/3',
    variant: 'blue',
  },
];

describe('StoriesCreatingChangeSection and HeroShareCta', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHasBeenVisible = false;
    Cookies.remove('token');
  });

  it('renders loading, controlled cards with click tracking, and lazy fetch', async () => {
    const { rerender } = render(
      <StoriesCreatingChangeSection sideStories={[]} isLoading />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Fetching stories');

    rerender(
      <StoriesCreatingChangeSection
        featured={{ ...largeStory, description: '', location: '' }}
        sideStories={sideStories}
      />,
    );
    expect(screen.getByText('Lead Change')).toBeInTheDocument();
    expect(screen.getByText('Side Lavender')).toBeInTheDocument();
    expect(screen.getByText('Side Blue')).toBeInTheDocument();

    render(
      <ChangeStoryMeta
        author="Ananya"
        location="Jaipur"
        date="05 Oct 2026"
        likes="50"
      />,
    );
    expect(screen.getByText('50')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /Lead Change/i }));
    fireEvent.click(screen.getByRole('link', { name: /Side Lavender/i }));
    expect(mockRememberFocus).toHaveBeenCalledTimes(2);

    mockHasBeenVisible = true;
    mockLoadChangeSectionStories.mockResolvedValueOnce({
      changeFeatured: largeStory,
      changeSide: sideStories,
    });
    render(<StoriesCreatingChangeSection />);
    await waitFor(() => {
      expect(mockLoadChangeSectionStories).toHaveBeenCalledTimes(1);
    });
  });

  it('handles HeroShareCta guest redirect vs authenticated router push', () => {
    render(<HeroShareCta className="cta-btn" />);
    const cta = screen.getByRole('link');

    fireEvent.click(cta);
    expect(mockRedirectRegister).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();

    Cookies.set('token', 'valid-token');
    fireEvent.click(cta);
    expect(mockMarkReturnParent).toHaveBeenCalledWith('/');
    expect(mockPush).toHaveBeenCalled();
  });
});
