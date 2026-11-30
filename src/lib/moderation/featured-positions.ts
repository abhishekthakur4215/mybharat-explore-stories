import { FEATURED_ACTIVE_LIMIT_PER_TYPE } from '@/lib/api/featured';

export type FeaturedPositionOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

/**
 * Build featured position dropdown options for homepage slots 1–`limit`
 * (3 for stories, 5 for reels). Occupied slots stay selectable and replace
 * the current occupant.
 */
export function buildFeaturedPositionOptions(
  occupiedPositions: number[],
  currentPosition?: number,
  limit = FEATURED_ACTIVE_LIMIT_PER_TYPE,
): FeaturedPositionOption[] {
  const occupied = new Set(
    occupiedPositions.filter((value) => value !== currentPosition),
  );

  const result: FeaturedPositionOption[] = [];
  for (let position = 1; position <= limit; position += 1) {
    const isOccupied = occupied.has(position);
    const isCurrent = currentPosition === position;
    let label: string;
    if (isCurrent) {
      label = `Position ${position} (assigned to this story)`;
    } else if (isOccupied) {
      label = `Position ${position} (will replace)`;
    } else {
      label = `Position ${position} (available)`;
    }
    result.push({
      value: String(position),
      label,
      disabled: false,
    });
  }
  return result;
}

export function isFeaturedPositionInRange(
  position: number,
  limit = FEATURED_ACTIVE_LIMIT_PER_TYPE,
): boolean {
  return Number.isFinite(position) && position >= 1 && position <= limit;
}

/** True when the slot is free (or already owned by the current story). */
export function isFeaturedPositionAvailable(
  position: number,
  occupiedPositions: number[],
  currentPosition?: number,
  limit = FEATURED_ACTIVE_LIMIT_PER_TYPE,
): boolean {
  if (!isFeaturedPositionInRange(position, limit)) return false;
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
