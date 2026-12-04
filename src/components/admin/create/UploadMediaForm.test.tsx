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
    user: { userId: 42, name: 'Sneha Verma' },
    isLogin: true,
    isLoading: false,
    login: jest.fn(),
    logout: jest.fn(),
  }),
}));

const mockFetchMasterStates = jest.fn().mockResolvedValue([]);

jest.mock('@/lib/api/states-districts', () => ({
  fetchMasterStates: () => mockFetchMasterStates(),
  fetchMasterDistricts: jest.fn().mockResolvedValue([]),
  formatMasterName: (value: string) => value,
}));

describe('UploadMediaForm', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockPush.mockClear();
    mockFetchMasterStates.mockClear();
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

  it('renders Step 1 with Media Title placeholder "Enter media title" and validates required fields', async () => {
    const user = userEvent.setup();
    render(<UploadMediaForm />);

    await waitFor(() => expect(mockFetchMasterStates).toHaveBeenCalled());

    expect(
      screen.getByRole('heading', { level: 1, name: 'Upload Media' }),
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter media title')).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('Write a short description about this moment'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Media title is required.')).toBeInTheDocument();
    expect(screen.getByText('Description is required.')).toBeInTheDocument();
    expect(
      screen.getByText('Select at least one category or tag.'),
    ).toBeInTheDocument();
  });

  it('completes Steps 1, 2, 3 and publishes media to My Stories Media tab', async () => {
    const user = userEvent.setup();
    render(<UploadMediaForm />);

    await waitFor(() => expect(mockFetchMasterStates).toHaveBeenCalled());

    await user.type(
      screen.getByPlaceholderText('Enter media title'),
      'Youth Rally Album',
    );
    await user.type(
      screen.getByPlaceholderText('Write a short description about this moment'),
      'Photos from the youth campaign rally.',
    );
    await user.click(screen.getByRole('button', { name: 'Volunteering' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));

    // Step 2: Upload Media
    expect(
      screen.getByRole('heading', { level: 2, name: 'Upload Media' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Drop file here')).toBeInTheDocument();
    expect(
      screen.getByText('File type: JPG PNG Max size: 5 MB'),
    ).toBeInTheDocument();

    // Require at least one image before advancing.
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      screen.getByText('Upload at least one image.'),
    ).toBeInTheDocument();

    const fileInput = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const imageFile = new File(['img-bytes'], 'Event.jpg', {
      type: 'image/jpeg',
    });
    fireEvent.change(fileInput, { target: { files: [imageFile] } });

    expect(await screen.findByText('Event.jpg')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));

    // Step 3: Creator & Publishing Details
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Creator & Publishing Details',
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Creator Name')).toHaveValue('Sneha Verma');
    expect(screen.getByLabelText('Creator Type')).toBeInTheDocument();
    expect(screen.getByLabelText('State')).toBeInTheDocument();
    expect(screen.getByLabelText('District')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Choose publish date' }),
    ).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText('Creator Type'),
      'MY Bharat Volunteer',
    );
    await user.click(screen.getByRole('button', { name: 'Save as Draft' }));
    expect(screen.getByText('Draft saved successfully.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Publish' }));

    const saved = listStoredMediaItems('42');
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      title: 'Youth Rally Album',
      description: 'Photos from the youth campaign rally.',
      categories: ['Volunteering'],
      creatorName: 'Sneha Verma',
      creatorType: 'MY Bharat Volunteer',
      status: 'Pending',
    });
    expect(saved[0].files.map((f) => f.name)).toEqual(['Event.jpg']);
    expect(mockPush).toHaveBeenCalledWith(
      '/my-stories?type=media&msg=Media%20submitted%20for%20review%20successfully.',
    );
  });
});
