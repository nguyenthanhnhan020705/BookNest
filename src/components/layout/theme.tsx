"use client";

type Theme = "system" | "light" | "dark";

/** Sets the theme before first paint and follows the system when asked to. */
export function ThemeScript({ theme }: { theme: Theme }) {
  const code = `(function(t){var m=matchMedia("(prefers-color-scheme: dark)");function a(){document.documentElement.dataset.theme=t==="system"?(m.matches?"dark":"light"):t}a();if(window.__themeOff)window.__themeOff();if(t==="system"){m.addEventListener("change",a);window.__themeOff=function(){m.removeEventListener("change",a)}}else window.__themeOff=null})(${JSON.stringify(theme)})`;
  // Only the script in the server's HTML can run. In the browser React warns about scripts, so there it is plain text.
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}
