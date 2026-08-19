"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  buildCdnAssetUrl,
  buildPlatformUrl,
  IDEA_SUBMISSION_ENABLED,
  PLATFORM_HOME_URL,
  YOUTH_PUBLIC_PROFILE_URL,
} from "@/constants/constants";
import { Dropdown } from "@/components/ui/Dropdown/HeaderDropdown";
import { useApp } from "@/contexts/context";
import LanguageIcon from "@/components/icons/LanguageIcon";
import { UserDropdown } from "@/components/ui/Dropdown/UserDropdown";
import {
  loadIdeaSubmissionWidget,
  openIdeaSubmissionPopup,
} from "@/utils/ideaSubmission";

/** CDN paths only; host from `buildCdnAssetUrl` / `CDN_BASE_URL`. */
const HEADER_LOGO_PATHS = {
  flag: "/mybharat/assets/img/mybharat/Flag%20of%20India.png",
  yas: "/mybharat/assets/img/yuva_landing/YASLogo_opt_2x.png",
  mybharat: "/mybharat/assets/img/yuva_landing/mybharatlogo_opt_2x.png",
} as const;

type HeaderMenuItem = {
  key?: string;
  name: string;
  href: string;
  onClick?: () => void;
  item?: HeaderMenuItem[];
};

export default function Header() {
  const { isLogin, user, logout, isLoading } = useApp();
  const headerRef = useRef<HTMLDivElement>(null);
  const spacerRef = useRef<HTMLDivElement>(null);
  /** Main MY Bharat site homepage from `NEXT_PUBLIC_BASE_URL`. */
  const siteHomeHref = PLATFORM_HOME_URL;
  const SiteHomeTag = /^https?:\/\//i.test(siteHomeHref) ? "a" : Link;
  const siteHomeLinkProps =
    SiteHomeTag === Link ? { prefetch: false as const } : {};

  /** Controls the right-hand mobile drawer and its dimmed backdrop. */
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  /** Keep page content below the fixed header at every responsive height. */
  useLayoutEffect(() => {
    const header = headerRef.current;
    const spacer = spacerRef.current;
    if (!header || !spacer) return;

    const syncSpacerHeight = () => {
      spacer.style.height = `${header.getBoundingClientRect().height}px`;
    };

    syncSpacerHeight();
    const observer = new ResizeObserver(syncSpacerHeight);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  /** Display name for the signed-in user menu label (falls back while profile is missing). */
  const name = useMemo(() => user?.name ?? "Guest", [user?.name]);

  const showExtendedUserMenu = user?.type !== 6;

  const handleSubmitIdea = () => {
    loadIdeaSubmissionWidget()
      .then(() => openIdeaSubmissionPopup())
      .catch((error: Error) => {
        console.error(error.message);
      });
  };

  const faqHref =
    PLATFORM_HOME_URL === "/"
      ? "/#faq"
      : `${PLATFORM_HOME_URL.replace(/\/$/, "")}#faq`;

  /** Top-level desktop/mobile nav entries; `item` means a nested submenu rendered via `Dropdown` on desktop. */
  const menu: HeaderMenuItem[] = [
    {
      key: "youth",
      name: "Youth",
      href: `${YOUTH_PUBLIC_PROFILE_URL}/youth-public-profile`,
    },
    {
      name: "Quiz & Challenges",
      href: "",
      item: [
        {
          name: "Quizzes & Essays",
          href: buildPlatformUrl("/quiz"),
        },
        {
          name: "Special Drives",
          href: "",
          item: [
            {
              name: "Nasha Mukt Yuva",
              href: buildPlatformUrl("/events/nasha_mukt_yuva"),
            },
          ],
        },
      ],
    },
    {
      name: "Events & Program",
      href: "",
      item: [
        {
          name: "Experiential Learning",
          href: buildPlatformUrl("/elp/listing"),
        },
        {
          name: "Volunteer for Bharat",
          href: buildPlatformUrl("/pages/events"),
        },
        {
          name: "Mega Events",
          href: buildPlatformUrl("/mega_events"),
        },
        {
          name: "VBYLD-2026",
          href: buildPlatformUrl("/pages/vbyld_2026"),
        },
        {
          name: "BRICS 2026",
          href: buildPlatformUrl("/pages/brics_2026"),
        },
      ],
    },
    {
      name: "Resources",
      href: "",
      item: [
        {
          name: "Mentorship",
          href: buildPlatformUrl("/mentorship"),
        },
        {
          name: "Voices",
          href: "",
          item: [
            {
              name: "Blogs",
              href: buildPlatformUrl("/blogs"),
            },
            {
              name: "Newsletters",
              href: buildPlatformUrl("/newsletters"),
            },
            {
              name: "MY Bharat Podcast",
              href: buildPlatformUrl("/pages/podcasts"),
            },
          ],
        },
        {
          name: "MY Bharat Icon",
          href: buildPlatformUrl("/my-bharat-icons"),
        },
        ...(IDEA_SUBMISSION_ENABLED
          ? [
              {
                name: "Submit Your Idea",
                href: "",
                onClick: handleSubmitIdea,
              },
            ]
          : []),
        {
          name: "Downloads / Media",
          href: buildPlatformUrl("/resources-list"),
        },
        {
          name: "FAQs",
          href: faqHref,
        },
      ],
    },
  ];

  /** Props shape for `UserDropdown`: profile link plus logout as an `onClick` action. */
  const userMenu = useMemo(
    () => ({
      name: `${name}`,
      href: "",
      item: showExtendedUserMenu
        ? [
            { name: "Dashboard", href: buildPlatformUrl("/dashboard") },
            {
              name: "My Account",
              href: buildPlatformUrl("/users/editpartnerprofile"),
            },
            {
              name: "View Profile",
              href: buildPlatformUrl("/reports/partner_profile"),
            },
            { name: "Log Out", href: "", onClick: () => logout() },
          ]
        : [
            {
              name: "MY Bharat Profile",
              href: buildPlatformUrl("/youth-profile"),
            },
            { name: "Logout", href: "", onClick: () => logout() },
          ],
    }),
    [name, showExtendedUserMenu, logout],
  );

  /** Guest CTAs in the desktop header when not authenticated. */
  const buttons = [
    { name: "Sign In", href: buildPlatformUrl("/yuva_register") },
    { name: "Register Now", href: buildPlatformUrl("/yuva_register") },
  ];

  /** Flat mobile nav list (yuva beta style — no nested section headers). */
  const mobileMenuItems = useMemo(() => {
    const items: { name: string; href: string; onClick?: () => void }[] = [];

    for (const item of menu) {
      if (item.item) {
        for (const sub of item.item) {
          if (sub.item) {
            for (const leaf of sub.item) {
              items.push({
                name: leaf.name,
                href: leaf.href ?? "",
                onClick: leaf.onClick,
              });
            }
          } else {
            items.push({
              name: sub.name,
              href: sub.href ?? "",
              onClick: sub.onClick,
            });
          }
        }
      } else {
        items.push({ name: item.name, href: item.href ?? "" });
      }
    }

    return items;
  }, [menu]);

  return (
    <>
    <div ref={headerRef} className="site-header-font">
      {/* Top utility bar — full-bleed bg, content shares `.site-chrome-inner` */}
      <header className="ux4g-topbar ux4g-topbar-wide header-top-bar" role="banner">
        <div className="ux4g-container-fluid">
          <div className="ux4g-topbar__wrap ux4g-d-flex ux4g-jc-between ux4g-ai-center site-chrome-inner header-top-row">
            <div>
              <div className="ux4g-d-flex ux4g-ai-center header-top-brand">
                <img
                  src={buildCdnAssetUrl(HEADER_LOGO_PATHS.flag)}
                  alt="Flag of India"
                  width={24}
                  height={16}
                  className="india-flag"
                />
                <span className="ux4g-label-m-default">Government of India</span>
              </div>
            </div>

            <nav
              aria-label="Top utilities"
              className="ux4g-d-flex ux4g-ai-center header-top-links"
            >
              <div
                aria-label="Text size controls"
                className="ux4g-topbar__group ux4g-d-flex ux4g-ai-center"
                role="group"
              >
                <span aria-hidden>-A</span>
                <span className="header-top-a-mid" aria-hidden>
                  A
                </span>
                <span aria-hidden>A+</span>
              </div>

              <span
                className="ux4g-bl acc-top-divider header-top-sep"
                aria-hidden
              />

              <a href="tel:18002122729" className="ux4g-label-m-default">
                Toll Free : 14472 Or 18002122729
              </a>

              <span
                className="ux4g-bl acc-top-divider header-top-sep"
                aria-hidden
              />

              <a
                href={buildPlatformUrl("/pages/support")}
                className="ux4g-label-m-default"
              >
                support.mybharat.gov.in
              </a>

              <span
                className="ux4g-bl acc-top-divider header-top-sep"
                aria-hidden
              />

              <span
                aria-label="Language options"
                className="ux4g-topbar__iconbtn ux4g-d-flex ux4g-jc-center ux4g-ai-center"
              >
                <LanguageIcon className="text-white" />
              </span>
            </nav>
          </div>
        </div>
      </header>

      {/* Main nav bar — same `.site-chrome-inner` width as top bar */}
      <nav className="ux4g-navbar site-header-main">
        <div className="ux4g-container">
          <div className="ux4g-navbar-wrap site-chrome-inner header-bar">
            <SiteHomeTag
              href={siteHomeHref}
              {...siteHomeLinkProps}
              className="ux4g-d-flex ux4g-ai-center ux4g-inline-gap-s header-logo-link"
            >
              <img
                src={buildCdnAssetUrl(HEADER_LOGO_PATHS.yas)}
                alt="Ministry of Youth Affairs and Sports"
                className="ux4g-navbar-logo logo-w-sm-md1"
              />
              <span
                className="ux4g-divider-vertical header-logo-divider"
                aria-hidden
              />
              <img
                src={buildCdnAssetUrl(HEADER_LOGO_PATHS.mybharat)}
                alt="MY Bharat"
                className="ux4g-navbar-logo logo-w-sm-md-sec"
              />
            </SiteHomeTag>

            {/* Mobile / tablet utilities (< 1000px) */}
            <div className="ux4g-navbar-mobile header-mobile-utils">
            <a
              href="tel:18002122729"
              title="Toll Free"
              className="header-mobile-toll"
            >
              <strong className="lang_toll_free">
                <svg
                  className="header-mobile-toll-icon"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden
                >
                  <path d="M20.01 15.38c-1.23 0-2.42-.2-3.53-.56-.98-.32-1.01-.24-1.01.24l-1.57 1.97c-2.83-1.35-5.48-3.9-6.89-6.83l1.95-1.66c.27-.28.35-.67.24-1.02-.37-1.11-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.71 0 .99-.63.99-1.18v-3.45c0-.54-.45-.99-.99-.99z" />
                </svg>
                {" "}
                14472 Or 18002122729
              </strong>
            </a>
            <div className="header-mobile-actions">
              <button
                type="button"
                className="bhashini-dropdown-btn"
                aria-label="Language Translator"
              >
                <LanguageIcon className="bhashini-dropdown-btn-icon" />
              </button>
              <button
                type="button"
                className="header-hamburger-btn"
                onClick={() => setMenuOpen(true)}
                aria-label="Open menu"
              >
                <svg
                  className="header-hamburger-icon"
                  viewBox="0 0 14 17"
                  fill="currentColor"
                  aria-hidden
                >
                  <rect x="0" y="2" width="14" height="2" />
                  <rect x="0" y="7.5" width="14" height="2" />
                  <rect x="0" y="13" width="14" height="2" />
                </svg>
              </button>
            </div>
          </div>

            <div className="ux4g-navbar-desktop header-desktop-nav">
              <div className="ux4g-d-flex ux4g-ai-center ux4g-inline-gap-l">
                <ul className="ux4g-navbar-links header-nav-list">
                  {menu.map((item) => (
                    <li key={item.key ?? item.name}>
                      {item.item ? (
                        <Dropdown item={item} />
                      ) : (
                        <Link
                          href={item.href ?? ""}
                          prefetch={false}
                          className="ux4g-text-link-sm header-nav-link"
                        >
                          {item.name}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>

                <div className="ux4g-d-flex ux4g-ai-center ux4g-inline-gap-m header-auth">
                  {isLogin ? (
                    <UserDropdown item={userMenu} />
                  ) : isLoading ? (
                    <div className="header-auth-skeleton" aria-hidden />
                  ) : (
                    <div className="header-auth-btns">
                      {buttons.map((item) => (
                        <Link
                          key={item.name}
                          href={item.href}
                          prefetch={false}
                          className="ux4g-btn-primary ux4g-btn-md header-auth-btn"
                        >
                          {item.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile drawer — yuva-beta #mobileMenuNew structure & CSS */}
      <div
        className={`mobile-menu-drawer ${menuOpen ? "is-open" : ""}`}
        aria-hidden={!menuOpen}
      >
        <div
          className="mobile-menu-drawer-backdrop"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
        <div className="mobile-menu-drawer-panel">
          <div className="mobile-menu-drawer-content">
            <div className="mobile-menu-drawer-header">
              <div className="logo">
                <SiteHomeTag
                  href={siteHomeHref}
                  {...siteHomeLinkProps}
                  onClick={() => setMenuOpen(false)}
                >
                  <img
                    src={buildCdnAssetUrl(HEADER_LOGO_PATHS.mybharat)}
                    alt="MY Bharat"
                    className="logo-w-sm-md-sec"
                  />
                </SiteHomeTag>
              </div>
            </div>

            <div>
              <div className="m-menu">
                <ul>
                  {mobileMenuItems.map((item) =>
                    item.href ? (
                      <Link
                        key={item.name}
                        href={item.href}
                        prefetch={false}
                        onClick={() => setMenuOpen(false)}
                      >
                        <li>{item.name}</li>
                      </Link>
                    ) : (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => {
                          item.onClick?.();
                          setMenuOpen(false);
                        }}
                      >
                        <li>{item.name}</li>
                      </button>
                    ),
                  )}

                  {isLogin ? (
                    showExtendedUserMenu ? (
                      <>
                        <Link
                          href={buildPlatformUrl("/dashboard")}
                          prefetch={false}
                          onClick={() => setMenuOpen(false)}
                        >
                          <li>Dashboard</li>
                        </Link>
                        <Link
                          href={buildPlatformUrl("/users/editpartnerprofile")}
                          prefetch={false}
                          onClick={() => setMenuOpen(false)}
                        >
                          <li>My Account</li>
                        </Link>
                        <Link
                          href={buildPlatformUrl("/reports/partner_profile")}
                          prefetch={false}
                          onClick={() => setMenuOpen(false)}
                        >
                          <li>View Profile</li>
                        </Link>
                        <button
                          type="button"
                          className="is-logout"
                          onClick={() => {
                            setMenuOpen(false);
                            logout();
                          }}
                        >
                          <li>Log Out</li>
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          href={buildPlatformUrl("/youth-profile")}
                          prefetch={false}
                          onClick={() => setMenuOpen(false)}
                        >
                          <li>MY Bharat Profile</li>
                        </Link>
                        <button
                          type="button"
                          className="is-logout"
                          onClick={() => {
                            setMenuOpen(false);
                            logout();
                          }}
                        >
                          <li>Logout</li>
                        </button>
                      </>
                    )
                  ) : (
                    buttons.map((item) => (
                      <Link
                        key={item.name}
                        href={item.href}
                        prefetch={false}
                        onClick={() => setMenuOpen(false)}
                      >
                        <li>{item.name}</li>
                      </Link>
                    ))
                  )}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div
      ref={spacerRef}
      className="site-header-spacer"
      aria-hidden="true"
    />
    </>
  );
}
