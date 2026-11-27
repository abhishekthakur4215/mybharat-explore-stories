import { render, screen } from '@testing-library/react';

import { PublicSiteChrome } from '@/components/ui/PublicSiteChrome';
import { isModeratorAdminPath } from '@/lib/moderator-admin-routes';

let mockPathname = '/';

jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

jest.mock('@/components/ui/Header', () => ({
  __esModule: true,
  default: () => <header>public header</header>,
}));

jest.mock('@/components/ui/Footer', () => ({
  __esModule: true,
  default: () => <footer>public footer</footer>,
}));

jest.mock('@/components/ui/Idea/IdeaSubmissionWidget', () => ({
  __esModule: true,
  default: () => <div>idea widget</div>,
}));

jest.mock('@/constants/constants', () => ({
  ...jest.requireActual('@/constants/constants'),
  IDEA_SUBMISSION_ENABLED: true,
}));

describe('isModeratorAdminPath', () => {
  it.each([
    '/pending-submissions',
    '/pending-submissions/',
    '/approved-submissions/',
    '/featured-content/',
    '/review-submission/reel/1/',
    '/review-submission/written/13',
  ])('matches %s', (path) => {
    expect(isModeratorAdminPath(path)).toBe(true);
  });

  it.each([
    '/',
    '/review-submission/',
    '/review-submissions/reel/1/',
    '/my-stories/',
    '/stories/1/',
    '/pending-submissions-old/',
    null,
  ])('does not match %s', (path) => {
    expect(isModeratorAdminPath(path)).toBe(false);
  });
});

describe('PublicSiteChrome', () => {
  it.each(['/', '/stories/12/', '/my-stories/', '/moments/r1/'])(
    'keeps the public header, footer and widget on %s',
    (path) => {
      mockPathname = path;
      render(<PublicSiteChrome>page</PublicSiteChrome>);
      expect(screen.getByText('public header')).toBeInTheDocument();
      expect(screen.getByText('public footer')).toBeInTheDocument();
      expect(screen.getByText('idea widget')).toBeInTheDocument();
      expect(screen.getByText('page')).toBeInTheDocument();
    },
  );

  it.each([
    '/pending-submissions/',
    '/approved-submissions/',
    '/featured-content/',
    '/review-submission/article/42/',
  ])(
    'renders only the page on moderator page %s',
    (path) => {
      mockPathname = path;
      render(<PublicSiteChrome>page</PublicSiteChrome>);
      expect(screen.getByText('page')).toBeInTheDocument();
      expect(screen.queryByText('public header')).not.toBeInTheDocument();
      expect(screen.queryByText('public footer')).not.toBeInTheDocument();
      expect(screen.queryByText('idea widget')).not.toBeInTheDocument();
    },
  );
});
