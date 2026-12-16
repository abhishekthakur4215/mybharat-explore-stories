import { render, screen } from '@testing-library/react';

jest.mock('@/components/landing/LandingPage', () => ({
  LandingPage: () => <div data-testid="landing-page">Landing Mock</div>,
}));

import { LandingPageClientBridge } from './LandingPageClientBridge';

describe('LandingPageClientBridge', () => {
  it('renders LandingPage inside main#main-content', () => {
    render(<LandingPageClientBridge />);

    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    expect(screen.getByTestId('landing-page')).toBeInTheDocument();
  });
});
