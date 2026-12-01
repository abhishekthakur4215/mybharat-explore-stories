import { render, screen, waitFor } from '@testing-library/react';

import { MomentDetailClientBridge } from '@/components/detail/moment/MomentDetailClientBridge';
import { fetchReel } from '@/lib/api/reels';
import { readAuthToken } from '@/lib/auth-token';
import { redirectToPlatformRegister } from '@/lib/auth/route-guard';

const mockNotFound = jest.fn();

jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  notFound: () => mockNotFound(),
}));

jest.mock('@/lib/api/reels', () => ({
  fetchReel: jest.fn(),
  isReelsApiConfigured: () => true,
}));

jest.mock('@/lib/auth-token', () => ({
  readAuthToken: jest.fn(),
}));

jest.mock('@/lib/auth/route-guard', () => ({
  redirectToPlatformRegister: jest.fn(),
}));

jest.mock('@/lib/detail-content', () => ({
  getDetailByTypeAndId: () => undefined,
}));

jest.mock('@/components/detail/DetailPageView', () => ({
  DetailPageView: () => <div>reel detail</div>,
}));

const mockFetchReel = fetchReel as jest.Mock;
const mockReadToken = readAuthToken as jest.Mock;
const mockRedirect = redirectToPlatformRegister as jest.Mock;

describe('MomentDetailClientBridge login redirect', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sends a logged-out user to portal login instead of Not found', async () => {
    mockReadToken.mockReturnValue('');
    render(<MomentDetailClientBridge id="reel-1" />);

    await waitFor(() => expect(mockRedirect).toHaveBeenCalledTimes(1));
    expect(mockFetchReel).not.toHaveBeenCalled();
    expect(mockNotFound).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Loading reel…');
  });

  it('sends the user to login again when the token is rejected (401)', async () => {
    mockReadToken.mockReturnValue('expired');
    mockFetchReel.mockRejectedValue(Object.assign(new Error('Unauthorized'), { status: 401 }));
    render(<MomentDetailClientBridge id="reel-1" />);

    await waitFor(() => expect(mockRedirect).toHaveBeenCalledTimes(1));
    expect(mockNotFound).not.toHaveBeenCalled();
  });

  it('does not loop to login for a logged-in user the API refuses (403)', async () => {
    mockReadToken.mockReturnValue('valid');
    mockFetchReel.mockRejectedValue(Object.assign(new Error('Forbidden'), { status: 403 }));
    render(<MomentDetailClientBridge id="reel-1" />);

    await waitFor(() => expect(mockNotFound).toHaveBeenCalled());
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it('loads the reel for a logged-in user', async () => {
    mockReadToken.mockReturnValue('valid');
    mockFetchReel.mockResolvedValue({ id: 'reel-1', title: 'A reel', status: 'PUBLISHED' });
    render(<MomentDetailClientBridge id="reel-1" />);

    expect(await screen.findByText('reel detail')).toBeInTheDocument();
    expect(mockRedirect).not.toHaveBeenCalled();
  });
});
