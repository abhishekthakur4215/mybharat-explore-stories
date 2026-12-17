import { render, screen, within } from '@testing-library/react';

import { COMMUNITY_MOMENTS } from '@/data/moments';
import type { DetailPageContent } from '@/types/detail';

import { DetailMomentRelated } from './DetailMomentRelated';

const baseContent: DetailPageContent = {
  id: 'current-moment',
  type: 'moment',
  tag: 'Community',
  title: 'Current youth story',
  description: 'A youth-led community story.',
  body: [],
  author: 'Asha',
  location: 'Delhi',
  date: '2026-07-15',
  likes: '0',
  imageSrc: '',
  imageAlt: '',
  heroMediaType: 'reel',
  relatedIds: [],
};

describe('DetailMomentRelated', () => {
  it('renders no section when there are no matching related moments', () => {
    const { container } = render(
      <DetailMomentRelated content={baseContent} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('shows up to four related moments with accessible media and detail links', () => {
    const ids = COMMUNITY_MOMENTS.slice(0, 5).map((moment) => moment.id);
    render(
      <DetailMomentRelated content={{ ...baseContent, relatedIds: ids }} />,
    );

    const section = screen.getByRole('region', { name: 'More Reels' });
    expect(
      within(section).getByRole('link', { name: 'View All' }),
    ).toHaveAttribute('href', '/#moments-section');
    expect(within(section).getAllByRole('link')).toHaveLength(5);

    const firstMoment = COMMUNITY_MOMENTS[0];
    expect(
      within(section).getByRole('img', { name: firstMoment.imageAlt }),
    ).toBeInTheDocument();
    expect(
      within(section).getByRole('link', { name: new RegExp(firstMoment.title) }),
    ).toHaveAttribute('href', `/moments/${firstMoment.id}`);
    expect(within(section).queryByText(COMMUNITY_MOMENTS[4].title)).toBeNull();
  });
});
