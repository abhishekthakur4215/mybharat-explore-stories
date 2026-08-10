import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

import type { ArticlesApiError } from '@/types/articles';

export async function readPortalToken(): Promise<string | undefined> {
  try {
    const store = await cookies();
    return store.get('token')?.value?.trim() || undefined;
  } catch {
    return undefined;
  }
}

export function toArticlesProxyError(error: unknown): NextResponse {
  const err = error as ArticlesApiError;
  const status =
    typeof err?.status === 'number' && err.status >= 400 && err.status < 600
      ? err.status
      : 500;
  return NextResponse.json(
    {
      message: err?.message || 'Articles engagement request failed.',
      error_code: err?.error_code,
      errors: err?.errors,
    },
    { status },
  );
}
