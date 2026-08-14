"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import { ArrowDownIcon } from "@/components/icons/ArrowDownIcon";

type DropdownItem = {
  name: string;
  href?: string;
  onClick?: () => void;
  item?: { name: string; href?: string; onClick?: () => void }[];
};

type DropdownProps = {
  item: {
    name: string;
    href?: string;
    item?: DropdownItem[];
  };
};

export function Dropdown({ item }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [expandedSubmenu, setExpandedSubmenu] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const closeMenu = () => {
    setOpen(false);
    setExpandedSubmenu(null);
  };

  useEffect(() => {
    if (!open) return;

    const onPointerDownOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        closeMenu();
      }
    };

    document.addEventListener("mousedown", onPointerDownOutside);
    return () => document.removeEventListener("mousedown", onPointerDownOutside);
  }, [open]);

  return (
    <div
      ref={ref}
      suppressHydrationWarning
      className={`ux4g-dropdown ux4g-dropdown-button header-dropdown${open ? " is-open" : ""}`}
      onMouseEnter={() => {
        if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
        setOpen(true);
      }}
      onMouseLeave={() => {
        if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = window.setTimeout(() => closeMenu(), 120);
      }}
    >
      <div className="header-dropdown-trigger-wrap">
        <button
          type="button"
          suppressHydrationWarning
          className="ux4g-text-link-sm ux4g-dropdown-control header-dropdown-trigger header-nav-link"
          aria-expanded={open}
          aria-haspopup="true"
          onClick={() => {
            setOpen((current) => {
              if (current) setExpandedSubmenu(null);
              return !current;
            });
          }}
        >
          {item.name}
        </button>
        <span className="header-dropdown-chevron" aria-hidden>
          <ArrowDownIcon width={16} height={16} />
        </span>
      </div>

      {open && item.item ? (
        <ul className="header-dropdown-panel" role="menu">
          {item.item.map((sub) => (
            <li className="header-dropdown-item" key={sub.name} role="none">
              {sub.item?.length ? (
                <div
                  className={`header-dropdown-submenu${
                    expandedSubmenu === sub.name ? " is-expanded" : ""
                  }`}
                >
                  <button
                    type="button"
                    className="header-dropdown-submenu-trigger"
                    aria-expanded={expandedSubmenu === sub.name}
                    onClick={() =>
                      setExpandedSubmenu((prev) =>
                        prev === sub.name ? null : sub.name,
                      )
                    }
                  >
                    <span>{sub.name}</span>
                    <span className="header-dropdown-submenu-chevron" aria-hidden>
                      <ArrowDownIcon width={14} height={14} />
                    </span>
                  </button>

                  {expandedSubmenu === sub.name ? (
                    <ul className="header-dropdown-submenu-panel" role="menu">
                      {sub.item.map((nested) => (
                        <li className="header-dropdown-item" key={nested.name} role="none">
                          {nested.href ? (
                            <Link
                              href={nested.href}
                              prefetch={false}
                              className="header-dropdown-link"
                              role="menuitem"
                              onClick={nested.onClick}
                            >
                              {nested.name}
                            </Link>
                          ) : (
                            <button
                              type="button"
                              className="header-dropdown-action"
                              role="menuitem"
                              onClick={() => {
                                nested.onClick?.();
                                closeMenu();
                              }}
                            >
                              {nested.name}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : sub.href ? (
                <Link
                  href={sub.href}
                  prefetch={false}
                  className="header-dropdown-link"
                  role="menuitem"
                  onClick={sub.onClick}
                >
                  {sub.name}
                </Link>
              ) : (
                <button
                  type="button"
                  className="header-dropdown-action"
                  role="menuitem"
                  onClick={() => {
                    sub.onClick?.();
                    closeMenu();
                  }}
                >
                  {sub.name}
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
