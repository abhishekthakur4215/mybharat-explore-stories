import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UploadReelForm } from '@/components/admin/create/UploadReelForm';
import {
  createReel,
  fetchReel,
  updateReel,
  uploadReelMedia,
} from '@/lib/api/reels';
import {
  fetchMasterDistricts,
  fetchMasterStates,
} from '@/lib/api/states-districts';

const mockRouterPush = jest.fn();
let mockSearchParams = new URLSearchParams();
let mockUser: {
  name: string;
  type: number;
  state_id?: number;
  district_id?: number;
  userId: number;
} = {
  name: 'Aishwarya singh',
  type: 2,
  state_id: 5,
  district_id: 101,
  userId: 1,
};

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockRouterPush,
    replace: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
  useSearchParams: () => mockSearchParams,
}));

jest.mock('@/lib/api/reels', () => ({
  ...jest.requireActual('@/lib/api/reels'),
  isReelsApiConfigured: jest.fn(() => true),
  createReel: jest.fn(),
  fetchReel: jest.fn(),
  updateReel: jest.fn(),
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
  fetchMasterStates: jest.fn(),
  fetchMasterDistricts: jest.fn(),
}));

jest.mock('@/contexts/context', () => ({
  useApp: () => ({
    user: mockUser,
    isLogin: true,
    isLoading: false,
    login: jest.fn(),
    logout: jest.fn(),
  }),
}));

const mockPostReel = createReel as jest.Mock;
const mockFetchReel = jest.mocked(fetchReel);
const mockUpdateReel = updateReel as jest.Mock;
const mockUploadReelMedia = uploadReelMedia as jest.Mock;
const mockFetchStates = jest.mocked(fetchMasterStates);
const mockFetchDistricts = jest.mocked(fetchMasterDistricts);

async function advanceToStep2(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /^Next$/i }));
  await screen.findByRole('heading', { name: 'Reel Content' });
}

async function advanceToStep3(user: ReturnType<typeof userEvent.setup>) {
  await advanceToStep2(user);
  await user.click(screen.getByRole('button', { name: /^Next$/i }));
  await screen.findByRole('heading', { name: 'Creator & Publishing Details' });
}

async function prepareReelForPublishing(
  user: ReturnType<typeof userEvent.setup>,
) {
  await user.type(screen.getByLabelText(/Reel Title/i), 'Community youth reel');
  await user.type(
    screen.getByLabelText('Description'),
    'A short reel description.',
  );
  await user.click(await screen.findByRole('button', { name: 'Volunteering' }));
  await user.click(screen.getByRole('button', { name: /^Tags/ }));
  await user.click(screen.getByRole('checkbox', { name: 'Seva' }));

  const thumbnail = document.querySelector('input[type="file"]');
  expect(thumbnail).not.toBeNull();
  fireEvent.change(thumbnail!, {
    target: {
      files: [new File(['image'], 'cover.jpg', { type: 'image/jpeg' })],
    },
  });
  await waitFor(() => expect(mockUploadReelMedia).toHaveBeenCalledTimes(1));

  await advanceToStep2(user);
  await user.click(
    screen.getByRole('radio', { name: 'Add the URL' }),
  );
  fireEvent.change(screen.getByLabelText(/Video URL/), {
    target: { value: 'https://youtu.be/youth-reel' },
  });
  await user.click(screen.getByRole('button', { name: /^Next$/i }));
  await screen.findByRole('heading', {
    name: 'Creator & Publishing Details',
  });
}

describe('UploadReelForm blog category and tags', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouterPush.mockReset();
    mockSearchParams = new URLSearchParams();
    mockUser = {
      name: 'Aishwarya singh',
      type: 2,
      state_id: 5,
      district_id: 101,
      userId: 1,
    };
    mockPostReel.mockResolvedValue({ message: 'Reel saved.', id: '' });
    mockFetchReel.mockReset();
    mockUpdateReel.mockResolvedValue('Reel updated.');
    mockUploadReelMedia.mockResolvedValue('https://cdn.test/reels/thumb.jpg');
    mockFetchStates.mockResolvedValue([]);
    mockFetchDistricts.mockResolvedValue([]);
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
    await user.type(screen.getByLabelText(/Reel Title/i), 'Only title');
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await user.click(screen.getByRole('button', { name: /^Publish$/i }));
    const message = await screen.findByText(/Please fill:/i);
    expect(message.textContent).toMatch(/Category/);
    expect(message.textContent).toMatch(/Tags/);
    expect(mockPostReel).not.toHaveBeenCalled();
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
    expect(mockUploadReelMedia).toHaveBeenCalledWith(
      file,
      'reels/reel_images',
      expect.objectContaining({ imageCompression: 'blog' }),
    );
    expect(mockPostReel).not.toHaveBeenCalled();
  });

  it('validates URL videos and previews YouTube and direct-file links', async () => {
    const user = userEvent.setup();
    render(<UploadReelForm />);
    await advanceToStep2(user);
    await user.click(screen.getByRole('radio', { name: 'Add the URL' }));

    const videoUrl = screen.getByLabelText(/Video URL/);
    fireEvent.blur(videoUrl);
    expect(screen.getByText('Video URL is required.')).toBeInTheDocument();

    fireEvent.change(videoUrl, {
      target: { value: 'https://example.com/watch' },
    });
    expect(
      screen.getByText(/Enter a valid YouTube URL or a direct video link/i),
    ).toBeInTheDocument();

    fireEvent.change(videoUrl, {
      target: { value: 'https://www.youtube.com/watch?v=sample123' },
    });
    expect(screen.getByTitle('Video preview')).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/sample123',
    );

    fireEvent.change(videoUrl, {
      target: { value: 'https://cdn.test/reel.mp4' },
    });
    const videoPreview = screen.getByLabelText('Video preview');
    expect(videoPreview).toHaveAttribute('src', 'https://cdn.test/reel.mp4');
    fireEvent.error(videoPreview);
    expect(
      screen.getByText(/Preview unavailable for this URL/i),
    ).toBeInTheDocument();
  });

  it('supports keyboard tag selection, removing a selected tag, and dismissing the menu outside', async () => {
    const user = userEvent.setup();
    render(<UploadReelForm />);
    await user.click(await screen.findByRole('button', { name: 'Volunteering' }));
    await user.click(screen.getByRole('button', { name: /^Tags/ }));

    const seva = screen.getByRole('checkbox', { name: 'Seva' });
    fireEvent.keyDown(seva, { key: ' ' });
    expect(seva).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('button', { name: 'Remove Seva' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Seva' }));
    expect(screen.queryByRole('button', { name: 'Remove Seva' })).not.toBeInTheDocument();

    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('keeps matching profile locations locked and loads districts for editable state selections', async () => {
    const user = userEvent.setup();
    mockFetchStates.mockResolvedValue([
      { id: 5, name: 'GUJARAT', lgdcode: 24 },
      { id: 7, name: 'MAHARASHTRA', lgdcode: 27 },
    ]);
    mockFetchDistricts.mockImplementation(async (stateId) =>
      stateId === 5
        ? [{ id: 101, name: 'AHMEDABAD', state_id: 5, lgdcode: 101 }]
        : [{ id: 702, name: 'PUNE', state_id: 7, lgdcode: 702 }],
    );
    mockUser = {
      name: 'Aishwarya singh',
      type: 2,
      state_id: undefined,
      district_id: undefined,
      userId: 1,
    };
    render(<UploadReelForm />);
    await advanceToStep3(user);

    const state = screen.getByLabelText(/^State/);
    const district = screen.getByLabelText(/^District/);
    expect(state).toBeEnabled();
    expect(district).toBeDisabled();

    fireEvent.change(state, { target: { value: '7' } });
    await waitFor(() => expect(mockFetchDistricts).toHaveBeenCalledWith(7));
    await waitFor(() => expect(district).toBeEnabled());
    fireEvent.change(district, { target: { value: '702' } });
    expect(district).toHaveValue('702');
  });

  it('blocks oversized creator images and reports upload failures', async () => {
    const user = userEvent.setup();
    render(<UploadReelForm />);
    await advanceToStep2(user);

    const imageInput = screen.getByLabelText('Upload Profile Image');
    const tooLarge = new File(
      [new Uint8Array(2 * 1024 * 1024 + 1)],
      'large.png',
      { type: 'image/png' },
    );
    fireEvent.change(imageInput, { target: { files: [tooLarge] } });
    expect(
      await screen.findByText('Creator image must be 2 MB or less.'),
    ).toBeInTheDocument();
    expect(mockUploadReelMedia).not.toHaveBeenCalled();

    mockUploadReelMedia.mockRejectedValueOnce(new Error('Creator upload failed'));
    const validImage = new File(['image'], 'creator.png', {
      type: 'image/png',
    });
    fireEvent.change(imageInput, { target: { files: [validImage] } });
    expect(
      await screen.findByText('Creator upload failed'),
    ).toBeInTheDocument();
  });

  it('publishes a URL reel with uploaded thumbnail and reports API failures', async () => {
    const user = userEvent.setup();
    render(<UploadReelForm />);
    await prepareReelForPublishing(user);
    await user.click(screen.getByRole('button', { name: /^Publish$/i }));

    await waitFor(() => expect(mockPostReel).toHaveBeenCalledTimes(1));
    expect(mockPostReel).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Community youth reel',
        status: 'PENDING',
        category_name: 'Volunteering',
        tags: ['Seva'],
        thumbnail_url: 'https://cdn.test/reels/thumb.jpg',
        video_source: 'URL',
        video_url: 'https://youtu.be/youth-reel',
      }),
    );
    expect(mockRouterPush).toHaveBeenCalledWith('/my-stories?type=reel');
  });

  it('shows a clear error if publishing the reel fails', async () => {
    const user = userEvent.setup();
    mockPostReel.mockRejectedValueOnce(new Error('Reel API unavailable'));
    render(<UploadReelForm />);
    await prepareReelForPublishing(user);
    await user.click(screen.getByRole('button', { name: /^Publish$/i }));
    await waitFor(() => expect(mockPostReel).toHaveBeenCalledTimes(1));
    expect(
      await screen.findByText('Reel API unavailable'),
    ).toBeInTheDocument();
  });
});
