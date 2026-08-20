export type RgbColor = { r: number; g: number; b: number };

const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function clampChannel(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function normalizeHex(input: string, fallback = '#212121'): string {
  const raw = input.trim();
  const match = HEX_RE.exec(raw);
  if (!match) return fallback.toLowerCase();
  let hex = match[1];
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  return `#${hex.toLowerCase()}`;
}

export function hexToRgb(hex: string, fallback: RgbColor = { r: 33, g: 33, b: 33 }): RgbColor {
  const normalized = normalizeHex(hex, '#212121');
  const n = parseInt(normalized.slice(1), 16);
  if (Number.isNaN(n)) return fallback;
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const to2 = (v: number) => clampChannel(v).toString(16).padStart(2, '0');
  return `#${to2(r)}${to2(g)}${to2(b)}`;
}

export function parseChannelInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  return clampChannel(n);
}
