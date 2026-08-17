import { render, screen, act, fireEvent } from '@testing-library/react';
import { Toast } from './Toast';

describe('Toast Component', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('renders green success toast message correctly with progress bar', () => {
    const handleClose = jest.fn();
    const { container } = render(
      <Toast
        message="Draft saved successfully."
        type="success"
        onClose={handleClose}
      />
    );

    expect(screen.getByText('Draft saved successfully.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(document.body.querySelector('.progressBarTrack')).toBeInTheDocument();
    expect(document.body.querySelector('.progressBar')).toBeInTheDocument();
  });

  it('calls onClose when close button is clicked', () => {
    const handleClose = jest.fn();
    render(
      <Toast
        message="Draft saved successfully."
        type="success"
        onClose={handleClose}
      />
    );

    const closeButton = screen.getByRole('button', { name: /close notification/i });
    fireEvent.click(closeButton);

    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('auto hides after default decreased duration (3000ms)', () => {
    const handleClose = jest.fn();
    render(
      <Toast
        message="Draft saved successfully."
        type="success"
        onClose={handleClose}
      />
    );

    expect(handleClose).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(3000);
    });

    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('auto hides after custom duration prop (e.g. 2000ms)', () => {
    const handleClose = jest.fn();
    render(
      <Toast
        message="Custom duration test"
        type="success"
        duration={2000}
        onClose={handleClose}
      />
    );

    expect(handleClose).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});
