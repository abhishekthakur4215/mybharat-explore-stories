import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';

jest.mock('ux4g-web-components/styles.css', () => ({}));
jest.mock('@/components/Ux4gProvider', () => ({
  Ux4gProvider: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="ux4g-provider">{children}</div>
  ),
}));
jest.mock('@/components/ui/PublicSiteChrome', () => ({
  PublicSiteChrome: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="public-chrome">{children}</div>
  ),
}));
jest.mock('@/components/ScrollToTop', () => ({
  ScrollToTop: () => <div data-testid="scroll-to-top" />,
}));
jest.mock('@/contexts/context', () => ({
  AppProvider: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="app-provider">{children}</div>
  ),
}));
jest.mock('@/components/landing/LandingPageClientBridge', () => ({
  LandingPageClientBridge: () => <div data-testid="landing-bridge" />,
}));
jest.mock('@/components/landing/journeys/JourneysExplorer', () => ({
  JourneysExplorer: (props: {
    sectionId: string;
    defaultPageSize: number;
    heading: { titlePrefix: string; titleHighlight: string };
  }) => (
    <div data-testid="journeys-explorer">
      {props.sectionId}:{props.defaultPageSize}:{props.heading.titlePrefix}{' '}
      {props.heading.titleHighlight}
    </div>
  ),
}));

import RootLayout, { metadata } from './layout';
import Providers from './providers';
import Home from './page';
import ExploreSuccessStoriesPage from './explore/page';
import StoryDetailLoading from './stories/[id]/loading';
import ChangeDetailLoading from './change/[id]/loading';
import MomentDetailLoading from './moments/[id]/loading';
import PodcastDetailLoading from './podcasts/[id]/loading';

describe('App root layout, providers, home, explore, and loading pages', () => {
  it('exports RootLayout metadata and renders document shell', () => {
    expect(metadata.title).toEqual({
      default: 'MY Bharat Success Stories',
      template: '%s | MY Bharat Success Stories',
    });

    const html = renderToStaticMarkup(
      <RootLayout>
        <main>Page Body</main>
      </RootLayout>,
    );
    expect(html).toContain('lang="en"');
    expect(html).toContain('data-theme="light"');
    expect(html).toContain('Page Body');
    expect(html).toContain('data-testid="ux4g-provider"');
    expect(html).toContain('data-testid="public-chrome"');
  });

  it('renders Providers with AppProvider and ScrollToTop', () => {
    render(
      <Providers>
        <span>Child Content</span>
      </Providers>,
    );

    expect(screen.getByTestId('app-provider')).toBeInTheDocument();
    expect(screen.getByTestId('scroll-to-top')).toBeInTheDocument();
    expect(screen.getByText('Child Content')).toBeInTheDocument();
  });

  it('renders Home page', () => {
    render(<Home />);
    expect(screen.getByTestId('landing-bridge')).toBeInTheDocument();
  });

  it('renders ExploreSuccessStoriesPage with breadcrumb and JourneysExplorer', () => {
    render(<ExploreSuccessStoriesPage />);

    expect(
      screen.getByRole('link', { name: 'Success Stories' }),
    ).toHaveAttribute('href', '/');
    expect(screen.getByTestId('journeys-explorer')).toHaveTextContent(
      'explore-stories:10:Explore Success Stories',
    );
  });

  it('renders all detail loading skeletons', () => {
    const { container: c1 } = render(<StoryDetailLoading />);
    expect(c1.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    const { container: c2 } = render(<ChangeDetailLoading />);
    expect(c2.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    const { container: c3 } = render(<MomentDetailLoading />);
    expect(c3.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    const { container: c4 } = render(<PodcastDetailLoading />);
    expect(c4.querySelector('[aria-busy="true"]')).toBeInTheDocument();
  });
});
