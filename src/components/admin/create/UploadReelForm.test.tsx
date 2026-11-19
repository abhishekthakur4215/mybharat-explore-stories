import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UploadReelForm } from '@/components/admin/create/UploadReelForm';
import { fetchReelCategories, postReel } from '@/lib/api/reels';

jest.mock('@/lib/api/reels', () => ({
  ...jest.requireActual('@/lib/api/reels'),
  isReelsApiConfigured: jest.fn(() => true),
  fetchReelCategories: jest.fn(),
  postReel: jest.fn(),
  uploadReelMedia: jest.fn(),
}));

jest.mock('@/lib/api/states-districts', () => ({
  ...jest.requireActual('@/lib/api/states-districts'),
  fetchMasterStates: jest.fn(async () => []),
  fetchMasterDistricts: jest.fn(async () => []),
}));

const mockFetchCategories = fetchReelCategories as jest.Mock;
const mockPostReel = postReel as jest.Mock;

describe('UploadReelForm categories', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchCategories.mockResolvedValue([
      { id: 1, name: 'Education' },
      { id: 4, name: 'Sports' },
    ]);
    mockPostReel.mockResolvedValue('Reel saved.');
  });

  it('loads categories from the API and drops the CDN tags field', async () => {
    render(<UploadReelForm />);
    expect(
      await screen.findByRole('button', { name: 'Education' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sports' })).toBeInTheDocument();
    expect(screen.queryByText(/^Tags/)).not.toBeInTheDocument();
  });

  it('sends the selected category ids when saving a draft', async () => {
    const user = userEvent.setup();
    render(<UploadReelForm />);
    await user.type(screen.getByLabelText(/Reel Title/i), 'My reel');
    await user.click(await screen.findByRole('button', { name: 'Education' }));
    await user.click(screen.getByRole('button', { name: 'Sports' }));
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await user.click(screen.getByRole('button', { name: /Save as Draft/i }));
    await waitFor(() => expect(mockPostReel).toHaveBeenCalledTimes(1));
    const payload = mockPostReel.mock.calls[0][0];
    expect(payload).toMatchObject({
      title: 'My reel',
      status: 'DRAFT',
      category_ids: [1, 4],
    });
    expect(payload).not.toHaveProperty('category_name');
    expect(payload).not.toHaveProperty('tags');
  });

  it('shows an error message when categories fail to load', async () => {
    mockFetchCategories.mockRejectedValue(new Error('boom'));
    render(<UploadReelForm />);
    expect(
      await screen.findByText(/Categories could not be loaded/i),
    ).toBeInTheDocument();
  });
});
