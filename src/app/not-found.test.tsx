import { render, screen } from '@testing-library/react';

import SuccessStoriesNotFound from './not-found';

describe('SuccessStoriesNotFound', () => {
  it('explains the missing story and provides a return link', () => {
    render(<SuccessStoriesNotFound />);

    expect(
      screen.getByRole('heading', { name: 'Story not found' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'The success story you are looking for does not exist or may have been moved.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Back to Success Stories' }),
    ).toHaveAttribute('href', '/');
  });
});
