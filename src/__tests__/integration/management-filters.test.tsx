import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SuccessStoriesManagement } from '@/components/admin/management/SuccessStoriesManagement';

describe('management filters integration', () => {
  it('filters draft rows via status multi-select', async () => {
    const user = userEvent.setup();
    render(<SuccessStoriesManagement />);

    await user.click(screen.getByRole('button', { name: /^Status$/i }));
    await user.click(
      within(screen.getByRole('group', { name: 'Status' })).getByText('Draft'),
    );

    expect(
      screen.queryByText('Learning Today, Leading Tomorrow'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Tech Innovations Transforming Healthcare/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/The Future of Renewable Energy/i),
    ).toBeInTheDocument();
  });
});
