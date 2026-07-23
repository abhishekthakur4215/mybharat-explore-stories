import { render, screen } from '@testing-library/react';

import { ModerationStats } from '@/components/moderation/ModerationStats';
import { MODERATION_STAT_CARDS } from '@/data/moderation';

describe('ModerationStats', () => {
  it('renders card values', () => {
    const cards = MODERATION_STAT_CARDS.map((card) => ({
      ...card,
      value: '12',
      weekDelta: '+3',
    }));
    render(<ModerationStats cards={cards} />);
    expect(screen.getByLabelText('Moderation summary')).toBeInTheDocument();
    expect(screen.getAllByText('12')).toHaveLength(3);
    expect(screen.getAllByText('+3')).toHaveLength(3);
  });

  it('shows loading skeletons instead of values', () => {
    render(<ModerationStats cards={MODERATION_STAT_CARDS} loading />);
    expect(screen.getByLabelText('Moderation summary')).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(screen.getAllByText('Loading count')).toHaveLength(3);
  });

  it('applies additive UX4G card class on KPI cards', () => {
    render(<ModerationStats cards={MODERATION_STAT_CARDS} />);
    const cards = screen.getAllByRole('listitem');
    expect(cards.length).toBeGreaterThan(0);
    cards.forEach((card) => {
      expect(card.className).toMatch(/ux4g-card/);
      expect(card.className).toMatch(/ux4g-card-vertical/);
      expect(card.className).toMatch(/ux4g-bg-neutral-elevated/);
      expect(card.querySelector('.ux4g-card-body')).not.toBeNull();
    });

    const labels = screen.getAllByText(MODERATION_STAT_CARDS[0].label);
    expect(labels[0].className).toMatch(/ux4g-card-sub-title/);
    expect(labels[0].className).toMatch(/ux4g-text/);
    expect(labels[0].className).toMatch(/ux4g-fs-14/);

    const deltas = screen.getAllByText(MODERATION_STAT_CARDS[0].weekDelta);
    expect(deltas[0].className).toMatch(/ux4g-tag-tonal-success/);
  });
});
