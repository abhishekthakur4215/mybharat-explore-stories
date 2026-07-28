import { FEATURED_ACTIVE_LIMIT_PER_TYPE } from '@/lib/api/featured-config';

export type FeaturedPositionOption = {
  value: string;
  label: string;
};

/**
 * Build featured position dropdown options, excluding slots taken by other items.
 * Always includes `currentPosition` when the row already owns a slot.
 */
export function buildFeaturedPositionOptions(
  occupiedPositions: number[],
  currentPosition?: number,
): FeaturedPositionOption[] {
  const occupied = new Set(
    occupiedPositions.filter((value) => value !== currentPosition),
  );
  const options: FeaturedPositionOption[] = [];

  for (let position = 1; position <= FEATURED_ACTIVE_LIMIT_PER_TYPE; position += 1) {
    if (occupied.has(position)) continue;
    options.push({ value: String(position), label: String(position) });
  }

  return options;
}
