import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ReturnNavLink } from '@/components/navigation/ReturnNavLink';
import {
  markReturnParent,
  resetReturnNavForTests,
} from '@/lib/navigation/return-nav';

const mockBack = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: mockBack,
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
}));

describe('ReturnNavLink', () => {
  beforeEach(() => {
    sessionStorage.clear();
    resetReturnNavForTests();
    mockBack.mockClear();
  });

  it('uses router.back when a return marker exists', async () => {
    markReturnParent('/my-stories?type=article');
    const user = userEvent.setup();

    render(
      <ReturnNavLink href="/my-stories?type=article" className="test-link">
        My Stories
      </ReturnNavLink>,
    );

    await user.click(screen.getByRole('link', { name: 'My Stories' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('renders a replace link when no return marker exists', () => {
    render(
      <ReturnNavLink href="/my-stories?type=article">My Stories</ReturnNavLink>,
    );

    const link = screen.getByRole('link', { name: 'My Stories' });
    expect(link).toHaveAttribute('href', '/my-stories?type=article');
    expect(mockBack).not.toHaveBeenCalled();
  });
});
