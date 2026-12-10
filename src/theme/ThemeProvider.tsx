import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useCompany } from '@/state/session';
import { buildTheme, NEXORA, type Theme } from './theme';

const ThemeContext = createContext<Theme>(buildTheme(NEXORA));

/** The whole app re-themes from the selected company's branding — no rebuild. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const company = useCompany();
  const b = company?.branding;
  const theme = useMemo(
    () => buildTheme(b ?? NEXORA),
    // Rebuild only when the brand actually changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [b?.primary, b?.secondary, b?.accent, b?.surface, b?.logoUrl],
  );
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
