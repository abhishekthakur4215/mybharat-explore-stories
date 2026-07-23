import { render, screen } from '@testing-library/react';

import Footer from '@/components/ui/Footer';
import { AppProvider } from '@/contexts/context';

jest.mock('@/services/user.service', () => ({
  getYouthProfile: jest.fn(),
}));

describe('Footer', () => {
  it('renders important links including Feedback', () => {
    render(
      <AppProvider>
        <Footer />
      </AppProvider>,
    );

    expect(screen.getByText('Mega Events')).toBeInTheDocument();
    expect(screen.getByText(/Volunteer for Bharat/i)).toBeInTheDocument();
    expect(screen.getByText('Feedback')).toBeInTheDocument();
  });
});
