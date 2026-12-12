"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "./icons";

/*
 * The visitor's theme choice. With none saved the site follows the system setting. A saved choice is
 * written to <html data-theme> before the first paint by THEME_SCRIPT (in layout.tsx), so there is no flash.
 */

const STORAGE_KEY = "theme";
const CHANGE_EVENT = "themechange";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Runs in <head> before the page paints. Keep it tiny and dependency-free. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${STORAGE_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

function systemIsDark() {
  return window.matchMedia(DARK_QUERY).matches;
}

function isDark() {
  const chosen = document.documentElement.dataset.theme;
  return chosen ? chosen === "dark" : systemIsDark();
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function setTheme(dark: boolean) {
  const root = document.documentElement;
  if (dark === systemIsDark()) {
    // Back to matching the system: forget the choice, so the site follows the system setting again.
    delete root.dataset.theme;
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
  } else {
    root.dataset.theme = dark ? "dark" : "light";
    try { localStorage.setItem(STORAGE_KEY, root.dataset.theme); } catch {}
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function ThemeToggle() {
  // null on the server: the state is only known in the browser. The icon is chosen by CSS, so it is right from the first paint.
  const dark = useSyncExternalStore(subscribe, isDark, () => null);
  return (
    <button
      type="button"
      onClick={() => setTheme(!(dark ?? isDark()))}
      aria-label="Dark theme"
      aria-pressed={dark ?? undefined}
      title="Switch between light and dark"
      className="flex size-(--touch-min) flex-none items-center justify-center rounded-control text-ink hover:text-accent"
    >
      <Moon size={20} className="theme-when-light" />
      <Sun size={20} className="theme-when-dark" />
    </button>
  );
}
