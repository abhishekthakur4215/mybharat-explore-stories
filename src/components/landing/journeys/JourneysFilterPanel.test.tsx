import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  EMPTY_JOURNEY_FILTERS,
  type JourneyFiltersState,
} from '@/data/journey-filters';
import { JourneysFilterPanel } from './JourneysFilterPanel';
import {
  fetchMasterDistrictsForStates,
  fetchMasterStates,
} from '@/lib/api/states-districts';

jest.mock('@/lib/api/states-districts', () => ({
  ...jest.requireActual('@/lib/api/states-districts'),
  fetchMasterStates: jest.fn(),
  fetchMasterDistrictsForStates: jest.fn(),
}));

jest.mock('@/lib/api/written-story-categories', () => ({
  ...jest.requireActual('@/lib/api/written-story-categories'),
  getWrittenStoryCategoryTagsMap: jest.fn().mockResolvedValue({
    Volunteering: ['Community Action', 'Youth Leadership'],
    Education: ['Learning'],
  }),
}));

const mockFetchStates = jest.mocked(fetchMasterStates);
const mockFetchDistricts = jest.mocked(fetchMasterDistrictsForStates);

function renderPanel(
  appliedFilters: JourneyFiltersState = EMPTY_JOURNEY_FILTERS,
) {
  const onClose = jest.fn();
  const onApply = jest.fn();
  const view = render(
    <JourneysFilterPanel
      open
      appliedFilters={appliedFilters}
      onClose={onClose}
      onApply={onApply}
    />,
  );
  return { onClose, onApply, view };
}

describe('JourneysFilterPanel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchStates.mockResolvedValue([
      { id: 1, name: 'MAHARASHTRA', lgdcode: 27 },
      { id: 2, name: 'GUJARAT', lgdcode: 24 },
    ]);
    mockFetchDistricts.mockResolvedValue([
      { id: 11, name: 'PUNE', state_id: 1, lgdcode: 11 },
      { id: 12, name: 'MUMBAI', state_id: 1, lgdcode: 12 },
      { id: 12, name: 'MUMBAI', state_id: 1, lgdcode: 12 },
    ]);
  });

  it('does not render or fetch filter options while closed', () => {
    render(
      <JourneysFilterPanel
        open={false}
        appliedFilters={EMPTY_JOURNEY_FILTERS}
        onClose={jest.fn()}
        onApply={jest.fn()}
      />,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mockFetchStates).not.toHaveBeenCalled();
  });

  it('searches and applies selected states, then closes the dialog', async () => {
    const user = userEvent.setup();
    const { onClose, onApply } = renderPanel();

    const stateSearch = await screen.findByRole('searchbox', {
      name: 'Search states...',
    });
    await user.type(stateSearch, 'guj');
    expect(screen.getByRole('option', { name: 'Gujarat' })).toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: 'Maharashtra' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('option', { name: 'Gujarat' }));
    await user.clear(stateSearch);
    await user.click(screen.getByRole('option', { name: 'Maharashtra' }));
    await user.click(screen.getByRole('button', { name: 'Apply filters' }));

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        ...EMPTY_JOURNEY_FILTERS,
        states: ['Gujarat', 'Maharashtra'],
      }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('loads unique districts for selected states and discards them when all states are cleared', async () => {
    const user = userEvent.setup();
    const { onApply } = renderPanel();

    await user.click(
      await screen.findByRole('option', { name: 'Maharashtra' }),
    );
    await user.click(screen.getByRole('button', { name: /District/i }));

    expect(
      await screen.findByRole('option', { name: 'Mumbai' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('option', { name: 'Mumbai' })).toHaveLength(1);
    expect(mockFetchDistricts).toHaveBeenCalledWith([1]);

    await user.click(screen.getByRole('option', { name: 'Pune' }));
    await user.click(screen.getByRole('button', { name: /^State/ }));
    await user.click(screen.getByRole('option', { name: 'Maharashtra' }));
    await user.click(screen.getByRole('button', { name: 'Apply filters' }));

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        ...EMPTY_JOURNEY_FILTERS,
        states: [],
        districts: [],
      }),
    );
  });

  it('shows state-load failures and lets the user cancel without applying draft changes', async () => {
    const user = userEvent.setup();
    mockFetchStates.mockRejectedValueOnce(new Error('offline'));
    const { onClose, onApply } = renderPanel({
      ...EMPTY_JOURNEY_FILTERS,
      categories: ['Education'],
    });

    expect(
      await screen.findByText('Unable to load states. Please try again.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onApply).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('applies date-range edits and closes on Escape while restoring page scrolling', async () => {
    const user = userEvent.setup();
    const { onClose, onApply, view } = renderPanel();
    await screen.findByRole('option', { name: 'Maharashtra' });
    await user.click(screen.getByRole('button', { name: /Date Range/i }));

    const from = screen.getByLabelText('From');
    const to = screen.getByLabelText('To');
    fireEvent.change(from, { target: { value: '2026-01-01' } });
    fireEvent.change(to, { target: { value: '2026-02-01' } });
    await user.click(screen.getByRole('button', { name: 'Apply filters' }));

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        dateFrom: '2026-01-01',
        dateTo: '2026-02-01',
      }),
    );
    view.rerender(
      <JourneysFilterPanel
        open={false}
        appliedFilters={EMPTY_JOURNEY_FILTERS}
        onClose={onClose}
        onApply={onApply}
      />,
    );
    expect(document.body.style.overflow).toBe('');
  });

  it('notifies the parent on Escape and restores page scrolling on unmount', async () => {
    const { onClose, view } = renderPanel();
    await screen.findByRole('option', { name: 'Maharashtra' });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(document.body.style.overflow).toBe('');
  });
});
