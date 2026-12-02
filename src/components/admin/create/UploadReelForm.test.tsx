import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UploadReelForm } from '@/components/admin/create/UploadReelForm';
<<<<<<< Updated upstream
import { createReel, updateReel, uploadReelMedia } from '@/lib/api/reels';
=======
import { postReel } from '@/lib/api/reels';
>>>>>>> Stashed changes

jest.mock('@/lib/api/reels', () => ({
  ...jest.requireActual('@/lib/api/reels'),
  isReelsApiConfigured: jest.fn(() => true),
<<<<<<< Updated upstream
  createReel: jest.fn(),
  updateReel: jest.fn(),
=======
  postReel: jest.fn(),
>>>>>>> Stashed changes
  uploadReelMedia: jest.fn(),
}));

// Same blog/article taxonomy source (CDN categories-tags.json) as the written-story forms.
jest.mock('@/lib/api/written-story-categories', () => ({
  getWrittenStoryCategoryTagsMap: jest.fn(async () => ({
    Volunteering: ['Seva', 'Camp'],
    'Sports & Fitness': ['Yoga'],
  })),
}));

jest.mock('@/lib/api/states-districts', () => ({
  ...jest.requireActual('@/lib/api/states-districts'),
  fetchMasterStates: jest.fn(async () => []),
  fetchMasterDistricts: jest.fn(async () => []),
}));

<<<<<<< Updated upstream
jest.mock('@/contexts/context', () => ({
  useApp: () => ({
    user: {
      name: 'Aishwarya singh',
      type: 2,
      state_id: 5,
      district_id: 101,
      userId: 1,
    },
    isLogin: true,
    isLoading: false,
    login: jest.fn(),
    logout: jest.fn(),
  }),
}));

const mockPostReel = createReel as jest.Mock;
const mockUpdateReel = updateReel as jest.Mock;
const mockUploadReelMedia = uploadReelMedia as jest.Mock;

describe('UploadReelForm blog category and tags', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPostReel.mockResolvedValue({ message: 'Reel saved.', id: '' });
    mockUpdateReel.mockResolvedValue('Reel updated.');
    mockUploadReelMedia.mockResolvedValue('https://cdn.test/reels/thumb.jpg');
    if (!URL.createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: jest.fn(() => 'blob:mock-preview'),
      });
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        writable: true,
        value: jest.fn(),
      });
    }
=======
const mockPostReel = postReel as jest.Mock;

describe('UploadReelForm blog category and tags', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPostReel.mockResolvedValue('Reel saved.');
>>>>>>> Stashed changes
  });

  it('shows the blog categories and a tags field that unlocks after choosing one', async () => {
    const user = userEvent.setup();
    render(<UploadReelForm />);
    const category = await screen.findByRole('button', { name: 'Volunteering' });
    expect(screen.getByRole('button', { name: 'Sports & Fitness' })).toBeInTheDocument();
    const tagsTrigger = screen.getByRole('button', { name: /^Tags/ });
    expect(tagsTrigger).toBeDisabled();
    await user.click(category);
    expect(screen.getByRole('button', { name: /^Tags/ })).toBeEnabled();
  });

  it('keeps a single category and clears tags when it changes', async () => {
    const user = userEvent.setup();
    render(<UploadReelForm />);
    const a = await screen.findByRole('button', { name: 'Volunteering' });
    const b = screen.getByRole('button', { name: 'Sports & Fitness' });
    await user.click(a);
    await user.click(screen.getByRole('button', { name: /^Tags/ }));
    await user.click(screen.getByRole('checkbox', { name: 'Seva' }));
    expect(screen.getByRole('button', { name: /Remove Seva/i })).toBeInTheDocument();
    await user.click(b);
    expect(a).toHaveAttribute('aria-pressed', 'false');
    expect(b).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: /Remove Seva/i })).not.toBeInTheDocument();
  });

  it('sends category_name and tags (and no category ids) when saving a draft', async () => {
    const user = userEvent.setup();
    render(<UploadReelForm />);
    await user.type(screen.getByLabelText(/Reel Title/i), 'My reel');
    await user.click(await screen.findByRole('button', { name: 'Volunteering' }));
    await user.click(screen.getByRole('button', { name: /^Tags/ }));
    await user.click(screen.getByRole('checkbox', { name: 'Seva' }));
    await user.click(screen.getByRole('checkbox', { name: 'Camp' }));
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await user.click(screen.getByRole('button', { name: /Save as Draft/i }));
    await waitFor(() => expect(mockPostReel).toHaveBeenCalledTimes(1));
    const payload = mockPostReel.mock.calls[0][0];
    expect(payload).toMatchObject({
      title: 'My reel',
      status: 'DRAFT',
      category_name: 'Volunteering',
      tags: ['Seva', 'Camp'],
    });
    expect(payload).not.toHaveProperty('category_ids');
  });

<<<<<<< Updated upstream
  it('updates the saved draft instead of creating a second reel on the next save', async () => {
    mockPostReel.mockResolvedValue({ message: 'Reel saved as draft successfully', id: '42' });
    const user = userEvent.setup();
    render(<UploadReelForm />);
    await user.type(screen.getByLabelText(/Reel Title/i), 'My reel');
    await user.click(await screen.findByRole('button', { name: 'Volunteering' }));
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await user.click(screen.getByRole('button', { name: /Save as Draft/i }));
    await waitFor(() => expect(mockPostReel).toHaveBeenCalledTimes(1));
    await screen.findByText(/Draft saved successfully/i);

    await user.click(screen.getByRole('button', { name: /Save as Draft/i }));
    await waitFor(() => expect(mockUpdateReel).toHaveBeenCalledTimes(1));
    expect(mockPostReel).toHaveBeenCalledTimes(1);
    expect(mockUpdateReel.mock.calls[0][0]).toMatchObject({
      id: '42',
      title: 'My reel',
      status: 'DRAFT',
      category_name: 'Volunteering',
    });
  });

  it('requires a category and tags to publish', async () => {
    const user = userEvent.setup();
    render(<UploadReelForm />);
=======
  it('requires a category and tags to publish', async () => {
    const user = userEvent.setup();
    render(<UploadReelForm />);
>>>>>>> Stashed changes
    await user.type(screen.getByLabelText(/Reel Title/i), 'Only title');
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await user.click(screen.getByRole('button', { name: /^Publish$/i }));
    const message = await screen.findByText(/Please fill:/i);
    expect(message.textContent).toMatch(/Category/);
    expect(message.textContent).toMatch(/Tags/);
    expect(mockPostReel).not.toHaveBeenCalled();
<<<<<<< Updated upstream
  });

  it('uploads thumbnail via presign as soon as a file is selected', async () => {
    render(<UploadReelForm />);
    const file = new File(['thumb-bytes'], 'thumb.jpg', { type: 'image/jpeg' });
    const input = document.querySelector(
      'input[type="file"][accept*="image/jpeg"]',
    ) as HTMLInputElement;
    expect(input).toBeTruthy();
    Object.defineProperty(input, 'files', {
      configurable: true,
      value: {
        0: file,
        length: 1,
        item: (index: number) => (index === 0 ? file : null),
        [Symbol.iterator]: function* () {
          yield file;
        },
      },
    });
    fireEvent.change(input);
    await waitFor(() => expect(mockUploadReelMedia).toHaveBeenCalledTimes(1));
    expect(mockUploadReelMedia).toHaveBeenCalledWith(file, 'reels/reel_images');
    expect(mockPostReel).not.toHaveBeenCalled();
=======
>>>>>>> Stashed changes
  });
});
