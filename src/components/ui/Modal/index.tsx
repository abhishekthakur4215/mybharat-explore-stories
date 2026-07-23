"use client";

import { CloseIcon } from "@/components/icons/CloseIcon";
import { ReactNode, useEffect } from "react";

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

const widthMap = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-[700px]",
  xl: "max-w-[960px]",
};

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
    <div className="fixed inset-0 z-[120] overflow-y-auto">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative z-10 flex min-h-[100dvh] items-start justify-center p-3 sm:min-h-full sm:items-center sm:p-4">
        {/* Modal */}
        <div
          className={`relative mt-3 flex w-full ${widthMap[width]} max-h-[calc(100dvh-24px)] flex-col overflow-hidden rounded-lg bg-white shadow-xl sm:mt-0 sm:max-h-[calc(100dvh-32px)]`}
        >
          {/* Header */}
          {title && (
            <div className="flex flex-shrink-0 items-start justify-between gap-3 px-5 py-4">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold text-gray-800 break-words">
                  {title}
                </h2>
              </div>
              <button
                onClick={onClose}
                className="flex-shrink-0 text-gray-400 hover:text-gray-600 cursor-pointer"
                aria-label="Close"
              >
                <CloseIcon />
              </button>
            </div>
          )}

          {headerSeparator && (
            <div className="bg-gray-200 w-full h-[1px] flex-shrink-0"></div>
          )}

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

          {footerSeparator && (
            <div className="bg-gray-200 w-full h-[1px] flex-shrink-0"></div>
          )}

          {/* Footer */}
          {footer && (
            <div className="px-5 py-4 flex flex-shrink-0 flex-wrap justify-end gap-2">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
