import {
  clampChannel,
  hexToRgb,
  normalizeHex,
  parseChannelInput,
  rgbToHex,
} from './rgbColorUtils';

describe('rgbColorUtils', () => {
  it('normalizes 3- and 6-digit hex', () => {
    expect(normalizeHex('#abc')).toBe('#aabbcc');
    expect(normalizeHex('ABC')).toBe('#aabbcc');
    expect(normalizeHex('#A1B2C3')).toBe('#a1b2c3');
  });

  it('falls back for invalid hex', () => {
    expect(normalizeHex('not-a-color', '#212121')).toBe('#212121');
  });

  it('round-trips hex and rgb', () => {
    const hex = '#f15b43';
    const rgb = hexToRgb(hex);
    expect(rgb).toEqual({ r: 241, g: 91, b: 67 });
    expect(rgbToHex(rgb)).toBe(hex);
  });

  it('clamps channel values', () => {
    expect(clampChannel(-10)).toBe(0);
    expect(clampChannel(300)).toBe(255);
    expect(clampChannel(12.6)).toBe(13);
  });

  it('parses channel input', () => {
    expect(parseChannelInput('31')).toBe(31);
    expect(parseChannelInput('')).toBeNull();
    expect(parseChannelInput('x')).toBeNull();
    expect(parseChannelInput('999')).toBe(255);
  });
});
