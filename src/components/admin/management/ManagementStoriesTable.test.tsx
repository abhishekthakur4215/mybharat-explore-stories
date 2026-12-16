import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { AdminStoryRow } from '@/data/admin-stories';

import {
  ManagementStoriesTable,
  type ManagementStoriesTableProps,
} from './ManagementStoriesTable';

const row: AdminStoryRow = {
  id: 'article-1',
  articleId: 1,
  title: 'A community story',
  type: 'Article',
  category: 'Community',
  createdBy: 'Asha',
  dateCreated: '01/01/2025',
  status: 'Draft',
  views: '—',
  likes: '—',
};

function renderTable(
  overrides: Partial<ManagementStoriesTableProps> = {},
) {
  const props: ManagementStoriesTableProps = {
    titleId: 'stories-heading',
    rows: [row],
    loading: false,
    error: null,
    safePage: 1,
    totalPages: 3,
    pageSize: 10,
    totalItems: 25,
    duplicatingId: null,
    onPageChange: jest.fn(),
    onPageSizeChange: jest.fn(),
    onDuplicate: jest.fn(),
    onEditRow: jest.fn(),
    ...overrides,
  };
  return {
    props,
    ...render(
      <>
        <h2 id={props.titleId}>My stories</h2>
        <ManagementStoriesTable {...props} />
      </>,
    ),
  };
}

describe('ManagementStoriesTable', () => {
  it('renders story actions and sends the selected row to callbacks', async () => {
    const user = userEvent.setup();
    const { props } = renderTable();

    const table = screen.getByRole('table', { name: 'Success stories list' });
    expect(within(table).getByText('A community story')).toBeInTheDocument();
    expect(
      within(table).getByRole('link', { name: 'Edit A community story' }),
    ).toBeInTheDocument();
    await user.click(
      within(table).getByRole('button', { name: 'Duplicate A community story' }),
    );
    expect(props.onDuplicate).toHaveBeenCalledWith(row);

    await user.click(
      within(table).getByRole('link', { name: 'Edit A community story' }),
    );
    expect(props.onEditRow).toHaveBeenCalledWith(row);
  });

  it('shows loading, error, and empty states without confusing them', () => {
    const { rerender } = renderTable({ rows: [], loading: true });
    expect(screen.getByText('Loading stories…')).toBeInTheDocument();

    rerender(
      <>
        <h2 id="stories-heading">My stories</h2>
        <ManagementStoriesTable
          {...{
            titleId: 'stories-heading',
            rows: [],
            loading: false,
            error: 'Could not load stories',
            safePage: 1,
            totalPages: 1,
            pageSize: 10,
            totalItems: 0,
            duplicatingId: null,
            onPageChange: jest.fn(),
            onPageSizeChange: jest.fn(),
            onDuplicate: jest.fn(),
          }}
        />
      </>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load stories');

    rerender(
      <>
        <h2 id="stories-heading">My stories</h2>
        <ManagementStoriesTable
          titleId="stories-heading"
          rows={[]}
          loading={false}
          error={null}
          safePage={1}
          totalPages={1}
          pageSize={10}
          totalItems={0}
          duplicatingId={null}
          onPageChange={jest.fn()}
          onPageSizeChange={jest.fn()}
          onDuplicate={jest.fn()}
        />
      </>,
    );
    expect(
      screen.getByText('No stories match the selected filters.'),
    ).toBeInTheDocument();
  });

  it('supports page navigation, page-size selection, and a nonblocking refresh indicator', async () => {
    const user = userEvent.setup();
    const { props, rerender } = renderTable({ safePage: 2, loading: true });

    expect(screen.getByRole('status')).toHaveTextContent('Updating…');
    expect(
      screen.getByRole('table').closest('[aria-busy="true"]'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Page 3' }));
    expect(props.onPageChange).toHaveBeenCalledWith(3);
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(props.onPageChange).toHaveBeenLastCalledWith(3);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Items per page' }), '50');
    expect(props.onPageSizeChange).toHaveBeenCalledWith(50);

    rerender(
      <>
        <h2 id="stories-heading">My stories</h2>
        <ManagementStoriesTable
          {...props}
          loading={false}
          safePage={3}
        />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Page 3' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
