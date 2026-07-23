import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

import { AppProvider } from '@/contexts/context';
import { ModerationDecisionsProvider } from '@/contexts/ModerationDecisionsContext';

type ProvidersProps = {
  children: ReactNode;
};

function AllProviders({ children }: ProvidersProps) {
  return (
    <AppProvider>
      <ModerationDecisionsProvider>{children}</ModerationDecisionsProvider>
    </AppProvider>
  );
}

export function renderWithProviders(
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) {
  return render(ui, { wrapper: AllProviders, ...options });
}

export * from '@testing-library/react';
export { default as userEvent } from '@testing-library/user-event';
