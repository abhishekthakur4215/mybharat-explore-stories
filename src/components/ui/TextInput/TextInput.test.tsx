import { fireEvent, render, screen } from '@testing-library/react';

import TextInput from './TextInput';

describe('TextInput', () => {
  it('renders the controlled value and counter and sends sanitized edits to the parent', () => {
    const onChange = jest.fn();
    render(
      <TextInput
        label="Story title"
        value="Draft"
        onChange={onChange}
        placeholder="Enter a title"
        required
        maxLength={20}
        showCounter
      />,
    );

    expect(screen.getByPlaceholderText('Enter a title')).toHaveValue('Draft');
    expect(screen.getByText('*')).toBeInTheDocument();
    expect(screen.getByText('5/20')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Enter a title'), {
      target: { value: '<script>alert(1)</script>Safe title' },
    });

    expect(onChange).toHaveBeenCalledWith(
      'scriptalert(1)/scriptSafe title',
    );
  });

  it('exposes an invalid state and supports a maximum-only counter', () => {
    render(
      <TextInput
        label="Description"
        value=""
        onChange={jest.fn()}
        error="Description is required"
        maxLength={120}
        showCounter
        counterType="MAX_ONLY"
      />,
    );

    expect(screen.getByText('Description is required')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('120')).toBeInTheDocument();
  });
});
