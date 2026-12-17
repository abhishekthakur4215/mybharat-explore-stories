import { render, screen } from '@testing-library/react';

jest.mock('ux4g-web-components/design-system', () => ({}));

import { Ux4gProvider } from './Ux4gProvider';

describe('Ux4gProvider', () => {
  it('renders children directly', () => {
    render(
      <Ux4gProvider>
        <span>UX4G Child</span>
      </Ux4gProvider>,
    );

    expect(screen.getByText('UX4G Child')).toBeInTheDocument();
  });
});
