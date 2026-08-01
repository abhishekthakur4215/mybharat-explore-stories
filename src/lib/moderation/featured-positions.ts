import { FEATURED_ACTIVE_LIMIT_PER_TYPE } from '@/lib/api/featured-config';

export type FeaturedPositionOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

/**
 * Build featured position dropdown options for a category.
 * Positions are shared across content types (blog, article, podcast).
 * Occupied slots are shown but marked unavailable; the current slot stays selectable.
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
    const isOccupied = occupied.has(position);
    const isCurrent = currentPosition === position;
    options.push({
      value: String(position),
      label: isOccupied
        ? `Position ${position} (not available)`
        : isCurrent
          ? `Position ${position} (assigned to this story)`
          : `Position ${position} (available)`,
      disabled: isOccupied,
    });
  }

  return options;
}

export function isFeaturedPositionAvailable(
  position: number,
  occupiedPositions: number[],
  currentPosition?: number,
): boolean {
  if (!Number.isFinite(position) || position < 1) return false;
  const occupied = new Set(
    occupiedPositions.filter((value) => value !== currentPosition),
  );
  return !occupied.has(position);
}

export function availableFeaturedPositionOptions(
  options: FeaturedPositionOption[],
): FeaturedPositionOption[] {
  return options.filter((option) => !option.disabled);
}
