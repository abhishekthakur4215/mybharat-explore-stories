import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import Header from '@/components/ui/Header';
import { AppProvider } from '@/contexts/context';
import { clearAuthToken } from '@/test-utils/cookies';

jest.mock('@/services/user.service', () => ({
  getYouthProfile: jest.fn(),
}));

const mockLoadIdeaSubmissionWidget = jest.fn(() => Promise.resolve());
const mockOpenIdeaSubmissionPopup = jest.fn();

jest.mock('@/utils/ideaSubmission', () => ({
  loadIdeaSubmissionWidget: () => mockLoadIdeaSubmissionWidget(),
  openIdeaSubmissionPopup: () => mockOpenIdeaSubmissionPopup(),
}));

describe('Header', () => {
  beforeEach(() => {
    clearAuthToken();
    mockLoadIdeaSubmissionWidget.mockClear();
    mockOpenIdeaSubmissionPopup.mockClear();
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

  it('renders blog-aligned nav sections including Submit Your Idea', () => {
    render(
      <AppProvider>
        <Header />
      </AppProvider>,
    );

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
    expect(
      screen.getByText('Submit Your Idea', { hidden: true }),
    ).toBeInTheDocument();
  });

  it('loads and opens idea submission from mobile menu', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider>
        <Header />
      </AppProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await user.click(screen.getByRole('button', { name: 'Submit Your Idea' }));

    await waitFor(() => {
      expect(mockLoadIdeaSubmissionWidget).toHaveBeenCalled();
      expect(mockOpenIdeaSubmissionPopup).toHaveBeenCalled();
    });
  });
});
