import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SuccessStoriesManagement } from '@/components/admin/management/SuccessStoriesManagement';
import { ADMIN_STORY_ROWS } from '@/data/admin-stories';

describe('SuccessStoriesManagement', () => {
  it('renders title and static rows', () => {
    render(<SuccessStoriesManagement />);
    expect(
      screen.getByRole('heading', { name: /Success Stories Management/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(ADMIN_STORY_ROWS[0].title)).toBeInTheDocument();
    expect(
      screen.getByText(`of ${ADMIN_STORY_ROWS.length.toLocaleString('en-IN')} items`),
    ).toBeInTheDocument();
  });

  it('applies additive UX4G classes on create CTA, table, status, and actions', () => {
    render(<SuccessStoriesManagement />);

    const createBtn = screen.getByRole('button', { name: /Create New Story/i });
    expect(createBtn.className).toMatch(/ux4g-btn/);
    expect(createBtn.className).toMatch(/ux4g-btn-primary/);
    expect(createBtn.className).toMatch(/ux4g-btn-md/);

    const contentTypeFilter = screen.getByRole('button', { name: /Content Type/i });
    expect(contentTypeFilter.className).toMatch(/ux4g-btn-outline-primary/);

    const heading = screen.getByRole('heading', { name: /Success Stories Management/i });
    expect(heading.className).toMatch(/ux4g-text/);
    expect(heading.className).toMatch(/ux4g-fs-28/);

    const table = screen.getByRole('table', { name: /Success stories list/i });
    expect(table.className).toMatch(/ux4g-table/);
    expect(table.parentElement?.className).toMatch(/ux4g-table-responsive/);

    const firstStatus = screen.getAllByText(ADMIN_STORY_ROWS[0].status)[0];
    expect(firstStatus.className).toMatch(/ux4g-tag-tonal-neutral/);

    const viewBtn = screen.getByRole('button', {
      name: `View ${ADMIN_STORY_ROWS[0].title}`,
    });
    expect(viewBtn.className).toMatch(/ux4g-icon-btn/);
    expect(viewBtn.className).toMatch(/ux4g-icon-btn-outline-primary/);
    expect(viewBtn.className).toMatch(/ux4g-icon-btn-sm/);

    const pageSizeSelect = screen.getByLabelText(/Items per page/i);
    expect(pageSizeSelect.closest('.ux4g-page-size-select-wrapper')).not.toBeNull();
  });

  it('filters by multi-select content type', async () => {
    const user = userEvent.setup();
    render(<SuccessStoriesManagement />);

    await user.click(screen.getByRole('button', { name: /Content Type/i }));
    const menu = screen.getByRole('group', { name: 'Content Type' });
    await user.click(within(menu).getByText('Podcast'));

    expect(
      screen.queryByText('Learning Today, Leading Tomorrow'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('Bridging Cultures Through Art'),
    ).toBeInTheDocument();
  });
});
