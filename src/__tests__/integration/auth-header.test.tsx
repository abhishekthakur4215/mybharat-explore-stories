import { render, screen, waitFor } from '@testing-library/react';

import Header from '@/components/ui/Header';
import { AppProvider } from '@/contexts/context';
import { clearAuthToken, setAuthToken } from '@/test-utils/cookies';

jest.mock('@/services/user.service', () => ({
  getYouthProfile: jest.fn(),
}));

import { getYouthProfile } from '@/services/user.service';

describe('auth + header integration', () => {
  beforeEach(() => {
    clearAuthToken();
    jest.clearAllMocks();
  });

  it('shows guest CTAs without token', async () => {
    render(
      <AppProvider>
        <Header />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Sign In').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('Register Now').length).toBeGreaterThan(0);
  });

  it('shows welcome label when logged in', async () => {
    setAuthToken('abc');
    (getYouthProfile as jest.Mock).mockResolvedValue({
      first_name: 'Pooja',
      last_name: 'Sharma',
      user_type: 2,
      id: 1,
    });

    render(
      <AppProvider>
        <Header />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText(/Welcome/i).length).toBeGreaterThan(0);
    });
  });
});

