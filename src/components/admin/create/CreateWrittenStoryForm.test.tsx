import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CreateWrittenStoryForm } from '@/components/admin/create/written-story-form/CreateWrittenStoryForm';
import { AppProvider } from '@/contexts/context';

function renderForm() {
  return render(
    <AppProvider>
      <CreateWrittenStoryForm />
    </AppProvider>,
  );
}

describe('CreateWrittenStoryForm', () => {
  it('keeps user on step 1 when required fields are incomplete', async () => {
    const user = userEvent.setup();
    renderForm();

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
    renderForm();
    expect(screen.getByLabelText(/Story type/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Story Title/i)).toBeInTheDocument();
  });

  it('switches to Blog fields in-app without leaving the page', async () => {
    const user = userEvent.setup();
    renderForm();

    expect(screen.getByLabelText(/Short Description/i)).toBeInTheDocument();
    expect(screen.getByText(/^Tags$/i)).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /^Blog$/i }));

    expect(screen.queryByLabelText(/Short Description/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Tags$/i)).not.toBeInTheDocument();
    expect(
      screen.getByLabelText(/Author Bio/i),
    ).toBeInTheDocument();
    const authorBioField = screen.getByLabelText(/Author Bio/i);
    expect(authorBioField.tagName).toBe('TEXTAREA');
    expect(
      screen.queryByRole('button', { name: 'Bold' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Cover Image Upload/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Blog$/i })).not.toBeInTheDocument();
  });

  it('applies additive UX4G classes on step footer actions', () => {
    renderForm();

    const heading = screen.getByRole('heading', {
      name: /Create Written Story/i,
    });
    expect(heading.className).toMatch(/ux4g-text/);
    expect(heading.className).toMatch(/ux4g-fs-28/);

    const titleInput = screen.getByLabelText(/Story Title/i);
    expect(titleInput.className).toMatch(/ux4g-input-input/);
    expect(titleInput.closest('.ux4g-input')).not.toBeNull();

    const nextBtn = screen.getByRole('button', { name: /^Next$/i });
    expect(nextBtn.className).toMatch(/ux4g-btn/);
    expect(nextBtn.className).toMatch(/ux4g-btn-primary/);
    expect(nextBtn.className).toMatch(/ux4g-btn-md/);

    const backLink = screen.getByRole('link', { name: /Back/i });
    expect(backLink.className).toMatch(/ux4g-btn/);
    expect(backLink.className).toMatch(/ux4g-btn-secondary/);
  });
});
