import { render, screen } from '@testing-library/react';

import { PodcastsSection } from '@/components/landing/podcasts/PodcastsSection';

describe('PodcastsSection', () => {
  it('shows a loading message instead of hiding the section while fetching', () => {
    render(<PodcastsSection episodes={[]} isLoading />);

    expect(
      screen.getByRole('heading', { name: /Podcasts of Young India/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Fetching podcasts…');
  });

  it('hides the section after load when there are no episodes', () => {
    const { container } = render(<PodcastsSection episodes={[]} />);

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText('Fetching podcasts…')).not.toBeInTheDocument();
  });
});
