import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { RejectSubmissionPopup } from '@/components/moderation/RejectSubmissionPopup';
import { REJECTION_REASON_OPTIONS } from '@/data/rejection-reasons';

describe('RejectSubmissionPopup', () => {
  it('returns null when closed', () => {
    const { container } = render(
      <RejectSubmissionPopup open={false} onClose={jest.fn()} onSubmit={jest.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('requires a reason before submit', async () => {
    const user = userEvent.setup();
    const onSubmit = jest.fn();
    render(
      <RejectSubmissionPopup open onClose={jest.fn()} onSubmit={onSubmit} />,
    );

    await user.click(screen.getByRole('button', { name: /^Submit$/i }));
    expect(onSubmit).not.toHaveBeenCalled();

    await user.selectOptions(
      screen.getByLabelText(/Reason for Rejection/i),
      REJECTION_REASON_OPTIONS[0],
    );
    await user.click(screen.getByRole('button', { name: /^Submit$/i }));
    expect(onSubmit).toHaveBeenCalledWith({
      reason: REJECTION_REASON_OPTIONS[0],
      description: '',
    });
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();
    render(
      <RejectSubmissionPopup open onClose={onClose} onSubmit={jest.fn()} />,
    );
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });

  it('applies additive UX4G classes on Cancel and Submit', () => {
    render(
      <RejectSubmissionPopup open onClose={jest.fn()} onSubmit={jest.fn()} />,
    );

    const cancelBtn = screen.getByRole('button', { name: /^Cancel$/i });
    expect(cancelBtn.className).toMatch(/ux4g-btn/);
    expect(cancelBtn.className).toMatch(/ux4g-btn-secondary/);

    const submitBtn = screen.getByRole('button', { name: /^Submit$/i });
    expect(submitBtn.className).toMatch(/ux4g-btn/);
    expect(submitBtn.className).toMatch(/ux4g-btn-primary/);
  });

  it('disables Submit while submitting', async () => {
    const user = userEvent.setup();
    let resolveSubmit: (() => void) | undefined;
    const onSubmit = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSubmit = resolve;
        }),
    );

    render(
      <RejectSubmissionPopup open onClose={jest.fn()} onSubmit={onSubmit} />,
    );

    await user.selectOptions(
      screen.getByLabelText(/Reason for Rejection/i),
      REJECTION_REASON_OPTIONS[0],
    );
    await user.click(screen.getByRole('button', { name: /^Submit$/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: /Submitting/i }),
    ).toBeDisabled();

    resolveSubmit?.();
  });
});
