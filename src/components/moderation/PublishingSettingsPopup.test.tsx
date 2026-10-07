import { render, screen } from '@testing-library/react';

import { PublishingSettingsPopup } from '@/components/moderation/PublishingSettingsPopup';
import type { ModerationSubmissionRow } from '@/types/moderation';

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

  it('applies additive UX4G classes on Cancel and Save', () => {
    render(
      <PublishingSettingsPopup
        open
        row={sampleRow}
        onClose={jest.fn()}
        onSave={jest.fn()}
      />,
    );

    const cancelBtn = screen.getByRole('button', { name: /^Cancel$/i });
    expect(cancelBtn.className).toMatch(/ux4g-btn/);
    expect(cancelBtn.className).toMatch(/ux4g-btn-secondary/);
    expect(cancelBtn.className).toMatch(/ux4g-btn-md/);

    const saveBtn = screen.getByRole('button', { name: /Save as Draft/i });
    expect(saveBtn.className).toMatch(/ux4g-btn/);
    expect(saveBtn.className).toMatch(/ux4g-btn-primary/);
    expect(saveBtn.className).toMatch(/ux4g-btn-md/);
  });
});
