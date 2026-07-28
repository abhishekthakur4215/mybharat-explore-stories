"use client";

import clsx from "clsx";
import { ButtonHTMLAttributes, ReactNode } from "react";

import styles from "../ui-shared.module.css";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "danger"
  | "ghost"
  | "outlined"
  | "success"
  | "info"
  | "applied";
type ButtonSize = "sm" | "md" | "lg" | "xs";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

const variantMap: Record<ButtonVariant, string> = {
  primary: "ux4g-btn ux4g-btn-primary",
  secondary: "ux4g-btn ux4g-btn-outline-neutral",
  danger: "ux4g-btn ux4g-btn-danger",
  ghost: "ux4g-btn ux4g-btn-text-neutral",
  outlined: "ux4g-btn ux4g-btn-outline-primary",
  success: "ux4g-btn ux4g-btn-tonal-primary",
  info: "ux4g-btn ux4g-btn-outline-neutral",
  applied: "ux4g-btn ux4g-btn-primary",
};

const sizeMap: Record<ButtonSize, string> = {
  xs: "ux4g-btn-xs",
  sm: "ux4g-btn-sm",
  md: "ux4g-btn-md",
  lg: "ux4g-btn-lg",
};

export default function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={clsx(
        variantMap[variant],
        sizeMap[size],
        (disabled || loading) && styles.buttonDisabled,
        className,
      )}
    >
      {loading ? <span className={styles.buttonSpinner} aria-hidden /> : children}
    </button>
  );
}
