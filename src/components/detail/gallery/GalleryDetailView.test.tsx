import { render, screen, within } from '@testing-library/react';

import { GalleryDetailView } from '@/components/detail/gallery/GalleryDetailView';
import { JOURNEYS_GALLERY_HREF } from '@/data/journeys';
import {
  getGalleryDetailById,
  MAX_GALLERY_ALBUM_PHOTOS,
  MAX_GALLERY_MORE_POSTS,
} from '@/lib/gallery-detail';

describe('GalleryDetailView', () => {
  it('places the clicked gallery photo first and dedupes album photos', () => {
    const content = getGalleryDetailById('gallery-3');
    expect(content).not.toBeNull();
    expect(content!.photos[0]?.id).toBe('gallery-3');
    expect(content!.photos).toHaveLength(MAX_GALLERY_ALBUM_PHOTOS);
    expect(new Set(content!.photos.map((photo) => photo.imageSrc)).size).toBe(
      content!.photos.length,
    );
  });

  it('excludes current id and dedupes thumbnails in More Posts', () => {
    const content = getGalleryDetailById('gallery-2');
    expect(content).not.toBeNull();
    expect(content!.morePosts).toHaveLength(MAX_GALLERY_MORE_POSTS);
    expect(content!.morePosts.some((item) => item.id === 'gallery-2')).toBe(false);
    expect(
      new Set(content!.morePosts.map((item) => item.imageSrc)).size,
    ).toBe(content!.morePosts.length);
  });

  it('renders header, share bar, clicked photo first with captions, and More Posts grid', () => {
    const content = getGalleryDetailById('gallery-2');
    expect(content).not.toBeNull();

    render(<GalleryDetailView content={content!} />);

    expect(
      screen.getByRole('heading', { level: 1, name: content!.title }),
    ).toBeInTheDocument();
    expect(screen.getByText('Share this Post')).toBeInTheDocument();
    expect(screen.getByText('Like this Post')).toBeInTheDocument();

    const viewsItem = screen.getByText(content!.views!);
    expect(viewsItem.querySelector('span[aria-hidden="true"]')?.getAttribute('style')).toContain(
      'common/view-icon.svg',
    );

    const figures = screen.getAllByRole('figure');
    expect(figures).toHaveLength(content!.photos.length);
    expect(figures[0]).toHaveTextContent(content!.photos[0]!.caption);

    const morePostsSection = screen.getByRole('region', { name: 'More Posts' });
    const viewAllLink = within(morePostsSection).getByRole('link', {
      name: /View All/i,
    });
    expect(viewAllLink).toHaveAttribute('href', JOURNEYS_GALLERY_HREF);
    expect(within(morePostsSection).getAllByRole('article')).toHaveLength(
      MAX_GALLERY_MORE_POSTS,
    );

    const cardLinks = within(morePostsSection)
      .getAllByRole('link')
      .filter((link) => link !== viewAllLink);
    const accessibleNames = cardLinks.map((link) =>
      link.getAttribute('aria-label'),
    );
    expect(new Set(accessibleNames).size).toBe(MAX_GALLERY_MORE_POSTS);
  });

  it('omits views metadata when views is undefined', () => {
    const content = getGalleryDetailById('gallery-2');
    expect(content).not.toBeNull();

    render(<GalleryDetailView content={{ ...content!, views: undefined }} />);

    expect(screen.queryByText(/Views/i)).not.toBeInTheDocument();
  });
});
