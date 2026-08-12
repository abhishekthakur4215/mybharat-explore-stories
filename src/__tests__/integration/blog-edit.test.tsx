import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rest } from 'msw';
import { useSearchParams } from 'next/navigation';

import { CreateWrittenStoryForm } from '@/components/admin/create/written-story-form/CreateWrittenStoryForm';
import { AppProvider } from '@/contexts/context';
import { samplePendingBlogItem } from '@/fixtures/blog';
import { encodeBlogIdParam } from '@/lib/id-crypto';
import { server } from '@/mocks/server';

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
  usePathname: () => '/create-written-story',
  useSearchParams: jest.fn(() => new URLSearchParams()),
  useParams: () => ({}),
  redirect: jest.fn(),
  notFound: jest.fn(),
}));

const mockUseSearchParams = useSearchParams as jest.Mock;

function renderEditForm() {
  return render(
    <AppProvider>
      <CreateWrittenStoryForm />
    </AppProvider>,
  );
}

describe('blog edit flow', () => {
  beforeEach(() => {
    mockUseSearchParams.mockReturnValue(
      new URLSearchParams(
        `id=${encodeBlogIdParam(samplePendingBlogItem.blog_id)}`,
      ),
    );
  });

  it('rejects plain numeric edit id', () => {
    mockUseSearchParams.mockReturnValue(
      new URLSearchParams(`id=${samplePendingBlogItem.blog_id}`),
    );

    renderEditForm();

    expect(screen.getByText(/Invalid or expired link/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Open the story again from My Stories/i),
    ).toBeInTheDocument();
  });

  it('loads blog via fetch-blog-details and shows edit UI', async () => {
    let detailsBody: { blog_id?: number } | undefined;
    server.use(
      rest.post('https://wp.test/fetch-blog-details', async (req, res, ctx) => {
        detailsBody = (await req.json()) as { blog_id?: number };
        return res(
          ctx.json({
            status_code: 200,
            data: {
              ...samplePendingBlogItem,
              blog_cover_image: '/blogs/blog_images/cover.webp',
              author_bio: '<p>Author bio for edit</p>',
            },
          }),
        );
      }),
    );

    renderEditForm();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Edit Written Story/i }),
      ).toBeInTheDocument();
    });

    expect(detailsBody).toEqual({
      blog_id: samplePendingBlogItem.blog_id,
    });

    expect(screen.getByRole('radio', { name: /^Blog$/i })).toBeChecked();
    expect(screen.queryByRole('radio', { name: /^Article$/i })).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByLabelText(/Story Title/i)).toHaveValue(
        samplePendingBlogItem.blog_title,
      );
    });

    expect(screen.getByLabelText(/Author Bio/i)).toBeInTheDocument();
  });

  it('saves edits via update-blog with blog_id and content fields', async () => {
    const user = userEvent.setup();
    let updateBody: Record<string, unknown> | undefined;

    server.use(
      rest.post('https://wp.test/fetch-blog-details', async (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 200,
            data: {
              ...samplePendingBlogItem,
              blog_cover_image: '/blogs/blog_images/cover.webp',
              author_bio: '<p>Author bio for edit</p>',
              author_state_id: '8',
              author_city_id: '200',
              blog_description:
                '<p>Body content that is long enough to pass written story validation on publish.</p>',
            },
          }),
        ),
      ),
      rest.post('https://wp.test/update-blog', async (req, res, ctx) => {
        updateBody = (await req.json()) as Record<string, unknown>;
        return res(
          ctx.json({
            status_code: 200,
            message: 'Updated',
            data: samplePendingBlogItem,
          }),
        );
      }),
    );

    renderEditForm();

    await waitFor(() => {
      expect(screen.getByLabelText(/Story Title/i)).toHaveValue(
        samplePendingBlogItem.blog_title,
      );
    });

    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Story Content/i }),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Author & Publishing Details/i }),
      ).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole('button', { name: /^(Submit|Publish)$/i }),
    );

    await waitFor(() => {
      expect(updateBody).toEqual(
        expect.objectContaining({
          blog_id: samplePendingBlogItem.blog_id,
          blog_title: samplePendingBlogItem.blog_title,
          blog_status: 3,
        }),
      );
      expect(Object.keys(updateBody ?? {}).sort()).toEqual([
        'author_bio',
        'blog_cover_image',
        'blog_description',
        'blog_id',
        'blog_status',
        'blog_title',
        'category_id',
        'category_name',
        'posted_date',
      ]);
      expect(updateBody?.posted_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });
});
