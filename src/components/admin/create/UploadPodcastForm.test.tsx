import { render, screen } from '@testing-library/react';

import { UploadPodcastForm } from '@/components/admin/create/UploadPodcastForm';
import { AppProvider } from '@/contexts/context';

describe('UploadPodcastForm', () => {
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
});
