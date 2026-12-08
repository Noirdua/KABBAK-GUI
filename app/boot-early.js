/* boot-early.js — Early boot: paint cached branding/skin before the app loads.
 * Moved out of an inline <script> in index.html so the Content-Security-Policy
 * can use script-src 'self' without 'unsafe-inline'. Loaded synchronously at
 * the same position, so ordering is unchanged. */
    // Splash stays up until boot applies server branding. Paint the last
    // known server branding now so the tab and splash are not the hardcoded name.
    try {
      const skin = String(localStorage.getItem("kabbak-active-skin") || "").trim();
      if (skin && skin !== "layout-default") {
        document.documentElement.setAttribute("data-pending-skin", "1");
      }
      const cached = JSON.parse(localStorage.getItem("kabbak-branding-cache-v1") || "null");
      const savedBase = String(localStorage.getItem("tarot-time-api-base-url") || "").trim().replace(/\/+$/, "");
      const cachedBase = String(cached && cached.apiBaseUrl || "").trim().replace(/\/+$/, "");
      if (cached && cachedBase && (!savedBase || savedBase === cachedBase)) {
        const title = String(cached.title || cached.homeLabel || "").trim();
        if (title) document.title = title;
        const favicon = String(cached.faviconUrl || "").trim();
        if (favicon) {
          const link = document.getElementById("app-favicon");
          if (link) {
            link.setAttribute("href", favicon);
            link.removeAttribute("type");
          }
        }
        const overlay = String(cached.overlayBackgroundUrl || "").trim();
        if (overlay) {
          const safe = overlay.replace(/\\/g, "/").replace(/"/g, "");
          document.documentElement.style.setProperty("--tt-lightbox-overlay-image", "url(\"" + safe + "\")");
        }
        const label = String(cached.homeLabel || cached.title || "").trim();
        if (label) document.documentElement.setAttribute("data-cached-home-label", label);
      }
    } catch (_error) {}
