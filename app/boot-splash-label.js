/* boot-splash-label.js — Splash: show the cached home label on the loading mark.
 * Moved out of an inline <script> in index.html so the Content-Security-Policy
 * can use script-src 'self' without 'unsafe-inline'. Loaded synchronously at
 * the same position, so ordering is unchanged. */
    try {
      var cachedLabel = document.documentElement.getAttribute("data-cached-home-label");
      var loadingMark = document.querySelector(".app-loading-mark");
      if (cachedLabel && loadingMark) loadingMark.textContent = cachedLabel;
    } catch (error) {}
