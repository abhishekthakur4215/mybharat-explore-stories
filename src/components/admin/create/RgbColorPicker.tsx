'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { HexColorPicker } from 'react-colorful';

import {
  hexToRgb,
  normalizeHex,
  parseChannelInput,
  rgbToHex,
  type RgbColor,
} from './rgbColorUtils';
import styles from './rgb-color-picker.module.css';

type ColorFormat = 'rgb' | 'hex';

type RgbColorPickerProps = {
  color: string;
  onChange: (hex: string) => void;
  onCommit?: (hex: string) => void;
  defaultColor?: string;
  onDefault?: () => void;
};

type EyeDropperCtor = new () => {
  open: () => Promise<{ sRGBHex: string }>;
};

function supportsEyeDropper(): boolean {
  return typeof window !== 'undefined' && 'EyeDropper' in window;
}

export function RgbColorPicker({
  color,
  onChange,
  onCommit,
  defaultColor = '#212121',
  onDefault,
}: RgbColorPickerProps) {
  const initialHex = normalizeHex(color || defaultColor, defaultColor);
  const [hex, setHex] = useState(initialHex);
  const [format, setFormat] = useState<ColorFormat>('rgb');
  const [hexDraft, setHexDraft] = useState(initialHex.slice(1));
  const [rgbDraft, setRgbDraft] = useState<RgbColor>(() => hexToRgb(initialHex));
  const [dragging, setDragging] = useState(false);
  const [eyeDropperAvailable, setEyeDropperAvailable] = useState(false);
  const hexRef = useRef(initialHex);
  const rgbRef = useRef(hexToRgb(initialHex));

  useEffect(() => {
    setEyeDropperAvailable(supportsEyeDropper());
  }, []);

  useEffect(() => {
    if (dragging) return;
    const next = normalizeHex(color || defaultColor, defaultColor);
    hexRef.current = next;
    const nextRgb = hexToRgb(next);
    rgbRef.current = nextRgb;
    setHex(next);
    setHexDraft(next.slice(1));
    setRgbDraft(nextRgb);
  }, [color, defaultColor, dragging]);

  const previewStyle = useMemo(() => ({ backgroundColor: hex }), [hex]);

  const syncLocal = (nextRaw: string) => {
    const next = normalizeHex(nextRaw, hexRef.current);
    hexRef.current = next;
    const nextRgb = hexToRgb(next);
    rgbRef.current = nextRgb;
    setHex(next);
    setHexDraft(next.slice(1));
    setRgbDraft(nextRgb);
    return next;
  };

  const applyHex = (nextRaw: string, commit: boolean) => {
    const next = syncLocal(nextRaw);
    onChange(next);
    if (commit) onCommit?.(next);
  };

  const onPickerChange = (next: string) => {
    const normalized = syncLocal(next);
    onChange(normalized);
  };

  const endDrag = () => {
    setDragging(false);
    onCommit?.(hexRef.current);
  };

  const commitChannel = (channel: keyof RgbColor, raw: string) => {
    const parsed = parseChannelInput(raw);
    if (parsed == null) {
      setRgbDraft(rgbRef.current);
      return;
    }
    const nextRgb = { ...rgbRef.current, [channel]: parsed };
    const nextHex = rgbToHex(nextRgb);
    syncLocal(nextHex);
    onChange(nextHex);
    onCommit?.(nextHex);
  };

  const commitHexDraft = () => {
    applyHex(`#${hexDraft}`, true);
  };

  const pickWithEyeDropper = async () => {
    if (!supportsEyeDropper()) return;
    try {
      const EyeDropper = (window as unknown as { EyeDropper: EyeDropperCtor }).EyeDropper;
      const result = await new EyeDropper().open();
      applyHex(result.sRGBHex, true);
    } catch {
      /* user cancelled */
    }
  };

  return (
    <div
      className={styles.picker}
      role="group"
      aria-label="RGB color picker"
      onMouseDown={(event) => event.preventDefault()}
    >
      <div
        className={styles.spectrumWrap}
        onPointerDown={() => setDragging(true)}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <HexColorPicker color={hex} onChange={onPickerChange} className={styles.spectrum} />
      </div>

      <div className={styles.previewRow}>
        {eyeDropperAvailable ? (
          <button
            type="button"
            className={styles.eyeDropperBtn}
            aria-label="Pick color from screen"
            title="Eyedropper"
            onClick={() => void pickWithEyeDropper()}
          >
            <EyeDropperIcon />
          </button>
        ) : (
          <span className={styles.eyeDropperSpacer} aria-hidden="true" />
        )}
        <span className={styles.previewSwatch} style={previewStyle} aria-hidden="true" />
      </div>

      {format === 'rgb' ? (
        <div className={styles.channelRow}>
          {(['r', 'g', 'b'] as const).map((channel) => (
            <label key={channel} className={styles.channelField}>
              <input
                type="number"
                min={0}
                max={255}
                inputMode="numeric"
                className={styles.channelInput}
                value={rgbDraft[channel]}
                aria-label={channel.toUpperCase()}
                onChange={(event) => {
                  const parsed = parseChannelInput(event.target.value);
                  setRgbDraft((prev) => {
                    const next = {
                      ...prev,
                      [channel]: parsed ?? prev[channel],
                    };
                    rgbRef.current = next;
                    return next;
                  });
                }}
                onBlur={(event) => commitChannel(channel, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    commitChannel(channel, (event.target as HTMLInputElement).value);
                  }
                }}
              />
              <span className={styles.channelLabel}>{channel.toUpperCase()}</span>
            </label>
          ))}
          <button
            type="button"
            className={styles.formatToggle}
            aria-label="Switch to HEX"
            title="Switch to HEX"
            onClick={() => setFormat('hex')}
          >
            ▴▾
          </button>
        </div>
      ) : (
        <div className={styles.channelRow}>
          <label className={styles.hexField}>
            <span className={styles.hexPrefix}>#</span>
            <input
              type="text"
              className={styles.hexInput}
              value={hexDraft}
              maxLength={6}
              aria-label="HEX color"
              onChange={(event) =>
                setHexDraft(event.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6))
              }
              onBlur={commitHexDraft}
              onKeyDown={(event) => {
                if (event.key === 'Enter') commitHexDraft();
              }}
            />
            <span className={styles.channelLabel}>HEX</span>
          </label>
          <button
            type="button"
            className={styles.formatToggle}
            aria-label="Switch to RGB"
            title="Switch to RGB"
            onClick={() => setFormat('rgb')}
          >
            ▴▾
          </button>
        </div>
      )}

      {onDefault ? (
        <button type="button" className={styles.defaultBtn} onClick={onDefault}>
          Default Color
        </button>
      ) : null}
    </div>
  );
}

function EyeDropperIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M19.7 4.3a2.1 2.1 0 0 0-3 0l-1.2 1.2 3 3 1.2-1.2a2.1 2.1 0 0 0 0-3ZM14.2 6.8 5 16v3h3l9.2-9.2-3-3Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
