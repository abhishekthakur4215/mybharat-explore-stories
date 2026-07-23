import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ValidatedDateInput } from '@/components/admin/create/ValidatedDateInput';

describe('ValidatedDateInput', () => {
  it('lets day 23 type without auto-padding 2 to 02', async () => {
    const user = userEvent.setup();
    render(
      <ValidatedDateInput
        id="filter-day"
        value=""
        onChange={jest.fn()}
        futureOnly={false}
      />,
    );

    const input = screen.getByPlaceholderText('dd/mm/yyyy');
    await user.click(input);
    await user.keyboard('2');
    expect(input).toHaveValue('2');
    await user.keyboard('3');
    expect(input).toHaveValue('23');
  });

  it('never allows 33/33/3333 or 22/22/2222', async () => {
    const user = userEvent.setup();
    render(
      <ValidatedDateInput
        id="filter-invalid"
        value=""
        onChange={jest.fn()}
        futureOnly={false}
      />,
    );

    const input = screen.getByPlaceholderText('dd/mm/yyyy');
    await user.click(input);
    await user.keyboard('33333333');
    expect(input).not.toHaveValue('33/33/3333');
    expect((input as HTMLInputElement).value).not.toMatch(/^33\//);

    await user.clear(input);
    await user.keyboard('22222222');
    expect((input as HTMLInputElement).value).not.toMatch(/^22\/22/);
    expect((input as HTMLInputElement).value.startsWith('22/02')).toBe(true);
  });

  it('pads unambiguous month digit 2 to 02 after a complete day', async () => {
    const user = userEvent.setup();
    render(
      <ValidatedDateInput
        id="filter-month"
        value=""
        onChange={jest.fn()}
        futureOnly={false}
      />,
    );

    const input = screen.getByPlaceholderText('dd/mm/yyyy');
    await user.click(input);
    await user.keyboard('152');
    expect(input).toHaveValue('15/02');
  });

  it('commits a complete future date as ISO', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    const future = new Date();
    future.setFullYear(future.getFullYear() + 1);
    const yyyy = future.getFullYear();
    const mm = String(future.getMonth() + 1).padStart(2, '0');
    const dd = String(future.getDate()).padStart(2, '0');

    render(
      <ValidatedDateInput id="publish" value="" onChange={onChange} />,
    );

    const input = screen.getByPlaceholderText('dd/mm/yyyy');
    await user.click(input);
    await user.keyboard(`${dd}${mm}${yyyy}`);
    expect(onChange).toHaveBeenCalledWith(`${yyyy}-${mm}-${dd}`);
  });

  it('rejects year digits that cannot fit 1900–2100', async () => {
    const user = userEvent.setup();
    render(
      <ValidatedDateInput
        id="filter-year"
        value=""
        onChange={jest.fn()}
        futureOnly={false}
      />,
    );

    const input = screen.getByPlaceholderText('dd/mm/yyyy');
    await user.click(input);
    await user.keyboard('01013');
    expect(input).toHaveValue('01/01');
  });

  it('keeps a partial draft visible on blur instead of reverting', async () => {
    const user = userEvent.setup();
    render(
      <ValidatedDateInput
        id="partial"
        value="2026-01-15"
        onChange={jest.fn()}
        futureOnly={false}
      />,
    );

    const input = screen.getByPlaceholderText('dd/mm/yyyy');
    await user.click(input);
    await user.clear(input);
    await user.keyboard('1203');
    expect(input).toHaveValue('12/03');
    await user.tab();
    expect(input).toHaveValue('12/03');
  });
});
