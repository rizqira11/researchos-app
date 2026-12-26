"use client";

import React, { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LANG_KEY, setCurrentLang, type Lang } from "@/lib/i18n";

type Theme = "light" | "dark";

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  toggleTheme: () => {},
  setTheme: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

const emptySubscribe = () => () => {};

function getClientThemeSnapshot(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

const langListeners = new Set<() => void>();

function subscribeLang(listener: () => void) {
  langListeners.add(listener);
  return () => {
    langListeners.delete(listener);
  };
}

function getClientLang(): Lang {
  try {
    return window.localStorage.getItem(LANG_KEY) === "id" ? "id" : "en";
  } catch {
    return "en";
  }
}

export function useLanguage() {
  const lang = useSyncExternalStore(subscribeLang, getClientLang, (): Lang => "en");
  const setLang = (next: Lang) => {
    window.localStorage.setItem(LANG_KEY, next);
    langListeners.forEach((listener) => listener());
  };
  return { lang, setLang };
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            gcTime: 300_000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  const initialTheme = useSyncExternalStore(
    emptySubscribe,
    getClientThemeSnapshot,
    (): Theme => "light"
  );
  const [overrideTheme, setOverrideTheme] = useState<Theme | null>(null);
  const theme = overrideTheme ?? initialTheme;

  // The server renders English; the saved language applies right after hydration.
  // The key below remounts the pages, so that every text renders again.
  const { lang } = useLanguage();
  setCurrentLang(lang);
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    if (lang === getClientLang()) root.classList.remove("lang-pending");
  }, [lang]);

  const setTheme = (next: Theme) => {
    setOverrideTheme(next);
    window.localStorage.setItem("researchos-theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  };

  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      <QueryClientProvider client={queryClient}>
        <React.Fragment key={lang}>{children}</React.Fragment>
      </QueryClientProvider>
    </ThemeContext.Provider>
  );
}
