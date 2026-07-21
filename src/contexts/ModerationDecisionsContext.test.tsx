import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  ModerationDecisionsProvider,
  useModerationDecisions,
} from '@/contexts/ModerationDecisionsContext';
import { samplePendingRow } from '@/fixtures/moderation';

function Probe() {
  const { ready, approve, disapprove, decisions, resolvePendingRows } =
    useModerationDecisions();
  const pending = resolvePendingRows([samplePendingRow]);
  return (
    <div>
      <span data-testid="ready">{String(ready)}</span>
      <span data-testid="pending-count">{pending.length}</span>
      <span data-testid="decision-status">
        {decisions[samplePendingRow.id]?.status ?? 'none'}
      </span>
      <button type="button" onClick={() => approve(samplePendingRow)}>
        Approve
      </button>
      <button type="button" onClick={() => disapprove(samplePendingRow)}>
        Reject
      </button>
    </div>
  );
}

describe('ModerationDecisionsProvider', () => {
  it('becomes ready and supports approve/reject', async () => {
    const user = userEvent.setup();
    render(
      <ModerationDecisionsProvider>
        <Probe />
      </ModerationDecisionsProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('ready')).toHaveTextContent('true'),
    );
    expect(screen.getByTestId('pending-count')).toHaveTextContent('1');

    await user.click(screen.getByRole('button', { name: 'Approve' }));
    expect(screen.getByTestId('decision-status')).toHaveTextContent('approved');
    expect(screen.getByTestId('pending-count')).toHaveTextContent('0');

    await user.click(screen.getByRole('button', { name: 'Reject' }));
    expect(screen.getByTestId('decision-status')).toHaveTextContent('rejected');
  });
});
