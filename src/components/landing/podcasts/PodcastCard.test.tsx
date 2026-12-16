import { fireEvent, render, screen } from '@testing-library/react';

import {
  PodcastCard,
  PodcastCardMeta,
} from '@/components/landing/podcasts/PodcastCard';
import type { PodcastEpisode } from '@/data/podcasts';

const episode: PodcastEpisode = {
  id: 'my-journey',
  episode: 'Ep 1',
  tags: ['Community'],
  title: 'My Journey with MY Bharat',
  description: 'A youth-led community story.',
  summaryTitle: 'Building community impact',
  duration: '18m Watch',
  likes: '3.2K Likes',
  views: '12.4K Views',
  date: '15 July, 2026',
  imageSrc: '/podcast.jpg',
  imageAlt: 'Podcast host recording an episode',
  href: '/podcasts/my-journey',
};

describe('PodcastCard', () => {
  it('renders the active episode as an accessible link with its metadata', () => {
    render(
      <PodcastCard podcast={episode} position="active" onSelect={jest.fn()} />,
    );

    expect(
      screen.getByRole('article', { name: 'Ep 1: My Journey with MY Bharat' }),
    ).toHaveAttribute('aria-current', 'true');
    expect(
      screen.getByRole('link', { name: 'Open My Journey with MY Bharat episode' }),
    ).toHaveAttribute('href', '/podcasts/my-journey');
    expect(screen.getByRole('img', { name: episode.imageAlt })).toBeInTheDocument();
    expect(screen.getByText('18 Mins')).toBeInTheDocument();
    expect(screen.getByText('3.2K Likes')).toBeInTheDocument();
  });

  it.each(['prev', 'next'] as const)(
    'selects a visible %s card by click and keyboard',
    (position) => {
      const onSelect = jest.fn();
      render(<PodcastCard podcast={episode} position={position} onSelect={onSelect} />);

      const card = screen.getByRole('button', {
        name: 'Ep 1: My Journey with MY Bharat',
      });
      fireEvent.click(card);
      fireEvent.keyDown(card, { key: 'Enter' });
      fireEvent.keyDown(card, { key: ' ' });

      expect(onSelect).toHaveBeenCalledTimes(3);
    },
  );

  it('keeps hidden cards out of interaction and uses the fallback detail route', () => {
    const onSelect = jest.fn();
    const { container } = render(
      <PodcastCard
        podcast={{ ...episode, href: undefined }}
        position="hidden"
        onSelect={onSelect}
      />,
    );

    const card = container.querySelector('article');
    expect(card).toHaveAttribute('aria-hidden', 'true');
    expect(card).toHaveAttribute('tabindex', '-1');
    if (!card) throw new Error('Podcast card was not rendered');
    fireEvent.click(card);
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});

describe('PodcastCardMeta', () => {
  it('formats duration labels and falls back to views when duration is absent', () => {
    const { rerender } = render(
      <PodcastCardMeta podcast={{ ...episode, duration: '25 mins' }} />,
    );
    expect(screen.getByText('25 Mins')).toBeInTheDocument();

    rerender(
      <PodcastCardMeta podcast={{ ...episode, duration: '', likes: '', views: '10 Views' }} />,
    );
    expect(screen.getByText('10 Views')).toBeInTheDocument();

    rerender(
      <PodcastCardMeta podcast={{ ...episode, duration: '30 min', likes: '', views: '' }} />,
    );
    expect(screen.getByText('30 Mins')).toBeInTheDocument();
  });

  it('omits metadata when all values are empty', () => {
    const { container } = render(
      <PodcastCardMeta
        podcast={{ ...episode, duration: '  ', likes: ' ', views: ' ' }}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
