"use client";

import clsx from "clsx";
import { CloseIcon } from "@/components/icons/CloseIcon";
import { ReactNode, useEffect } from "react";

import styles from "../ui-shared.module.css";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: "sm" | "md" | "lg" | "xl";
  headerSeparator?: boolean;
  footerSeparator?: boolean;
};

const widthClass = {
  sm: styles.panelSm,
  md: styles.panelMd,
  lg: styles.panelLg,
  xl: styles.panelXl,
} as const;

export default function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  width = "md",
  headerSeparator = false,
  footerSeparator = false,
}: ModalProps) {
  useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className={styles.overlay}>
      <div className={styles.backdrop} onClick={onClose} aria-hidden />

      <div className={styles.center}>
        <div
          className={clsx(styles.panel, widthClass[width])}
          role="dialog"
          aria-modal="true"
        >
          {title && (
            <div className={styles.header}>
              <h2
                className={`ux4g-text ux4g-fs-18 ux4g-fw-semibold ux4g-lh-24 ${styles.headerTitle}`}
              >
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className={styles.closeBtn}
                aria-label="Close"
              >
                <CloseIcon />
              </button>
            </div>
          )}

          {headerSeparator && <div className={styles.separator} />}

          <div className={styles.body}>{children}</div>

          {footerSeparator && <div className={styles.separator} />}

          {footer && <div className={styles.footer}>{footer}</div>}
        </div>
      </div>
    </div>
  );
}
