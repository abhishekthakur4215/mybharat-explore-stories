import { fireEvent, render, screen } from '@testing-library/react';

import UserFeedbackModal from './UserFeedbackModal';

describe('UserFeedbackModal', () => {
  it('returns null when closed', () => {
    const { container } = render(
      <UserFeedbackModal open={false} onClose={jest.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('validates feedback, blocks honeypot submissions, and submits for logged-in users', () => {
    const onClose = jest.fn();
    const onSubmit = jest.fn();
    const { container } = render(
      <UserFeedbackModal open onClose={onClose} onSubmit={onSubmit} />,
    );

    // Honeypot filled -> ignored
    const honeypot = container.querySelector(
      'input[name="website"]',
    ) as HTMLInputElement;
    fireEvent.change(honeypot, { target: { value: 'bot-url' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(onSubmit).not.toHaveBeenCalled();

    // Clear honeypot, submit empty -> feedback error
    fireEvent.change(honeypot, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(screen.getByText('Feedback is required')).toBeInTheDocument();

    // Select rating 8 and fill >=200 chars for counterOk branch
    fireEvent.click(screen.getByRole('button', { name: '8' }));
    const textarea = screen.getByPlaceholderText(
      'Write here (max 250 characters)',
    );
    const longText = 'A'.repeat(210);
    fireEvent.change(textarea, { target: { value: longText } });
    expect(screen.getByText('210/250')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(onSubmit).toHaveBeenCalledWith({
      rating: 8,
      feedback: longText,
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('validates guest fields (required, invalid mobile/email) and submits guest payload', () => {
    const onClose = jest.fn();
    const onSubmit = jest.fn();
    render(
      <UserFeedbackModal open isGuest onClose={onClose} onSubmit={onSubmit} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(screen.getByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Mobile is required')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Name*'), {
      target: { value: 'Abhishek' },
    });
    fireEvent.change(screen.getByPlaceholderText('Mobile*'), {
      target: { value: '123' },
    });
    fireEvent.change(screen.getByPlaceholderText('Email*'), {
      target: { value: 'not-an-email' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Write here (max 250 characters)'),
      { target: { value: 'Great experience!' } },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(
      screen.getByText('Enter valid 10 digit mobile number'),
    ).toBeInTheDocument();
    expect(screen.getByText('Enter valid email')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Mobile*'), {
      target: { value: '9876543210' },
    });
    fireEvent.change(screen.getByPlaceholderText('Email*'), {
      target: { value: 'user@example.com' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(onSubmit).toHaveBeenCalledWith({
      rating: 10,
      feedback: 'Great experience!',
      name: 'Abhishek',
      mobile: '9876543210',
      email: 'user@example.com',
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
