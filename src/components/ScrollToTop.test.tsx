import { render } from '@testing-library/react';

import { ScrollToTop } from './ScrollToTop';

describe('ScrollToTop', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('scrolls to the top when mounted', () => {
    const scrollTo = jest
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);

    render(<ScrollToTop />);

    expect(scrollTo).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'auto',
    });
  });
});
