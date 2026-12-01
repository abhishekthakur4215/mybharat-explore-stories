import { fireEvent, render, screen } from '@testing-library/react';

import { MomentsSection } from '@/components/landing/moments/MomentsSection';
import { scrollToJourneysSection } from '@/lib/scroll-to-journeys';

jest.mock('@/lib/scroll-to-journeys', () => ({
  scrollToJourneysSection: jest.fn(),
}));

describe('MomentsSection View All', () => {
  it('opens the Journeys Reels tab the same way as Podcasts View All', () => {
    render(<MomentsSection moments={[]} />);

    const [viewAll] = screen.getAllByRole('link', { name: /View All/ });
    const click = fireEvent.click(viewAll);

    // Default navigation is prevented; the shared helper keeps the current path.
    expect(click).toBe(false);
    expect(scrollToJourneysSection).toHaveBeenCalledWith('reels');
  });
});
