"use client";

import { useState } from "react";
import Image from '@/components/ui/AppImage';

import facebookIcon from "@/assets/icons/facebook.svg";
import instagramIcon from "@/assets/icons/instagram.svg";
import linkedinIcon from "@/assets/icons/linkedin.svg";
import twitterIcon from "@/assets/icons/twitter.svg";
import whatsappIcon from "@/assets/icons/whatsapp.svg";
import youtubeIcon from "@/assets/icons/youtube.svg";
import {
  buildCdnAssetUrl,
  buildPlatformUrl,
  DIGITAL_INDIA_URL,
  IDEA_SUBMISSION_ENABLED,
  PLATFORM_HOME_URL,
} from "@/constants/constants";
import { useApp } from "@/contexts/context";
import {
  loadIdeaSubmissionWidget,
  openIdeaSubmissionPopup,
} from "@/utils/ideaSubmission";

import UserFeedbackModal from "./Modal/UserFeedbackModal";

/** CDN paths only; host from `buildCdnAssetUrl` / `CDN_BASE_URL`. */
const FOOTER_LOGO_PATHS = {
  yas: "/mybharat/assets/img/yuva_landing/YASLogo_opt_2x.png",
  mybharat: "/mybharat/assets/img/yuva_landing/mybharatlogo_opt_2x.png",
  poweredBy: "/mybharat/assets/img/yuva_landing/DigitalIndiamybharat.svg",
} as const;

export default function Footer() {
  const [open, setOpen] = useState(false);
  const { isLogin } = useApp();
  /** Main MY Bharat site homepage from `NEXT_PUBLIC_BASE_URL`. */
  const siteHomeHref = PLATFORM_HOME_URL;

  const handleSubmitIdea = () => {
    loadIdeaSubmissionWidget()
      .then(() => openIdeaSubmissionPopup())
      .catch((error: Error) => {
        console.error(error.message);
      });
  };

  const importantLinks: Array<{
    name: string;
    href: string;
    onClick?: () => void;
  }> = [
    { name: "Mega Events", href: buildPlatformUrl("/mega_events") },
    {
      name: "Experiential Learning",
      href: buildPlatformUrl("/pages/experiential_learning"),
    },
    { name: "Volunteer for Bharat", href: buildPlatformUrl("/pages/events") },
    ...(IDEA_SUBMISSION_ENABLED
      ? [
          {
            name: "Submit Your Idea",
            href: "",
            onClick: handleSubmitIdea,
          },
        ]
      : []),
    { name: "About", href: buildPlatformUrl("/pages/about_mybharat") },
  ];

  const usefulLinks = [
    { name: "Privacy Policy", href: buildPlatformUrl("/pages/policy") },
    { name: "Resources", href: buildPlatformUrl("/resources-list") },
    { name: "Support", href: buildPlatformUrl("/pages/support") },
    { name: "Sitemap", href: buildPlatformUrl("/sitemap") },
    {
      name: "Feedback",
      href: "",
      onClick: () => setOpen(true),
    },
  ];

  const followUsLinks = [
    {
      name: "X",
      iconSrc: twitterIcon,
      href: "https://x.com/MYBharatHQ",
    },
    {
      name: "Instagram",
      iconSrc: instagramIcon,
      href: "https://www.instagram.com/mybharatgov",
    },
    {
      name: "Facebook",
      iconSrc: facebookIcon,
      href: "https://www.facebook.com/mybharathq",
    },
    {
      name: "Linkedin",
      iconSrc: linkedinIcon,
      href: "https://www.linkedin.com/company/mybharatgov",
    },
    {
      name: "Whatsapp",
      iconSrc: whatsappIcon,
      href: "https://whatsapp.com/channel/0029VaI9Yoj9WtCA717aAd0h",
    },
    {
      name: "Youtube",
      iconSrc: youtubeIcon,
      href: "https://www.youtube.com/@MyBharatHQ",
    },
  ];

  const topBarLinks = [
    { name: "Terms & Conditions", href: buildPlatformUrl("/pages/terms_of_use") },
    { name: "Privacy Policy", href: buildPlatformUrl("/pages/policy") },
  ];

  const today = new Date();
  const lastUpdated = `${today.getDate().toString().padStart(2, "0")}-${(
    today.getMonth() + 1
  )
    .toString()
    .padStart(2, "0")}-${today.getFullYear()}`;

  return (
    <div className="site-footer">
      <footer className="ux4g-footer site-footer-main">
        <div className="ux4g-footer-wrapper">
          <div className="ux4g-footer-row site-chrome-inner site-footer-grid">
            <div className="ux4g-dept-wrapper site-footer-brand">
              <div className="site-footer-brand-logos">
                <a href={siteHomeHref} className="site-footer-logo-link">
                  <img
                    src={buildCdnAssetUrl(FOOTER_LOGO_PATHS.yas)}
                    alt="Ministry of Youth Affairs and Sports"
                    className="ux4g-dept-logo"
                  />
                </a>
                <span className="site-footer-logo-divider" aria-hidden />
                <a href={siteHomeHref} className="site-footer-logo-link">
                  <img
                    src={buildCdnAssetUrl(FOOTER_LOGO_PATHS.mybharat)}
                    alt="MY Bharat"
                    className="ux4g-dept-logo footer-logo-my-bharat"
                  />
                </a>
              </div>

              <p className="ux4g-body-xs-default ux4g-text-neutral-secondary site-footer-about">
                MY Bharat is an initiative Ministry of Youth Affairs &amp; Sports
                to empower Indian youth providing social mobility, educational
                equity, and practical skills.
              </p>

              <p className="ux4g-tag-tonal-primary ux4g-radius-full site-footer-updated">
                Last updated: <strong>{lastUpdated}</strong>
              </p>
            </div>

            <div className="ux4g-col site-footer-column">
              <p className="ux4g-label-l-strong ux4g-mb-m site-footer-heading">
                Important Links
              </p>
              <ul className="ux4g-f-link-list site-footer-links">
                {importantLinks.map((item) => (
                  <li key={item.name}>
                    {item.href ? (
                      <a
                        href={item.href}
                        className="ux4g-text-link-neutral-sm site-footer-link"
                      >
                        {item.name}
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={item.onClick}
                        className="ux4g-text-link-neutral-sm site-footer-link-btn"
                      >
                        {item.name}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="ux4g-col site-footer-column">
              <p className="ux4g-label-l-strong ux4g-mb-m site-footer-heading">
                Useful Links
              </p>
              <ul className="ux4g-f-link-list site-footer-links">
                {usefulLinks.map((item) => (
                  <li key={item.name}>
                    {item.href ? (
                      <a
                        href={item.href}
                        className="ux4g-text-link-neutral-sm site-footer-link"
                      >
                        {item.name}
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={item.onClick}
                        className="ux4g-text-link-neutral-sm site-footer-link-btn"
                      >
                        {item.name}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="ux4g-col site-footer-column">
              <p className="ux4g-label-l-strong ux4g-mb-m site-footer-heading">
                Follow us
              </p>
              <ul className="ux4g-fbs-social-list site-footer-social">
                {followUsLinks.map((item) => (
                  <li key={item.name}>
                    <a
                      href={item.href}
                      className="site-footer-social-link"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={item.name}
                    >
                      <Image
                        src={item.iconSrc}
                        alt=""
                        width={20}
                        height={20}
                        aria-hidden
                      />
                    </a>
                  </li>
                ))}
              </ul>

              <div className="site-footer-powered">
                <div className="site-footer-powered-row">
                  <p className="ux4g-body-xs-default site-footer-powered-label">
                    Powered By:
                  </p>
                  <a
                    href={DIGITAL_INDIA_URL}
                    className="site-footer-logo-link"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <img
                      src={buildCdnAssetUrl(FOOTER_LOGO_PATHS.poweredBy)}
                      alt="Digital India"
                      className="ux4g-dept-logo site-footer-powered-logo"
                    />
                  </a>
                </div>

                <p className="ux4g-body-xs-default ux4g-text-neutral-secondary site-footer-powered-text">
                  Digital India Corporation (DIC)
                  <br />
                  Ministry of Electronics &amp; IT (MeitY)
                  <br />
                  Government of India
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="ux4g-fbs-t1 site-footer-bottom">
          <p className="ux4g-body-xs-default ux4g-text-white site-footer-bottom-copy">
            © 2023 - MY Bharat @ All rights reserved | Ministry of Youth
            Affairs and Sports, Govt. of India®
          </p>

          <div className="ux4g-fbs-links ux4g-d-flex ux4g-inline-gap-l ux4g-flex-wrap">
            {topBarLinks.map((item) => (
              <a
                key={item.name}
                href={item.href}
                className="ux4g-text-link-neutral-sm"
              >
                {item.name}
              </a>
            ))}
          </div>
        </div>
      </footer>

      <UserFeedbackModal
        open={open}
        onClose={() => setOpen(false)}
        isGuest={!isLogin}
      />
    </div>
  );
}
