import { render, screen } from '@testing-library/react';
import { useSearchParams } from 'next/navigation';

import { DetailBreadcrumb } from '@/components/detail/shared/DetailBreadcrumb';
import type { DetailPageContent } from '@/types/detail';

jest.mock('next/navigation', () => ({
  useSearchParams: jest.fn(() => new URLSearchParams()),
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
}));

const mockUseSearchParams = useSearchParams as jest.Mock;

const sampleContent = {
  title: 'Sample Story Title',
} as DetailPageContent;

describe('DetailBreadcrumb', () => {
  beforeEach(() => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams());
  });

  it('links My Stories back with type=article when returning from management', () => {
    mockUseSearchParams.mockReturnValue(
      new URLSearchParams('from=management&type=article'),
    );

    render(<DetailBreadcrumb content={sampleContent} />);

    expect(screen.getByRole('link', { name: 'My Stories' })).toHaveAttribute(
      'href',
      '/my-stories?type=article',
    );
  });

  it('links My Stories without type when type param is missing', () => {
    mockUseSearchParams.mockReturnValue(
      new URLSearchParams('from=management'),
    );

    render(<DetailBreadcrumb content={sampleContent} />);

    expect(screen.getByRole('link', { name: 'My Stories' })).toHaveAttribute(
      'href',
      '/my-stories',
    );
  });
});
