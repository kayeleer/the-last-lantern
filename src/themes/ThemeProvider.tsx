import { createContext, useContext, useLayoutEffect, type ReactNode } from 'react';
import { getTheme } from './registry';
import { applyThemeToElement } from './applyTokens';
import type { ThemeId, ThemeDefinition } from './types';

const ThemeContext = createContext<ThemeDefinition>(getTheme());
export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ themeId, theme, children }: {
  themeId?: ThemeId; theme?: ThemeDefinition; children: ReactNode;
}) {
  const active = theme ?? getTheme(themeId);
  useLayoutEffect(() => {
    applyThemeToElement(document.documentElement, active);
  }, [active]);
  return <ThemeContext.Provider value={active}>{children}</ThemeContext.Provider>;
}
