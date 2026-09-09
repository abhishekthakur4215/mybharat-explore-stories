import { act, render, screen } from '@testing-library/react';

import {
  SECTION_IN_VIEW_ROOT_MARGIN,
  useSectionInView,
} from '@/hooks/useSectionInView';

type TriggerableObserver = IntersectionObserver & {
  callback: IntersectionObserverCallback;
  options?: IntersectionObserverInit;
  target: Element | null;
  trigger: (isIntersecting?: boolean) => void;
};

function installTriggerableObserver() {
  const instances: TriggerableObserver[] = [];

  class IntersectionObserverMock {
    callback: IntersectionObserverCallback;
    options?: IntersectionObserverInit;
    target: Element | null = null;
    root = null;
    rootMargin: string;
    thresholds = [0];
    observe = jest.fn((target: Element) => {
      this.target = target;
    });
    unobserve = jest.fn();
    disconnect = jest.fn();
    takeRecords = () => [];
    trigger(isIntersecting = true) {
      const entry = {
        isIntersecting,
        target: this.target ?? document.createElement('div'),
      } as IntersectionObserverEntry;
      this.callback([entry], this as unknown as IntersectionObserver);
    }

    constructor(
      callback: IntersectionObserverCallback,
      options?: IntersectionObserverInit,
    ) {
      this.callback = callback;
      this.options = options;
      this.rootMargin = options?.rootMargin ?? '';
      instances.push(this as unknown as TriggerableObserver);
    }
  }

  window.IntersectionObserver =
    IntersectionObserverMock as unknown as typeof IntersectionObserver;
  return instances;
}

function Probe({ sectionId }: { sectionId?: string }) {
  const { ref, hasBeenVisible } = useSectionInView({ sectionId });
  return (
    <section ref={ref} id={sectionId}>
      {hasBeenVisible ? 'visible' : 'hidden'}
    </section>
  );
}

describe('useSectionInView', () => {
  const originalObserver = window.IntersectionObserver;

  afterEach(() => {
    window.IntersectionObserver = originalObserver;
    window.history.replaceState(null, '', '/');
  });

  it('stays hidden until the section intersects, using a 200px rootMargin', () => {
    const instances = installTriggerableObserver();
    render(<Probe sectionId="featured-stories" />);

    expect(screen.getByText('hidden')).toBeInTheDocument();
    expect(instances).toHaveLength(1);
    expect(instances[0]?.options?.rootMargin).toBe(SECTION_IN_VIEW_ROOT_MARGIN);
    expect(instances[0]?.observe).toHaveBeenCalled();

    instances[0]?.trigger(false);
    expect(screen.getByText('hidden')).toBeInTheDocument();

    act(() => {
      instances[0]?.trigger(true);
    });
    expect(screen.getByText('visible')).toBeInTheDocument();
    expect(instances[0]?.disconnect).toHaveBeenCalled();
  });

  it('does not observe again after the first visible pass', () => {
    const instances = installTriggerableObserver();
    render(<Probe sectionId="podcasts-section" />);

    act(() => {
      instances[0]?.trigger(true);
    });
    expect(screen.getByText('visible')).toBeInTheDocument();
    expect(instances).toHaveLength(1);

    act(() => {
      instances[0]?.trigger(true);
    });
    expect(instances[0]?.disconnect).toHaveBeenCalled();
    expect(screen.getByText('visible')).toBeInTheDocument();
  });

  it('treats a matching URL hash as already visible', () => {
    window.history.replaceState(null, '', '/#journeys-section');
    const instances = installTriggerableObserver();
    render(<Probe sectionId="journeys-section" />);

    expect(screen.getByText('visible')).toBeInTheDocument();
    expect(instances).toHaveLength(0);
  });
});
