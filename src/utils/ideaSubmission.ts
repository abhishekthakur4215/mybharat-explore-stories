import Cookies from 'js-cookie';

import {
  CDN_BASE_URL,
  IDEA_SUBMISSION_ENABLED,
  YUVA_API_BASE_URL,
} from '@/constants/constants';

const IDEA_BOX_SCRIPT_PATH = '/mybharat/assets/idea_box/idea-box.js';
const WIDGET_READY_TIMEOUT_MS = 4_000;

declare global {
  interface Window {
    MybIdeaBox?: {
      open?: () => void;
    };
  }
}

let scriptPromise: Promise<void> | null = null;

function hasAuthToken(): boolean {
  return Boolean(Cookies.get('token'));
}

function ideaBoxScriptSrc(): string {
  return `${CDN_BASE_URL}${IDEA_BOX_SCRIPT_PATH}`;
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
        .catch((error) => {
          scriptPromise = null;
          reject(error);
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
 */
export function openIdeaSubmissionPopup(): void {
  if (!IDEA_SUBMISSION_ENABLED) return;
  if (typeof window === 'undefined') return;

  if (!hasAuthToken()) {
    document.cookie = 'redirect_flag=accept; path=/; max-age=180';
    document.cookie = `redirect_url=${encodeURIComponent(YUVA_API_BASE_URL ?? '')}; path=/; max-age=180`;
    document.cookie = 'target=Home; path=/; max-age=180';
    window.location.href = `${YUVA_API_BASE_URL}/#login`;
    return;
  }

  if (window.MybIdeaBox?.open) {
    window.MybIdeaBox.open();
    const box = document.querySelector('.idea-submission-box');
    if (box instanceof HTMLElement) {
      box.removeAttribute('data-open');
      box.setAttribute('data-open', 'true');
    }
    return;
  }

  console.error('Idea Submission widget is not loaded.');
}
