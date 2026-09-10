import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { JourneysPagination } from './JourneysPagination';

describe('JourneysPagination', () => {
  it('keeps next enabled when more catalog pages are still available', async () => {
    const user = userEvent.setup();
    const onPageChange = jest.fn();

    render(
      <JourneysPagination
        currentPage={1}
        totalItems={4}
        pageSize={4}
        hasMore
        onPageChange={onPageChange}
        onPageSizeChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Page 2' })).toBeInTheDocument();
    expect(screen.getByText(/of 4\+ items/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('disables next on the last loaded page when the catalog is exhausted', () => {
    render(
      <JourneysPagination
        currentPage={1}
        totalItems={4}
        pageSize={4}
        onPageChange={jest.fn()}
        onPageSizeChange={jest.fn()}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Page 2' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  });
});
