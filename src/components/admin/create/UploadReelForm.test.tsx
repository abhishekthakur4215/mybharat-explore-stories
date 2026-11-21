import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UploadReelForm } from '@/components/admin/create/UploadReelForm';
import { postReel } from '@/lib/api/reels';

jest.mock('@/lib/api/reels', () => ({
  ...jest.requireActual('@/lib/api/reels'),
  isReelsApiConfigured: jest.fn(() => true),
  postReel: jest.fn(),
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

const mockPostReel = postReel as jest.Mock;

describe('UploadReelForm blog category and tags', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPostReel.mockResolvedValue('Reel saved.');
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
});
