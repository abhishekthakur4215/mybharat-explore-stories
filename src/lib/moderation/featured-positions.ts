import { FEATURED_ACTIVE_LIMIT_PER_TYPE } from '@/lib/api/featured';

export type FeaturedPositionOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

/**
 * Build featured position dropdown options for homepage slots 1–3.
 * Occupied slots stay selectable and replace the current occupant.
 */
export function buildFeaturedPositionOptions(
  occupiedPositions: number[],
  currentPosition?: number,
): FeaturedPositionOption[] {
  const occupied = new Set(
    occupiedPositions.filter((value) => value !== currentPosition),
  );
  const result: FeaturedPositionOption[] = [];

  for (let position = 1; position <= FEATURED_ACTIVE_LIMIT_PER_TYPE; position += 1) {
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

export function isFeaturedPositionInRange(position: number): boolean {
  return (
    Number.isFinite(position) &&
    position >= 1 &&
    position <= FEATURED_ACTIVE_LIMIT_PER_TYPE
  );
}

/** True when the slot is free (or already owned by the current story). */
export function isFeaturedPositionAvailable(
  position: number,
  occupiedPositions: number[],
  currentPosition?: number,
): boolean {
  if (!isFeaturedPositionInRange(position)) return false;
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
