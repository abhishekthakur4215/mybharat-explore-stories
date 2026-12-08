import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { UploadPodcastForm } from '@/components/admin/create/UploadPodcastForm';
import { AppProvider } from '@/contexts/context';

jest.mock('@/lib/api/written-story-categories', () => ({
  getWrittenStoryCategoryTagsMap: jest.fn(async () => ({
    Education: ['youth'],
  })),
}));

describe('UploadPodcastForm', () => {
  beforeEach(() => {
    jest.useRealTimers();
  });

  it('renders step 1 Podcast Details center section', () => {
    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );
    expect(
      screen.getByRole('heading', { name: 'Podcast Details' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Upload Podcast' }),
    ).toBeInTheDocument();
  });

  it('applies additive UX4G classes on step footer actions', () => {
    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );

    const heading = screen.getByRole('heading', { name: /Upload Podcast/i });
    expect(heading.className).toMatch(/ux4g-text/);
    expect(heading.className).toMatch(/ux4g-fs-28/);

    const titleInput = screen.getByLabelText(/Podcast Title/i);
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

  it('applies additive UX4G classes on thumbnail Upload control', () => {
    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );
    const uploadLabel = screen.getByText(/^Upload$/i).closest('label');
    expect(uploadLabel?.className).toMatch(/ux4g-btn/);
    expect(uploadLabel?.className).toMatch(/ux4g-btn-secondary/);
  });

  it('removes the middle guest on step 2 instead of the last guest', async () => {
    const user = userEvent.setup({ delay: null });
    render(
      <AppProvider>
        <UploadPodcastForm />
      </AppProvider>,
    );

    fireEvent.change(screen.getByLabelText(/Podcast Title/i), {
      target: { value: 'Youth Voices Weekly' },
    });
    fireEvent.change(screen.getByLabelText(/Short Description/i), {
      target: {
        value: 'A short introduction about this podcast episode.',
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Education' }));
    await user.click(screen.getByRole('button', { name: /^Next$/i }));

    expect(
      await screen.findByRole('heading', { name: 'Episode Information' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /\+ Add Guest/i }));
    await user.click(screen.getByRole('button', { name: /\+ Add Guest/i }));

    const nameInputs = screen.getAllByLabelText('Guest Name');
    expect(nameInputs).toHaveLength(3);
    fireEvent.change(nameInputs[0], { target: { value: 'First' } });
    fireEvent.change(nameInputs[1], { target: { value: 'Second' } });
    fireEvent.change(nameInputs[2], { target: { value: 'Third' } });

    await user.click(screen.getByRole('button', { name: 'Remove guest Second' }));

    expect(screen.getByDisplayValue('First')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Second')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('Third')).toBeInTheDocument();
    expect(screen.getByText('Guest 1 — First')).toBeInTheDocument();
    expect(screen.getByText('Guest 2 — Third')).toBeInTheDocument();
  });
});
