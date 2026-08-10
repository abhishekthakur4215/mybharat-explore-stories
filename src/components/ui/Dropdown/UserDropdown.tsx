'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import { GridViewIcon } from '@/components/icons/GridViewIcon';
import { LogoutIcon } from '@/components/icons/LogoutIcon';
import { useApp } from '@/contexts/context';
import { authorImageDisplaySrc } from '@/utils/authorImage';

export function UserDropdown({
  item,
}: {
  item: {
    name: string;
    href?: string;
    item?: { name: string; href?: string; onClick?: () => void }[];
  };
}) {
  const [open, setOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { user } = useApp();

  const displayName =
    user?.screen_name?.trim() ||
    user?.name?.trim() ||
    item.name?.trim() ||
    'User';
  const initial = displayName.charAt(0).toUpperCase();
  const profilePicRaw =
    user?.profile_pic?.trim() || user?.logoImage?.trim() || '';
  const profilePicSrc = profilePicRaw
    ? authorImageDisplaySrc(profilePicRaw)
    : '';
  const showPhoto = Boolean(profilePicSrc) && !imageFailed;

  useEffect(() => {
    setImageFailed(false);
  }, [profilePicSrc]);

  useEffect(() => {
    if (!open) return;

    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div ref={ref} className="header-user-dropdown">
      <button
        type="button"
        className="header-user-trigger"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((current) => !current)}
      >
        {showPhoto ? (
          <img
            className="header-user-avatar header-user-avatar--image"
            src={profilePicSrc}
            alt={displayName}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div
            className="header-user-avatar header-user-avatar--initial"
            aria-hidden
          >
            {initial}
          </div>
        )}

        <div className="header-user-label">
          <span>Welcome</span>
          <strong>{displayName}</strong>
        </div>
      </button>

      {open && item.item ? (
        <ul className="header-user-panel" role="menu">
          {item.item.map((sub) => (
            <li key={sub.name} role="none">
              {sub.href ? (
                <Link
                  href={sub.href}
                  prefetch={false}
                  className="header-user-link"
                  role="menuitem"
                  onClick={() => {
                    sub.onClick?.();
                    setOpen(false);
                  }}
                >
                  {sub.name === 'MY Bharat Profile' ? <GridViewIcon /> : null}
                  {sub.name === 'Logout' ? <LogoutIcon /> : null}
                  {sub.name}
                </Link>
              ) : (
                <button
                  type="button"
                  className="header-user-action"
                  role="menuitem"
                  onClick={() => {
                    sub.onClick?.();
                    setOpen(false);
                  }}
                >
                  {sub.name === 'MY Bharat Profile' ? <GridViewIcon /> : null}
                  {sub.name === 'Logout' ? <LogoutIcon /> : null}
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
