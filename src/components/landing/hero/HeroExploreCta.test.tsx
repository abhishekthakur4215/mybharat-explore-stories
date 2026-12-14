import { render, screen } from '@testing-library/react';

import { HERO_CONTENT } from '@/data/hero';

import { HeroExploreCta } from './HeroExploreCta';

describe('HeroExploreCta', () => {
  it('navigates to the Explore Success Stories page', () => {
    render(<HeroExploreCta />);

    expect(
      screen.getByRole('link', { name: /explore stories/i }),
    ).toHaveAttribute('href', HERO_CONTENT.primaryCtaHref);
  });
});
