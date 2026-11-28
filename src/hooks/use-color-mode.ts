import { useCallback, useEffect, useState } from "react";

export type ColorMode = "dark" | "light";
const KEY = "devblocks.mode";

export function useColorMode() {
  const [mode, setMode] = useState<ColorMode>("dark");
  useEffect(() => {
    setMode(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);
  const toggle = useCallback(() => {
    setMode((m) => {
      const next: ColorMode = m === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try { localStorage.setItem(KEY, next); } catch { /* storage unavailable */ }
      return next;
    });
  }, []);
  return { mode, toggle };
}

export const colorModeScript = `try{if(localStorage.getItem('${KEY}')==='light')document.documentElement.classList.remove('dark')}catch(e){}`;
