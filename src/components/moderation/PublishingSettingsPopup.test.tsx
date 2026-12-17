import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { PublishingSettingsPopup } from '@/components/moderation/PublishingSettingsPopup';
import { listAllFeatured } from '@/lib/api/featured';
import { EMPTY_PUBLISHING_SETTINGS } from '@/lib/moderation/publishing-settings';
import type { ModerationSubmissionRow } from '@/types/moderation';

jest.mock('@/lib/api/featured', () => ({
  ...jest.requireActual('@/lib/api/featured'),
  listAllFeatured: jest.fn().mockResolvedValue([]),
}));

const mockListAllFeatured = jest.mocked(listAllFeatured);

const sampleRow: ModerationSubmissionRow = {
  id: 'written-101',
  sourceId: '101',
  title: 'Learning Today, Leading Tomorrow',
  contentType: 'written',
  typeLabel: 'Written Story',
  submittedBy: 'Sneha Verma',
  userType: 'Youth',
  state: 'DELHI',
  district: 'New Delhi',
  dateLabel: '15 Jul 2026',
  dateIso: '2026-07-15',
  queue: 'approved',
  reviewHref: '/review-submission/written/101',
};

describe('PublishingSettingsPopup', () => {
  beforeEach(() => {
    mockListAllFeatured.mockReset().mockResolvedValue([]);
  });

  it('returns null when closed', () => {
    const { container } = render(
      <PublishingSettingsPopup
        open={false}
        row={sampleRow}
        onClose={jest.fn()}
        onSave={jest.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('disables featured toggle when the story is not published', () => {
    render(
      <PublishingSettingsPopup
        open
        row={sampleRow}
        isPublished={false}
        onClose={jest.fn()}
        onSave={jest.fn()}
      />,
    );

    expect(
      screen.getByRole('button', { name: /Featured Story/i }),
    ).toBeDisabled();
    expect(
      screen.getByText(/Publish this story using the Published toggle/i),
    ).toBeInTheDocument();
  });

  it('applies additive UX4G classes on Cancel and Save', () => {
    render(
      <PublishingSettingsPopup
        open
        row={sampleRow}
        isPublished
        onClose={jest.fn()}
        onSave={jest.fn()}
      />,
    );

    const cancelBtn = screen.getByRole('button', { name: /^Cancel$/i });
    expect(cancelBtn.className).toMatch(/ux4g-btn/);
    expect(cancelBtn.className).toMatch(/ux4g-btn-secondary/);
    expect(cancelBtn.className).toMatch(/ux4g-btn-md/);

    const saveBtn = screen.getByRole('button', { name: /^Save$/i });
    expect(saveBtn.className).toMatch(/ux4g-btn/);
    expect(saveBtn.className).toMatch(/ux4g-btn-primary/);
    expect(saveBtn.className).toMatch(/ux4g-btn-md/);
  });

  it('enables featured settings, validates the position, and saves the chosen slot', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(
      <PublishingSettingsPopup
        open
        row={sampleRow}
        isPublished
        initialSettings={EMPTY_PUBLISHING_SETTINGS}
        onClose={jest.fn()}
        onSave={onSave}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Featured Story' }));
    await waitFor(() => expect(mockListAllFeatured).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: 'Save Featured' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Select a featured position',
    );

    fireEvent.change(screen.getByRole('combobox', { name: 'Featured Position' }), {
      target: { value: '1' },
    });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Visible for days' }), {
      target: { value: '0' },
    });
    expect(
      screen.getByRole('spinbutton', { name: 'Visible for days' }),
    ).toHaveValue(1);
    fireEvent.change(
      screen.getByRole('spinbutton', { name: 'Visible for days' }),
      { target: { value: '2' } },
    );
    expect(
      screen.getByRole('spinbutton', { name: 'Visible for days' }),
    ).toHaveValue(2);

    fireEvent.click(screen.getByRole('button', { name: 'Save Featured' }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        sampleRow,
        expect.objectContaining({
          featuredStory: true,
          featuredPosition: '1',
          visibleDays: 2,
        }),
      );
    });
    expect(mockListAllFeatured).toHaveBeenCalledWith(
      expect.objectContaining({
        featured: true,
        include_expired: false,
      }),
      undefined,
      undefined,
      { revalidate: false },
    );
  });

  it('shows save failures and closes on Escape when idle', async () => {
    const onClose = jest.fn();
    const onSave = jest.fn().mockRejectedValue(new Error('Save unavailable'));
    render(
      <PublishingSettingsPopup
        open
        row={sampleRow}
        isPublished
        initialSettings={{
          ...EMPTY_PUBLISHING_SETTINGS,
          featuredStory: true,
          featuredPosition: '1',
        }}
        onClose={onClose}
        onSave={onSave}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save Featured' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Save unavailable',
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
