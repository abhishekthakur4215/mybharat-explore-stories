import { render, screen } from '@testing-library/react';

import { StoriesCreatingChangeSection } from '@/components/landing/stories-creating-change/StoriesCreatingChangeSection';

describe('StoriesCreatingChangeSection', () => {
  it('shows a loading message in the cards area while fetching', () => {
    render(
      <StoriesCreatingChangeSection
        sideStories={[]}
        isLoading
      />,
    );

    expect(
      screen.getByRole('heading', { name: /Stories Creating Change/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Fetching stories…');
  });

  it('does not show the loading message after load when there is no featured story', () => {
    render(<StoriesCreatingChangeSection sideStories={[]} />);

    expect(screen.queryByText('Fetching stories…')).not.toBeInTheDocument();
  });
});
