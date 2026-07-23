import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CreateWrittenStoryForm } from '@/components/admin/create/CreateWrittenStoryForm';

describe('CreateWrittenStoryForm', () => {
  it('keeps user on step 1 when required fields are incomplete', async () => {
    const user = userEvent.setup();
    render(<CreateWrittenStoryForm />);

    expect(
      screen.getByRole('heading', { name: 'Story Details' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Next$/i }));

    expect(
      screen.getByRole('heading', { name: 'Story Details' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Story title is required/i)).toBeInTheDocument();
  });

  it('shows step 1 landmark content', () => {
    render(<CreateWrittenStoryForm />);
    expect(screen.getByLabelText(/Story type/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Story Title/i)).toBeInTheDocument();
  });

  it('applies additive UX4G classes on step footer actions', () => {
    render(<CreateWrittenStoryForm />);

    const nextBtn = screen.getByRole('button', { name: /^Next$/i });
    expect(nextBtn.className).toMatch(/ux4g-btn/);
    expect(nextBtn.className).toMatch(/ux4g-btn-primary/);
    expect(nextBtn.className).toMatch(/ux4g-btn-md/);

    const backLink = screen.getByRole('link', { name: /Back/i });
    expect(backLink.className).toMatch(/ux4g-btn/);
    expect(backLink.className).toMatch(/ux4g-btn-secondary/);
  });
});
