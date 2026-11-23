"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from "react";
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
import { ArrowDownIcon } from "@/components/icons/ArrowDownIcon";
import { UserDropdown } from "@/components/ui/Dropdown/UserDropdown";
import {
  loadIdeaSubmissionWidget,
  openIdeaSubmissionPopup,
} from "@/utils/ideaSubmission";
import {
  openPortalLoginWithReturn,
  portalLoginPageUrl,
} from "@/utils/rememberLoginReturnUrl";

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
  const [expandedMobile, setExpandedMobile] = useState<Set<string>>(new Set());

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) setExpandedMobile(new Set());
  }, [menuOpen]);

  const toggleMobileSection = (key: string) => {
    setExpandedMobile((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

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
      .catch(() => null)
      .then(() => openIdeaSubmissionPopup());
  };

  /**
   * Match newsletter / mybharat.gov.in header order:
   * Nasha Mukt Yuva → Youth → Quiz & Challenges → Events & Program → Resources → VBYLD-2027
   */
  const menu: HeaderMenuItem[] = [
    {
      name: "Nasha Mukt Yuva",
      href: buildPlatformUrl("/events/nasha_mukt_yuva"),
    },
    {
      key: "youth",
      name: "Youth",
      href: YOUTH_PUBLIC_PROFILE_URL || buildPlatformUrl("/ypp/youth-public-profile"),
    },
    {
      name: "Quiz & Challenges",
      href: "",
      item: [
        {
          name: "Quizzes & Essays",
          href: buildPlatformUrl("/quizzes/yuva"),
        },
      ],
    },
    {
      name: "Events & Program",
      href: "",
      item: [
        {
          name: "Nasha Mukt Yuva",
          href: buildPlatformUrl("/events/nasha_mukt_yuva"),
        },
        {
          name: "VBYLD-2027",
          href: buildPlatformUrl("/vbyld-2027"),
        },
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
          name: "Friends of MY Bharat",
          href: buildPlatformUrl("/pages/mb_friends"),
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
            {
              name: "Stories from the ground",
              href: buildPlatformUrl("/stories-from-ground"),
            },
          ],
        },
        {
          name: "MY Bharat Icon",
          href: buildPlatformUrl("/my-bharat-icons"),
        },
        {
          name: "Downloads / Media",
          href: buildPlatformUrl("/resources-list"),
        },
        {
          name: "Public Dashboard",
          href: buildPlatformUrl("/public-dashboard"),
        },
        {
          name: "Letter of Recognition",
          href: buildPlatformUrl("/incentives/recognition-letters"),
        },
        {
          name: "FAQs",
          href: buildPlatformUrl("/#faq"),
        },
      ],
    },
    {
      name: "VBYLD-2027",
      href: buildPlatformUrl("/vbyld-2027"),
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
  const buttons: {
    name: string;
    href: string;
    onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  }[] = [
    {
      name: "Sign In",
      href: portalLoginPageUrl(),
      onClick: (event) => {
        event.preventDefault();
        openPortalLoginWithReturn();
      },
    },
    { name: "Register Now", href: buildPlatformUrl("/yuva_register") },
  ];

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
                          onClick={item.onClick}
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
                  {menu.map((item) => {
                    const itemKey = item.key ?? item.name;
                    if (!item.item) {
                      return (
                        <li key={itemKey} className="m-menu-row">
                          <Link
                            href={item.href ?? "#"}
                            prefetch={false}
                            className="m-menu-link"
                            onClick={() => setMenuOpen(false)}
                          >
                            {item.name}
                          </Link>
                        </li>
                      );
                    }

                    const isOpen = expandedMobile.has(itemKey);
                    return (
                      <li
                        key={itemKey}
                        className={`m-menu-row m-menu-accordion${isOpen ? " is-open" : ""}`}
                      >
                        <button
                          type="button"
                          className="m-menu-accordion-trigger"
                          aria-expanded={isOpen}
                          onClick={() => toggleMobileSection(itemKey)}
                        >
                          <span>{item.name}</span>
                          <ArrowDownIcon className="m-menu-chevron" />
                        </button>
                        {isOpen && (
                          <ul className="m-menu-sub">
                            {item.item.map((sub) => {
                              const subKey = `${itemKey}/${sub.name}`;
                              if (sub.item?.length) {
                                const subOpen = expandedMobile.has(subKey);
                                return (
                                  <li
                                    key={subKey}
                                    className={`m-menu-sub-row m-menu-accordion${subOpen ? " is-open" : ""}`}
                                  >
                                    <button
                                      type="button"
                                      className="m-menu-accordion-trigger m-menu-accordion-trigger-sub"
                                      aria-expanded={subOpen}
                                      onClick={() =>
                                        toggleMobileSection(subKey)
                                      }
                                    >
                                      <span>{sub.name}</span>
                                      <ArrowDownIcon className="m-menu-chevron" />
                                    </button>
                                    {subOpen && (
                                      <ul className="m-menu-sub m-menu-sub-nested">
                                        {sub.item.map((leaf) => (
                                          <li key={leaf.name}>
                                            <Link
                                              href={leaf.href ?? "#"}
                                              prefetch={false}
                                              onClick={() => setMenuOpen(false)}
                                            >
                                              {leaf.name}
                                            </Link>
                                          </li>
                                        ))}
                                      </ul>
                                    )}
                                  </li>
                                );
                              }
                              return (
                                <li key={sub.name}>
                                  {sub.href ? (
                                    <Link
                                      href={sub.href}
                                      prefetch={false}
                                      onClick={() => setMenuOpen(false)}
                                    >
                                      {sub.name}
                                    </Link>
                                  ) : (
                                    <button
                                      type="button"
                                      className="m-menu-link"
                                      onClick={() => {
                                        sub.onClick?.();
                                        setMenuOpen(false);
                                      }}
                                    >
                                      {sub.name}
                                    </button>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  })}

                  {isLogin ? (
                    showExtendedUserMenu ? (
                      <>
                        <li className="m-menu-row">
                          <Link
                            href={buildPlatformUrl("/dashboard")}
                            prefetch={false}
                            className="m-menu-link"
                            onClick={() => setMenuOpen(false)}
                          >
                            Dashboard
                          </Link>
                        </li>
                        <li className="m-menu-row">
                          <Link
                            href={buildPlatformUrl("/users/editpartnerprofile")}
                            prefetch={false}
                            className="m-menu-link"
                            onClick={() => setMenuOpen(false)}
                          >
                            My Account
                          </Link>
                        </li>
                        <li className="m-menu-row">
                          <Link
                            href={buildPlatformUrl("/reports/partner_profile")}
                            prefetch={false}
                            className="m-menu-link"
                            onClick={() => setMenuOpen(false)}
                          >
                            View Profile
                          </Link>
                        </li>
                        <li className="m-menu-row">
                          <button
                            type="button"
                            className="m-menu-link is-logout"
                            onClick={() => {
                              setMenuOpen(false);
                              logout();
                            }}
                          >
                            Log Out
                          </button>
                        </li>
                      </>
                    ) : (
                      <>
                        <li className="m-menu-row">
                          <Link
                            href={buildPlatformUrl("/youth-profile")}
                            prefetch={false}
                            className="m-menu-link"
                            onClick={() => setMenuOpen(false)}
                          >
                            MY Bharat Profile
                          </Link>
                        </li>
                        <li className="m-menu-row">
                          <button
                            type="button"
                            className="m-menu-link is-logout"
                            onClick={() => {
                              setMenuOpen(false);
                              logout();
                            }}
                          >
                            Logout
                          </button>
                        </li>
                      </>
                    )
                  ) : (
                    buttons.map((item) => (
                      <li
                        key={item.name}
                        className="m-menu-row m-menu-auth-row"
                      >
                        <Link
                          href={item.href}
                          prefetch={false}
                          className="m-menu-auth-btn"
                          onClick={(event) => {
                            item.onClick?.(event);
                            setMenuOpen(false);
                          }}
                        >
                          {item.name}
                        </Link>
                      </li>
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
