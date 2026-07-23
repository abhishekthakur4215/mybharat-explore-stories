'use client';

import 'ux4g-components-web/design-system';

type Ux4gProviderProps = {
  children: React.ReactNode;
};

export function Ux4gProvider({ children }: Ux4gProviderProps) {
  return <>{children}</>;
}
