import { fireEvent, render, screen } from '@testing-library/react';

import type { ModerationSubmissionRow } from '@/types/moderation';

import {
  ModerationDecisionsProvider,
  useModerationDecisions,
} from './ModerationDecisionsContext';

const sampleRow: ModerationSubmissionRow = {
  id: 'row-1',
  entityId: '1',
  srNo: 1,
  title: 'Test Row',
  storyType: 'Article',
  category: 'Youth',
  submittedBy: 'Abhishek',
  submittedOn: '2026-10-10',
  queue: 'pending',
  published: false,
  views: 0,
  likes: 0,
  href: '/stories/1',
  reviewHref: '/review-submission/article/1',
  editHref: '/create-written-story?edit=1',
  previewPayload: null,
};

function Consumer() {
  const {
    ready,
    decisions,
    approve,
    disapprove,
    clearDecisions,
    resolvePendingRows,
    resolveApprovedRows,
  } = useModerationDecisions();

  return (
    <div>
      <span data-testid="ready">{String(ready)}</span>
      <span data-testid="count">{Object.keys(decisions).length}</span>
      <span data-testid="pending-len">
        {resolvePendingRows([sampleRow]).length}
      </span>
      <span data-testid="approved-len">
        {resolveApprovedRows([]).length}
      </span>
      <button type="button" onClick={() => approve(sampleRow)}>
        approve
      </button>
      <button type="button" onClick={() => disapprove(sampleRow)}>
        disapprove
      </button>
      <button type="button" onClick={() => clearDecisions()}>
        clear
      </button>
    </div>
  );
}

describe('ModerationDecisionsContext', () => {
  it('throws outside ModerationDecisionsProvider', () => {
    const errSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    expect(() => render(<Consumer />)).toThrow(
      'useModerationDecisions must be used within ModerationDecisionsProvider',
    );
    errSpy.mockRestore();
  });

  it('supports approve, disapprove, resolvePendingRows, resolveApprovedRows, and clearDecisions', () => {
    render(
      <ModerationDecisionsProvider>
        <Consumer />
      </ModerationDecisionsProvider>,
    );

    expect(screen.getByTestId('ready')).toHaveTextContent('true');
    expect(screen.getByTestId('count')).toHaveTextContent('0');

    fireEvent.click(screen.getByText('approve'));
    expect(screen.getByTestId('count')).toHaveTextContent('1');
    expect(screen.getByTestId('pending-len')).toHaveTextContent('0');
    expect(screen.getByTestId('approved-len')).toHaveTextContent('1');

    fireEvent.click(screen.getByText('disapprove'));
    expect(screen.getByTestId('approved-len')).toHaveTextContent('0');

    fireEvent.click(screen.getByText('clear'));
    expect(screen.getByTestId('count')).toHaveTextContent('0');
  });
});
