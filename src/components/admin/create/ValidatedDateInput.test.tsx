import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ValidatedDateInput } from '@/components/admin/create/ValidatedDateInput';

describe('ValidatedDateInput', () => {
  it('opens custom calendar when the field is activated', async () => {
    const user = userEvent.setup();
    render(
      <ValidatedDateInput
        id="publish"
        value=""
        onChange={jest.fn()}
        futureOnly={false}
      />,
    );

    await user.click(
      screen.getByRole('button', { name: /Publish date/i }),
    );
    expect(screen.getByRole('dialog', { name: /Choose date/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Today' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear' })).toBeInTheDocument();
  });

  it('does not allow typing into the date field', async () => {
    const user = userEvent.setup();
    render(
      <ValidatedDateInput
        id="publish"
        value=""
        onChange={jest.fn()}
        futureOnly={false}
      />,
    );

    const input = screen.getByPlaceholderText('dd/mm/yyyy');
    expect(input).toHaveAttribute('readonly');
    await user.click(input);
    await user.keyboard('15082026');
    expect(input).toHaveValue('');
  });

  it('selects today and commits ISO value', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    render(
      <ValidatedDateInput
        id="publish"
        value=""
        onChange={onChange}
        futureOnly={false}
      />,
    );

    await user.click(
      screen.getByRole('button', { name: /Publish date/i }),
    );
    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(onChange).toHaveBeenCalledWith(iso);
  });

  it('clears the selected date', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();

    render(
      <ValidatedDateInput
        id="publish"
        value="2026-08-04"
        onChange={onChange}
        futureOnly={false}
      />,
    );

    await user.click(
      screen.getByRole('button', { name: /Publish date/i }),
    );
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('disables past days when futureOnly is true', async () => {
    const user = userEvent.setup();
    render(
      <ValidatedDateInput id="publish" value="" onChange={jest.fn()} />,
    );

    await user.click(
      screen.getByRole('button', { name: /Publish date/i }),
    );

    const today = new Date();
    if (today.getDate() > 1) {
      const pastIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
      expect(screen.getByRole('button', { name: pastIso })).toBeDisabled();
    }
  });
});
