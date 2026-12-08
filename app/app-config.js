(function () {
  const apiBaseUrlStorageKey = "tarot-time-api-base-url";
  const apiBaseUrlOriginKey = "tarot-time-api-base-url-origin";
  const apiKeyStorageKey = "tarot-time-api-key";
  const sessionCookieName = "kabbak-session";
  // Legacy plaintext-password storage (never written any more; purged on load).
  const legacyPasswordStorageKey = "tarot-time-account-password";
  // Persistent copies (localStorage + cookies) are only written when the user
  // ticked "Remember me". "0" = session only; unset = legacy device, keep.
  const rememberStorageKey = "tarot-time-remember-me";
  const REMEMBERED_SESSION_MAX_AGE = 30 * 24 * 60 * 60; // 30 days (was 1 year)
  const defaultConnectionAccess = Object.freeze({
    connected: false,
    apiKeyRequired: false,
    authenticated: false,
    clientId: "",
    accountId: "",
    accessLevel: "",
    roles: Object.freeze([]),
    scopes: Object.freeze([]),
    capabilities: Object.freeze({
      tarot: false,
      adminApiManagement: false
    }),
    demo: false,
    personalFeatures: true
  });

  function normalizeBaseUrl(value) {
    return String(value || "")
      .trim()
      .replace(/\/+$/, "");
  }

  // Opt-in features, all off unless config.json or ?features= turns them on.
  const defaultFeatures = Object.freeze({
    textSearchDiagnostics: false
  });

  function readQueryFeatureOverrides() {
    try {
      const params = new URLSearchParams(window.location.search || "");
      const requested = String(params.get("features") || "")
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);
      const overrides = {};
      for (const entry of requested) {
        const disabled = entry.startsWith("-") || entry.startsWith("!");
        const name = disabled ? entry.slice(1) : entry;
        if (name in defaultFeatures) overrides[name] = !disabled;
      }
      return overrides;
    } catch (_error) {
      return {};
    }
  }

  function normalizeFeatures(value) {
    const source = value && typeof value === "object" ? value : {};
    const overrides = readQueryFeatureOverrides();
    const normalized = {};
    for (const name of Object.keys(defaultFeatures)) {
      normalized[name] = name in overrides ? overrides[name] : source[name] === true;
    }
    return normalized;
  }

  function normalizeApiKey(value) {
    return String(value || "").trim();
  }

  function normalizeStringList(values) {
    return Array.isArray(values)
      ? values.map((value) => String(value || "").trim()).filter(Boolean)
      : [];
  }

  function normalizeAccessLevel(value) {
    return String(value || "").trim().toLowerCase();
  }

  function normalizeConnectionAccess(source = null) {
    const health = source?.health || {};
    const auth = health?.auth || source?.auth || {};
    const roles = normalizeStringList(auth?.roles);
    const scopes = normalizeStringList(auth?.scopes);
    const apiKeyRequired = health?.apiKeyRequired === true || source?.apiKeyRequired === true;
    const authenticated = auth?.authenticated === true;
    const connected = (source?.ok === true || source?.connected === true)
      && (!apiKeyRequired || authenticated);
    const accessLevel = normalizeAccessLevel(
      auth?.accessLevel
      || source?.accessLevel
      || (connected && !apiKeyRequired ? "premium" : "")
    );
    const adminApiManagementCapability = source?.capabilities?.adminApiManagement === true
      || roles.includes("admin")
      || scopes.includes("api:admin");
    const tarotCapability = source?.capabilities?.tarot === true
      || (connected && !apiKeyRequired)
      || accessLevel === "premium"
      || accessLevel === "pro+"
      || adminApiManagementCapability;
    const clientId = String(auth?.clientId || source?.clientId || "").trim();
    const demo = auth?.demo === true
      || source?.demo === true
      || clientId === "cli_demo"
      || clientId.startsWith("cli_demo_");
    const personalFeatures = authenticated && !demo && auth?.personalFeatures !== false && source?.personalFeatures !== false;

    return {
      connected,
      apiKeyRequired,
      authenticated,
      clientId,
      accountId: String(auth?.accountId || source?.accountId || "").trim(),
      accessLevel,
      roles,
      scopes,
      capabilities: {
        tarot: tarotCapability,
        adminApiManagement: adminApiManagementCapability
      },
      demo,
      personalFeatures
    };
  }

  function sameConnectionAccess(left, right) {
    return JSON.stringify(left) === JSON.stringify(right);
  }

  function normalizeConnectionSettings(settings) {
    return {
      apiBaseUrl: normalizeBaseUrl(settings?.apiBaseUrl),
      apiKey: normalizeApiKey(settings?.apiKey)
    };
  }

  function stripLegacyCredentialParams() {
    try {
      const currentUrl = new URL(window.location.href);
      const hadApiKeyParam = currentUrl.searchParams.has("apiKey") || currentUrl.searchParams.has("api_key");
      const hadBaseUrlParam = currentUrl.searchParams.has("apiBaseUrl");
      if (!hadApiKeyParam && !hadBaseUrlParam) {
        return;
      }

      currentUrl.searchParams.delete("apiKey");
      currentUrl.searchParams.delete("api_key");
      currentUrl.searchParams.delete("apiBaseUrl");
      const nextUrl = `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`;
      window.history.replaceState(window.history.state, "", nextUrl);
    } catch (_error) {
    }
  }

  function readCookieValue(name) {
    try {
      const parts = String(document.cookie || "").split(";");
      for (const part of parts) {
        const trimmed = part.trim();
        if (trimmed.startsWith(`${name}=`)) {
          return decodeURIComponent(trimmed.slice(name.length + 1));
        }
      }
    } catch (_error) {}
    return "";
  }

  // maxAge: seconds for a persistent cookie, 0 to delete, null for a
  // browser-session cookie (cleared when the browser closes).
  function writeCookieValue(name, value, maxAge) {
    try {
      const encoded = encodeURIComponent(String(value || ""));
      const secure = window.location.protocol === "https:" ? "; Secure" : "";
      const lifetime = maxAge === null || maxAge === undefined ? "" : `; Max-Age=${maxAge}`;
      document.cookie = `${name}=${encoded}; Path=/${lifetime}; SameSite=Lax${secure}`;
    } catch (_error) {}
  }

  function readStorageFlag(key) {
    try {
      const local = window.localStorage.getItem(key);
      if (local !== null) return String(local).trim().toLowerCase();
    } catch (_error) {}
    try {
      const session = window.sessionStorage.getItem(key);
      if (session !== null) return String(session).trim().toLowerCase();
    } catch (_error) {}
    return null;
  }

  // True when persistent copies of the connection must not be written.
  function isSessionOnlyConnection() {
    const flag = readStorageFlag(rememberStorageKey);
    return flag === "0" || flag === "false" || flag === "off";
  }

  function hasStoredApiKeyCopy() {
    for (const storageName of ["localStorage", "sessionStorage"]) {
      try {
        if (String(window[storageName].getItem(apiKeyStorageKey) || "").trim()) return true;
      } catch (_error) {}
    }
    if (String(readSessionCookie()?.apiKey || "").trim()) return true;
    return Boolean(readCookieValue("kabbak-key").trim());
  }

  // Devices that were signed in before "Remember me" defaulted to off never
  // stored a choice. Keep their saved key persistent (as before) and record
  // that as remembered, so an upgrade does not silently sign them out.
  // IndexedDB is checked later in hydrateDurableSession.
  function migrateLegacyRememberChoice() {
    if (readStorageFlag(rememberStorageKey) !== null) return;
    if (!hasStoredApiKeyCopy()) return;
    try {
      window.localStorage.setItem(rememberStorageKey, "1");
    } catch (_error) {}
  }

  function connectionCookieMaxAge(hasValue) {
    if (!hasValue) return 0;
    return isSessionOnlyConnection() ? null : REMEMBERED_SESSION_MAX_AGE;
  }

  // Remove any plaintext password saved by older versions: localStorage,
  // sessionStorage, the kabbak-session cookie, and the IndexedDB session copy.
  function purgeLegacyStoredPassword() {
    for (const storageName of ["localStorage", "sessionStorage"]) {
      try {
        window[storageName].removeItem(legacyPasswordStorageKey);
      } catch (_error) {}
    }

    const cookie = readSessionCookie();
    if (cookie && Object.prototype.hasOwnProperty.call(cookie, "password")) {
      writeSessionCookie({});
    }

    void openSessionDb().then((db) => new Promise((resolve) => {
      const tx = db.transaction("session", "readwrite");
      const store = tx.objectStore("session");
      const request = store.get("current");
      request.onsuccess = () => {
        const record = request.result;
        if (record && typeof record === "object" && Object.prototype.hasOwnProperty.call(record, "password")) {
          const { password: _legacyPassword, ...rest } = record;
          store.put(rest, "current");
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    })).catch(() => false);
  }

  function readSessionCookie() {
    try {
      const raw = readCookieValue(sessionCookieName);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch (_error) {
      return null;
    }
  }

  // Session record shared by the kabbak-session cookie and IndexedDB. It holds
  // the API base URL, the API key (the session) and the username — never a
  // password. Legacy `password` fields are dropped here and on load.
  function writeSessionCookie(patch) {
    const current = readSessionCookie() || {};
    const next = {
      apiBaseUrl: String(current.apiBaseUrl || ""),
      apiKey: String(current.apiKey || ""),
      username: String(current.username || ""),
      remember: current.remember === true
    };
    Object.keys(patch || {}).forEach((key) => {
      if (key === "password") return;
      if (patch[key] !== undefined) next[key] = patch[key];
    });

    const hasContent = Boolean(next.apiBaseUrl || next.apiKey || next.username);
    const maxAge = connectionCookieMaxAge(hasContent);
    writeCookieValue(sessionCookieName, hasContent ? JSON.stringify(next) : "", maxAge);
    writeCookieValue("kabbak-url", next.apiBaseUrl || "", connectionCookieMaxAge(Boolean(next.apiBaseUrl)));
    writeCookieValue("kabbak-key", next.apiKey || "", connectionCookieMaxAge(Boolean(next.apiKey)));

    // IndexedDB survives browser restarts, so it only mirrors remembered sessions.
    if (isSessionOnlyConnection()) {
      void writeDurableSession({ apiBaseUrl: next.apiBaseUrl, apiKey: "", username: "", remember: false });
    } else {
      void writeDurableSession(next);
    }
    return next;
  }

  function openSessionDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("indexedDB unavailable"));
        return;
      }
      const request = window.indexedDB.open("kabbak-session", 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("session")) {
          request.result.createObjectStore("session");
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function writeDurableSession(record) {
    return openSessionDb().then((db) => new Promise((resolve) => {
      const tx = db.transaction("session", "readwrite");
      tx.objectStore("session").put(record, "current");
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    })).catch(() => false);
  }

  function readDurableSession() {
    return openSessionDb().then((db) => new Promise((resolve) => {
      const tx = db.transaction("session", "readonly");
      const request = tx.objectStore("session").get("current");
      request.onsuccess = () => {
        db.close();
        resolve(request.result && typeof request.result === "object" ? request.result : null);
      };
      request.onerror = () => {
        db.close();
        resolve(null);
      };
    })).catch(() => null);
  }

  function persistConnectionSettings(settings, options = {}) {
    let didPersist = true;

    const sessionOnly = isSessionOnlyConnection();

    try {
      // The server address is not a credential and stays saved either way.
      if (settings.apiBaseUrl) {
        window.localStorage.setItem(apiBaseUrlStorageKey, settings.apiBaseUrl);
      } else {
        window.localStorage.removeItem(apiBaseUrlStorageKey);
      }

      if (sessionOnly) {
        // Not remembered: keep the persistent key copy empty so a later browser
        // session starts signed out. sessionStorage below keeps this tab going.
        window.localStorage.removeItem(apiKeyStorageKey);
      } else if (settings.apiKey) {
        window.localStorage.setItem(apiKeyStorageKey, settings.apiKey);
      } else if (options.forgetKey === true) {
        window.localStorage.removeItem(apiKeyStorageKey);
      }
    } catch (_error) {
      didPersist = false;
    }

    // Fallback so refreshes keep working even when localStorage is blocked
    // (privacy modes, storage-disabled browsers, some file:// setups).
    let didPersistSession = true;
    try {
      if (settings.apiBaseUrl) {
        window.sessionStorage.setItem(apiBaseUrlStorageKey, settings.apiBaseUrl);
      } else {
        window.sessionStorage.removeItem(apiBaseUrlStorageKey);
      }
      if (settings.apiKey) {
        window.sessionStorage.setItem(apiKeyStorageKey, settings.apiKey);
      } else if (options.forgetKey === true) {
        window.sessionStorage.removeItem(apiKeyStorageKey);
      }
    } catch (_error) {
      didPersistSession = false;
    }

    if (!didPersist && !didPersistSession) {
      console.warn("[connection] Browser storage is unavailable; the API connection will reset on reload.");
    }

    writeSessionCookie({
      apiBaseUrl: settings.apiBaseUrl || "",
      apiKey: settings.apiKey || ""
    });

    return {
      didPersist: didPersist || Boolean(readSessionCookie()?.apiKey || readSessionCookie()?.apiBaseUrl),
      didPersistSession
    };
  }

  function readConfiguredConnectionSettings() {
    let storedBaseUrl = "";
    let storedApiKey = "";

    try {
      storedBaseUrl = String(window.localStorage.getItem(apiBaseUrlStorageKey) || "").trim();
      storedApiKey = String(window.localStorage.getItem(apiKeyStorageKey) || "").trim();
    } catch (_error) {
      storedBaseUrl = "";
      storedApiKey = "";
    }

    // Session fallback for browsers that block persistent storage.
    try {
      if (!storedBaseUrl) {
        storedBaseUrl = String(window.sessionStorage.getItem(apiBaseUrlStorageKey) || "").trim();
      }
      if (!storedApiKey) {
        storedApiKey = String(window.sessionStorage.getItem(apiKeyStorageKey) || "").trim();
      }
    } catch (_error) {
      // Keep whatever localStorage provided.
    }

    const cookie = readSessionCookie();
    if (!storedBaseUrl && cookie?.apiBaseUrl) {
      storedBaseUrl = String(cookie.apiBaseUrl || "").trim();
    }
    if (!storedApiKey && cookie?.apiKey) {
      storedApiKey = String(cookie.apiKey || "").trim();
    }
    if (!storedBaseUrl) storedBaseUrl = readCookieValue("kabbak-url").trim();
    if (!storedApiKey) storedApiKey = readCookieValue("kabbak-key").trim();
    if (storedBaseUrl || storedApiKey) {
      try {
        if (storedBaseUrl && !window.localStorage.getItem(apiBaseUrlStorageKey)) {
          window.localStorage.setItem(apiBaseUrlStorageKey, storedBaseUrl);
        }
        if (storedApiKey && !isSessionOnlyConnection() && !window.localStorage.getItem(apiKeyStorageKey)) {
          window.localStorage.setItem(apiKeyStorageKey, storedApiKey);
        }
      } catch (_error) {}
    }

    if (!storedBaseUrl) {
      const fileUrl = normalizeBaseUrl(readSameOriginConfigSync()?.apiBaseUrl);
      if (/^https?:\/\//i.test(fileUrl)) storedBaseUrl = fileUrl;
    }

    return normalizeConnectionSettings({
      apiBaseUrl: storedBaseUrl,
      apiKey: storedApiKey
    });
  }

  function readSameOriginConfigSync() {
    try {
      const request = new XMLHttpRequest();
      request.open("GET", `config.json?_=${Date.now()}`, false);
      request.send(null);
      if (request.status < 200 || request.status >= 300) return null;
      const parsed = JSON.parse(request.responseText);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch (_error) {
      return null;
    }
  }

  function hasStoredBaseUrl() {
    try {
      if (String(window.localStorage.getItem(apiBaseUrlStorageKey) || "").trim()) return true;
    } catch (_error) {}
    try {
      if (String(window.sessionStorage.getItem(apiBaseUrlStorageKey) || "").trim()) return true;
    } catch (_error) {}
    return Boolean(String(readSessionCookie()?.apiBaseUrl || "").trim());
  }

  function getConnectionStorageHealth() {
    try {
      const localKey = String(window.localStorage.getItem(apiKeyStorageKey) || "").trim();
      if (localKey) {
        return "persistent";
      }
      const sessionKey = String(window.sessionStorage.getItem(apiKeyStorageKey) || "").trim();
      if (sessionKey) {
        return "session";
      }
      return "none";
    } catch (_error) {
      return "none";
    }
  }

  function hasQueryApiBaseUrl() {
    try {
      const params = new URLSearchParams(window.location.search || "");
      return Boolean(String(params.get("apiBaseUrl") || "").trim());
    } catch (_error) {
      return false;
    }
  }

  const LOGO_CANDIDATES = ["logo.png", "logo.svg", "logo.webp", "logo.jpg", "logo.jpeg"];
  const SETTINGS_STORAGE_KEY = "tarot-time-settings-v1";
  const BRANDING_CACHE_KEY = "kabbak-branding-cache-v1";

  let serverDefaults = Object.freeze({});
  let appliedBrandingBase = "";
  let brandingConfig = Object.freeze({
    title: "KABBAK",
    homeLabel: "KABBAK",
    logoUrl: ""
  });

  function normalizeMenuLayoutValue(value) {
    return String(value || "").trim().toLowerCase() === "drawer" ? "drawer" : "panel";
  }

  function normalizeTimeFormatValue(value) {
    const normalized = String(value || "").trim().toLowerCase();
    if (normalized === "hours" || normalized === "seconds" || normalized === "minutes") {
      return normalized;
    }
    return "minutes";
  }

  function normalizeServerDefaults(rawDefaults = null) {
    const source = rawDefaults && typeof rawDefaults === "object" ? rawDefaults : {};
    const next = {};

    if (source.menuLayout != null) {
      next.menuLayout = normalizeMenuLayoutValue(source.menuLayout);
    }
    if (source.timeFormat != null) {
      next.timeFormat = normalizeTimeFormatValue(source.timeFormat);
    }
    if (source.tarotDeck != null && String(source.tarotDeck).trim()) {
      next.tarotDeck = String(source.tarotDeck).trim().toLowerCase();
    }
    if (source.detailTextScale != null && Number.isFinite(Number(source.detailTextScale))) {
      const scale = Number(source.detailTextScale);
      next.detailTextScale = Math.min(1.35, Math.max(0.85, scale > 2 ? scale / 100 : scale));
    }
    if (source.stellariumBackgroundEnabled != null) {
      next.stellariumBackgroundEnabled = source.stellariumBackgroundEnabled === true;
    }
    if (source.latitude != null && Number.isFinite(Number(source.latitude))) {
      next.latitude = Number(source.latitude);
    }
    if (source.longitude != null && Number.isFinite(Number(source.longitude))) {
      next.longitude = Number(source.longitude);
    }
    if (source.hasExplicitLocation != null) {
      next.hasExplicitLocation = source.hasExplicitLocation === true;
    }
    if (source.themeId != null && String(source.themeId).trim()) {
      next.themeId = String(source.themeId).trim();
    }
    if (source.theme && typeof source.theme === "object") {
      next.theme = source.theme;
    }

    return next;
  }

  function normalizeBranding(rawBranding = null, options = {}) {
    const hasBrandingBlock = rawBranding && typeof rawBranding === "object";
    const source = hasBrandingBlock ? rawBranding : {};
    const title = String(source.title || source.homeLabel || "KABBAK").trim() || "KABBAK";
    const homeLabel = String(source.homeLabel || source.title || "KABBAK").trim() || "KABBAK";
    let logo = source.logo;
    // Default: no logo probing (avoids console 404 spam).
    // Enable auto-detect only with branding.logo: true.
    // Use an explicit path string to load a specific file.
    if (logo === false || logo === null || logo === undefined) {
      logo = "";
    } else if (logo === true) {
      logo = null; // auto-detect candidates
    } else {
      logo = String(logo || "").trim();
    }

    return {
      title,
      homeLabel,
      logo
    };
  }

  function escapeHtmlAttr(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  async function probeImageUrl(url) {
    if (!url) {
      return false;
    }

    // Prefer HEAD so missing logos do not show as broken image resource errors.
    try {
      const response = await fetch(url, {
        method: "HEAD",
        cache: "no-cache"
      });
      if (response.ok) {
        const contentType = String(response.headers.get("content-type") || "").toLowerCase();
        if (!contentType || contentType.startsWith("image/") || contentType.includes("octet-stream")) {
          return true;
        }
      }
      // Some static servers reject HEAD; fall through to GET below.
      if (response.status !== 405 && response.status !== 501) {
        return false;
      }
    } catch {
      // fall through
    }

    try {
      const response = await fetch(url, {
        method: "GET",
        cache: "no-cache"
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async function resolveLogoUrl(logoSetting) {
    if (logoSetting === "" || logoSetting === undefined || logoSetting === false) {
      return "";
    }
    if (typeof logoSetting === "string" && logoSetting) {
      const exists = await probeImageUrl(logoSetting);
      return exists ? logoSetting : "";
    }

    // logoSetting === null means explicit auto-detect (branding.logo: true)
    for (const candidate of LOGO_CANDIDATES) {
      if (await probeImageUrl(candidate)) {
        return candidate;
      }
    }
    return "";
  }

  function resolvePublicApiUrl(rawUrl, apiBaseUrl) {
    const value = String(rawUrl || "").trim();
    if (!value) return "";
    if (/^https?:\/\//i.test(value) || value.startsWith("data:")) return value;
    const base = normalizeBaseUrl(apiBaseUrl);
    if (!base) return value;
    return value.startsWith("/") ? `${base}${value}` : `${base}/${value}`;
  }

  function applyOverlayBackground(rawUrl, apiBaseUrl) {
    const resolved = resolvePublicApiUrl(rawUrl, apiBaseUrl);
    const safe = resolved.replace(/\\/g, "/").replace(/"/g, "");
    document.documentElement.style.setProperty("--tt-lightbox-overlay-image", safe ? `url("${safe}")` : "none");
  }

  function applyFavicon(rawUrl, apiBaseUrl) {
    const href = String(resolvePublicApiUrl(rawUrl, apiBaseUrl) || "").trim();
    const link = document.createElement("link");
    link.id = "app-favicon";
    link.rel = "icon";
    if (href) {
      link.setAttribute("href", href);
    } else {
      link.setAttribute("href", "app/favicon.svg");
      link.setAttribute("type", "image/svg+xml");
    }
    const existing = document.getElementById("app-favicon");
    if (existing && existing.parentNode) {
      existing.parentNode.replaceChild(link, existing);
    } else {
      document.head.appendChild(link);
    }
  }

  function applyBranding(branding, logoUrl = "") {
    const title = String(branding?.title || "KABBAK").trim() || "KABBAK";
    const homeLabel = String(branding?.homeLabel || title).trim() || title;
    document.title = title;
    const loadingMark = document.querySelector(".app-loading-mark");
    if (loadingMark) loadingMark.textContent = homeLabel;

    const homeButton = document.getElementById("open-home");
    if (!(homeButton instanceof HTMLElement)) {
      return;
    }

    if (logoUrl) {
      homeButton.className = "topbar-home-button topbar-home-logo-text";
      homeButton.setAttribute("aria-label", homeLabel);
      homeButton.innerHTML =
        /* html-safe-ignore */ `<img class="topbar-home-logo" src="${escapeHtmlAttr(logoUrl)}" alt="">`
        + /* html-safe-ignore */ `<span class="topbar-home-text">${escapeHtmlAttr(homeLabel)}</span>`;
      return;
    }

    homeButton.className = "topbar-home-button";
    homeButton.removeAttribute("aria-label");
    homeButton.textContent = homeLabel;
  }

  function isNativeShell() {
    return document.documentElement.getAttribute("data-kabbak-native") === "1"
      || window.Capacitor?.isNativePlatform?.() === true;
  }

  function isLoopbackHost(hostname) {
    const host = String(hostname || "").replace(/^\[|\]$/g, "").toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  }

  function isLoopbackUrl(value) {
    try {
      return isLoopbackHost(new URL(value).hostname);
    } catch (_error) {
      return false;
    }
  }

  function usableFileApiBaseUrl(value) {
    const url = normalizeBaseUrl(value);
    if (!url || !/^https?:\/\//i.test(url)) return "";
    if ((isNativeShell() || !isLoopbackHost(window.location.hostname)) && isLoopbackUrl(url)) {
      return "";
    }
    return url;
  }

  function readBaseUrlOrigin() {
    try {
      const local = String(window.localStorage.getItem(apiBaseUrlOriginKey) || "").trim();
      if (local) return local;
    } catch (_error) {}
    try {
      return String(window.sessionStorage.getItem(apiBaseUrlOriginKey) || "").trim();
    } catch (_error) {
      return "";
    }
  }

  function writeBaseUrlOrigin(origin) {
    const value = String(origin || "");
    try {
      if (value) window.localStorage.setItem(apiBaseUrlOriginKey, value);
      else window.localStorage.removeItem(apiBaseUrlOriginKey);
    } catch (_error) {}
    try {
      if (value) window.sessionStorage.setItem(apiBaseUrlOriginKey, value);
      else window.sessionStorage.removeItem(apiBaseUrlOriginKey);
    } catch (_error) {}
  }

  // A GUI served from gui.example.com is commonly paired with an API at
  // api.example.com on the same server. Probe those siblings so a fresh
  // visitor can discover the server default without a local config.json.
  function apiSiblingCandidates(protocol, hostname) {
    const host = String(hostname || "").toLowerCase();
    if (!host || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(":")) return [];
    const parts = host.split(".");
    if (parts.length < 2) return [];
    const root = parts.length === 2 ? host : parts.slice(1).join(".");
    return [`${protocol}//api.${root}`, `${protocol}//${root}`];
  }

  function isPrivateUrl(value) {
    if (typeof window.__kabbakIsPrivateHostUrl === "function") {
      return window.__kabbakIsPrivateHostUrl(value);
    }
    return isLoopbackUrl(value);
  }

  // When the API publishes a base URL that reuses the host we actually reached,
  // prefer that reachable origin: a proxy often fronts TLS on 443 while the
  // operator typed the internal port (e.g. :3100), which browsers cannot use.
  function preferReachableBase(published, reached) {
    if (!published) return "";
    try {
      const pub = new URL(published);
      const base = new URL(reached);
      if (pub.hostname && base.hostname) {
        if (pub.hostname.toLowerCase() === base.hostname.toLowerCase()) {
          return base.origin;
        }
        // An internal/loopback published URL (Docker name, localhost, LAN)
        // cannot be reached by a browser that got here through another host.
        if (isPrivateUrl(published)) {
          return base.origin;
        }
        // A published URL on the static GUI host is only useful when that host
        // actually answered. Otherwise use the API host that did answer.
        if (
          pub.hostname.toLowerCase() === window.location.hostname.toLowerCase()
          && base.hostname.toLowerCase() !== window.location.hostname.toLowerCase()
        ) {
          return base.origin;
        }
      }
    } catch (_error) {}
    return published;
  }

  function shouldApplyConnectionDefault() {
    if (hasQueryApiBaseUrl()) return false;
    if (!hasStoredBaseUrl()) return true;
    return readBaseUrlOrigin() === "default";
  }

  async function readFileConfig() {
    try {
      const response = await fetch(`config.json?_=${Date.now()}`, { cache: "no-cache" });
      if (!response.ok) return null;
      const config = await response.json().catch(() => null);
      return config && typeof config === "object" ? config : null;
    } catch (_error) {
      return null;
    }
  }

  async function fetchBrandingPayload(baseUrl) {
    const base = normalizeBaseUrl(baseUrl);
    if (!base) return null;
    try {
      const response = await fetch(`${base}/api/v1/branding`, { cache: "no-cache" });
      if (!response.ok) return null;
      const payload = await response.json().catch(() => null);
      if (!payload || typeof payload !== "object") return null;
      return { payload, base };
    } catch (_error) {
      return null;
    }
  }

  function sharesHost(a, b) {
    try {
      return new URL(a).hostname.toLowerCase() === new URL(b).hostname.toLowerCase();
    } catch (_error) {
      return false;
    }
  }

  async function isApiHealthy(baseUrl) {
    const base = normalizeBaseUrl(baseUrl);
    if (!base) return false;
    try {
      const response = await fetch(`${base}/api/v1/health`, { cache: "no-cache" });
      if (!response.ok) return false;
      const payload = await response.json().catch(() => null);
      return Boolean(payload && (payload.ok === true || payload.service || payload.status === "ok"));
    } catch (_error) {
      return false;
    }
  }

  function readBrandingCache() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(BRANDING_CACHE_KEY) || "null");
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  }

  function savedApiBaseUrl() {
    try {
      return normalizeBaseUrl(window.localStorage.getItem(apiBaseUrlStorageKey) || "");
    } catch {
      return "";
    }
  }

  function brandingCacheMatches(cached, baseUrl) {
    const cachedBase = normalizeBaseUrl(cached?.apiBaseUrl);
    if (!cachedBase) return false;
    const base = normalizeBaseUrl(baseUrl);
    if (!base) return true;
    return cachedBase === base;
  }

  function writeBrandingCache(payload, baseUrl, logoUrl) {
    const base = normalizeBaseUrl(baseUrl);
    if (!base) return;
    try {
      window.localStorage.setItem(BRANDING_CACHE_KEY, JSON.stringify({
        apiBaseUrl: base,
        title: String(payload?.title || "").trim(),
        homeLabel: String(payload?.homeLabel || "").trim(),
        logoUrl: String(logoUrl || "").trim(),
        overlayBackgroundUrl: resolvePublicApiUrl(payload?.overlayBackgroundUrl, base),
        faviconUrl: resolvePublicApiUrl(payload?.faviconUrl, base)
      }));
    } catch {
    }
  }

  function applyCachedBranding() {
    const cached = readBrandingCache();
    const base = savedApiBaseUrl() || normalizeBaseUrl(window.TarotAppConfig?.getApiBaseUrl?.() || "");
    if (!cached || !brandingCacheMatches(cached, base)) return;
    const title = String(cached.title || "").trim();
    const homeLabel = String(cached.homeLabel || "").trim();
    const logoUrl = String(cached.logoUrl || "").trim();
    if (title || homeLabel || logoUrl) {
      brandingConfig = normalizeBranding({
        title: title || undefined,
        homeLabel: homeLabel || undefined,
        logo: logoUrl || ""
      });
      applyBranding(brandingConfig, logoUrl);
      window.TarotAppConfig.branding = { ...brandingConfig };
    }
    if (cached.overlayBackgroundUrl) applyOverlayBackground(cached.overlayBackgroundUrl, "");
    if (cached.faviconUrl) applyFavicon(cached.faviconUrl, "");
  }

  async function applyRemoteBranding(brandingPayload, baseUrl) {
    if (!brandingPayload) return;
    const remoteTitle = String(brandingPayload.title || "").trim();
    const remoteHomeLabel = String(brandingPayload.homeLabel || "").trim();
    const remoteLogo = String(brandingPayload.logoUrl || "").trim();
    const resolvedLogo = resolvePublicApiUrl(remoteLogo, baseUrl);
    const cached = readBrandingCache();
    const base = normalizeBaseUrl(baseUrl);
    brandingConfig = normalizeBranding({
      title: remoteTitle || undefined,
      homeLabel: remoteHomeLabel || undefined,
      logo: remoteLogo || ""
    });
    window.TarotAppConfig.branding = { ...brandingConfig };
    let logoUrl = "";
    if (resolvedLogo) {
      if (cached && brandingCacheMatches(cached, base) && cached.logoUrl === resolvedLogo) {
        logoUrl = resolvedLogo;
      } else {
        logoUrl = await resolveLogoUrl(resolvedLogo);
      }
    }
    applyBranding(brandingConfig, logoUrl);
    if (remoteTitle) {
      document.title = remoteTitle;
    }
    applyOverlayBackground(brandingPayload.overlayBackgroundUrl, baseUrl);
    applyFavicon(brandingPayload.faviconUrl, baseUrl);
    applyPublishedGuiDefaults(brandingPayload);
    writeBrandingCache(brandingPayload, baseUrl, logoUrl);
    appliedBrandingBase = base;
  }

  function hasStoredLook() {
    try {
      return Boolean(String(window.localStorage.getItem("tarot-time-app-look-v1") || "").trim());
    } catch {
      return false;
    }
  }

  function hasStoredSkin() {
    try {
      return Boolean(String(window.localStorage.getItem("kabbak-active-skin") || "").trim());
    } catch {
      return false;
    }
  }

  function applyPublishedGuiDefaults(payload) {
    const gui = payload?.guiDefaults && typeof payload.guiDefaults === "object" ? payload.guiDefaults : null;
    if (!gui) return;
    const source = {};
    if (gui.menuLayout) source.menuLayout = gui.menuLayout;
    if (gui.timeFormat) source.timeFormat = gui.timeFormat;
    if (gui.themeId) source.themeId = gui.themeId;
    serverDefaults = Object.freeze(normalizeServerDefaults(source));
    window.TarotAppConfig.serverDefaults = { ...serverDefaults };
    const lookId = String(gui.lookId || "").trim();
    if (lookId && !hasStoredLook()) {
      window.TarotUiLook?.applyLook?.(lookId, { persist: true });
    }
    const skinId = String(gui.skinId || "").trim();
    if (skinId && !hasStoredSkin()) {
      try {
        window.localStorage.setItem("kabbak-active-skin", skinId);
      } catch {
      }
    }
  }

  async function applyConnectedBranding(baseUrl) {
    const branding = await fetchBrandingPayload(baseUrl);
    if (!branding) return false;
    await applyRemoteBranding(branding.payload, branding.base);
    return true;
  }

  function hasUserSavedSettings() {
    try {
      return Boolean(String(window.localStorage.getItem(SETTINGS_STORAGE_KEY) || "").trim());
    } catch {
      return false;
    }
  }

  async function loadConfigDefaults() {
    try {
      const fileConfig = await readFileConfig();
      if (fileConfig?.features) {
        window.TarotAppConfig?.updateFeatures?.(fileConfig.features);
      }
      const fileApiBaseUrl = usableFileApiBaseUrl(fileConfig?.apiBaseUrl);
      const savedBaseUrl = normalizeBaseUrl(
        window.TarotAppConfig?.getApiBaseUrl?.() || readConfiguredConnectionSettings().apiBaseUrl
      );
      const bootstrapUrls = [];
      const pushBootstrap = (value) => {
        const url = normalizeBaseUrl(value);
        if (url && !bootstrapUrls.includes(url)) bootstrapUrls.push(url);
      };
      pushBootstrap(savedBaseUrl);
      pushBootstrap(fileApiBaseUrl);
      if (!isNativeShell() && isLoopbackHost(window.location.hostname)) {
        pushBootstrap("http://127.0.0.1:3100");
        pushBootstrap("http://localhost:3100");
      } else if (!isNativeShell() && window.location.hostname) {
        const protocol = window.location.protocol === "https:" ? "https:" : "http:";
        apiSiblingCandidates(protocol, window.location.hostname).forEach(pushBootstrap);
        pushBootstrap(`${protocol}//${window.location.hostname}:3100`);
      }
      pushBootstrap(window.location.origin);
      let branding = null;
      for (const candidate of bootstrapUrls) {
        branding = await fetchBrandingPayload(candidate);
        if (branding) break;
      }
      const serverApiBaseUrl = normalizeBaseUrl(branding?.payload?.apiBaseUrl);
      const publishedPort = String(branding?.payload?.apiPort || "").trim();
      let publishedApiBaseUrl = /^https?:\/\//i.test(serverApiBaseUrl) ? serverApiBaseUrl : "";
      if (publishedApiBaseUrl && publishedPort) {
        try {
          const published = new URL(publishedApiBaseUrl);
          if (!published.port) published.port = publishedPort;
          publishedApiBaseUrl = normalizeBaseUrl(published.href);
        } catch (_error) {}
      }
      let reachableApiBaseUrl = preferReachableBase(publishedApiBaseUrl, branding?.base);
      if (reachableApiBaseUrl && branding?.base && !sharesHost(reachableApiBaseUrl, branding.base)) {
        if (!(await isApiHealthy(reachableApiBaseUrl))) {
          reachableApiBaseUrl = branding.base;
        }
      }
      if (reachableApiBaseUrl && reachableApiBaseUrl !== branding?.base) {
        const preferred = await fetchBrandingPayload(reachableApiBaseUrl);
        if (preferred) branding = preferred;
      }
      if (branding) {
        await applyRemoteBranding(branding.payload, branding.base);
      }

      if (shouldApplyConnectionDefault()) {
        const learnedServerDefault = Boolean(branding);
        const loopbackFallback = !isNativeShell() && isLoopbackHost(window.location.hostname)
          ? "http://localhost:3100"
          : "";
        const nextUrl = reachableApiBaseUrl || fileApiBaseUrl || loopbackFallback;
        const saved = readConfiguredConnectionSettings();
        const nextKey = nextUrl
          ? (saved.apiKey || normalizeApiKey(fileConfig?.apiKey))
          : saved.apiKey;
        const canReplace = Boolean(nextUrl) || learnedServerDefault;
        if (canReplace && (nextUrl !== saved.apiBaseUrl || nextKey !== saved.apiKey)) {
          window.TarotAppConfig?.updateConnectionSettings?.({
            apiBaseUrl: nextUrl,
            apiKey: nextKey
          }, { asDefault: true });
        }
      }

      // Theme: apply server default only when the user has not chosen one yet.
      window.TarotUiTheme?.applyServerThemeDefaults?.(serverDefaults, {
        onlyIfUnset: true
      });

      document.dispatchEvent(new CustomEvent("config:defaults-loaded", {
        detail: {
          defaults: { ...serverDefaults },
          branding: { ...brandingConfig },
          hasUserSavedSettings: hasUserSavedSettings()
        }
      }));

      return true;
    } catch (_error) {
      return false;
    }
  }

  function normalizeComparableBaseUrl(value) {
    const normalized = normalizeBaseUrl(value);
    if (!normalized) return "";
    try {
      const url = new URL(normalized);
      const path = url.pathname.replace(/\/+$/, "");
      return `${url.protocol}//${url.host.toLowerCase()}${path}`;
    } catch (_error) {
      return normalized.toLowerCase();
    }
  }

  // Servers a ?apiBaseUrl= link may select without asking: the server already
  // saved on this device, the GUI's own origin, config.json's apiBaseUrl, and
  // loopback servers while the GUI itself runs on loopback (local development).
  function isTrustedQueryApiBaseUrl(candidate, savedBaseUrl) {
    const target = normalizeComparableBaseUrl(candidate);
    if (!target) return false;
    const trusted = [savedBaseUrl, window.location.origin];
    try {
      trusted.push(readSameOriginConfigSync()?.apiBaseUrl);
    } catch (_error) {}
    if (trusted.some((value) => value && normalizeComparableBaseUrl(value) === target)) {
      return true;
    }
    return isLoopbackUrl(candidate) && isLoopbackHost(window.location.hostname);
  }

  // ?apiBaseUrl= used to overwrite the saved API server silently, so a crafted
  // link could point the app (and the saved key) at an attacker's server.
  // Now: trusted values apply as before; anything else needs an explicit
  // confirmation; and switching to a different server always drops the saved
  // key so it is never sent to a server the user did not sign in to.
  function applyQueryApiBaseUrl() {
    let requested = "";
    try {
      const params = new URLSearchParams(window.location.search || "");
      requested = normalizeBaseUrl(params.get("apiBaseUrl"));
    } catch (_error) {
      return;
    }
    if (!requested) return;

    let parsed = null;
    try {
      parsed = new URL(requested);
    } catch (_error) {}
    if (!parsed || (parsed.protocol !== "http:" && parsed.protocol !== "https:") || parsed.username || parsed.password) {
      return;
    }

    const saved = readConfiguredConnectionSettings();
    if (normalizeComparableBaseUrl(saved.apiBaseUrl) === normalizeComparableBaseUrl(requested)) {
      return;
    }

    if (!isTrustedQueryApiBaseUrl(requested, saved.apiBaseUrl)) {
      const current = saved.apiBaseUrl ? `\n\nCurrent server: ${saved.apiBaseUrl}` : "";
      const accepted = window.confirm(
        `This link wants to connect KABBAK to a different API server:\n\n${requested}${current}\n\n`
        + "Only continue if you trust this server. You will need to sign in again."
      );
      if (!accepted) return;
    }

    try {
      window.localStorage.setItem(apiBaseUrlStorageKey, requested);
    } catch (_error) {}
    try {
      window.sessionStorage.setItem(apiBaseUrlStorageKey, requested);
    } catch (_error) {}
    try {
      window.localStorage.removeItem(apiKeyStorageKey);
      window.sessionStorage.removeItem(apiKeyStorageKey);
    } catch (_error) {}
    writeBaseUrlOrigin("user");
    writeSessionCookie({ apiBaseUrl: requested, apiKey: "", username: "" });
    void writeDurableSession({ apiBaseUrl: requested, apiKey: "", username: "", remember: false });
  }

  applyQueryApiBaseUrl();
  stripLegacyCredentialParams();
  migrateLegacyRememberChoice();
  purgeLegacyStoredPassword();

  const initialConnectionSettings = readConfiguredConnectionSettings();
  const initialConnectionAccess = normalizeConnectionAccess(null);

  window.TarotAppConfig = {
    ...(window.TarotAppConfig || {}),
    apiBaseUrl: initialConnectionSettings.apiBaseUrl,
    apiKey: initialConnectionSettings.apiKey,
    connectionAccess: initialConnectionAccess,
    serverDefaults: {},
    branding: {
      title: "KABBAK",
      homeLabel: "KABBAK",
      logoUrl: ""
    },
    features: normalizeFeatures(null),
    isFeatureEnabled(featureName) {
      return this.features?.[featureName] === true;
    },
    getFeatures() {
      return { ...normalizeFeatures(this.features) };
    },
    updateFeatures(nextFeatures = null) {
      const previous = this.getFeatures();
      const current = normalizeFeatures({ ...previous, ...(nextFeatures || {}) });
      this.features = current;

      const changed = Object.keys(current).some((key) => previous[key] !== current[key]);
      if (changed) {
        document.dispatchEvent(new CustomEvent("features:updated", {
          detail: { previous, current: { ...current } }
        }));
      }

      return { ...current };
    },
    getApiBaseUrl() {
      return normalizeBaseUrl(this.apiBaseUrl);
    },
    getApiKey() {
      return normalizeApiKey(this.apiKey);
    },
    isConnectionConfigured() {
      return Boolean(this.getApiBaseUrl());
    },
    getConnectionSettings() {
      return {
        apiBaseUrl: this.getApiBaseUrl(),
        apiKey: this.getApiKey()
      };
    },
    getConnectionAccess() {
      // Stored access is already normalized (updateConnectionAccess). Re-running
      // normalizeConnectionAccess here would treat the flattened object as an
      // un-normalized probe source and wipe authenticated/roles/scopes.
      return this.connectionAccess || defaultConnectionAccess;
    },
    isProfileAuthorized() {
      const access = this.getConnectionAccess();
      return access.authenticated === true && Boolean(String(access.clientId || "").trim());
    },
    hasPersonalFeatures() {
      return this.getConnectionAccess().personalFeatures === true;
    },
    hasTarotAccess() {
      return this.getConnectionAccess().capabilities.tarot === true;
    },
    hasAdminApiManagementAccess() {
      return this.getConnectionAccess().capabilities.adminApiManagement === true;
    },
    updateConnectionAccess(nextAccess = null) {
      const previous = this.getConnectionAccess();
      const current = normalizeConnectionAccess(nextAccess);
      this.connectionAccess = current;
      document.documentElement.dataset.personalFeatures = current.personalFeatures === true ? "on" : "off";

      if (!sameConnectionAccess(previous, current)) {
        document.dispatchEvent(new CustomEvent("connection:access-updated", {
          detail: {
            previous,
            current: { ...current, roles: [...current.roles], scopes: [...current.scopes], capabilities: { ...current.capabilities } }
          }
        }));
      }

      return current;
    },
    // Log out: drop the saved key (both storages) but keep the API base URL so
    // the gate is ready for another key or a new trial account.
    clearConnectionKey() {
      const previous = this.getConnectionSettings();
      try {
        window.localStorage.removeItem(apiKeyStorageKey);
      } catch (_error) {}
      try {
        window.sessionStorage.removeItem(apiKeyStorageKey);
      } catch (_error) {}
      writeSessionCookie({ apiKey: "" });
      void writeDurableSession({ apiBaseUrl: this.getApiBaseUrl(), apiKey: "", username: "", remember: false });
      try {
        window.sessionStorage.setItem("kabbak-signed-out", "1");
      } catch (_error) {}

      this.apiKey = "";

      document.dispatchEvent(new CustomEvent("connection:updated", {
        detail: {
          previous,
          current: { apiBaseUrl: this.getApiBaseUrl(), apiKey: "" }
        }
      }));

      return { ...previous };
    },
    updateConnectionSettings(nextSettings = {}, options = {}) {
      const previous = this.getConnectionSettings();
      const current = normalizeConnectionSettings({
        ...previous,
        ...nextSettings
      });
      const persistResult = persistConnectionSettings(current, {
        forgetKey: options.forgetKey === true
      });

      this.apiBaseUrl = current.apiBaseUrl;
      this.apiKey = current.apiKey;
      if (options.asDefault === true) {
        writeBaseUrlOrigin(current.apiBaseUrl ? "default" : "");
      } else if (current.apiBaseUrl) {
        writeBaseUrlOrigin("user");
      } else {
        writeBaseUrlOrigin("");
      }

      if (previous.apiBaseUrl !== current.apiBaseUrl || previous.apiKey !== current.apiKey) {
        document.dispatchEvent(new CustomEvent("connection:updated", {
          detail: {
            previous,
            current: { ...current }
          }
        }));
      }

      return {
        ...current,
        didPersist: persistResult.didPersist,
        didPersistSession: persistResult.didPersistSession
      };
    },
    readSessionCookie,
    writeSessionCookie,
    async hydrateDurableSession() {
      const current = this.getConnectionSettings();
      if (current.apiKey && current.apiBaseUrl) return current;
      const stored = isSessionOnlyConnection() ? null : await readDurableSession();
      if (readStorageFlag(rememberStorageKey) === null && String(stored?.apiKey || "").trim()) {
        try {
          window.localStorage.setItem(rememberStorageKey, "1");
        } catch (_error) {}
      }
      const apiKey = current.apiKey || String(stored?.apiKey || readCookieValue("kabbak-key") || "").trim();
      const apiBaseUrl = current.apiBaseUrl || String(stored?.apiBaseUrl || readCookieValue("kabbak-url") || "").trim();
      if (!apiKey && !apiBaseUrl) return current;
      if (apiKey === current.apiKey && apiBaseUrl === current.apiBaseUrl) return current;
      return this.updateConnectionSettings({ apiBaseUrl, apiKey });
    },
    flushDurableSession() {
      const current = this.getConnectionSettings();
      const cookie = readSessionCookie() || {};
      const sessionOnly = isSessionOnlyConnection();
      return writeDurableSession({
        apiBaseUrl: current.apiBaseUrl,
        apiKey: sessionOnly ? "" : current.apiKey,
        username: sessionOnly ? "" : String(cookie.username || ""),
        remember: cookie.remember === true
      });
    },
    getConnectionStorageHealth,
    loadConfigDefaults,
    applyConnectedBranding,
    getAppliedBrandingBase() {
      return appliedBrandingBase;
    },
    getServerDefaults() {
      return { ...(this.serverDefaults || serverDefaults || {}) };
    },
    getBranding() {
      return { ...(this.branding || brandingConfig || {}) };
    },
    applyOverlayBackground,
    applyFavicon,
    hasUserSavedSettings
  };

  applyCachedBranding();
})();