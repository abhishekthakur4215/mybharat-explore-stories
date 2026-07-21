import { render, screen, waitFor } from '@testing-library/react';

import Header from '@/components/ui/Header';
import { AppProvider } from '@/contexts/context';
import { clearAuthToken } from '@/test-utils/cookies';

jest.mock('@/services/user.service', () => ({
  getYouthProfile: jest.fn(),
}));

describe('Header', () => {
  beforeEach(() => {
    clearAuthToken();
  });

  it('renders fixed header shell and guest CTAs', async () => {
    const { container } = render(
      <AppProvider>
        <Header />
      </AppProvider>,
    );

    expect(container.querySelector('.site-header-font')).toBeTruthy();
    expect(container.querySelector('.site-header-spacer')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getAllByText('Sign In').length).toBeGreaterThan(0);
    });
  });
});
