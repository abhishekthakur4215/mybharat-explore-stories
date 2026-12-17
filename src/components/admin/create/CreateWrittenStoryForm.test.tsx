import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CreateWrittenStoryForm } from '@/components/admin/create/written-story-form/CreateWrittenStoryForm';
import { WrittenStoryStepAuthor } from '@/components/admin/create/written-story-form/WrittenStoryStepAuthor';
import { WrittenStoryStepContent } from '@/components/admin/create/written-story-form/WrittenStoryStepContent';
import { WrittenStoryStepDetails } from '@/components/admin/create/written-story-form/WrittenStoryStepDetails';
import type { UseWrittenStoryFormResult } from '@/components/admin/create/written-story-form/useWrittenStoryForm';
import { buildWrittenStoryFormIds } from '@/components/admin/create/written-story-form/utils';
import { AppProvider } from '@/contexts/context';
import { getArticle } from '@/lib/api/articles';
import {
  fetchMasterDistricts,
  fetchMasterStates,
} from '@/lib/api/states-districts';
import { getWrittenStoryCategoryTagsMap } from '@/lib/api/written-story-categories';
import { encodeArticleIdParam } from '@/lib/id-crypto';

let mockSearch = new URLSearchParams();
const mockReplaceBrowserSearchParams = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
  usePathname: () => '/create-written-story',
  useSearchParams: () => mockSearch,
}));

jest.mock('@/lib/url/replace-browser-url', () => ({
  replaceBrowserSearchParams: (...args: unknown[]) =>
    mockReplaceBrowserSearchParams(...args),
}));

jest.mock('@/lib/api/states-districts', () => ({
  fetchMasterDistricts: jest.fn().mockResolvedValue([]),
  fetchMasterStates: jest.fn().mockResolvedValue([]),
  formatMasterName: (n: string) => n,
}));

jest.mock('@/lib/api/written-story-categories', () => ({
  getWrittenStoryCategoryTagsMap: jest.fn().mockResolvedValue({
    Education: ['Literacy', 'Youth'],
  }),
}));

jest.mock('@/lib/api/articles', () => ({
  createArticle: jest.fn(),
  getArticle: jest.fn(),
  updateArticle: jest.fn(),
}));

jest.mock('@/components/admin/create/StoryRichTextEditor', () => ({
  StoryRichTextEditor: ({
    id,
    value,
    onChange,
  }: {
    id: string;
    value: string;
    onChange: (html: string) => void;
  }) => (
    <textarea
      id={id}
      aria-label="Rich Text Mock"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));

function renderForm() {
  return render(
    <AppProvider>
      <CreateWrittenStoryForm />
    </AppProvider>,
  );
}

function makeMockForm(
  overrides: Partial<UseWrittenStoryFormResult> = {},
): UseWrittenStoryFormResult {
  return {
    step: 1,
    isEditMode: false,
    invalidToken: false,
    isBlog: false,
    myStoriesHref: '/my-stories',
    loadingArticle: false,
    loadError: null,
    submitting: false,
    isSavingDraft: false,
    isSubmitting: false,
    submitError: null,
    successToast: null,
    draftSaved: false,
    isDraftDisabled: false,
    ids: buildWrittenStoryFormIds('test-form'),
    errors: {},
    setErrors: jest.fn(),
    statesLoading: false,
    districtsLoading: false,
    stateLocked: false,
    districtLocked: false,
    storyCategories: ['Education'],
    stateOptions: [{ id: 8, label: 'Maharashtra' }],
    districtOptions: [{ id: 52, label: 'Pune' }],
    categoryTagOptions: ['Literacy', 'Youth'],
    tagsTriggerLabel: 'Select tags',
    storyType: 'Article',
    setStoryType: jest.fn(),
    title: 'Sample Title',
    setTitle: jest.fn(),
    shortDescription: 'Sample summary text',
    setShortDescription: jest.fn(),
    category: 'Education',
    tags: ['Literacy'],
    tagsMenuOpen: false,
    tagsControlRef: { current: null },
    coverFiles: [],
    setCoverFiles: jest.fn(),
    setArticleUploadPath: jest.fn(),
    blogCoverImagePath: '',
    coverUploading: false,
    handleCoverFilesChange: jest.fn(),
    authorBio: '',
    setAuthorBio: jest.fn(),
    authorBioPlain: '',
    setAuthorBioPlain: jest.fn(),
    body: '<p>Body</p>',
    setBody: jest.fn(),
    authorName: 'Asha',
    authorType: 'youth',
    state: '8',
    district: '52',
    onStateChange: jest.fn(),
    onDistrictChange: jest.fn(),
    publishDate: '2026-07-01',
    clearFieldError: jest.fn(),
    toggleTag: jest.fn(),
    selectCategory: jest.fn(),
    setTags: jest.fn(),
    setTagsMenuOpen: jest.fn(),
    goBack: jest.fn(),
    goNext: jest.fn(),
    onPublish: jest.fn(),
    onSaveDraft: jest.fn(),
    setSubmitError: jest.fn(),
    setSuccessToast: jest.fn(),
    ...overrides,
  };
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

  it('renders invalid token, loading, and load error guards', async () => {
    mockSearch = new URLSearchParams('id=bad-token');
    const rBad = renderForm();
    expect(screen.getByText('Invalid or expired link')).toBeInTheDocument();
    rBad.unmount();

    mockSearch = new URLSearchParams(`id=${encodeArticleIdParam(27)}&type=article`);
    (getArticle as jest.Mock).mockImplementationOnce(() => new Promise(() => {}));
    const rLoad = renderForm();
    expect(screen.getByText('Loading article…')).toBeInTheDocument();
    rLoad.unmount();

    (getArticle as jest.Mock).mockRejectedValueOnce(new Error('Fetch failed'));
    renderForm();
    expect(await screen.findByText('Fetch failed')).toBeInTheDocument();
    mockSearch = new URLSearchParams();
  });

  it('interacts with Step 1 Details, Step 2 Content, and Step 3 Author controls and errors', async () => {
    const user = userEvent.setup();
    (fetchMasterStates as jest.Mock).mockResolvedValue([]);
    (fetchMasterDistricts as jest.Mock).mockResolvedValue([]);
    (getWrittenStoryCategoryTagsMap as jest.Mock).mockResolvedValue({
      Education: ['Literacy', 'Youth'],
    });

    const form1 = makeMockForm({
      tagsMenuOpen: true,
      errors: {
        storyType: 'Story type error',
        title: 'Title error',
        shortDescription: 'Desc error',
        category: 'Cat error',
        tags: 'Tags error',
        authorBio: 'Bio error',
      },
    });
    const r1 = render(<WrittenStoryStepDetails form={form1} />);
    const titleInput = screen.getByLabelText(/Story Title/i);
    fireEvent.change(titleInput, { target: { value: 'Hello  world' } });
    fireEvent.paste(titleInput, {
      clipboardData: { getData: () => 'Pasted title' },
    });
    fireEvent.change(screen.getByLabelText(/Short Description/i), {
      target: { value: 'Updated short summary text' },
    });
    fireEvent.change(screen.getByLabelText('Author bio'), {
      target: { value: 'Bio text' },
    });
    await user.click(screen.getByRole('button', { name: 'Education' }));
    await user.click(screen.getByRole('button', { name: /Tags/i }));
    const tagOpt = screen.getByRole('checkbox', { name: 'Youth' });
    await user.click(tagOpt);
    fireEvent.keyDown(tagOpt, { key: 'Enter' });
    fireEvent.keyDown(tagOpt, { key: ' ' });
    await user.click(screen.getByRole('button', { name: 'Remove Literacy' }));
    expect(form1.setTags).toHaveBeenCalled();
    expect(form1.clearFieldError).toHaveBeenCalled();
    r1.unmount();

    // Step 2: Article & Blog copy + error + onChange
    const form2 = makeMockForm({
      isBlog: true,
      errors: { body: 'Body is required' },
    });
    const r2 = render(<WrittenStoryStepContent form={form2} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Body is required');
    fireEvent.change(screen.getByLabelText('Rich Text Mock'), {
      target: { value: '<p>Updated</p>' },
    });
    expect(form2.setBody).toHaveBeenCalledWith('<p>Updated</p>');
    await user.click(screen.getByRole('button', { name: /Back/i }));
    await user.click(screen.getByRole('button', { name: /Next/i }));
    expect(form2.goBack).toHaveBeenCalled();
    expect(form2.goNext).toHaveBeenCalled();
    r2.unmount();

    // Step 3: editable vs disabled draft + error/success toasts
    const form3 = makeMockForm({
      isDraftDisabled: false,
      errors: {
        authorName: 'Author missing',
        authorType: 'Type missing',
        state: 'State missing',
        district: 'District missing',
        publishDate: 'Date missing',
      },
      submitError: 'Submit failed toast',
      successToast: 'Saved toast',
    });
    const r3 = render(<WrittenStoryStepAuthor form={form3} />);
    fireEvent.focus(screen.getByLabelText(/Author Name/i));
    fireEvent.change(screen.getByLabelText(/State/i), {
      target: { value: '8' },
    });
    fireEvent.change(screen.getByLabelText(/District/i), {
      target: { value: '52' },
    });
    await user.click(screen.getByRole('button', { name: 'Save as Draft' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(form3.onStateChange).toHaveBeenCalledWith('8');
    expect(form3.onDistrictChange).toHaveBeenCalledWith('52');
    expect(form3.onSaveDraft).toHaveBeenCalled();
    expect(form3.onPublish).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Close notification' }));
    expect(form3.setSubmitError).toHaveBeenCalledWith(null);
    r3.unmount();

    const form3Disabled = makeMockForm({
      isDraftDisabled: true,
      successToast: 'Saved ok',
    });
    render(<WrittenStoryStepAuthor form={form3Disabled} />);
    await user.click(screen.getByRole('button', { name: 'Save as Draft' }));
    expect(
      await screen.findByText(/Save as draft is disabled/i),
    ).toBeInTheDocument();
  });
});
