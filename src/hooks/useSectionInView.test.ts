import { act, renderHook } from '@testing-library/react';

import {
  SECTION_IN_VIEW_ROOT_MARGIN,
  useSectionInView,
} from './useSectionInView';

class TestIntersectionObserver implements IntersectionObserver {
  static instances: TestIntersectionObserver[] = [];

  readonly root: Element | Document | null = null;
  readonly rootMargin: string;
  readonly thresholds: ReadonlyArray<number>;
  observedElement: Element | null = null;
  disconnect = jest.fn();
  unobserve = jest.fn();

  constructor(
    private readonly callback: IntersectionObserverCallback,
    options: IntersectionObserverInit = {},
  ) {
    this.rootMargin = options.rootMargin ?? '0px';
    this.thresholds = Array.isArray(options.threshold)
      ? options.threshold
      : [options.threshold ?? 0];
    TestIntersectionObserver.instances.push(this);
  }

  observe = jest.fn((element: Element) => {
    this.observedElement = element;
  });

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  trigger(isIntersecting: boolean) {
    this.callback(
      [
        {
          isIntersecting,
          target: this.observedElement ?? document.createElement('div'),
        } as IntersectionObserverEntry,
      ],
      this,
    );
  }
}

describe('useSectionInView', () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(
    window,
    'IntersectionObserver',
  );

  beforeEach(() => {
    TestIntersectionObserver.instances = [];
    Object.defineProperty(window, 'IntersectionObserver', {
      configurable: true,
      value: TestIntersectionObserver,
    });
    window.history.replaceState({}, '', '/');
  });

  afterAll(() => {
    if (originalDescriptor) {
      Object.defineProperty(window, 'IntersectionObserver', originalDescriptor);
    } else {
      Reflect.deleteProperty(window, 'IntersectionObserver');
    }
  });

  it('waits for the observed section to intersect, then disconnects permanently', () => {
    const { result } = renderHook(() =>
      useSectionInView({ sectionId: 'journeys' }),
    );
    const element = document.createElement('section');

    act(() => result.current.ref(element));

    const observer = TestIntersectionObserver.instances[0];
    expect(observer.rootMargin).toBe(SECTION_IN_VIEW_ROOT_MARGIN);
    expect(observer.observe).toHaveBeenCalledWith(element);
    expect(result.current.hasBeenVisible).toBe(false);

    act(() => observer.trigger(false));
    expect(result.current.hasBeenVisible).toBe(false);
    act(() => observer.trigger(true));
    expect(result.current.hasBeenVisible).toBe(true);
    expect(observer.disconnect).toHaveBeenCalled();
  });

  it('starts visible when disabled and uses a matching deep-link hash', () => {
    const disabled = renderHook(() => useSectionInView({ enabled: false }));
    expect(disabled.result.current.hasBeenVisible).toBe(true);
    expect(TestIntersectionObserver.instances).toHaveLength(0);

    window.history.replaceState({}, '', '/#journeys?tab=stories');
    const deepLink = renderHook(() =>
      useSectionInView({ sectionId: 'journeys' }),
    );
    expect(deepLink.result.current.hasBeenVisible).toBe(true);
    expect(TestIntersectionObserver.instances).toHaveLength(0);
  });

  it('becomes visible on the custom tab event and cleans up observer/listeners', () => {
    const { result, unmount } = renderHook(() =>
      useSectionInView({ sectionId: 'journeys', rootMargin: '20px' }),
    );
    const element = document.createElement('section');
    act(() => result.current.ref(element));
    const observer = TestIntersectionObserver.instances[0];
    expect(observer.rootMargin).toBe('20px');

    window.history.replaceState({}, '', '/#journeys');
    act(() => {
      window.dispatchEvent(new Event('journeys:set-tab'));
    });
    expect(result.current.hasBeenVisible).toBe(true);
    expect(observer.disconnect).toHaveBeenCalled();

    unmount();
    expect(observer.disconnect).toHaveBeenCalled();
  });

  it('treats a missing IntersectionObserver implementation as visible', () => {
    Object.defineProperty(window, 'IntersectionObserver', {
      configurable: true,
      value: undefined,
    });
    const { result } = renderHook(() => useSectionInView());
    act(() => result.current.ref(document.createElement('div')));
    expect(result.current.hasBeenVisible).toBe(true);
  });
});
