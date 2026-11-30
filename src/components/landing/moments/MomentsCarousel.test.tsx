import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import { MomentsCarousel } from '@/components/landing/moments/MomentsCarousel';
import type { CommunityMoment } from '@/data/moments';

jest.mock('./MomentReelCard', () => ({
  MomentReelCard: ({ moment }: { moment: CommunityMoment }) => (
    <span data-testid="card">{moment.title}</span>
  ),
}));

const VIEWPORT_WIDTH = 1000;
const GAP = 16;
const CARD_WIDTH = (VIEWPORT_WIDTH - GAP * 3) / 4;
const STEP = CARD_WIDTH + GAP;
const CLONE_BUFFER = 4;

function makeMoments(count: number): CommunityMoment[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `m${i}`,
    tag: 'Tag',
    title: `Reel ${i}`,
    author: 'A',
    location: 'L',
    likes: '0',
    duration: '0s',
    imageSrc: '',
    imageAlt: '',
  }));
}

function track(): HTMLElement {
  return screen.getByRole('region', { name: 'Moments carousel' })
    .firstElementChild as HTMLElement;
}

/** Track position as a card index (0 = first leading clone). */
function trackIndex(): number {
  const match = track().style.transform.match(/translateX\((-?[\d.]+)px\)/);
  return Math.round(-Number(match?.[1] ?? 0) / STEP);
}

/** jsdom drops `propertyName` from TransitionEvent init, so set it by hand. */
function fireTransformEnd(element: Element) {
  const event = createEvent.transitionEnd(element);
  Object.defineProperty(event, 'propertyName', { value: 'transform' });
  fireEvent(element, event);
}

function activeDot(): number {
  return screen
    .getAllByRole('tab')
    .findIndex((dot) => dot.getAttribute('aria-selected') === 'true');
}

describe('MomentsCarousel infinite loop', () => {
  const originalOffsetWidth = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'offsetWidth',
  );

  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get: () => VIEWPORT_WIDTH,
    });
  });

  afterAll(() => {
    if (originalOffsetWidth) {
      Object.defineProperty(HTMLElement.prototype, 'offsetWidth', originalOffsetWidth);
    }
  });

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('keeps looping when transitionend never fires (reduced motion / background tab)', () => {
    render(<MomentsCarousel moments={makeMoments(4)} autoAdvance={false} />);
    const next = screen.getByRole('button', { name: 'Next moment' });

    for (let step = 1; step <= 10; step += 1) {
      fireEvent.click(next);
      act(() => {
        jest.advanceTimersByTime(700);
      });
      // Settled back onto a real card, never drifting into the empty area.
      expect(trackIndex()).toBeGreaterThanOrEqual(CLONE_BUFFER);
      expect(trackIndex()).toBeLessThan(CLONE_BUFFER + 4);
      expect(activeDot()).toBe(step % 4);
    }
  });

  it('auto-advance keeps the track inside the loop over many ticks', () => {
    render(<MomentsCarousel moments={makeMoments(4)} />);

    for (let tick = 1; tick <= 12; tick += 1) {
      act(() => {
        jest.advanceTimersByTime(4500);
      });
      // At most one step onto the trailing clone, never past it into empty space.
      expect(trackIndex()).toBeLessThanOrEqual(CLONE_BUFFER + 4);
      expect(activeDot()).toBe(tick % 4);
    }
  });

  it('ignores transitionend bubbling up from a card', () => {
    render(<MomentsCarousel moments={makeMoments(4)} autoAdvance={false} />);
    const prev = screen.getByRole('button', { name: 'Previous moment' });

    fireEvent.click(prev);
    // A card's hover transition finishing must not end the slide early...
    fireTransformEnd(screen.getAllByTestId('card')[0]);
    expect(trackIndex()).toBe(CLONE_BUFFER - 1);

    // ...only the track's own transform transition does.
    fireTransformEnd(track());
    expect(trackIndex()).toBe(CLONE_BUFFER + 3);
    expect(activeDot()).toBe(3);
  });

  it('renders UX4G carousel markup, opted out of the UX4G runtime script', () => {
    render(<MomentsCarousel moments={makeMoments(4)} autoAdvance={false} />);

    const viewport = screen.getByRole('region', { name: 'Moments carousel' });
    const root = viewport.parentElement as HTMLElement;
    expect(root).toHaveClass('ux4g-carousel');
    // Without this the UX4G runtime would bind its own click handlers and fight React.
    expect(root).toHaveAttribute('data-ux4g-init', 'true');
    expect(viewport).toHaveClass('ux4g-carousel-viewport');
    expect(track()).toHaveClass('ux4g-carousel-slides');
    expect(track().firstElementChild).toHaveClass('ux4g-carousel-slide');
    expect(screen.getByRole('button', { name: 'Previous moment' })).toHaveClass(
      'ux4g-carousel-arrow',
      'ux4g-carousel-arrow-prev',
    );
    expect(screen.getByRole('button', { name: 'Next moment' })).toHaveClass(
      'ux4g-carousel-arrow',
      'ux4g-carousel-arrow-next',
    );
    expect(screen.getByRole('tablist')).toHaveClass('ux4g-carousel-pagination');
    const dots = screen.getAllByRole('tab');
    expect(dots[0]).toHaveClass('ux4g-carousel-dot', 'is-active');
    expect(dots[1]).not.toHaveClass('is-active');
  });

  it('fills the clone buffer even with fewer reels than the buffer', () => {
    render(<MomentsCarousel moments={makeMoments(2)} autoAdvance={false} />);

    const titles = screen.getAllByTestId('card').map((el) => el.textContent);
    // 4 leading clones + 2 real + 4 trailing clones, all filled and in order.
    expect(titles).toEqual([
      'Reel 0', 'Reel 1', 'Reel 0', 'Reel 1',
      'Reel 0', 'Reel 1',
      'Reel 0', 'Reel 1', 'Reel 0', 'Reel 1',
    ]);
  });
});
