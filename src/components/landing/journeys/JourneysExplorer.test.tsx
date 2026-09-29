import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { JourneysExplorer } from '@/components/landing/journeys/JourneysExplorer';

describe('JourneysExplorer', () => {
  it('shows a public loading message instead of empty-state copy while fetching', () => {
    render(
      <JourneysExplorer
        isLoading
        writtenStories={[]}
        articleStories={[]}
        podcastStories={[]}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Fetching article…');
    expect(
      screen.queryByText('No articles match the selected filters.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/of 0 items/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Showing')).not.toBeInTheDocument();
  });

  it('shows a tab-specific loading message while data is still arriving', async () => {
    const user = userEvent.setup();

    render(
      <JourneysExplorer
        isLoading
        writtenStories={[]}
        articleStories={[]}
        podcastStories={[]}
      />,
    );

    await user.click(screen.getByRole('tab', { name: 'Article' }));
    expect(screen.getByRole('status')).toHaveTextContent('Fetching article…');
    expect(
      screen.queryByText('No articles match the selected filters.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('No articles to show yet.')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Podcasts' }));
    expect(screen.getByRole('status')).toHaveTextContent('Fetching podcasts…');
  });

  it('shows a friendly empty message after load when there are no blogs', () => {
    render(
      <JourneysExplorer
        defaultTab="written"
        writtenStories={[]}
        articleStories={[]}
        podcastStories={[]}
      />,
    );

    expect(screen.getByText('No blogs to show yet.')).toBeInTheDocument();
    expect(
      screen.queryByText('No blogs match the selected filters.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Fetching stories…')).not.toBeInTheDocument();
  });

  it('shows a friendly empty message after load when there are no articles', () => {
    render(
      <JourneysExplorer
        defaultTab="articles"
        writtenStories={[]}
        articleStories={[]}
        podcastStories={[]}
      />,
    );

    expect(screen.getByText('No articles to show yet.')).toBeInTheDocument();
    expect(
      screen.queryByText('No articles match the selected filters.'),
    ).not.toBeInTheDocument();
  });
});
