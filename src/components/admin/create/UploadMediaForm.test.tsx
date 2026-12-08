import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { UploadMediaForm } from '@/components/admin/create/UploadMediaForm';
import { listStoredMediaItems } from '@/lib/admin/media-local-store';

const mockPush = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
  useSearchParams: () => new URLSearchParams('type=article'),
}));

jest.mock('@/contexts/context', () => ({
  useApp: () => ({
    user: {
      userId: 42,
      name: 'Aishwarya singh',
      type: 2,
      state_id: 5,
      district_id: 101,
    },
    isLogin: true,
    isLoading: false,
    login: jest.fn(),
    logout: jest.fn(),
  }),
}));

jest.mock('@/lib/api/written-story-categories', () => ({
  getWrittenStoryCategoryTagsMap: jest.fn(async () => ({
    Volunteering: ['NYV', 'NSS', 'Volunteer for Bharat'],
    'Youth Leadership': ['Leadership', 'Civic Connect'],
  })),
}));

const mockFetchMasterStates = jest.fn().mockResolvedValue([
  { id: 5, name: 'Uttar Pradesh' },
]);
const mockFetchMasterDistricts = jest.fn().mockResolvedValue([
  { id: 101, name: 'Lucknow' },
]);

jest.mock('@/lib/api/states-districts', () => ({
  fetchMasterStates: () => mockFetchMasterStates(),
  fetchMasterDistricts: (...args: unknown[]) =>
    mockFetchMasterDistricts(...args),
  formatMasterName: (value: string) => value,
}));

describe('UploadMediaForm', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockPush.mockClear();
    mockFetchMasterStates.mockClear();
    mockFetchMasterDistricts.mockClear();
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

  it('renders Step 1 radio buttons, 0/100 and 0/250 counters, single-select Category, Tags dropdown, and validates fields', async () => {
    const user = userEvent.setup();
    render(<UploadMediaForm />);

    await waitFor(() => expect(mockFetchMasterStates).toHaveBeenCalled());

    const imageRadio = screen.getByRole('radio', { name: 'Image Gallery' });
    const videoRadio = screen.getByRole('radio', { name: 'Video' });
    expect(imageRadio).toBeChecked();
    expect(videoRadio).not.toBeChecked();

    expect(screen.getByPlaceholderText('Enter media title')).toBeInTheDocument();
    expect(screen.getByText('0/100')).toBeInTheDocument();
    expect(screen.getByText('0/250')).toBeInTheDocument();

    const tagsBtn = screen.getByRole('button', { name: /Tags/i });
    expect(tagsBtn).toBeDisabled();
    expect(tagsBtn).toHaveTextContent('Select a category first');

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Media title is required.')).toBeInTheDocument();
    expect(screen.getByText('Description is required.')).toBeInTheDocument();
    expect(screen.getByText('Select a category.')).toBeInTheDocument();
    expect(screen.getByText('Select at least one tag.')).toBeInTheDocument();

    // Category is single-select and unlocks Tags dropdown.
    const volunteeringBtn = await screen.findByRole('button', { name: 'Volunteering' });
    const leadershipBtn = screen.getByRole('button', { name: 'Youth Leadership' });
    await user.click(volunteeringBtn);
    expect(volunteeringBtn).toHaveAttribute('aria-pressed', 'true');
    expect(tagsBtn).toBeEnabled();
    expect(tagsBtn).toHaveTextContent('Select tags');

    await user.click(tagsBtn);
    await user.click(screen.getByRole('checkbox', { name: 'NYV' }));
    expect(screen.getByRole('button', { name: 'Remove NYV' })).toBeInTheDocument();

    // Switching category resets tags.
    await user.click(leadershipBtn);
    expect(volunteeringBtn).toHaveAttribute('aria-pressed', 'false');
    expect(leadershipBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'Remove NYV' })).not.toBeInTheDocument();
  });

  it('enforces min 1 and max 5 images for Image Gallery, locks Step 3, and publishes', async () => {
    const user = userEvent.setup();
    render(<UploadMediaForm />);

    await waitFor(() => expect(mockFetchMasterStates).toHaveBeenCalled());
    await waitFor(() => expect(mockFetchMasterDistricts).toHaveBeenCalledWith(5));

    await user.type(
      screen.getByPlaceholderText('Enter media title'),
      'Youth Rally Album',
    );
    expect(screen.getByText('17/100')).toBeInTheDocument();

    await user.type(
      screen.getByPlaceholderText('Write a short description about this moment'),
      'Photos from the rally.',
    );
    expect(screen.getByText('22/250')).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Volunteering' }));
    await user.click(screen.getByRole('button', { name: /Tags/i }));
    await user.click(screen.getByRole('checkbox', { name: 'NSS' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));

    // Step 2: Image Gallery (min 1, max 5)
    expect(
      screen.getByRole('heading', { level: 2, name: 'Upload Media' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Upload at least one image.')).toBeInTheDocument();

    const fileInput = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const sixFiles = Array.from({ length: 6 }, (_, i) =>
      new File(['img-bytes'], `Event-${i + 1}.jpg`, { type: 'image/jpeg' }),
    );
    fireEvent.change(fileInput, { target: { files: sixFiles } });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You can upload a maximum of 5 images.',
    );

    const fiveFiles = sixFiles.slice(0, 5);
    fireEvent.change(fileInput, { target: { files: fiveFiles } });
    expect(await screen.findByText('Event-1.jpg')).toBeInTheDocument();
    expect(screen.getByText('Event-5.jpg')).toBeInTheDocument();
    expect(fileInput).toBeDisabled();
    expect(screen.getByText('Upload')).toHaveAttribute('aria-disabled', 'true');

    await user.click(screen.getByRole('button', { name: 'Remove Event-5.jpg' }));
    expect(fileInput).toBeEnabled();
    expect(screen.getByText('Upload')).not.toHaveAttribute('aria-disabled');

    await user.click(screen.getByRole('button', { name: 'Next' }));

    // Step 3: Author & Publishing Details (locked from profile)
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Author & Publishing Details',
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Author Name/i)).toHaveValue('Aishwarya singh');
    expect(screen.getByLabelText(/Author Name/i)).toHaveAttribute('readonly');
    expect(screen.getByLabelText(/Author Type/i)).toBeDisabled();
    expect(screen.getByLabelText(/State/i)).toBeDisabled();
    expect(screen.getByLabelText(/District/i)).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /^Open calendar$/i }),
    ).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Publish' }));

    const saved = listStoredMediaItems('42');
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      mediaType: 'image_gallery',
      title: 'Youth Rally Album',
      categories: ['Volunteering'],
      tags: ['NSS'],
      status: 'Pending',
    });
    expect(saved[0].files).toHaveLength(4);
    expect(mockPush).toHaveBeenCalledWith(
      '/my-stories?type=media&msg=Media%20submitted%20for%20review%20successfully.',
    );
  });

  it('renders Video Content Step 2 with Upload Video File / Add Video URL and Creator Details without Creator Type when Video is selected', async () => {
    const user = userEvent.setup();
    render(<UploadMediaForm />);

    await waitFor(() => expect(mockFetchMasterStates).toHaveBeenCalled());
    await waitFor(() => expect(mockFetchMasterDistricts).toHaveBeenCalledWith(5));

    await user.click(screen.getByRole('radio', { name: 'Video' }));
    fireEvent.change(screen.getByPlaceholderText('Enter media title'), {
      target: { value: 'Youth Video Highlight' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Write a short description about this moment'),
      { target: { value: 'Highlights video from campus drive.' } },
    );
    await user.click(await screen.findByRole('button', { name: 'Volunteering' }));
    await user.click(screen.getByRole('button', { name: /Tags/i }));
    await user.click(screen.getByRole('checkbox', { name: 'NYV' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(
      screen.getByRole('heading', { level: 2, name: 'Video Content' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Upload Video File' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByText('Drop video file here')).toBeInTheDocument();
    expect(screen.getByText('File type: MP4, MOV. Max 200MB')).toBeInTheDocument();
    expect(screen.getByText('CREATOR DETAILS')).toBeInTheDocument();
    expect(screen.getByLabelText('Creator Name')).toHaveValue('');
    expect(screen.getByLabelText('Location')).toBeInTheDocument();
    expect(screen.queryByLabelText('Creator Type')).not.toBeInTheDocument();
    expect(screen.getByText('Upload Profile Image')).toBeInTheDocument();

    // Switch to Add Video URL
    await user.click(screen.getByRole('tab', { name: 'Add Video URL' }));
    fireEvent.change(
      screen.getByPlaceholderText('Paste YouTube or direct video URL'),
      { target: { value: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' } },
    );
    fireEvent.change(screen.getByLabelText('Creator Name'), {
      target: { value: 'Sneha Verma' },
    });
    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'New Delhi' },
    });

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Author & Publishing Details',
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Publish' }));

    const saved = listStoredMediaItems('42');
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      mediaType: 'video_gallery',
      title: 'Youth Video Highlight',
      videoSource: 'url',
      videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      videoCreatorName: 'Sneha Verma',
      creatorLocation: 'New Delhi',
      status: 'Pending',
    });
  });
});
