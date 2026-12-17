import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CreateNewStoryModal } from '@/components/admin/create/CreateNewStoryModal';

const mockPush = jest.fn();
const mockReplace = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
}));

jest.mock('@/lib/navigation/return-nav', () => ({
  markReturnParent: jest.fn(),
}));

const { markReturnParent } = jest.requireMock('@/lib/navigation/return-nav') as {
  markReturnParent: jest.Mock;
};

describe('CreateNewStoryModal', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockReplace.mockClear();
    markReturnParent.mockClear();
  });

  it('pushes to create written story and marks my-stories as return parent', async () => {
    const user = userEvent.setup();

    render(
      <CreateNewStoryModal
        open
        onClose={jest.fn()}
        managementTypeParam="article"
      />,
    );

    await user.click(
      screen.getByRole('link', { name: /Written Story/i }),
    );

    expect(markReturnParent).toHaveBeenCalledWith('/my-stories?type=article');
    expect(mockPush).toHaveBeenCalledWith('/create-written-story?type=article');
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('renders Media (Photos/Videos) card linking to Upload Media page', () => {
    render(
      <CreateNewStoryModal
        open
        onClose={jest.fn()}
        managementTypeParam="article"
      />,
    );

    const mediaLink = screen.getByRole('link', {
      name: /Media \(Photos\/Videos\)/i,
    });
    expect(mediaLink).toHaveAttribute('href', '/upload-media?type=article');
    expect(mediaLink).toHaveTextContent('Upload Media');
  });

  it('closes on Escape and when MutationObserver removes is-open class', async () => {
    const onClose = jest.fn();
    const { rerender } = render(
      <CreateNewStoryModal
        open={false}
        onClose={onClose}
        managementTypeParam="article"
      />,
    );

    await waitFor(() => {
      expect(document.getElementById('create-new-story-modal')).toBeInTheDocument();
    });
    rerender(
      <CreateNewStoryModal
        open
        onClose={onClose}
        managementTypeParam="article"
      />,
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    const backdrop = document.getElementById('create-new-story-modal');
    expect(backdrop).not.toBeNull();
    await act(async () => {
      backdrop?.classList.remove('is-open');
    });
    await waitFor(() => {
      expect(onClose.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
  });
});
