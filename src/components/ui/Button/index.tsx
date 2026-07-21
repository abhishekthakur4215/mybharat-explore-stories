"use client";

import { cn } from "@/lib/cn";
import { ButtonHTMLAttributes, ReactNode } from "react";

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
  primary: "bg-secondary text-white hover:bg-secondary/90",
  secondary: "bg-gray-200 text-gray-800 hover:bg-gray-300",
  danger: "bg-red-600 text-white hover:bg-red-700",
  ghost: "bg-transparent text-gray-700",
  outlined: "border border-secondary text-secondary",
  success: "bg-success text-white hover:bg-success/90",
  info: "bg-[#00569629] text-blue hover:bg-[#00569629]/90",
  applied: "bg-secondary text-white cursor-not-allowed",
};

const sizeMap: Record<ButtonSize, string> = {
  sm: "px-3 py-2 text-xs sm:text-sm min-h-[36px]",
  md: "px-4 py-2.5 text-sm sm:text-base min-h-[40px]",
  lg: "px-5 py-3 text-base sm:text-lg min-h-[44px]",
  xs: "px-4 py-2 text-xs sm:text-md min-h-[28px]",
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
      className={cn(
        "inline-flex items-center justify-center rounded-md font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 cursor-pointer text-nowrap",
        variantMap[variant],
        sizeMap[size],
        (disabled || loading) && "cursor-not-allowed opacity-50",
        className,
      )}
    >
      {loading ? (
        <span className="flex items-center justify-center">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
        </span>
      ) : (
        children
      )}
    </button>
  );
}
