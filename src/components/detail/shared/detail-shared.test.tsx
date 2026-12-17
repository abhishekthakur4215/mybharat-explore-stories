import { fireEvent, render, screen } from '@testing-library/react';

import type { DetailPageContent } from '@/types/detail';

jest.mock('@/components/detail/change/ChangeDetailView', () => ({
  ChangeDetailView: ({ content }: { content: DetailPageContent }) => (
    <div data-testid="change-view">{content.title}</div>
  ),
}));
jest.mock('@/components/detail/moment/MomentDetailView', () => ({
  MomentDetailView: ({ content }: { content: DetailPageContent }) => (
    <div data-testid="moment-view">{content.title}</div>
  ),
}));
jest.mock('@/components/detail/podcast/PodcastDetailView', () => ({
  PodcastDetailView: ({
    content,
    embedded,
  }: {
    content: DetailPageContent;
    embedded?: boolean;
  }) => (
    <div data-testid="podcast-view" data-embedded={String(Boolean(embedded))}>
      {content.title}
    </div>
  ),
}));
jest.mock('@/components/detail/story/StoryDetailView', () => ({
  StoryDetailView: ({
    content,
    embedded,
  }: {
    content: DetailPageContent;
    embedded?: boolean;
  }) => (
    <div data-testid="story-view" data-embedded={String(Boolean(embedded))}>
      {content.title}
    </div>
  ),
}));
jest.mock('@/components/detail/moment/DetailHeroMoment', () => ({
  DetailHeroMoment: ({ content }: { content: DetailPageContent }) => (
    <div data-testid="hero-moment">{content.title}</div>
  ),
}));

import { DetailPageView } from '../DetailPageView';
import { DetailActions } from './DetailActions';
import { DetailBody } from './DetailBody';
import { DetailHero } from './DetailHero';
import { DetailMetaRow } from './DetailMetaRow';
import { DetailRelated } from './DetailRelated';
import {
  DetailHeroChange,
  getChangePanelClass,
} from '../change/DetailHeroChange';
import { DetailHeroPodcast } from '../podcast/DetailHeroPodcast';
import { DetailHeroStory } from '../story/DetailHeroStory';

const baseContent: DetailPageContent = {
  id: '1',
  type: 'story',
  title: 'Youth Innovation',
  description: 'Story description',
  tag: 'Education',
  author: 'Asha',
  location: 'Delhi',
  date: '10 Oct 2026',
  likes: '42',
  duration: '5 min',
  imageSrc: '/img/story.jpg',
  imageAlt: 'Story image',
  heroMediaType: 'image',
  body: ['First paragraph', 'Second paragraph'],
  relatedIds: [],
  relatedItems: [
    {
      id: 'rel-1',
      type: 'story',
      title: 'Related One',
      description: 'Related story description',
      tag: 'Health',
      author: 'Ravi',
      location: 'Pune',
      date: '11 Oct 2026',
      likes: '4',
      imageSrc: '/img/rel1.jpg',
      imageAlt: 'Rel 1',
      heroMediaType: 'image',
      body: [],
      relatedIds: [],
    },
  ],
};

describe('Detail shared components and heroes', () => {
  it('routes DetailPageView to the matching view by content.type', () => {
    const { rerender } = render(<DetailPageView content={baseContent} embedded />);
    expect(screen.getByTestId('story-view')).toHaveAttribute(
      'data-embedded',
      'true',
    );

    rerender(
      <DetailPageView content={{ ...baseContent, type: 'moment' }} />,
    );
    expect(screen.getByTestId('moment-view')).toBeInTheDocument();

    rerender(
      <DetailPageView
        content={{ ...baseContent, type: 'podcast' }}
        embedded
      />,
    );
    expect(screen.getByTestId('podcast-view')).toHaveAttribute(
      'data-embedded',
      'true',
    );

    rerender(
      <DetailPageView content={{ ...baseContent, type: 'change' }} />,
    );
    expect(screen.getByTestId('change-view')).toBeInTheDocument();
  });

  it('renders DetailActions and DetailBody', () => {
    render(
      <>
        <DetailActions />
        <DetailBody content={baseContent} />
      </>,
    );

    expect(
      screen.getByRole('button', { name: /Like Story/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument();
    expect(screen.getByText('First paragraph')).toBeInTheDocument();
    expect(screen.getByText('Second paragraph')).toBeInTheDocument();
  });

  it('renders DetailMetaRow across story, podcast, moment, and optional fields', () => {
    const { rerender } = render(<DetailMetaRow content={baseContent} />);
    expect(screen.getByText('Asha, Delhi')).toBeInTheDocument();
    expect(screen.getByText('10 Oct 2026')).toBeInTheDocument();
    expect(screen.getByText('42 Likes')).toBeInTheDocument();
    expect(screen.getByText('5 min')).toBeInTheDocument();

    rerender(
      <DetailMetaRow
        content={{
          ...baseContent,
          type: 'podcast',
          likes: '10 likes',
          duration: undefined,
        }}
      />,
    );
    expect(screen.queryByText('Asha, Delhi')).not.toBeInTheDocument();
    expect(screen.getByText('10 likes')).toBeInTheDocument();

    rerender(
      <DetailMetaRow
        content={{
          ...baseContent,
          type: 'moment',
          likes: '',
          duration: undefined,
        }}
      />,
    );
    expect(screen.queryByText('10 Oct 2026')).not.toBeInTheDocument();

    rerender(
      <DetailMetaRow
        content={{
          ...baseContent,
          type: 'story',
          likes: '',
          duration: '8 min',
        }}
      />,
    );
    expect(screen.getByText('8 min')).toBeInTheDocument();
  });

  it('renders DetailRelated for empty, moment, and standard cards', () => {
    const { container, rerender } = render(
      <DetailRelated content={{ ...baseContent, relatedItems: [] }} />,
    );
    expect(container.firstChild).toBeNull();

    rerender(<DetailRelated content={baseContent} />);
    expect(
      screen.getByRole('heading', { name: 'More Youth Stories' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Related One')).toBeInTheDocument();

    rerender(
      <DetailRelated
        content={{ ...baseContent, type: 'moment' }}
      />,
    );
    expect(
      screen.getByRole('heading', { name: 'More Moments' }),
    ).toBeInTheDocument();

    rerender(
      <DetailRelated
        content={{
          ...baseContent,
          type: 'moment',
          relatedItems: undefined,
          relatedIds: ['1'],
        }}
      />,
    );
  });

  it('renders DetailHero, DetailHeroChange, DetailHeroPodcast, and DetailHeroStory', () => {
    const { rerender } = render(
      <DetailHero content={{ ...baseContent, heroMediaType: 'video', episode: 'EP 1' }} />,
    );
    const playBtn = screen.getByRole('button', {
      name: 'Play Youth Innovation',
    });
    fireEvent.click(playBtn);
    expect(
      screen.getByRole('button', { name: 'Pause Youth Innovation' }),
    ).toHaveAttribute('aria-pressed', 'true');

    rerender(
      <DetailHero
        content={{ ...baseContent, heroMediaType: 'video', episode: undefined }}
      />,
    );
    expect(screen.getByText('Youth Innovation')).toBeInTheDocument();

    rerender(
      <DetailHero content={{ ...baseContent, heroMediaType: 'reel' }} />,
    );
    expect(screen.getByTestId('hero-moment')).toBeInTheDocument();

    rerender(
      <DetailHero
        content={{
          ...baseContent,
          type: 'change',
          heroMediaType: 'image',
          changeVariant: 'lavender',
        }}
      />,
    );
    expect(screen.getByAltText('Story image')).toBeInTheDocument();

    rerender(
      <DetailHero
        content={{
          ...baseContent,
          type: 'story',
          heroMediaType: 'image',
        }}
      />,
    );
    expect(screen.getByAltText('Story image')).toBeInTheDocument();

    rerender(
      <DetailHero
        content={{
          ...baseContent,
          heroMediaType: 'unknown' as DetailPageContent['heroMediaType'],
        }}
      />,
    );
    expect(screen.getByAltText('Story image')).toBeInTheDocument();

    render(<DetailHeroChange content={{ ...baseContent, changeVariant: 'large' }} />);
    render(<DetailHeroPodcast content={baseContent} />);
    render(<DetailHeroStory content={baseContent} />);

    expect(getChangePanelClass({ ...baseContent, changeVariant: 'lavender' })).toBeTruthy();
    expect(getChangePanelClass({ ...baseContent, changeVariant: 'blue' })).toBeTruthy();
    expect(getChangePanelClass({ ...baseContent, changeVariant: undefined })).toBeTruthy();
  });
});
