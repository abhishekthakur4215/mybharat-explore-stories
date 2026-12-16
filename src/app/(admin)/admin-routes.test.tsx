import { act, render, screen, waitFor } from '@testing-library/react';

const mockLogin = jest.fn();
let mockUser: unknown = null;
const mockGetYouthProfile = jest.fn();
const mockIsLocalOrUnsetBaseUrl = jest.fn(() => true);

jest.mock('@/contexts/context', () => ({
  useApp: () => ({
    login: mockLogin,
    user: mockUser,
  }),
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
  }: {
    children: React.ReactNode;
    requireAdmin: boolean;
  }) => (
    <div data-testid="protected-gate" data-admin={String(requireAdmin)}>
      {children}
    </div>
  ),
}));

jest.mock('@/components/admin/create/written-story-form/CreateWrittenStoryForm', () => ({
  CreateWrittenStoryForm: () => <div data-testid="written-story-form" />,
}));
jest.mock('@/components/admin/management/SuccessStoriesManagement', () => ({
  SuccessStoriesManagement: () => <div data-testid="stories-management" />,
}));
jest.mock('@/components/admin/create/UploadMediaForm', () => ({
  UploadMediaForm: () => <div data-testid="upload-media-form" />,
}));
jest.mock('@/components/admin/create/UploadPodcastForm', () => ({
  UploadPodcastForm: () => <div data-testid="upload-podcast-form" />,
}));
jest.mock('@/components/admin/create/UploadReelForm', () => ({
  UploadReelForm: () => <div data-testid="upload-reel-form" />,
}));

import AdminLayout from './layout';
import CreateWrittenStoryPage, {
  metadata as createWrittenMetadata,
} from './create-written-story/page';
import MyStoriesPage, {
  metadata as myStoriesMetadata,
} from './my-stories/page';
import UploadMediaPage, {
  metadata as uploadMediaMetadata,
} from './upload-media/page';
import UploadPodcastPage, {
  metadata as uploadPodcastMetadata,
} from './upload-podcast/page';
import UploadReelPage, {
  metadata as uploadReelMetadata,
} from './upload-reel/page';

describe('Admin layout and route pages', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeAll(() => {
    consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockUser = null;
    mockIsLocalOrUnsetBaseUrl.mockReturnValue(true);
  });

  afterAll(() => {
    consoleErrorSpy.mockRestore();
  });

  it('skips profile fetch when user is already present', () => {
    mockUser = { id: 'u1' };
    render(
      <AdminLayout>
        <span>Admin Content</span>
      </AdminLayout>,
    );

    expect(mockGetYouthProfile).not.toHaveBeenCalled();
    expect(screen.getByTestId('protected-gate')).toHaveAttribute(
      'data-admin',
      'false',
    );
    expect(screen.getByText('Admin Content')).toBeInTheDocument();
  });

  it('logs in when getYouthProfile resolves with user data', async () => {
    const profile = { id: 'p1', name: 'Youth' };
    mockGetYouthProfile.mockResolvedValueOnce(profile);

    render(
      <AdminLayout>
        <span>Loaded</span>
      </AdminLayout>,
    );

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({ youthProfile: profile });
    });
  });

  it('redirects to logout when profile is null or rejects on non-local baseUrl', async () => {
    mockIsLocalOrUnsetBaseUrl.mockReturnValue(false);
    mockGetYouthProfile.mockResolvedValueOnce(null);

    render(
      <AdminLayout>
        <span>Null Profile</span>
      </AdminLayout>,
    );

    await waitFor(() => {
      expect(mockIsLocalOrUnsetBaseUrl).toHaveBeenCalledWith(
        'https://portal.test/',
      );
    });
    expect(mockLogin).not.toHaveBeenCalled();

    mockIsLocalOrUnsetBaseUrl.mockClear();
    mockGetYouthProfile.mockRejectedValueOnce(new Error('network fail'));
    render(
      <AdminLayout>
        <span>Error Profile</span>
      </AdminLayout>,
    );

    await waitFor(() => {
      expect(mockIsLocalOrUnsetBaseUrl).toHaveBeenCalledWith(
        'https://portal.test/',
      );
    });
  });

  it('handles profile timeout branch cleanly', async () => {
    jest.useFakeTimers();
    mockIsLocalOrUnsetBaseUrl.mockReturnValue(false);
    mockGetYouthProfile.mockImplementationOnce(() => new Promise(() => {}));

    render(
      <AdminLayout>
        <span>Timeout</span>
      </AdminLayout>,
    );

    await act(async () => {
      jest.advanceTimersByTime(8000);
    });

    expect(mockIsLocalOrUnsetBaseUrl).toHaveBeenCalledWith(
      'https://portal.test/',
    );
    jest.useRealTimers();
  });

  it('renders all admin pages and exports metadata', () => {
    expect(createWrittenMetadata.title).toBe('Create Written Story');
    expect(myStoriesMetadata.title).toBe('My Stories');
    expect(uploadMediaMetadata.title).toBe('Upload Media');
    expect(uploadPodcastMetadata.title).toBe('Upload Podcast');
    expect(uploadReelMetadata.title).toBe('Upload Reel');

    render(<CreateWrittenStoryPage />);
    expect(screen.getByTestId('written-story-form')).toBeInTheDocument();

    render(<MyStoriesPage />);
    expect(screen.getByTestId('stories-management')).toBeInTheDocument();

    render(<UploadMediaPage />);
    expect(screen.getByTestId('upload-media-form')).toBeInTheDocument();

    render(<UploadPodcastPage />);
    expect(screen.getByTestId('upload-podcast-form')).toBeInTheDocument();

    render(<UploadReelPage />);
    expect(screen.getByTestId('upload-reel-form')).toBeInTheDocument();
  });
});
