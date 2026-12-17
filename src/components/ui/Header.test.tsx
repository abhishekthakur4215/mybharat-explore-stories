import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import Header from '@/components/ui/Header';
import { AppProvider } from '@/contexts/context';
import { getYouthProfile } from '@/services/user.service';
import { clearAuthToken, setAuthToken } from '@/test-utils/cookies';

jest.mock('@/services/user.service', () => ({
  getYouthProfile: jest.fn(),
}));

const mockLoadIdeaSubmissionWidget = jest.fn(() => Promise.resolve());
const mockOpenIdeaSubmissionPopup = jest.fn();

jest.mock('@/utils/ideaSubmission', () => ({
  loadIdeaSubmissionWidget: () => mockLoadIdeaSubmissionWidget(),
  openIdeaSubmissionPopup: () => mockOpenIdeaSubmissionPopup(),
}));

const mockOpenPortalLoginWithReturn = jest.fn();

jest.mock('@/utils/rememberLoginReturnUrl', () => ({
  portalLoginPageUrl: () => 'https://yuva.test/#login',
  openPortalLoginWithReturn: (...args: unknown[]) =>
    mockOpenPortalLoginWithReturn(...args),
}));

describe('Header', () => {
  beforeEach(() => {
    clearAuthToken();
    mockLoadIdeaSubmissionWidget.mockClear();
    mockOpenIdeaSubmissionPopup.mockClear();
    mockOpenPortalLoginWithReturn.mockClear();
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

  it('renders newsletter-aligned nav sections', () => {
    render(
      <AppProvider>
        <Header />
      </AppProvider>,
    );

    expect(screen.getAllByText('Nasha Mukt Yuva').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Youth').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', { name: 'Quiz & Challenges' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Events & Program' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Resources' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('VBYLD-2027').length).toBeGreaterThan(0);
  });

  it('Sign In invokes portal login with return URL', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider>
        <Header />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Sign In').length).toBeGreaterThan(0);
    });

    const signInLinks = screen.getAllByRole('link', { name: 'Sign In' });
    await user.click(signInLinks[0]!);
    expect(mockOpenPortalLoginWithReturn).toHaveBeenCalled();
  });

  it('loads and opens idea submission from mobile menu', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider>
        <Header />
      </AppProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const drawer = document.querySelector(
      '.mobile-menu-drawer.is-open',
    ) as HTMLElement;
    expect(drawer).toBeTruthy();
    await user.click(
      within(drawer).getByRole('button', { name: 'Events & Program' }),
    );
    await user.click(
      within(drawer).getByRole('button', { name: 'Submit Your Idea' }),
    );

    await waitFor(() => {
      expect(mockLoadIdeaSubmissionWidget).toHaveBeenCalled();
      expect(mockOpenIdeaSubmissionPopup).toHaveBeenCalled();
    });
  });

  it('closes drawer on guest Sign In click in mobile menu', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider>
        <Header />
      </AppProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const drawer = document.querySelector(
      '.mobile-menu-drawer.is-open',
    ) as HTMLElement;
    await user.click(within(drawer).getByRole('link', { name: 'Sign In' }));
    expect(mockOpenPortalLoginWithReturn).toHaveBeenCalled();
    expect(
      document.querySelector('.mobile-menu-drawer.is-open'),
    ).toBeNull();
  });

  it('renders mobile user menu and handles logout for both type=6 youth and extended users', async () => {
    const user = userEvent.setup();
    setAuthToken('auth-tok');
    (getYouthProfile as jest.Mock).mockResolvedValueOnce({
      id: 11,
      first_name: 'Riya',
      last_name: 'Sharma',
      type: 6,
    });

    const rYouth = render(
      <AppProvider>
        <Header />
      </AppProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const youthDrawer = document.querySelector(
      '.mobile-menu-drawer.is-open',
    ) as HTMLElement;
    expect(
      await within(youthDrawer).findByRole('link', {
        name: 'MY Bharat Profile',
      }),
    ).toBeInTheDocument();
    await user.click(
      within(youthDrawer).getByRole('button', { name: 'Logout' }),
    );
    rYouth.unmount();

    setAuthToken('partner-tok');
    (getYouthProfile as jest.Mock).mockResolvedValueOnce({
      id: 12,
      first_name: 'Arjun',
      last_name: 'Verma',
      type: 2,
    });
    render(
      <AppProvider>
        <Header />
      </AppProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const partnerDrawer = document.querySelector(
      '.mobile-menu-drawer.is-open',
    ) as HTMLElement;
    await user.click(
      await within(partnerDrawer).findByRole('button', { name: 'Log Out' }),
    );
    fireEvent.keyDown(window, { key: 'Escape' });
  });

  it('expands nested mobile accordions and closes menu on leaf click', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider>
        <Header />
      </AppProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const drawer = document.querySelector(
      '.mobile-menu-drawer.is-open',
    ) as HTMLElement;
    await user.click(within(drawer).getByRole('button', { name: 'Resources' }));
    await user.click(within(drawer).getByRole('button', { name: 'Voices' }));
    await user.click(within(drawer).getByRole('link', { name: 'Blogs' }));
    expect(
      document.querySelector('.mobile-menu-drawer.is-open'),
    ).toBeNull();
  });
});
