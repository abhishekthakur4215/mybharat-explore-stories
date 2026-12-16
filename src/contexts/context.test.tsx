import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Cookies from 'js-cookie';

const mockGetYouthProfile = jest.fn();
let mockPathname = '/my-stories';

jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

jest.mock('@/services/user.service', () => ({
  getYouthProfile: () => mockGetYouthProfile(),
}));

jest.mock('@/utils/mapYouthProfileToUser', () => ({
  mapYouthProfileToUser: (p: { name?: string }) => ({
    name: p.name ?? 'Mapped',
    type: 2,
  }),
}));

import { AppProvider, useApp } from './context';

function Probe() {
  const { isLogin, isLoading, user, login, logout } = useApp();
  return (
    <div>
      <span data-testid="login">{String(isLogin)}</span>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="user">{user ? user.name : 'none'}</span>
      <button type="button" onClick={() => void login()}>
        login-default
      </button>
      <button
        type="button"
        onClick={() => void login({ youthProfile: { name: 'Injected' } })}
      >
        login-injected
      </button>
      <button type="button" onClick={() => logout()}>
        logout
      </button>
    </div>
  );
}

describe('AppContext', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeAll(() => {
    consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    Cookies.remove('token');
    Cookies.remove('user');
    mockPathname = '/my-stories';
  });

  afterAll(() => {
    consoleErrorSpy.mockRestore();
  });

  it('throws when useApp is used outside AppProvider', () => {
    expect(() => render(<Probe />)).toThrow(
      'useApp must be used inside AppProvider',
    );
  });

  it('handles guest state when no token cookie exists', async () => {
    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );

    expect(screen.getByTestId('login')).toHaveTextContent('false');
    expect(screen.getByTestId('user')).toHaveTextContent('none');

    fireEvent.click(screen.getByText('login-default'));
    await waitFor(() => {
      expect(mockGetYouthProfile).not.toHaveBeenCalled();
    });
  });

  it('bootstraps session when token exists and supports injected profile + logout', async () => {
    Cookies.set('token', 'tok-1');
    mockGetYouthProfile.mockResolvedValueOnce({ name: 'Abhishek' });

    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('login')).toHaveTextContent('true');
      expect(screen.getByTestId('user')).toHaveTextContent('Abhishek');
    });

    fireEvent.click(screen.getByText('login-injected'));
    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('Injected');
    });

    fireEvent.click(screen.getByText('logout'));
    expect(screen.getByTestId('login')).toHaveTextContent('false');
    expect(screen.getByTestId('user')).toHaveTextContent('none');
  });

  it('handles null profile and 401 errors on public vs protected routes', async () => {
    Cookies.set('token', 'tok-2');
    mockGetYouthProfile.mockResolvedValueOnce(null);

    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('login')).toHaveTextContent('false');
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    mockGetYouthProfile.mockRejectedValueOnce({ response: { status: 401 } });
    await act(async () => {
      fireEvent.click(screen.getByText('login-default'));
    });

    mockPathname = '/';
    mockGetYouthProfile.mockRejectedValueOnce({ response: { status: 401 } });
    await act(async () => {
      fireEvent.click(screen.getByText('login-default'));
    });

    mockPathname = '/blog/post-1';
    mockGetYouthProfile.mockRejectedValueOnce({ response: { status: 401 } });
    await act(async () => {
      fireEvent.click(screen.getByText('login-default'));
    });

    mockGetYouthProfile.mockRejectedValueOnce({ response: { status: 500 } });
    await act(async () => {
      fireEvent.click(screen.getByText('login-default'));
    });
  });
});
