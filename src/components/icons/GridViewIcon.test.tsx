import { render } from '@testing-library/react';

import { GridViewIcon } from './GridViewIcon';

describe('GridViewIcon', () => {
  it('renders with default and custom props', () => {
    const { container, rerender } = render(<GridViewIcon />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('width', '12');
    expect(svg).toHaveAttribute('height', '12');

    rerender(
      <GridViewIcon className="custom-grid" width={20} height={24} fill="#111" />,
    );
    expect(svg).toHaveClass('custom-grid');
    expect(svg).toHaveAttribute('width', '20');
    expect(svg).toHaveAttribute('height', '24');
    expect(container.querySelector('path')).toHaveAttribute('fill', '#111');
  });
});
