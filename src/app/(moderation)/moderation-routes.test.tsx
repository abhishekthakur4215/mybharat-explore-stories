import { act, render, screen, waitFor } from '@testing-library/react';

const mockLogin = jest.fn();
let mockUser: unknown = null;
let mockPathname: string | null = '/pending-submissions';
const mockGetYouthProfile = jest.fn();
const mockIsLocalOrUnsetBaseUrl = jest.fn(() => true);
const mockNotFound = jest.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});

jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  notFound: () => mockNotFound(),
}));

jest.mock('@/contexts/context', () => ({
  useApp: () => ({
    login: mockLogin,
    user: mockUser,
  }),
}));

jest.mock('@/contexts/ModerationDecisionsContext', () => ({
  ModerationDecisionsProvider: ({
    children,
  }: {
    children: React.ReactNode;
  }) => <div data-testid="moderation-decisions-provider">{children}</div>,
}));

jest.mock('@/services/user.service', () => ({
  getYouthProfile: () => mockGetYouthProfile(),
}));

jest.mock('@/constants/constants', () => ({
  ...jest.requireActual('@/constants/constants'),
  baseUrl: 'https://portal.test/',
}));

jest.mock('@/lib/auth/route-guard', () => ({
  isLocalOrUnsetBaseUrl: (...args: unknown[]) =>
    mockIsLocalOrUnsetBaseUrl(...args),
}));

jest.mock('@/components/auth/ProtectedRouteGate', () => ({
  ProtectedRouteGate: ({
    children,
    requireAdmin,
    statusMessage,
  }: {
    children: React.ReactNode;
    requireAdmin: boolean;
    statusMessage?: string;
  }) => (
    <div
      data-testid="protected-gate"
      data-admin={String(requireAdmin)}
      data-status={statusMessage}
    >
      {children}
    </div>
  ),
}));

jest.mock('@/components/ui/AdminHeader', () => ({
  __esModule: true,
  default: () => <header data-testid="admin-header" />,
}));

jest.mock('@/components/moderation/ModerationQueueView', () => ({
  ModerationQueueView: ({ mode, title }: { mode: string; title: string }) => (
    <div data-testid={`queue-${mode}`}>{title}</div>
  ),
}));

jest.mock('@/components/moderation/FeaturedContentView', () => ({
  FeaturedContentView: ({ title }: { title: string }) => (
    <div data-testid="featured-view">{title}</div>
  ),
}));

jest.mock('@/components/moderation/ReviewSubmissionView', () => ({
  ReviewSubmissionView: ({
    contentType,
    id,
  }: {
    contentType: string;
    id: string;
  }) => (
    <div data-testid="review-view">
      {contentType}:{id}
    </div>
  ),
}));

import ModerationLayout from './layout';
import ApprovedSubmissionsPage, {
  metadata as approvedMetadata,
} from './approved-submissions/page';
import FeaturedContentPage, {
  metadata as featuredMetadata,
} from './featured-content/page';
import PendingSubmissionsPage, {
  metadata as pendingMetadata,
} from './pending-submissions/page';
import ReviewSubmissionPage, {
  metadata as reviewMetadata,
} from './review-submission/[contentType]/[id]/page';

describe('Moderation layout and route pages', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeAll(() => {
    consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockUser = null;
    mockPathname = '/pending-submissions';
    mockIsLocalOrUnsetBaseUrl.mockReturnValue(true);
  });

  afterAll(() => {
    consoleErrorSpy.mockRestore();
  });

  it('uses review status message when pathname includes /review-submission and skips fetch when user exists', () => {
    mockUser = { id: 'admin1' };
    mockPathname = '/review-submission/written/12';

    render(
      <ModerationLayout>
        <span>Mod Content</span>
      </ModerationLayout>,
    );

    expect(mockGetYouthProfile).not.toHaveBeenCalled();
    expect(screen.getByTestId('protected-gate')).toHaveAttribute(
      'data-admin',
      'true',
    );
    expect(screen.getByTestId('protected-gate')).toHaveAttribute(
      'data-status',
      'Fetching submission details. Please wait.',
    );
    expect(screen.getByTestId('admin-header')).toBeInTheDocument();
    expect(screen.getByText('Mod Content')).toBeInTheDocument();
  });

  it('handles null pathname, successful login, and error/null redirects', async () => {
    mockPathname = null;
    const profile = { id: 'admin2' };
    mockGetYouthProfile.mockResolvedValueOnce(profile);

    render(
      <ModerationLayout>
        <span>Default Status</span>
      </ModerationLayout>,
    );

    expect(screen.getByTestId('protected-gate')).toHaveAttribute(
      'data-status',
      'Please wait while we load this page.',
    );
    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({ youthProfile: profile });
    });

    mockIsLocalOrUnsetBaseUrl.mockReturnValue(false);
    mockGetYouthProfile.mockResolvedValueOnce(null);
    render(
      <ModerationLayout>
        <span>Null Redirect</span>
      </ModerationLayout>,
    );
    await waitFor(() => {
      expect(mockIsLocalOrUnsetBaseUrl).toHaveBeenCalledWith(
        'https://portal.test/',
      );
    });

    mockIsLocalOrUnsetBaseUrl.mockClear();
    mockGetYouthProfile.mockRejectedValueOnce(new Error('fail'));
    render(
      <ModerationLayout>
        <span>Error Redirect</span>
      </ModerationLayout>,
    );
    await waitFor(() => {
      expect(mockIsLocalOrUnsetBaseUrl).toHaveBeenCalledWith(
        'https://portal.test/',
      );
    });
  });

  it('handles profile timeout branch in ModerationLayout', async () => {
    jest.useFakeTimers();
    mockIsLocalOrUnsetBaseUrl.mockReturnValue(false);
    mockGetYouthProfile.mockImplementationOnce(() => new Promise(() => {}));

    render(
      <ModerationLayout>
        <span>Timeout</span>
      </ModerationLayout>,
    );

    await act(async () => {
      jest.advanceTimersByTime(8000);
    });

    expect(mockIsLocalOrUnsetBaseUrl).toHaveBeenCalledWith(
      'https://portal.test/',
    );
    jest.useRealTimers();
  });

  it('renders approved, featured, pending, and review pages with validation', async () => {
    expect(approvedMetadata.title).toBe('Approved submissions');
    expect(featuredMetadata.title).toBe('Homepage featured content');
    expect(pendingMetadata.title).toBe('Pending submissions');
    expect(reviewMetadata.title).toBe('Review Submission');

    render(<ApprovedSubmissionsPage />);
    expect(screen.getByTestId('queue-approved')).toBeInTheDocument();

    render(<FeaturedContentPage />);
    expect(screen.getByTestId('featured-view')).toBeInTheDocument();

    render(<PendingSubmissionsPage />);
    expect(screen.getByTestId('queue-pending')).toBeInTheDocument();

    const reviewEl = await ReviewSubmissionPage({
      params: Promise.resolve({ contentType: 'written', id: '13?from=approved' }),
    });
    render(reviewEl);
    expect(screen.getByTestId('review-view')).toHaveTextContent('written:13');

    await expect(
      ReviewSubmissionPage({
        params: Promise.resolve({ contentType: 'invalid', id: '13' }),
      }),
    ).rejects.toThrow('NEXT_NOT_FOUND');

    await expect(
      ReviewSubmissionPage({
        params: Promise.resolve({ contentType: 'article', id: '?x=1' }),
      }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });
});
