'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './Toast.module.css';

export interface ToastProps {
  message: string;
  type?: 'success' | 'warning' | 'error' | 'info';
  onClose: () => void;
  autoHideDuration?: number;
  duration?: number;
}

export function Toast({
  message,
  type = 'success',
  onClose,
  autoHideDuration,
  duration = 3000,
}: ToastProps) {
  const [mounted, setMounted] = useState(false);
  const timeoutMs = autoHideDuration ?? duration;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (timeoutMs <= 0) return;
    const timer = setTimeout(() => {
      onClose();
    }, timeoutMs);
    return () => clearTimeout(timer);
  }, [onClose, timeoutMs]);

  const toastElement = (
    <div
      className={`${styles.toast} ${styles[type]}`}
      role="status"
      aria-live="polite"
    >
      <div className={styles.toastHeader}>
        <div className={styles.toastContent}>
          {type === 'success' && (
            <span className={styles.icon} aria-hidden="true">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </span>
          )}
          {type === 'warning' && (
            <span className={styles.icon} aria-hidden="true">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </span>
          )}
          {type === 'error' && (
            <span className={styles.icon} aria-hidden="true">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </svg>
            </span>
          )}
          <span className={styles.message}>{message}</span>
        </div>
        <button
          type="button"
          className={styles.closeBtn}
          onClick={onClose}
          aria-label="Close notification"
        >
          ✕
        </button>
      </div>
      {timeoutMs > 0 && (
        <div className={styles.progressBarTrack}>
          <div
            className={styles.progressBar}
            style={{ animationDuration: `${timeoutMs}ms` }}
          />
        </div>
      )}
    </div>
  );

  if (!mounted || typeof document === 'undefined') {
    return toastElement;
  }

  return createPortal(toastElement, document.body);
}
