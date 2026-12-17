import { fireEvent, render, screen } from '@testing-library/react';

let mockPathname = '/pending-submissions';
let mockFrom: string | null = null;

jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useSearchParams: () => ({
    get: (key: string) => (key === 'from' ? mockFrom : null),
  }),
}));

import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DragHandleIcon,
  ModerationApproveIcon,
  ModerationCheckIcon,
  ModerationChevronIcon,
  ModerationClockIcon,
  ModerationDeleteIcon,
  ModerationDisapproveIcon,
  ModerationFilterIcon,
  ModerationRejectIcon,
  ModerationStarFilledIcon,
  ModerationStarIcon,
  ModerationTrendUpIcon,
  ModerationViewIcon,
} from './ModerationIcons';
import { ModerationSidebar } from './ModerationSidebar';

describe('ModerationSidebar & ModerationIcons', () => {
  beforeEach(() => {
    mockPathname = '/pending-submissions';
    mockFrom = null;
  });

  it('renders ModerationSidebar navigation, collapse/expand, and mobile drawer', () => {
    render(<ModerationSidebar />);

    // Pending is active
    const pendingLink = screen.getByRole('link', { name: /Pending/i });
    expect(pendingLink).toHaveAttribute('aria-current', 'page');

    // Collapse via brand button
    fireEvent.click(screen.getAllByRole('button', { name: 'Collapse sidebar' })[0]);
    expect(
      screen.getByRole('button', { name: 'Expand sidebar' }),
    ).toBeInTheDocument();

    // Expand back and collapse via fab
    fireEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Collapse sidebar' })[1],
    );
    expect(
      screen.getByRole('button', { name: 'Expand sidebar' }),
    ).toBeInTheDocument();

    // Mobile drawer open -> Escape close -> reopen -> backdrop close -> reopen -> close btn
    fireEvent.click(
      screen.getByRole('button', { name: 'Open moderator navigation' }),
    );
    expect(
      screen.getByRole('button', { name: 'Close moderator navigation' }),
    ).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(
      screen.queryByRole('button', { name: 'Close moderator navigation' }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Open moderator navigation' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Close moderator navigation' }),
    );
    expect(
      screen.queryByRole('button', { name: 'Close moderator navigation' }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Open moderator navigation' }),
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'Close sidebar' })[0]);
    expect(
      screen.queryByRole('button', { name: 'Close moderator navigation' }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Open moderator navigation' }),
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'Close sidebar' })[1]);
    expect(
      screen.queryByRole('button', { name: 'Close moderator navigation' }),
    ).not.toBeInTheDocument();
  });

  it('highlights Pending or Approved on /review-submission based on from param and trailing slash', () => {
    mockPathname = '/review-submission/article/1/';
    mockFrom = 'approved';
    const { rerender } = render(<ModerationSidebar />);
    expect(screen.getByRole('link', { name: /Approved/i })).toHaveAttribute(
      'aria-current',
      'page',
    );

    mockFrom = null;
    rerender(<ModerationSidebar />);
    expect(screen.getByRole('link', { name: /Pending/i })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('renders all ModerationIcons', () => {
    const { container } = render(
      <div>
        <ModerationChevronIcon className="c" />
        <ModerationFilterIcon className="c" />
        <ModerationViewIcon className="c" />
        <ModerationApproveIcon className="c" />
        <ModerationDeleteIcon className="c" />
        <ModerationDisapproveIcon className="c" />
        <ModerationStarIcon className="c" />
        <ModerationStarFilledIcon className="c" />
        <ModerationClockIcon className="c" />
        <ModerationCheckIcon className="c" />
        <ModerationRejectIcon className="c" />
        <ModerationTrendUpIcon className="c" />
        <ChevronLeftIcon className="c" />
        <ChevronRightIcon className="c" />
        <DragHandleIcon className="c" />
        <ArrowUpIcon className="c" />
        <ArrowDownIcon className="c" />
      </div>,
    );

    expect(container.querySelectorAll('.c').length).toBe(17);
  });
});
