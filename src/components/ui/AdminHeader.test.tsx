import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import AdminHeader from '@/components/ui/AdminHeader';
import { useApp } from '@/contexts/context';

jest.mock('@/contexts/context', () => ({
  useApp: jest.fn(),
}));

jest.mock('@/constants/constants', () => ({
  ...jest.requireActual('@/constants/constants'),
  baseUrl: 'https://platform.test',
}));

const mockUseApp = useApp as jest.Mock;

function mockApp(overrides: Record<string, unknown> = {}) {
  const logout = jest.fn();
  mockUseApp.mockReturnValue({
    user: { name: 'Asha Kumari', screen_name: 'Asha', profile_pic: null, type: 1 },
    isLoading: false,
    isLogin: true,
    login: jest.fn(),
    logout,
    ...overrides,
  });
  return { logout };
}

describe('AdminHeader', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the MY Bharat logo linking home and the user name', () => {
    mockApp();
    render(<AdminHeader />);

    const logo = screen.getByRole('img', { name: 'MY Bharat' });
    expect(logo.getAttribute('src')).toContain(
      '/mybharat/assets/img/yuva_landing/mybharatlogo_opt_2x.png',
    );
    expect(screen.getByRole('link', { name: 'MY Bharat home' })).toHaveAttribute(
      'href',
      'https://platform.test',
    );
    expect(screen.getByText('Asha')).toBeInTheDocument();
    // No profile picture: initial avatar.
    expect(screen.getByText('A')).toBeInTheDocument();
  });

  it('falls back to name when screen_name is missing', () => {
    mockApp({ user: { name: 'Ravi Shankar', type: 1 } });
    render(<AdminHeader />);
    expect(screen.getByText('Ravi Shankar')).toBeInTheDocument();
  });

  it('shows the profile picture when the user has one', () => {
    mockApp({
      user: { name: 'Asha', screen_name: 'Asha', profile_pic: 'https://cdn.test/users/a.png', type: 1 },
    });
    render(<AdminHeader />);
    expect(screen.getByRole('img', { name: 'Asha' })).toHaveAttribute(
      'src',
      expect.stringContaining('/users/a.png'),
    );
  });

  it('shows a loading placeholder while the profile loads', () => {
    mockApp({ user: null, isLoading: true });
    render(<AdminHeader />);
    expect(screen.getByTestId('admin-header-loading')).toBeInTheDocument();
  });

  it('opens the dropdown, closes it on an outside click, and links to the platform', async () => {
    mockApp();
    const user = userEvent.setup();
    render(<AdminHeader />);

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Open user menu/i }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'My Account' })).toHaveAttribute(
      'href',
      'https://platform.test/users/editpartnerprofile',
    );
    expect(screen.getByRole('menuitem', { name: 'View Profile' })).toHaveAttribute(
      'href',
      'https://platform.test/reports/partner_profile',
    );

    await user.click(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    // The toggle button also closes it.
    await user.click(screen.getByRole('button', { name: /Open user menu/i }));
    await user.click(screen.getByRole('button', { name: /Open user menu/i }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('Logout calls logout and closes the dropdown', async () => {
    const { logout } = mockApp();
    const user = userEvent.setup();
    render(<AdminHeader />);

    await user.click(screen.getByRole('button', { name: /Open user menu/i }));
    await user.click(screen.getByRole('menuitem', { name: 'My Account' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Open user menu/i }));
    await user.click(screen.getByRole('menuitem', { name: 'Logout' }));

    expect(logout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
