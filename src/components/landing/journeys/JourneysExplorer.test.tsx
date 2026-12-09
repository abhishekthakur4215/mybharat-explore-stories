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

  it('opens Photo Gallery with 8 photos on page 1 and remaining 4 on page 2', async () => {
    const user = userEvent.setup();

    render(
      <JourneysExplorer
        writtenStories={[]}
        articleStories={[]}
        podcastStories={[]}
      />,
    );

    await user.click(screen.getByRole('tab', { name: 'Photo Gallery' }));

    expect(screen.getByLabelText('Items per page')).toHaveValue('8');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      '4',
      '8',
      '12',
      '16',
    ]);
    expect(screen.getAllByRole('article')).toHaveLength(8);

    const page1Links = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href')?.startsWith('/gallery/'));
    expect(page1Links).toHaveLength(8);
    expect(
      new Set(page1Links.map((link) => link.getAttribute('aria-label'))).size,
    ).toBe(8);
    expect(
      screen.getByRole('link', {
        name: /Youth Campaign Rally — Volunteers marching in Youth Campaign Rally in Delhi/i,
      }),
    ).toHaveAttribute('href', '/gallery/gallery-1');

    // Page 2 shows the remaining 4 photos (gallery-9 through gallery-12).
    await user.click(screen.getByRole('button', { name: 'Page 2' }));
    expect(screen.getAllByRole('article')).toHaveLength(4);
    const page2Links = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href')?.startsWith('/gallery/'));
    expect(page2Links).toHaveLength(4);
    expect(
      new Set(page2Links.map((link) => link.getAttribute('aria-label'))).size,
    ).toBe(4);
    expect(
      screen.getByRole('link', {
        name: /National Youth Unity March — Youth changemakers at National Youth Unity March in Chandigarh/i,
      }),
    ).toHaveAttribute('href', '/gallery/gallery-9');
  });

  it('links each Videos tab card to its video detail page', async () => {
    const user = userEvent.setup();

    const { container } = render(
      <JourneysExplorer
        writtenStories={[]}
        articleStories={[]}
        podcastStories={[]}
      />,
    );

    await user.click(screen.getByRole('tab', { name: 'Videos' }));
    expect(
      container.querySelectorAll(
        'img[src="https://cdn-beta.mybharats.in/mybharat/assets/img/yuva_landing/play-circle.png"]',
      ),
    ).toHaveLength(4);

    const videoLinks = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href')?.startsWith('/videos/'));
    expect(videoLinks).toHaveLength(4);
    expect(
      new Set(videoLinks.map((link) => link.getAttribute('aria-label'))).size,
    ).toBe(4);
    expect(
      screen.getByRole('link', {
        name: /Youth Stand Together Against Substance Abuse — Anti-drug rally video/i,
      }),
    ).toHaveAttribute('href', '/videos/video-1');
  });
});
