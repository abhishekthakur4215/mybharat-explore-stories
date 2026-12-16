import { render, screen, within } from '@testing-library/react';

import type { DetailPageContent } from '@/types/detail';

import { ChangeDetailView } from './ChangeDetailView';

jest.mock('@/components/landing/journeys/JourneysExplorer', () => ({
  JourneysExplorer: () => <div>Explore resources section</div>,
}));

jest.mock('@/components/detail/shared/DetailBreadcrumb', () => ({
  DetailBreadcrumb: () => <nav aria-label="Breadcrumb">Success Stories</nav>,
}));

jest.mock('@/components/detail/shared/DetailShareBar', () => ({
  DetailShareBar: ({ title }: { title: string }) => (
    <button type="button" aria-label={`Share ${title}`}>
      Share
    </button>
  ),
}));

const baseContent: DetailPageContent = {
  id: 'climate-action',
  type: 'change',
  tag: 'Impact',
  tags: ['Climate', 'Youth'],
  title: 'Youth building a greener future',
  description: 'A community-led climate initiative.',
  body: ['The group started with a local clean-up.'],
  summaryTitle: 'The initiative',
  articleSections: [
    {
      id: 'local-action',
      title: 'Local action',
      paragraphs: ['Young volunteers organized neighborhood events.'],
    },
  ],
  inlineImagePairs: [
    {
      leftSrc: '/images/left.jpg',
      rightSrc: '/images/right.jpg',
      leftAlt: 'Volunteers planting trees',
      rightAlt: 'A community garden',
    },
  ],
  author: 'Asha',
  location: 'Delhi',
  date: '15 Jul 2026',
  likes: '24',
  readTime: '4 min read',
  views: '1,200 views',
  imageSrc: '/images/hero.jpg',
  imageAlt: 'Youth volunteers planting trees',
  heroMediaType: 'image',
  relatedIds: [],
};

describe('ChangeDetailView', () => {
  it('renders article metadata, rich content, table of contents, and related journeys', () => {
    render(<ChangeDetailView content={baseContent} />);

    expect(
      screen.getByRole('navigation', { name: 'Breadcrumb' }),
    ).toHaveTextContent('Success Stories');
    expect(
      screen.getByRole('heading', { name: baseContent.title }),
    ).toBeInTheDocument();
    expect(screen.getByText('Climate')).toBeInTheDocument();
    expect(screen.getByText('Asha, Delhi')).toBeInTheDocument();
    expect(screen.getByText('4 min read')).toBeInTheDocument();
    expect(screen.getByText('1,200 views')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: baseContent.imageAlt }),
    ).toBeInTheDocument();
    expect(screen.getByText('The group started with a local clean-up.')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Volunteers planting trees' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Local action' })).toBeInTheDocument();

    const toc = screen.getByRole('navigation', { name: 'In this article' });
    expect(within(toc).getByRole('link', { name: 'The initiative' })).toHaveAttribute(
      'href',
      '#article-summary',
    );
    expect(within(toc).getByRole('link', { name: 'Local action' })).toHaveAttribute(
      'href',
      '#local-action',
    );
    expect(screen.getByRole('button', { name: 'Share Youth building a greener future' })).toBeInTheDocument();
    expect(screen.getByText('Explore resources section')).toBeInTheDocument();
  });

  it('omits optional metadata, tags, summary title, and table of contents', () => {
    const content = {
      ...baseContent,
      tags: [],
      readTime: undefined,
      views: undefined,
      summaryTitle: undefined,
      articleSections: [],
      inlineImagePairs: [],
    };
    render(<ChangeDetailView content={content} />);

    expect(screen.queryByText('Climate')).not.toBeInTheDocument();
    expect(screen.queryByText('4 min read')).not.toBeInTheDocument();
    expect(screen.queryByText('1,200 views')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'In this article' }),
    ).not.toBeInTheDocument();
  });
});
