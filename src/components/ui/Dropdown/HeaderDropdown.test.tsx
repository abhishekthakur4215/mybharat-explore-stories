import { act, fireEvent, render, screen } from '@testing-library/react';

import { Dropdown } from './HeaderDropdown';

describe('HeaderDropdown', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('opens/closes on click, outside click, and hover timers, including submenus and action items', () => {
    jest.useFakeTimers();
    const onLeafAction = jest.fn();
    const onNestedAction = jest.fn();

    render(
      <div>
        <button type="button">Outside</button>
        <Dropdown
          item={{
            name: 'Explore',
            item: [
              { name: 'All Stories', href: '/explore' },
              { name: 'Action Item', onClick: onLeafAction },
              {
                name: 'Categories',
                item: [
                  { name: 'Youth Link', href: '/explore?cat=youth' },
                  { name: 'Nested Action', onClick: onNestedAction },
                ],
              },
            ],
          }}
        />
      </div>,
    );

    const trigger = screen.getByRole('button', { name: 'Explore' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.mouseEnter(trigger.closest('.header-dropdown')!);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    fireEvent.mouseLeave(trigger.closest('.header-dropdown')!);
    act(() => {
      jest.advanceTimersByTime(130);
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.mouseEnter(trigger.closest('.header-dropdown')!);
    fireEvent.mouseLeave(trigger.closest('.header-dropdown')!);
    fireEvent.mouseEnter(trigger.closest('.header-dropdown')!);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // Toggle submenu
    const subTrigger = screen.getByRole('button', { name: 'Categories' });
    fireEvent.click(subTrigger);
    expect(subTrigger).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByRole('menuitem', { name: 'Youth Link' }),
    ).toHaveAttribute('href', '/explore?cat=youth');

    fireEvent.click(screen.getByRole('menuitem', { name: 'Nested Action' }));
    expect(onNestedAction).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    // Reopen via click and toggle submenu twice + close via trigger
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const sub2 = screen.getByRole('button', { name: 'Categories' });
    fireEvent.click(sub2);
    fireEvent.click(sub2);
    expect(sub2).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(screen.getByRole('menuitem', { name: 'Action Item' }));
    expect(onLeafAction).toHaveBeenCalledTimes(1);

    // Reopen and click outside
    fireEvent.click(trigger);
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Outside' }));
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    // Reopen and close via trigger click
    fireEvent.click(trigger);
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});
