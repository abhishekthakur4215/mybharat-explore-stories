import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import Footer from '@/components/ui/Footer';
import { AppProvider } from '@/contexts/context';

jest.mock('@/services/user.service', () => ({
  getYouthProfile: jest.fn(),
}));

const mockLoadIdeaSubmissionWidget = jest.fn(() => Promise.resolve());
const mockOpenIdeaSubmissionPopup = jest.fn();

jest.mock('@/utils/ideaSubmission', () => ({
  loadIdeaSubmissionWidget: () => mockLoadIdeaSubmissionWidget(),
  openIdeaSubmissionPopup: () => mockOpenIdeaSubmissionPopup(),
}));

describe('Footer', () => {
  beforeEach(() => {
    mockLoadIdeaSubmissionWidget.mockClear();
    mockOpenIdeaSubmissionPopup.mockClear();
  });

  it('renders important links including Submit Your Idea and Feedback', () => {
    render(
      <AppProvider>
        <Footer />
      </AppProvider>,
    );

    expect(screen.getByText('Mega Events')).toBeInTheDocument();
    expect(screen.getByText(/Volunteer for Bharat/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Submit Your Idea' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Feedback')).toBeInTheDocument();
  });

  it('loads and opens the idea submission popup', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider>
        <Footer />
      </AppProvider>,
    );

    await user.click(
      screen.getByRole('button', { name: 'Submit Your Idea' }),
    );
    await waitFor(() => {
      expect(mockLoadIdeaSubmissionWidget).toHaveBeenCalled();
      expect(mockOpenIdeaSubmissionPopup).toHaveBeenCalled();
    });
  });
});
