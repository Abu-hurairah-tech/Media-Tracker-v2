import React, { createContext, useContext, useEffect, useState } from "react";

type Theme = "dark" | "light";

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
}

const V2_THEME_KEY = "mediavault_v2_theme";
const V1_THEME_KEY_READONLY = "mediaVaultTheme";

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function resolveInitialTheme(): Theme {
  try {
    const v2 = localStorage.getItem(V2_THEME_KEY);
    if (v2 === "light" || v2 === "dark") return v2;
    const v1 = localStorage.getItem(V1_THEME_KEY_READONLY);
    if (v1 === "light") return "light";
  } catch {
    // Ignore storage access errors
  }
  return "dark";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(resolveInitialTheme);

  useEffect(() => {
    if (theme === "light") {
      document.documentElement.classList.add("light-mode");
      document.body.classList.add("light-mode");
    } else {
      document.documentElement.classList.remove("light-mode");
      document.body.classList.remove("light-mode");
    }
    try {
      localStorage.setItem(V2_THEME_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
