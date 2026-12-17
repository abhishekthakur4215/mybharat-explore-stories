import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { UploadPodcastForm } from '@/components/admin/create/UploadPodcastForm';
import { AppProvider } from '@/contexts/context';
import { assertPodcastLinkReachable } from '@/lib/validation/upload-podcast';
import {
  fetchPodcastAdminItem,
  savePodcastFromForm,
} from '@/lib/api/podcast-write';

const mockRouterReplace = jest.fn();
let mockSearchParams = new URLSearchParams();

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: mockRouterReplace,
    push: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
  useSearchParams: () => mockSearchParams,
  usePathname: () => '/',
}));

jest.mock('@/lib/api/written-story-categories', () => ({
  getWrittenStoryCategoryTagsMap: jest.fn(async () => ({
    Education: ['youth'],
  })),
}));

jest.mock('@/lib/api/podcast-write', () => ({
  ...jest.requireActual('@/lib/api/podcast-write'),
  fetchPodcastAdminItem: jest.fn(),
  savePodcastFromForm: jest.fn(),
}));

jest.mock('@/lib/validation/upload-podcast', () => ({
  ...jest.requireActual('@/lib/validation/upload-podcast'),
  assertPodcastLinkReachable: jest.fn(),
}));

const mockFetchPodcast = jest.mocked(fetchPodcastAdminItem);
const mockSavePodcast = jest.mocked(savePodcastFromForm);
const mockCheckPodcastLink = jest.mocked(assertPodcastLinkReachable);

async function fillPodcastDetails(user: ReturnType<typeof userEvent.setup>) {
  fireEvent.change(screen.getByLabelText(/Podcast Title/i), {
    target: { value: 'Youth Voices Weekly' },
  });
  fireEvent.change(screen.getByLabelText(/Short Description/i), {
    target: {
      value: 'A short introduction about this podcast episode.',
    },
  });
  await user.click(await screen.findByRole('button', { name: 'Education' }));
}

describe('UploadPodcastForm', () => {
  beforeEach(() => {
    jest.useRealTimers();
    mockRouterReplace.mockReset();
    mockSearchParams = new URLSearchParams();
    mockFetchPodcast.mockReset();
    mockSavePodcast.mockReset().mockResolvedValue({});
    mockCheckPodcastLink.mockReset().mockResolvedValue(null);
  });

  it('renders step 1 Podcast Details center section', () => {
    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );
    expect(
      screen.getByRole('heading', { name: 'Podcast Details' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Upload Podcast' }),
    ).toBeInTheDocument();
  });

  it('applies additive UX4G classes on step footer actions', () => {
    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );

    const heading = screen.getByRole('heading', { name: /Upload Podcast/i });
    expect(heading.className).toMatch(/ux4g-text/);
    expect(heading.className).toMatch(/ux4g-fs-28/);

    const titleInput = screen.getByLabelText(/Podcast Title/i);
    expect(titleInput.className).toMatch(/ux4g-input-input/);
    expect(titleInput.closest('.ux4g-input')).not.toBeNull();

    const nextBtn = screen.getByRole('button', { name: /^Next$/i });
    expect(nextBtn.className).toMatch(/ux4g-btn/);
    expect(nextBtn.className).toMatch(/ux4g-btn-primary/);
    expect(nextBtn.className).toMatch(/ux4g-btn-md/);

    const backLink = screen.getByRole('link', { name: /Back/i });
    expect(backLink.className).toMatch(/ux4g-btn/);
    expect(backLink.className).toMatch(/ux4g-btn-secondary/);
  });

  it('applies additive UX4G classes on thumbnail Upload control', () => {
    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );
    const uploadLabel = screen.getByText(/^Upload$/i).closest('label');
    expect(uploadLabel?.className).toMatch(/ux4g-btn/);
    expect(uploadLabel?.className).toMatch(/ux4g-btn-secondary/);
  });

  it('removes the middle guest on step 2 instead of the last guest', async () => {
    const user = userEvent.setup({ delay: null });
    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );

    fireEvent.change(screen.getByLabelText(/Podcast Title/i), {
      target: { value: 'Youth Voices Weekly' },
    });
    fireEvent.change(screen.getByLabelText(/Short Description/i), {
      target: {
        value: 'A short introduction about this podcast episode.',
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Education' }));
    await user.click(screen.getByRole('button', { name: /^Next$/i }));

    expect(
      await screen.findByRole('heading', { name: 'Episode Information' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /\+ Add Guest/i }));
    await user.click(screen.getByRole('button', { name: /\+ Add Guest/i }));

    const nameInputs = screen.getAllByLabelText('Guest Name');
    expect(nameInputs).toHaveLength(3);
    fireEvent.change(nameInputs[0], { target: { value: 'First' } });
    fireEvent.change(nameInputs[1], { target: { value: 'Second' } });
    fireEvent.change(nameInputs[2], { target: { value: 'Third' } });

    await user.click(screen.getByRole('button', { name: 'Remove guest Second' }));

    expect(screen.getByDisplayValue('First')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Second')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('Third')).toBeInTheDocument();
    expect(screen.getByText('Guest 1 — First')).toBeInTheDocument();
    expect(screen.getByText('Guest 2 — Third')).toBeInTheDocument();
  });

  it('shows required-field errors and stays on step 1 until the details are valid', async () => {
    const user = userEvent.setup({ delay: null });
    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );

    await user.click(screen.getByRole('button', { name: /^Next$/i }));

    expect(screen.getByText('Podcast title is required.')).toBeInTheDocument();
    expect(screen.getByText('Short description is required.')).toBeInTheDocument();
    expect(screen.getByText('Category is required.')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Episode Information' }),
    ).not.toBeInTheDocument();
  });

  it('validates podcast links, handles reachability errors, and advances after correction', async () => {
    const user = userEvent.setup({ delay: null });
    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );

    await fillPodcastDetails(user);
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await screen.findByRole('heading', { name: 'Episode Information' });
    await user.click(screen.getByRole('button', { name: /^Next$/i }));

    expect(screen.getByText('Podcast link is required.')).toBeInTheDocument();
    expect(mockCheckPodcastLink).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Podcast Link/i), {
      target: { value: 'https://podcast.example/episode' },
    });
    mockCheckPodcastLink.mockResolvedValueOnce(
      'This podcast link appears to be broken.',
    );
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    expect(
      await screen.findByText('This podcast link appears to be broken.'),
    ).toBeInTheDocument();

    mockCheckPodcastLink.mockResolvedValueOnce(null);
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    expect(
      await screen.findByRole('heading', { name: 'About & Visibility' }),
    ).toBeInTheDocument();
  });

  it('submits a valid podcast and navigates to My Stories', async () => {
    const user = userEvent.setup({ delay: null });
    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );

    await fillPodcastDetails(user);
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await screen.findByRole('heading', { name: 'Episode Information' });
    fireEvent.change(screen.getByLabelText(/Podcast Link/i), {
      target: { value: 'https://podcast.example/episode' },
    });
    await user.click(screen.getByRole('button', { name: /^Next$/i }));

    const about = await screen.findByRole('textbox', {
      name: 'About the episode',
    });
    await user.type(about, 'A detailed account of this youth journey.');
    await user.click(screen.getByRole('button', { name: /^Submit$/i }));

    await waitFor(() => expect(mockSavePodcast).toHaveBeenCalledTimes(1));
    expect(mockSavePodcast).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'submit',
        title: 'Youth Voices Weekly',
        category: 'Education',
        podcastLink: 'https://podcast.example/episode',
      }),
    );
    expect(decodeURIComponent(mockRouterReplace.mock.calls[0][0])).toContain(
      'Podcast submitted for review successfully.',
    );
  });

  it('shows a save error when the podcast API fails', async () => {
    const user = userEvent.setup({ delay: null });
    mockSavePodcast.mockRejectedValueOnce(new Error('API unavailable'));
    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );

    await fillPodcastDetails(user);
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await screen.findByRole('heading', { name: 'Episode Information' });
    fireEvent.change(screen.getByLabelText(/Podcast Link/i), {
      target: { value: 'https://podcast.example/episode' },
    });
    await user.click(screen.getByRole('button', { name: /^Next$/i }));

    const about = await screen.findByRole('textbox', {
      name: 'About the episode',
    });
    await user.type(about, 'A detailed account of this youth journey.');
    await user.click(screen.getByRole('button', { name: /^Submit$/i }));

    await waitFor(() => expect(mockSavePodcast).toHaveBeenCalledTimes(1));
    await waitFor(() => {
      expect(
        screen.getByText('Failed to submit podcast. Please try again.'),
      ).toBeInTheDocument();
    });
    expect(mockRouterReplace).not.toHaveBeenCalled();
  });

  it('shows edit-mode loading and a useful error when the podcast cannot be loaded', async () => {
    mockSearchParams = new URLSearchParams('id=missing-podcast');
    mockFetchPodcast.mockRejectedValueOnce(new Error('Podcast unavailable'));

    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );

    expect(screen.getByText('Loading podcast…')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Podcast unavailable',
    );
    expect(mockFetchPodcast).toHaveBeenCalledWith('missing-podcast');
  });

  it('prefills an editable podcast and updates the existing draft', async () => {
    const user = userEvent.setup({ delay: null });
    mockSearchParams = new URLSearchParams('id=podcast-42&type=podcast');
    mockFetchPodcast.mockResolvedValueOnce({
      post_id: 'podcast-42',
      title: 'Saved youth voices',
      short_description: 'A short description of the saved podcast episode.',
      description:
        'A short description of the saved podcast episode.\n\n<p>A longer account of the guests and their experience.</p>',
      video_link: 'https://podcast.example/saved-episode',
      publish_date: '2026-10-12 10:00:00',
      thumbnail: 'https://cdn.test/podcast-cover.jpg',
      status: 'draft',
      categories: ['Education'],
      guests: [
        {
          name: 'Guest One',
          intro: 'Delhi',
          designation: 'Speaker',
          thumb: 'https://cdn.test/guest-one.jpg',
        },
      ],
    });

    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );

    expect(await screen.findByDisplayValue('Saved youth voices')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Education' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    expect(
      await screen.findByDisplayValue('https://podcast.example/saved-episode'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    expect(
      await screen.findByRole('heading', { name: 'About & Visibility' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Save as Draft/i }));

    await waitFor(() => expect(mockSavePodcast).toHaveBeenCalledTimes(1));
    expect(mockSavePodcast).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'draft',
        postId: 'podcast-42',
        title: 'Saved youth voices',
        category: 'Education',
      }),
    );
    expect(mockRouterReplace).toHaveBeenCalledTimes(1);
  });
});
