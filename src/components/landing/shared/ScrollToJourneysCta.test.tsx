import { fireEvent, render, screen } from '@testing-library/react';

import { DetailHeroImage } from '@/components/detail/story/DetailHeroImage';
import { JourneyWrittenCard } from '@/components/landing/journeys/JourneyWrittenCard';
import { ScrollToJourneysCta } from '@/components/landing/shared/ScrollToJourneysCta';
import { scrollToJourneysSection } from '@/lib/scroll-to-journeys';
import { rememberStoryListFocus } from '@/lib/id-crypto/storyListFocus';

jest.mock('@/lib/scroll-to-journeys', () => ({
  JOURNEYS_SECTION_HREF: '#journeys-section',
  scrollToJourneysSection: jest.fn(),
}));

jest.mock('@/lib/id-crypto/storyListFocus', () => ({
  listFocusElementIdFromHref: () => 'focus-1',
  rememberStoryListFocus: jest.fn(),
}));

describe('ScrollToJourneysCta, JourneyWrittenCard, and DetailHeroImage', () => {
  it('scrolls to journeys section when ScrollToJourneysCta is clicked', () => {
    render(
      <ScrollToJourneysCta tab="articles" className="cta">
        Explore Articles
      </ScrollToJourneysCta>,
    );

    const link = screen.getByRole('link', { name: 'Explore Articles' });
    fireEvent.click(link);
    expect(scrollToJourneysSection).toHaveBeenCalledWith('articles');
  });

  it('records focus when JourneyWrittenCard is clicked', () => {
    render(
      <JourneyWrittenCard
        story={{
          id: 'story-1',
          href: '/stories/story-1',
          title: 'Impact Story',
          description: 'Description',
          imageSrc: 'https://cdn.test/img.jpg',
          imageAlt: 'Alt',
          tag: 'Education',
          author: 'Asha',
          authorState: 'Delhi',
          date: '12 Aug 2026',
        }}
      />,
    );

    fireEvent.click(screen.getByRole('link', { name: /Impact Story/i }));
    expect(rememberStoryListFocus).toHaveBeenCalledWith(
      '/stories/story-1',
      'story-1',
    );
  });

  it('hides DetailHeroImage when cover or contain image fails to load', () => {
    const rCover = render(
      <DetailHeroImage src="https://cdn.test/hero.jpg" alt="Hero Cover" />,
    );
    fireEvent.error(screen.getByRole('img', { name: 'Hero Cover' }));
    expect(screen.queryByRole('img', { name: 'Hero Cover' })).toBeNull();
    rCover.unmount();

    render(
      <DetailHeroImage
        src="https://cdn.test/hero-contain.jpg"
        alt="Hero Contain"
        fit="contain"
      />,
    );
    fireEvent.error(screen.getByRole('img', { name: 'Hero Contain' }));
    expect(screen.queryByRole('img', { name: 'Hero Contain' })).toBeNull();
  });
});
