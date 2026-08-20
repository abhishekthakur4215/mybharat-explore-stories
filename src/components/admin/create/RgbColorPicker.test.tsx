/** @jest-environment jsdom */

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { RgbColorPicker } from './RgbColorPicker';

describe('RgbColorPicker', () => {
  it('renders RGB channel inputs and commits R changes', () => {
    const onChange = jest.fn();
    const onCommit = jest.fn();

    render(
      <RgbColorPicker
        color="#1f1f1f"
        onChange={onChange}
        onCommit={onCommit}
      />,
    );

    expect(screen.getByRole('group', { name: 'RGB color picker' })).toBeInTheDocument();
    const rInput = screen.getByLabelText('R');
    expect(rInput).toHaveValue(31);

    fireEvent.change(rInput, { target: { value: '200' } });
    fireEvent.blur(rInput);

    expect(onCommit).toHaveBeenCalledWith('#c81f1f');
  });

  it('toggles to HEX format', async () => {
    const user = userEvent.setup();
    render(
      <RgbColorPicker color="#212121" onChange={jest.fn()} onCommit={jest.fn()} />,
    );

    await user.click(screen.getByRole('button', { name: 'Switch to HEX' }));
    expect(screen.getByLabelText('HEX color')).toBeInTheDocument();
  });
});
