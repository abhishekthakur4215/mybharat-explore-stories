"use client";

/**
 * Admin top header — mirrors `AdminHeader` in mybharat_blog_frontend
 * (Blogs Dashboard). Tailwind classes there are reproduced in
 * AdminHeader.module.css (this repo has no Tailwind).
 */
import { useMemo, useState, useRef, useEffect } from "react";
import Link from "next/link";
import { FaSignOutAlt, FaUser } from "react-icons/fa";
import { ImProfile } from "react-icons/im";
import { baseUrl, buildCdnAssetUrl } from "@/constants/constants";
import { authorImageDisplaySrc } from "@/utils/authorImage";
import { useApp } from "@/contexts/context";

import styles from "./AdminHeader.module.css";

/**
 * Inter 500 + Poppins 500, as the blog loads via next/font/google. Loaded with
 * <link> because next/font/google breaks this repo's CI builds (see root layout).
 */
const ADMIN_HEADER_FONTS_STYLESHEET =
  "https://fonts.googleapis.com/css2?family=Inter:wght@500&family=Poppins:wght@500&display=swap";

const LOGO_PATH = "/mybharat/assets/img/yuva_landing/mybharatlogo_opt_2x.png";

export default function AdminHeader() {
  const { user, isLoading, logout } = useApp();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const name = useMemo(
    () => user?.screen_name?.trim() || user?.name?.trim() || "User",
    [user],
  );

  const toggleDropdown = () => setIsDropdownOpen((prev) => !prev);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const menuItems = [
    {
      label: "My Account",
      icon: <FaUser className={`${styles.menuIcon} ${styles.menuIconBlue}`} />,
      href: `${baseUrl}/users/editpartnerprofile`,
    },
    {
      label: "View Profile",
      icon: <ImProfile className={`${styles.menuIcon} ${styles.menuIconBlue}`} />,
      href: `${baseUrl}/reports/partner_profile`,
    },
    {
      label: "Logout",
      icon: <FaSignOutAlt className={`${styles.menuIcon} ${styles.menuIconRed}`} />,
      onClick: () => {
        setIsDropdownOpen(false);
        logout();
      },
    },
  ];

  return (
    <nav className={styles.nav}>
      {/* React 19 hoists this into <head> and loads it once. */}
      <link rel="stylesheet" href={ADMIN_HEADER_FONTS_STYLESHEET} precedence="default" />
      <div className={styles.container}>
        <div className={styles.bar}>
          <div className={styles.brand}>
            <Link href={baseUrl || "/"} aria-label="MY Bharat home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={buildCdnAssetUrl(LOGO_PATH)}
                alt="MY Bharat"
                className={styles.logo}
              />
            </Link>
          </div>
          <div ref={dropdownRef} className={styles.userMenu}>
            <div className={styles.userMenuInner}>
              <button
                type="button"
                className={styles.userButton}
                onClick={toggleDropdown}
                aria-haspopup="menu"
                aria-expanded={isDropdownOpen}
              >
                <span className={styles.srOnly}>Open user menu</span>
                {isLoading ? (
                  <div className={styles.skeleton} data-testid="admin-header-loading" />
                ) : !user?.profile_pic ? (
                  <div className={styles.avatarRing}>
                    <div className={styles.avatarInitial}>
                      {(user?.screen_name || "U").charAt(0)}
                    </div>
                  </div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className={styles.avatarImage}
                    src={authorImageDisplaySrc(user.profile_pic)}
                    alt={user.screen_name || "User"}
                  />
                )}
                <div className={styles.userName}>
                  <span>{user?.screen_name || name}</span>
                </div>
              </button>
            </div>
            {isDropdownOpen && (
              <div className={styles.dropdown} role="menu">
                {menuItems.map((item, index) => {
                  const cls = `${styles.menuItem} ${
                    index !== menuItems.length - 1 ? styles.menuItemDivider : ""
                  }`;
                  return item.onClick ? (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className={cls}
                      role="menuitem"
                    >
                      {item.icon}
                      {item.label}
                    </button>
                  ) : (
                    <a
                      key={item.label}
                      href={item.href}
                      className={cls}
                      role="menuitem"
                      onClick={() => setIsDropdownOpen(false)}
                    >
                      {item.icon}
                      {item.label}
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
