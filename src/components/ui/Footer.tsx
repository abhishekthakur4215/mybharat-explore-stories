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
} from "@/constants/constants";
import { usePlatformHomeUrl } from "@/lib/usePlatformHomeUrl";
import { useApp } from "@/contexts/context";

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
  /** Main MY Bharat site homepage (not this module's landing). */
  const siteHomeHref = usePlatformHomeUrl();
  const platformHref = (path: string) => buildPlatformUrl(path, siteHomeHref);

  const importantLinks = [
    { name: "Mega Events", href: platformHref("/mega_events") },
    {
      name: "Experiential Learning",
      href: platformHref("/pages/experiential_learning"),
    },
    { name: "Volunteer for Bharat", href: platformHref("/pages/events") },
    { name: "About", href: platformHref("/pages/about_mybharat") },
  ];

  const usefulLinks = [
    { name: "Privacy Policy", href: platformHref("/pages/policy") },
    { name: "Resources", href: platformHref("/resources-list") },
    { name: "Support", href: platformHref("/pages/support") },
    { name: "Sitemap", href: platformHref("/sitemap") },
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
    { name: "Terms & Conditions", href: platformHref("/pages/terms_of_use") },
    { name: "Privacy Policy", href: platformHref("/pages/policy") },
  ];

  const today = new Date();
  const lastUpdated = `${today.getDate().toString().padStart(2, "0")}-${(
    today.getMonth() + 1
  )
    .toString()
    .padStart(2, "0")}-${today.getFullYear()}`;

  return (
    <div className="site-footer">
      <footer className="site-footer-main">
        <div className="site-chrome-inner site-footer-grid">
          <div className="site-footer-brand">
            <div className="site-footer-brand-logos">
              <a href={siteHomeHref} className="site-footer-logo-link">
                <img
                  src={buildCdnAssetUrl(FOOTER_LOGO_PATHS.yas)}
                  alt="Ministry of Youth Affairs and Sports"
                />
              </a>
              <span className="site-footer-logo-divider" aria-hidden />
              <a href={siteHomeHref} className="site-footer-logo-link">
                <img
                  src={buildCdnAssetUrl(FOOTER_LOGO_PATHS.mybharat)}
                  alt="MY Bharat"
                  className="footer-logo-my-bharat"
                />
              </a>
            </div>

            <p className="site-footer-about">
              MY Bharat is an initiative Ministry of Youth Affairs &amp; Sports
              to empower Indian youth providing social mobility, educational
              equity, and practical skills.
            </p>

            <p className="site-footer-updated">
              Last updated: <strong>{lastUpdated}</strong>
            </p>
          </div>

          <div className="site-footer-column">
            <p className="site-footer-heading">Important Links</p>
            <ul className="site-footer-links">
              {importantLinks.map((item) => (
                <li key={item.name}>
                  <a href={item.href} className="site-footer-link">
                    {item.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="site-footer-column">
            <p className="site-footer-heading">Useful Links</p>
            <ul className="site-footer-links">
              {usefulLinks.map((item) => (
                <li key={item.name}>
                  {item.href ? (
                    <a href={item.href} className="site-footer-link">
                      {item.name}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={item.onClick}
                      className="site-footer-link-btn"
                    >
                      {item.name}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="site-footer-column">
            <p className="site-footer-heading">Follow us</p>
            <div className="site-footer-social">
              {followUsLinks.map((item) => (
                <a
                  key={item.name}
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
              ))}
            </div>

            <div className="site-footer-powered">
              <div className="site-footer-powered-row">
                <p className="site-footer-powered-label">Powered By:</p>
                <a
                  href={DIGITAL_INDIA_URL}
                  className="site-footer-logo-link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <img
                    src={buildCdnAssetUrl(FOOTER_LOGO_PATHS.poweredBy)}
                    alt="Digital India"
                    className="site-footer-powered-logo"
                  />
                </a>
              </div>

              <p className="site-footer-powered-text">
                Digital India Corporation (DIC)
                <br />
                Ministry of Electronics &amp; IT (MeitY)
                <br />
                Government of India
              </p>
            </div>
          </div>
        </div>

        <div className="site-footer-bottom">
          <div className="site-chrome-inner site-footer-bottom-row">
            <p className="site-footer-bottom-copy">
              © 2023 - MY Bharat @ All rights reserved | Ministry of Youth
              Affairs and Sports, Govt. of India®
            </p>

            <ul className="site-footer-bottom-links">
              {topBarLinks.map((item) => (
                <li key={item.name}>
                  <a href={item.href}>{item.name}</a>
                </li>
              ))}
            </ul>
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
