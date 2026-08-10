import { render, screen, waitFor } from '@testing-library/react';

import { AppProvider, useApp } from '@/contexts/context';
import { clearAuthToken, setAuthToken } from '@/test-utils/cookies';

jest.mock('@/services/user.service', () => ({
  getYouthProfile: jest.fn(),
}));

import { getYouthProfile } from '@/services/user.service';

function Probe() {
  const { isLogin, user, isLoading } = useApp();
  if (isLoading) return <div>loading</div>;
  return (
    <div>
      <span data-testid="login">{isLogin ? 'yes' : 'no'}</span>
      <span data-testid="name">{user?.name ?? ''}</span>
      <span data-testid="mbp">{user?.my_bharat_id ?? ''}</span>
    </div>
  );
}

describe('AppProvider', () => {
  beforeEach(() => {
    clearAuthToken();
    jest.clearAllMocks();
  });

  it('stays logged out without token', async () => {
    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('login')).toHaveTextContent('no');
    });
  });

  it('loads profile when token exists', async () => {
    setAuthToken('tok');
    (getYouthProfile as jest.Mock).mockResolvedValue({
      first_name: 'Riya',
      last_name: 'K',
      user_type: 2,
      id: 9,
      my_bharat_id: 'MBP67220076',
    });

    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('login')).toHaveTextContent('yes');
    });
    expect(screen.getByTestId('name')).toHaveTextContent('Riya');
    expect(screen.getByTestId('mbp')).toHaveTextContent('MBP67220076');
  });

  it('handles profile 401 on public route without crashing', async () => {
    setAuthToken('bad');
    (getYouthProfile as jest.Mock).mockRejectedValue({
      response: { status: 401 },
    });

    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.queryByText('loading')).not.toBeInTheDocument();
    });
    expect(screen.getByTestId('login')).toHaveTextContent('no');
  });
});
