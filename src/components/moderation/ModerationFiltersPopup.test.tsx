import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  fetchMasterDistrictsForStates,
  fetchMasterStates,
} from '@/lib/api/states-districts';
import type { ModerationFiltersState } from '@/types/moderation';

import { ModerationFiltersPopup } from './ModerationFiltersPopup';

jest.mock('@/lib/api/states-districts', () => ({
  fetchMasterDistrictsForStates: jest.fn(),
  fetchMasterStates: jest.fn(),
  formatMasterName: (name: string) =>
    name
      .trim()
      .toLowerCase()
      .replace(/\b([a-z])/g, (char) => char.toUpperCase()),
}));

const fetchStatesMock = jest.mocked(fetchMasterStates);
const fetchDistrictsMock = jest.mocked(fetchMasterDistrictsForStates);

const emptyFilters: ModerationFiltersState = {
  states: [],
  districts: [],
  userTypes: ['Youth'],
  dateFrom: '',
  dateTo: '',
  mbpId: '',
  userName: '',
  country: '',
  postCode: '',
  title: '',
  category: '',
  publishStatus: '',
};

describe('ModerationFiltersPopup', () => {
  beforeEach(() => {
    fetchStatesMock.mockReset();
    fetchDistrictsMock.mockReset();
    fetchStatesMock.mockResolvedValue([
      { id: 8, name: 'MAHARASHTRA', lgdcode: 27 },
    ]);
    fetchDistrictsMock.mockResolvedValue([
      { id: 52, name: 'PUNE', state_id: 8, lgdcode: 521 },
    ]);
  });

  it('does not render or fetch data while closed', () => {
    render(
      <ModerationFiltersPopup
        open={false}
        appliedFilters={emptyFilters}
        onClose={jest.fn()}
        onApply={jest.fn()}
      />,
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(fetchStatesMock).not.toHaveBeenCalled();
  });

  it('loads, searches, selects, and applies location and text filters', async () => {
    const user = userEvent.setup();
    const onApply = jest.fn();
    const onClose = jest.fn();
    render(
      <ModerationFiltersPopup
        open
        appliedFilters={emptyFilters}
        onClose={onClose}
        onApply={onApply}
      />,
    );

    const stateList = await screen.findByRole('listbox');
    const stateSearch = screen.getByRole('searchbox', {
      name: 'Search states...',
    });
    await user.type(stateSearch, 'mah');
    await user.click(
      within(stateList).getByRole('option', { name: 'Maharashtra' }),
    );

    await waitFor(() => {
      expect(fetchDistrictsMock).toHaveBeenCalledWith([8]);
    });
    await user.click(screen.getByRole('button', { name: /District/ }));
    const districtList = screen.getByRole('listbox');
    await user.click(
      within(districtList).getByRole('option', { name: 'Pune' }),
    );

    await user.click(screen.getByRole('button', { name: /Submitted by/ }));
    await user.type(
      screen.getByRole('searchbox', {
        name: 'Search by submitter name...',
      }),
      'Asha',
    );
    await user.click(screen.getByRole('button', { name: 'Apply filters' }));

    expect(onApply).toHaveBeenCalledWith({
      ...emptyFilters,
      states: ['Maharashtra'],
      districts: ['Pune'],
      userTypes: [],
      userName: 'Asha',
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('hides location sections when requested and cancels drafts', async () => {
    const user = userEvent.setup();
    const onApply = jest.fn();
    const onClose = jest.fn();
    render(
      <ModerationFiltersPopup
        open
        appliedFilters={emptyFilters}
        hideLocationFilters
        onClose={onClose}
        onApply={onApply}
      />,
    );

    expect(
      screen.queryByRole('button', { name: 'State' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Submitted by/ }));
    const input = screen.getByRole('searchbox', {
      name: 'Search by submitter name...',
    });
    await user.type(input, 'Draft name');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onApply).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(fetchStatesMock).toHaveBeenCalledTimes(1);
    });
  });

  it('shows a helpful message when the state master cannot be loaded', async () => {
    fetchStatesMock.mockRejectedValueOnce(new Error('offline'));
    render(
      <ModerationFiltersPopup
        open
        appliedFilters={emptyFilters}
        onClose={jest.fn()}
        onApply={jest.fn()}
      />,
    );

    expect(
      await screen.findByText('Unable to load states. Please try again.'),
    ).toBeInTheDocument();
  });

  it('covers unchecking options, district empty state, date range, MBP ID, and wheel scroll locking', async () => {
    const user = userEvent.setup();
    const onApply = jest.fn();
    render(
      <ModerationFiltersPopup
        open
        appliedFilters={emptyFilters}
        onClose={jest.fn()}
        onApply={onApply}
      />,
    );

    const listbox = await screen.findByRole('listbox');
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: 30 }));
    fireEvent.wheel(document.body, { deltaY: 40 });
    fireEvent.wheel(listbox, { deltaY: 40 });

    await user.click(screen.getByRole('button', { name: /District/ }));
    expect(
      await screen.findByText('Select a state to see districts.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /State/ }));
    const mahOption = await screen.findByRole('option', {
      name: 'Maharashtra',
    });
    await user.click(mahOption);
    await user.click(mahOption);
    await user.click(mahOption);

    await user.click(screen.getByRole('button', { name: /MBP ID/ }));
    await user.type(
      screen.getByRole('searchbox', { name: 'Search by MBP ID...' }),
      'MBP-99',
    );

    await user.click(screen.getByRole('button', { name: /Date Range/ }));
    await user.click(screen.getByRole('button', { name: 'Open From calendar' }));
    await user.click(await screen.findByRole('button', { name: 'Today' }));
    await user.click(screen.getByRole('button', { name: 'Open To calendar' }));
    await user.click(await screen.findByRole('button', { name: 'Today' }));

    await user.click(screen.getByRole('button', { name: 'Apply filters' }));
    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        states: ['Maharashtra'],
        mbpId: 'MBP-99',
      }),
    );
  });

  it('shows an error message when the district master fails to load', async () => {
    const user = userEvent.setup();
    fetchDistrictsMock.mockRejectedValue(new Error('district failure'));
    render(
      <ModerationFiltersPopup
        open
        appliedFilters={emptyFilters}
        onClose={jest.fn()}
        onApply={jest.fn()}
      />,
    );

    const mahOption = await screen.findByRole('option', {
      name: 'Maharashtra',
    });
    await user.click(mahOption);
    await user.click(screen.getByRole('button', { name: /District/ }));
    expect(
      await screen.findByText('Unable to load districts. Please try again.'),
    ).toBeInTheDocument();
  });
});
