import React, { createContext, useContext, useEffect, useState, useMemo } from "react";

export type ThemeMode = "light" | "dark";

export interface ChartPalette {
  grid: string;
  axis: string;
  tick: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipText: string;
  ndcg: string;
  mrr: string;
  precision: string;
  recall: string;
  latency: string;
  embed: string;
  dense: string;
  bm25: string;
  rrf: string;
  rerank: string;
}

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  chartPalette: ChartPalette;
}

const STORAGE_KEY = "researchgpt-theme";

function getInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // ignore storage errors
  }
  return "light";
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const chartPalette = useMemo<ChartPalette>(() => {
    if (theme === "dark") {
      return {
        grid: "#2C3139",
        axis: "#767D89",
        tick: "#A2A9B5",
        tooltipBg: "#181B1F",
        tooltipBorder: "#3E4550",
        tooltipText: "#ECEEF1",
        ndcg: "#5BA8C4",
        mrr: "#52B78E",
        precision: "#9AA4B2",
        recall: "#DDA04B",
        latency: "#DDA04B",
        embed: "#8C95A4",
        dense: "#5BA8C4",
        bm25: "#52B78E",
        rrf: "#6E7787",
        rerank: "#DDA04B",
      };
    }
    return {
      grid: "#E4E1DA",
      axis: "#787D87",
      tick: "#555A63",
      tooltipBg: "#FFFFFF",
      tooltipBorder: "#CDC8BE",
      tooltipText: "#18191B",
      ndcg: "#0F627A",
      mrr: "#1D7A56",
      precision: "#64748B",
      recall: "#AD6814",
      latency: "#AD6814",
      embed: "#94A3B8",
      dense: "#0F627A",
      bm25: "#1D7A56",
      rrf: "#64748B",
      rerank: "#AD6814",
    };
  }, [theme]);

  return (
    <ThemeContext.Provider
      value={{ theme, setTheme, toggleTheme, chartPalette }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return ctx;
}

