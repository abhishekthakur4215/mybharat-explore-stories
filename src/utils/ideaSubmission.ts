import Cookies from 'js-cookie';

import {
  CDN_BASE_URL,
  IDEA_SUBMISSION_ENABLED,
  PLATFORM_BASE_URL,
  YUVA_API_BASE_URL,
} from '@/constants/constants';
import { setPostLoginRedirectCookies } from '@/utils/loginRedirect';
import { portalLoginPageUrl } from '@/utils/rememberLoginReturnUrl';

const IDEA_BOX_SCRIPT_PATH = '/mybharat/assets/idea_box/idea-box.js';
const WIDGET_READY_TIMEOUT_MS = 4_000;
const CLOSE_AFTER_SUBMISSION_DELAY_MS = 800;
const IDEA_SUBMISSION_BOX_SELECTOR = '.idea-submission-box';
const IDEA_SUBMISSION_SUCCESS_EVENTS = [
  'idea-submission:submitted',
  'idea-submission:success',
  'myb-idea-box:submitted',
  'myb-idea-box:success',
  'MybIdeaBox:submitted',
] as const;
const IDEA_SUBMISSION_SUCCESS_TEXT =
  /thank you|successfully submitted|submitted successfully|submission successful|idea submitted/i;

declare global {
  interface Window {
    MybIdeaBox?: {
      open?: () => void;
      close?: () => void;
    };
  }
}

let scriptPromise: Promise<void> | null = null;
let successObserver: MutationObserver | null = null;
let closeTimer: number | null = null;

function hasAuthToken(): boolean {
  return Boolean(Cookies.get('token'));
}

function portalBaseUrl(): string {
  return (YUVA_API_BASE_URL || PLATFORM_BASE_URL || '').replace(/\/$/, '');
}

function ideaSubmissionReturnUrl(): string {
  const base = portalBaseUrl();
  return base ? `${base}/idea-submission-box` : '/idea-submission-box';
}

function ideaBoxScriptSrc(): string {
  return `${CDN_BASE_URL}${IDEA_BOX_SCRIPT_PATH}`;
}

function getIdeaSubmissionBox(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const box = document.querySelector(IDEA_SUBMISSION_BOX_SELECTOR);
  return box instanceof HTMLElement ? box : null;
}

export function closeIdeaSubmissionPopup(): void {
  if (typeof window === 'undefined') return;

  window.MybIdeaBox?.close?.();
  successObserver?.disconnect();
  successObserver = null;

  const box = getIdeaSubmissionBox();
  box?.removeAttribute('data-open');
}

function scheduleCloseAfterSubmission(): void {
  if (typeof window === 'undefined') return;
  if (closeTimer) window.clearTimeout(closeTimer);
  closeTimer = window.setTimeout(() => {
    closeTimer = null;
    closeIdeaSubmissionPopup();
  }, CLOSE_AFTER_SUBMISSION_DELAY_MS);
}

function bindOverlayClickToClose(box: HTMLElement): void {
  if (box.dataset.overlayCloseBound === 'true') return;
  box.addEventListener('click', (event) => {
    if (event.target === box) closeIdeaSubmissionPopup();
  });
  box.dataset.overlayCloseBound = 'true';
}

function bindSubmissionSuccessEvents(box: HTMLElement): void {
  if (box.dataset.closeAfterSubmissionBound === 'true') return;

  const closeOnSuccess = () => scheduleCloseAfterSubmission();
  IDEA_SUBMISSION_SUCCESS_EVENTS.forEach((eventName) => {
    box.addEventListener(eventName, closeOnSuccess);
    document.addEventListener(eventName, closeOnSuccess);
    window.addEventListener(eventName, closeOnSuccess);
  });

  box.dataset.closeAfterSubmissionBound = 'true';
}

function watchSubmissionSuccessMessage(box: HTMLElement): void {
  successObserver?.disconnect();
  successObserver = new MutationObserver(() => {
    if (IDEA_SUBMISSION_SUCCESS_TEXT.test(box.textContent ?? '')) {
      scheduleCloseAfterSubmission();
      successObserver?.disconnect();
      successObserver = null;
    }
  });
  successObserver.observe(box, {
    childList: true,
    subtree: true,
    characterData: true,
  });
}

function waitForMybIdeaBox(timeoutMs = WIDGET_READY_TIMEOUT_MS): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.MybIdeaBox?.open) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      if (window.MybIdeaBox?.open) {
        window.clearInterval(timer);
        resolve();
        return;
      }
      if (Date.now() - startedAt > timeoutMs) {
        window.clearInterval(timer);
        reject(new Error('Idea Submission widget is not loaded.'));
      }
    }, 50);
  });
}

/** Injects CDN idea-box.js once; exposes `window.MybIdeaBox`. */
export function loadIdeaSubmissionWidget(): Promise<void> {
  if (!IDEA_SUBMISSION_ENABLED) return Promise.resolve();
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.MybIdeaBox?.open) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  if (!CDN_BASE_URL) {
    return Promise.reject(new Error('CDN base URL is not configured'));
  }

  scriptPromise = new Promise<void>((resolve, reject) => {
    const src = ideaBoxScriptSrc();
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${src}"]`,
    );

    const onReady = () => {
      waitForMybIdeaBox()
        .then(resolve)
        .catch(() => {
          // Resolve even if window.MybIdeaBox is not attached yet; the widget
          // falls back to DOM MutationObserver on data-open attribute.
          resolve();
        });
    };

    if (existing) {
      onReady();
      return;
    }

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = onReady;
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Failed to load Idea Submission widget'));
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

/**
 * Opens the shared MY Bharat Idea Submission modal (CDN widget).
 * Unauthenticated users are sent to portal login with return cookies.
 * Falls back to setting data-open directly if window.MybIdeaBox is not yet
 * initialised — the CDN script watches for that attribute change and opens itself.
 */
export function openIdeaSubmissionPopup(): void {
  if (!IDEA_SUBMISSION_ENABLED) return;
  if (typeof window === 'undefined') return;

  if (!hasAuthToken()) {
    setPostLoginRedirectCookies(ideaSubmissionReturnUrl());
    document.cookie = 'target=IdeaSubmission; path=/; max-age=180';
    // Same login entry as header Sign In — portal `/#login` modal.
    window.location.href = portalLoginPageUrl();
    return;
  }

  const box = getIdeaSubmissionBox();
  if (box) {
    box.setAttribute('data-open', 'true');
    bindOverlayClickToClose(box);
    bindSubmissionSuccessEvents(box);
    watchSubmissionSuccessMessage(box);
  }

  if (window.MybIdeaBox?.open) {
    window.MybIdeaBox.open();
  }
  // If MybIdeaBox is not yet ready, the data-open attribute set above
  // triggers the CDN script's MutationObserver which opens the modal itself.
}
