import { act, render, screen, waitFor } from '@testing-library/react';
import Cookies from 'js-cookie';

import { useApp } from '@/contexts/context';
import { isAdminUser } from '@/lib/auth/admin-access';
import {
  redirectToProtectedRouteLogout,
  redirectToYuvaUnauthorizedError,
} from '@/lib/auth/route-guard';
import type { AppContextType } from '@/types/ui/user';

import { ProtectedRouteGate } from './ProtectedRouteGate';

jest.mock('@/contexts/context', () => ({
  useApp: jest.fn(),
}));
jest.mock('@/lib/auth/admin-access', () => ({
  isAdminUser: jest.fn(),
}));
jest.mock('@/lib/auth/route-guard', () => ({
  redirectToProtectedRouteLogout: jest.fn(),
  redirectToYuvaUnauthorizedError: jest.fn(),
}));

const mockedUseApp = useApp as jest.MockedFunction<typeof useApp>;
const mockedIsAdminUser = isAdminUser as jest.MockedFunction<typeof isAdminUser>;
const mockedRedirectLogout =
  redirectToProtectedRouteLogout as jest.MockedFunction<
    typeof redirectToProtectedRouteLogout
  >;
const mockedRedirectUnauthorized =
  redirectToYuvaUnauthorizedError as jest.MockedFunction<
    typeof redirectToYuvaUnauthorizedError
  >;

function appState(overrides: Partial<AppContextType> = {}): AppContextType {
  return {
    isLogin: true,
    isLoading: false,
    user: { name: 'Member', type: 2 },
    login: jest.fn(),
    logout: jest.fn(),
    ...overrides,
  };
}

describe('ProtectedRouteGate', () => {
  beforeEach(() => {
    Cookies.remove('token');
    mockedUseApp.mockReturnValue(appState());
    mockedIsAdminUser.mockReturnValue(true);
    jest.clearAllMocks();
  });

  afterEach(() => {
    Cookies.remove('token');
    jest.useRealTimers();
  });

  it('keeps protected content hidden and announces its loading status', () => {
    render(
      <ProtectedRouteGate statusMessage="Checking your access">
        <div>Private dashboard</div>
      </ProtectedRouteGate>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Checking your access');
    expect(screen.queryByText('Private dashboard')).not.toBeInTheDocument();
  });

  it('renders children only after a token and logged-in profile are available', () => {
    Cookies.set('token', 'member-token');

    render(
      <ProtectedRouteGate>
        <div>Private dashboard</div>
      </ProtectedRouteGate>,
    );

    expect(screen.getByText('Private dashboard')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('logs out a non-admin user when the route requires the admin allowlist', async () => {
    const logout = jest.fn();
    Cookies.set('token', 'member-token');
    mockedUseApp.mockReturnValue(appState({ logout }));
    mockedIsAdminUser.mockReturnValue(false);

    render(
      <ProtectedRouteGate requireAdmin>
        <div>Admin panel</div>
      </ProtectedRouteGate>,
    );

    await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Admin panel')).not.toBeInTheDocument();
  });

  it('redirects a non-admin user to the Yuva unauthorized page when configured', async () => {
    Cookies.set('token', 'member-token');
    mockedIsAdminUser.mockReturnValue(false);

    render(
      <ProtectedRouteGate
        requireAdmin
        adminDeniedAction="yuva-unauthorized"
      >
        <div>Admin panel</div>
      </ProtectedRouteGate>,
    );

    await waitFor(() =>
      expect(mockedRedirectUnauthorized).toHaveBeenCalledTimes(1),
    );
    expect(mockedUseApp.mock.results[0]?.value.logout).not.toHaveBeenCalled();
  });

  it('redirects when profile confirmation times out without a token', async () => {
    jest.useFakeTimers();
    mockedUseApp.mockReturnValue(appState({ isLoading: true }));

    render(
      <ProtectedRouteGate>
        <div>Private dashboard</div>
      </ProtectedRouteGate>,
    );

    await act(async () => {
      jest.advanceTimersByTime(8_000);
    });

    await waitFor(() => expect(mockedRedirectLogout).toHaveBeenCalled());
  });
});
