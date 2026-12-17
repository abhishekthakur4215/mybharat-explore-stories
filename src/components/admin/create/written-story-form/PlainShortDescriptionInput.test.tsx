import { fireEvent, render, screen } from '@testing-library/react';

import { PlainShortDescriptionInput } from './PlainShortDescriptionInput';

describe('PlainShortDescriptionInput', () => {
  it('renders the single-line control with accessible state and a trailing-space-aware counter', () => {
    const { container } = render(
      <PlainShortDescriptionInput
        id="title"
        value="Story  "
        onChange={jest.fn()}
        ariaLabel="Short title"
        required
        invalid
        maxLength={10}
        singleLine
      />,
    );

    const input = screen.getByRole('textbox', { name: 'Short title' });
    expect(input).toHaveAttribute('id', 'title');
    expect(input).toBeRequired();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(container).toHaveTextContent('6/10');
  });

  it('sanitizes ordinary changes and rejects pasted markup', () => {
    const onChange = jest.fn();
    render(
      <PlainShortDescriptionInput
        value=""
        onChange={onChange}
        ariaLabel="Description"
        maxLength={8}
      />,
    );
    const input = screen.getByRole('textbox', { name: 'Description' });

    fireEvent.change(input, { target: { value: 'A   story' } });
    expect(onChange).toHaveBeenLastCalledWith('A   stor');

    onChange.mockClear();
    fireEvent.paste(input, {
      clipboardData: {
        getData: () => '<img src=x onerror=alert(1)>',
      },
    });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('renders the multiline control with configured rows and optional counter', () => {
    render(
      <PlainShortDescriptionInput
        value="A story"
        onChange={jest.fn()}
        placeholder="Write a summary"
        ariaLabel="Short summary"
        rows={6}
        showCounter={false}
      />,
    );

    expect(screen.getByRole('textbox', { name: 'Short summary' })).toHaveAttribute(
      'rows',
      '6',
    );
    expect(screen.queryByText(/\/\d+/)).toBeNull();
  });
});
