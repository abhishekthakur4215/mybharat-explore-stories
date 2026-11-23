const mockGet = jest.fn();

jest.mock('js-cookie', () => ({
  __esModule: true,
  default: { get: (...args: unknown[]) => mockGet(...args) },
}));

const mockSetPostLoginRedirectCookies = jest.fn();

jest.mock('@/utils/loginRedirect', () => ({
  setPostLoginRedirectCookies: (...args: unknown[]) =>
    mockSetPostLoginRedirectCookies(...args),
}));

jest.mock('@/utils/rememberLoginReturnUrl', () => ({
  portalLoginPageUrl: () => 'https://yuva-beta.mybharats.in/#login',
}));

jest.mock('@/constants/constants', () => ({
  CDN_BASE_URL: 'https://cdn-beta.mybharats.in',
  YUVA_API_BASE_URL: 'https://yuva-beta.mybharats.in',
  PLATFORM_BASE_URL: 'https://yuva-beta.mybharats.in',
  IDEA_SUBMISSION_ENABLED: true,
}));

describe('ideaSubmission', () => {
  beforeEach(() => {
    jest.resetModules();
    mockGet.mockReset();
    mockSetPostLoginRedirectCookies.mockReset();
    document.body.innerHTML = '';
    delete window.MybIdeaBox;
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('injects the idea-box script once from the CDN', async () => {
    const { loadIdeaSubmissionWidget } = await import('./ideaSubmission');

    const first = loadIdeaSubmissionWidget();
    const second = loadIdeaSubmissionWidget();

    const scripts = document.querySelectorAll(
      'script[src="https://cdn-beta.mybharats.in/mybharat/assets/idea_box/idea-box.js"]',
    );
    expect(scripts).toHaveLength(1);

    scripts[0]!.dispatchEvent(new Event('load'));
    window.MybIdeaBox = { open: jest.fn() };
    await expect(first).resolves.toBeUndefined();
    await expect(second).resolves.toBeUndefined();
  });

  it('opens MybIdeaBox when token cookie is present', async () => {
    mockGet.mockReturnValue('jwt-token');
    const open = jest.fn();
    window.MybIdeaBox = { open };
    const box = document.createElement('div');
    box.className = 'idea-submission-box';
    document.body.appendChild(box);

    const { openIdeaSubmissionPopup } = await import('./ideaSubmission');
    openIdeaSubmissionPopup();

    expect(open).toHaveBeenCalled();
    expect(box.getAttribute('data-open')).toBe('true');
  });

  it('closes the popup after a submission success event', async () => {
    jest.useFakeTimers();
    mockGet.mockReturnValue('jwt-token');
    window.MybIdeaBox = { open: jest.fn() };
    const box = document.createElement('div');
    box.className = 'idea-submission-box';
    document.body.appendChild(box);

    const { openIdeaSubmissionPopup } = await import('./ideaSubmission');
    openIdeaSubmissionPopup();
    box.dispatchEvent(new Event('idea-submission:submitted'));
    jest.advanceTimersByTime(800);

    expect(box.hasAttribute('data-open')).toBe(false);
  });

  it('closes the popup after the widget renders a success message', async () => {
    jest.useFakeTimers();
    mockGet.mockReturnValue('jwt-token');
    window.MybIdeaBox = { open: jest.fn() };
    const box = document.createElement('div');
    box.className = 'idea-submission-box';
    document.body.appendChild(box);

    const { openIdeaSubmissionPopup } = await import('./ideaSubmission');
    openIdeaSubmissionPopup();
    box.textContent = 'Idea submitted successfully';
    await Promise.resolve();
    jest.advanceTimersByTime(800);

    expect(box.hasAttribute('data-open')).toBe(false);
  });

  it('sets redirect cookies and skips widget when token cookie is missing', async () => {
    mockGet.mockReturnValue(undefined);
    const open = jest.fn();
    window.MybIdeaBox = { open };
    const { openIdeaSubmissionPopup } = await import('./ideaSubmission');
    openIdeaSubmissionPopup();

    expect(open).not.toHaveBeenCalled();
    expect(mockSetPostLoginRedirectCookies).toHaveBeenCalledWith(
      'https://yuva-beta.mybharats.in/idea-submission-box',
    );
    expect(document.cookie).toContain('target=IdeaSubmission');
  });

  it('does nothing when IDEA_SUBMISSION_ENABLED is false', async () => {
    jest.doMock('@/constants/constants', () => ({
      CDN_BASE_URL: 'https://cdn-beta.mybharats.in',
      YUVA_API_BASE_URL: 'https://yuva-beta.mybharats.in',
      IDEA_SUBMISSION_ENABLED: false,
    }));

    const { loadIdeaSubmissionWidget, openIdeaSubmissionPopup } =
      await import('./ideaSubmission');

    await loadIdeaSubmissionWidget();
    expect(
      document.querySelectorAll(
        'script[src="https://cdn-beta.mybharats.in/mybharat/assets/idea_box/idea-box.js"]',
      ),
    ).toHaveLength(0);

    const open = jest.fn();
    window.MybIdeaBox = { open };
    mockGet.mockReturnValue('jwt-token');
    openIdeaSubmissionPopup();
    expect(open).not.toHaveBeenCalled();
  });
});
