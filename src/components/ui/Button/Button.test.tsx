import { fireEvent, render, screen } from '@testing-library/react';

import Button from './index';

describe('Button', () => {
  it('renders variants, sizes, disabled, and loading spinner', () => {
    const onClick = jest.fn();
    const { rerender, container } = render(
      <Button onClick={onClick}>Submit</Button>,
    );

    const btn = screen.getByRole('button', { name: 'Submit' });
    expect(btn).toHaveClass('ux4g-btn-primary', 'ux4g-btn-md');
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button variant="danger" size="sm" disabled className="extra">
        Delete
      </Button>,
    );
    expect(btn).toBeDisabled();
    expect(btn).toHaveClass('ux4g-btn-danger', 'ux4g-btn-sm', 'extra');

    rerender(
      <Button variant="outlined" size="lg" loading>
        Saving
      </Button>,
    );
    expect(btn).toBeDisabled();
    expect(container.querySelector('span[aria-hidden]')).toBeInTheDocument();
  });
});
