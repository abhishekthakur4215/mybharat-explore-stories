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

  it('auto-fills and locks Step 3 Author & Publishing Details from profile and publishes media', async () => {
    const user = userEvent.setup();
    render(<UploadMediaForm />);

    await waitFor(() => expect(mockFetchMasterStates).toHaveBeenCalled());
    await waitFor(() => expect(mockFetchMasterDistricts).toHaveBeenCalledWith(5));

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

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Upload at least one image.')).toBeInTheDocument();

    const fileInput = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const imageFile = new File(['img-bytes'], 'Event.jpg', {
      type: 'image/jpeg',
    });
    fireEvent.change(fileInput, { target: { files: [imageFile] } });

    expect(await screen.findByText('Event.jpg')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));

    // Step 3: Author & Publishing Details (locked from profile)
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Author & Publishing Details',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'These details are auto-filled from your profile and cannot be edited.',
      ),
    ).toBeInTheDocument();

    const authorNameInput = screen.getByLabelText(/Author Name/i);
    expect(authorNameInput).toHaveValue('Aishwarya singh');
    expect(authorNameInput).toHaveAttribute('readonly');

    const authorTypeSelect = screen.getByLabelText(/Author Type/i);
    expect(authorTypeSelect).toHaveValue('youth');
    expect(authorTypeSelect).toBeDisabled();

    const stateSelect = screen.getByLabelText(/State/i);
    expect(stateSelect).toHaveValue('5');
    expect(stateSelect).toBeDisabled();

    const districtSelect = screen.getByLabelText(/District/i);
    expect(districtSelect).toHaveValue('101');
    expect(districtSelect).toBeDisabled();

    const calendarBtn = screen.getByRole('button', { name: /^Open calendar$/i });
    expect(calendarBtn).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Save as Draft' }));
    expect(screen.getByText('Draft saved successfully.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Publish' }));

    const saved = listStoredMediaItems('42');
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      title: 'Youth Rally Album',
      description: 'Photos from the youth campaign rally.',
      categories: ['Volunteering'],
      creatorName: 'Aishwarya singh',
      creatorType: 'youth',
      state: '5',
      district: '101',
      status: 'Pending',
    });
    expect(mockPush).toHaveBeenCalledWith(
      '/my-stories?type=media&msg=Media%20submitted%20for%20review%20successfully.',
    );
  });
});
