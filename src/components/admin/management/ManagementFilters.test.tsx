import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  DateRangeFilter,
  MultiSelectFilter,
} from './ManagementFilters';

describe('MultiSelectFilter', () => {
  it('shows the selected label and toggles options with pointer and keyboard', async () => {
    const user = userEvent.setup();
    const onToggle = jest.fn();
    const onOpen = jest.fn();
    render(
      <MultiSelectFilter
        filterKey="category"
        label="Category"
        options={['All', 'Health', 'Education']}
        optionLabels={{ Health: 'Health stories' }}
        selected={['Health']}
        open
        onOpen={onOpen}
        onToggle={onToggle}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Health stories' }),
    ).toHaveAttribute('aria-expanded', 'true');
    const listbox = screen.getByRole('listbox', { name: 'Category' });
    expect(within(listbox).queryByRole('option', { name: 'All' })).toBeNull();
    expect(
      within(listbox).getByRole('option', { name: 'Health stories' }),
    ).toHaveAttribute('aria-selected', 'true');

    await user.click(within(listbox).getByRole('option', { name: 'Education' }));
    expect(onToggle).toHaveBeenCalledWith('category', 'Education');

    const healthOption = within(listbox).getByRole('option', {
      name: 'Health stories',
    });
    healthOption.focus();
    await user.keyboard('{Enter}');
    expect(onToggle).toHaveBeenLastCalledWith('category', 'Health');
    await user.keyboard(' ');
    expect(onToggle).toHaveBeenLastCalledWith('category', 'Health');
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('shows the section label for no selections and a selection count for multiple values', () => {
    const props = {
      filterKey: 'status' as const,
      label: 'Status',
      options: ['Published', 'Draft'],
      open: false,
      onOpen: jest.fn(),
      onToggle: jest.fn(),
    };
    const { rerender } = render(
      <MultiSelectFilter {...props} selected={[]} />,
    );
    expect(screen.getByRole('button', { name: 'Status' })).toBeInTheDocument();

    rerender(
      <MultiSelectFilter {...props} selected={['Published', 'Draft']} />,
    );
    expect(
      screen.getByRole('button', { name: 'Status (2)' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

describe('DateRangeFilter', () => {
  it('selects and clears dates through the accessible calendar controls', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    render(
      <DateRangeFilter
        dateFrom="2024-06-01"
        dateTo="2024-06-25"
        open
        onOpen={jest.fn()}
        onChange={onChange}
      />,
    );

    const openFromCalendar = screen.getByRole('button', {
      name: 'Open From calendar',
    });
    await user.click(openFromCalendar);
    const calendar = screen.getByRole('dialog', { name: 'From calendar' });
    await user.click(
      within(calendar).getByRole('button', { name: '2024-06-20' }),
    );
    expect(onChange).toHaveBeenCalledWith('dateFrom', '2024-06-20');
    expect(screen.queryByRole('dialog', { name: 'From calendar' })).toBeNull();

    await user.click(openFromCalendar);
    await user.click(
      within(screen.getByRole('dialog', { name: 'From calendar' })).getByRole(
        'button',
        { name: 'Clear' },
      ),
    );
    expect(onChange).toHaveBeenLastCalledWith('dateFrom', '');
  });

  it('opens and closes the range controls from the trigger', async () => {
    const user = userEvent.setup();
    const onOpen = jest.fn();
    const { rerender } = render(
      <DateRangeFilter
        dateFrom=""
        dateTo=""
        open={false}
        onOpen={onOpen}
        onChange={jest.fn()}
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Date Range' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger);
    expect(onOpen).toHaveBeenCalledTimes(1);

    rerender(
      <DateRangeFilter
        dateFrom=""
        dateTo=""
        open
        onOpen={onOpen}
        onChange={jest.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Date Range' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByText('From')).toBeInTheDocument();
    expect(screen.getByText('To')).toBeInTheDocument();
  });
});
