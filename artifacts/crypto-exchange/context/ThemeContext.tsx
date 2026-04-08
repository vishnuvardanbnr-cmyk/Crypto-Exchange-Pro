import React, { createContext, useContext } from "react";
import { useColorScheme } from "react-native";
import colors from "@/constants/colors";

type ColorScheme = "light" | "dark";
type ThemeColors = typeof colors.light & { radius: number };

interface ThemeContextType {
  scheme: ColorScheme;
  colors: ThemeColors;
}

const ThemeContext = createContext<ThemeContextType>({
  scheme: "dark",
  colors: { ...colors.dark, radius: colors.radius },
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const scheme = (useColorScheme() ?? "dark") as ColorScheme;
  const palette = scheme === "dark" ? colors.dark : colors.light;
  const value: ThemeContextType = {
    scheme,
    colors: { ...palette, radius: colors.radius },
  };
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
