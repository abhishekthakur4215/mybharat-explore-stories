import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { useApp } from '@/contexts/context';
import type { User } from '@/types/ui/user';

import { UserDropdown } from './UserDropdown';

jest.mock('@/contexts/context', () => ({
  useApp: jest.fn(),
}));

const mockedUseApp = useApp as jest.MockedFunction<typeof useApp>;

describe('UserDropdown', () => {
  beforeEach(() => {
    mockedUseApp.mockReturnValue({
      user: null,
      isLogin: false,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('uses the menu name as a fallback and exposes its expanded state', async () => {
    const user = userEvent.setup();

    render(
      <UserDropdown
        item={{
          name: 'Account menu',
          item: [{ name: 'Settings', href: '/settings' }],
        }}
      />,
    );

    const trigger = screen.getByRole('button', { name: /welcome account menu/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('A')).toBeInTheDocument();

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Settings' })).toHaveAttribute(
      'href',
      '/settings',
    );
  });

  it('prefers the screen name and falls back to an initial after an image error', () => {
    const user: User = {
      name: 'Full Name',
      screen_name: 'Screen Name',
      profile_pic: 'https://images.test/profile.png',
      type: 2,
    };
    mockedUseApp.mockReturnValue({
      user,
      isLogin: true,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
    });

    render(<UserDropdown item={{ name: 'Account' }} />);

    const image = screen.getByRole('img', { name: 'Screen Name' });
    fireEvent.error(image);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('S')).toBeInTheDocument();
  });

  it('closes on an outside click and invokes button menu actions', async () => {
    const user = userEvent.setup();
    const onLogout = jest.fn();
    render(
      <UserDropdown
        item={{
          name: 'Account',
          item: [{ name: 'Logout', onClick: onLogout }],
        }}
      />,
    );

    const trigger = screen.getByRole('button', { name: /welcome account/i });
    await user.click(trigger);
    await user.click(screen.getByRole('menuitem', { name: 'Logout' }));

    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger);
    await user.click(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('invokes onClick on href menu items and closes the menu', async () => {
    const user = userEvent.setup();
    const onLinkClick = jest.fn();
    render(
      <UserDropdown
        item={{
          name: 'Account',
          item: [{ name: 'MY Bharat Profile', href: '/profile', onClick: onLinkClick }],
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: /welcome account/i }));
    await user.click(screen.getByRole('menuitem', { name: 'MY Bharat Profile' }));
    expect(onLinkClick).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
