import { scrollToJourneysSection } from './scroll-to-journeys';

describe('scrollToJourneysSection', () => {
  let scrollTo: jest.SpyInstance;
  let callbacks: FrameRequestCallback[];
  let requestFrame: jest.SpyInstance;

  beforeEach(() => {
    document.body.innerHTML = '';
    scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    jest.spyOn(window, 'matchMedia').mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    });
    callbacks = [];
    requestFrame = jest
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => {
        callbacks.push(callback);
        return callbacks.length;
      });
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 100,
    });
    window.history.replaceState(null, '', '/success-stories/?keep=1');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  function addSection(includeHeading = true) {
    const header = document.createElement('header');
    header.className = 'site-header-font';
    header.getBoundingClientRect = () => ({
      ...document.createElement('div').getBoundingClientRect(),
      height: 80,
    });
    const section = document.createElement('section');
    section.id = 'journeys-section';
    section.getBoundingClientRect = () => ({
      ...document.createElement('div').getBoundingClientRect(),
      top: 500,
    });
    document.body.append(header, section);
    if (includeHeading) {
      const heading = document.createElement('h2');
      heading.id = 'journeys-section-heading';
      heading.getBoundingClientRect = () => ({
        ...document.createElement('div').getBoundingClientRect(),
        top: 500,
      });
      section.append(heading);
    }
    return section;
  }

  it('does nothing when the target section is missing', () => {
    scrollToJourneysSection('written');

    expect(scrollTo).not.toHaveBeenCalled();
    expect(requestFrame).not.toHaveBeenCalled();
  });

  it('updates the tab URL and dispatches tab events for a valid tab', () => {
    addSection();
    const setTab = jest.fn();
    window.addEventListener('journeys:set-tab', setTab);

    scrollToJourneysSection('podcasts');

    expect(window.location.pathname).toBe('/success-stories/');
    expect(window.location.search).toBe('?keep=1&tab=podcasts');
    expect(window.location.hash).toBe('#journeys-section');
    expect(setTab).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith(0, 504);
    window.removeEventListener('journeys:set-tab', setTab);
  });

  it('keeps the current query for an invalid tab and uses the section as its heading', () => {
    const section = addSection(false);
    section.getBoundingClientRect = () => ({
      ...document.createElement('div').getBoundingClientRect(),
      top: 300,
    });

    scrollToJourneysSection('not-a-tab' as never);

    expect(window.location.hash).toBe('#journeys-section');
    expect(window.location.search).toBe('?keep=1');
    expect(scrollTo).toHaveBeenCalledWith(0, 304);
  });

  it('uses the default sticky-header offset when no site header exists', () => {
    const section = addSection();
    document.querySelector('.site-header-font')?.remove();
    const heading = section.querySelector('h2');
    if (!heading) throw new Error('test setup did not create the heading');
    heading.getBoundingClientRect = () => ({
      ...document.createElement('div').getBoundingClientRect(),
      top: 300,
    });

    scrollToJourneysSection();

    expect(scrollTo).toHaveBeenCalledWith(0, 312);
  });

  it('animates scrolling when reduced motion is not requested', () => {
    addSection();
    jest.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    });
    const start = performance.now();

    scrollToJourneysSection();

    expect(requestFrame).toHaveBeenCalledTimes(1);
    callbacks[0]?.(start + 1000);
    expect(scrollTo).toHaveBeenCalledWith(0, expect.closeTo(504, 5));
    expect(callbacks).toHaveLength(1);
  });
});
