(function () {
  let magickManifestCache = null;
  let magickDataCache = null;
  let referenceDataCache = null;
  let referenceDataPromise = null;
  let deckOptionsCache = null;
  const deckManifestCache = new Map();
  let quizCategoriesCache = null;
  const quizTemplatesCache = new Map();
  let textLibraryCache = null;
  const textSourceCache = new Map();
  const textSectionCache = new Map();
  const textReferenceCache = new Map();
  const textReferenceOccurrencesCache = new Map();
  const textReferenceSearchCache = new Map();
  const textSearchCache = new Map();
  const tarotCommentaryCache = new Map();
  const MAX_SEARCH_CACHE_ENTRIES = 64;
  const MAX_SECTION_CACHE_ENTRIES = 128;
  const NOW_SNAPSHOT_MIN_INTERVAL_MS = 5 * 60 * 1000;
  let nowSnapshotCache = {
    geoKey: "",
    fetchedAtMs: 0,
    value: null,
    pendingGeoKey: "",
    pendingPromise: null
  };

  const DATA_ROOT = "data";
  const MAGICK_ROOT = DATA_ROOT;

  const TAROT_TRUMP_NUMBER_BY_NAME = {
    "the fool": 0,
    fool: 0,
    "the magus": 1,
    magus: 1,
    magician: 1,
    "the high priestess": 2,
    "high priestess": 2,
    "the empress": 3,
    empress: 3,
    "the emperor": 4,
    emperor: 4,
    "the hierophant": 5,
    hierophant: 5,
    "the lovers": 6,
    lovers: 6,
    "the chariot": 7,
    chariot: 7,
    strength: 8,
    lust: 8,
    "the hermit": 9,
    hermit: 9,
    fortune: 10,
    "wheel of fortune": 10,
    justice: 11,
    "the hanged man": 12,
    "hanged man": 12,
    death: 13,
    temperance: 14,
    art: 14,
    "the devil": 15,
    devil: 15,
    "the tower": 16,
    tower: 16,
    "the star": 17,
    star: 17,
    "the moon": 18,
    moon: 18,
    "the sun": 19,
    sun: 19,
    aeon: 20,
    judgement: 20,
    judgment: 20,
    universe: 21,
    world: 21,
    "the world": 21
  };

  const HEBREW_BY_TRUMP_NUMBER = {
    0: { hebrewLetterId: "alef", kabbalahPathNumber: 11 },
    1: { hebrewLetterId: "bet", kabbalahPathNumber: 12 },
    2: { hebrewLetterId: "gimel", kabbalahPathNumber: 13 },
    3: { hebrewLetterId: "dalet", kabbalahPathNumber: 14 },
    4: { hebrewLetterId: "he", kabbalahPathNumber: 15 },
    5: { hebrewLetterId: "vav", kabbalahPathNumber: 16 },
    6: { hebrewLetterId: "zayin", kabbalahPathNumber: 17 },
    7: { hebrewLetterId: "het", kabbalahPathNumber: 18 },
    8: { hebrewLetterId: "tet", kabbalahPathNumber: 19 },
    9: { hebrewLetterId: "yod", kabbalahPathNumber: 20 },
    10: { hebrewLetterId: "kaf", kabbalahPathNumber: 21 },
    11: { hebrewLetterId: "lamed", kabbalahPathNumber: 22 },
    12: { hebrewLetterId: "mem", kabbalahPathNumber: 23 },
    13: { hebrewLetterId: "nun", kabbalahPathNumber: 24 },
    14: { hebrewLetterId: "samekh", kabbalahPathNumber: 25 },
    15: { hebrewLetterId: "ayin", kabbalahPathNumber: 26 },
    16: { hebrewLetterId: "pe", kabbalahPathNumber: 27 },
    17: { hebrewLetterId: "tsadi", kabbalahPathNumber: 28 },
    18: { hebrewLetterId: "qof", kabbalahPathNumber: 29 },
    19: { hebrewLetterId: "resh", kabbalahPathNumber: 30 },
    20: { hebrewLetterId: "shin", kabbalahPathNumber: 31 },
    21: { hebrewLetterId: "tav", kabbalahPathNumber: 32 }
  };

  const ICHING_PLANET_BY_PLANET_ID = {
    sol: "Sun",
    luna: "Moon",
    mercury: "Mercury",
    venus: "Venus",
    mars: "Mars",
    jupiter: "Jupiter",
    saturn: "Saturn",
    earth: "Earth",
    uranus: "Uranus",
    neptune: "Neptune",
    pluto: "Pluto"
  };

  function resolveConnectionSettings(connectionSettings = null) {
    if (!connectionSettings || typeof connectionSettings !== "object") {
      return {
        apiBaseUrl: getApiBaseUrl(),
        apiKey: getApiKey()
      };
    }

    return {
      apiBaseUrl: normalizeApiBaseUrl(connectionSettings.apiBaseUrl),
      apiKey: String(connectionSettings.apiKey || "").trim()
    };
  }

  function buildRequestHeaders(connectionSettings = null) {
    const { apiKey } = resolveConnectionSettings(connectionSettings);
    return apiKey
      ? {
          "x-api-key": apiKey
        }
      : undefined;
  }

  function emitAuthLost(status) {
    if (Number(status) !== 401) {
      return;
    }
    try {
      document.dispatchEvent(new CustomEvent("connection:auth-lost", {
        detail: { status: 401 }
      }));
    } catch (_error) {
      // ignore
    }
  }

  let lastNetworkLostAt = 0;

  function emitNetworkLost() {
    const now = Date.now();
    if (now - lastNetworkLostAt < 4000) {
      return;
    }
    lastNetworkLostAt = now;
    try {
      document.dispatchEvent(new CustomEvent("connection:network-lost"));
    } catch (_error) {}
  }

  function bootstrapStorageKey(path) {
    const value = String(path || "");
    if (!/\/api\/v1\/bootstrap\/(?:reference-data|magick-manifest|magick-dataset)(?:\?|$)/.test(value)) {
      return "";
    }
    return value.split("?")[0];
  }

  function readBootstrapCache(key) {
    try {
      const raw = window.sessionStorage.getItem(`kabbak-bootstrap:${key}`);
      return raw ? JSON.parse(raw) : null;
    } catch (_error) {
      return null;
    }
  }

  function writeBootstrapCache(key, etag, data) {
    try {
      window.sessionStorage.setItem(`kabbak-bootstrap:${key}`, JSON.stringify({ etag, data }));
    } catch (_error) {}
  }

  function unwrapPayload(payload) {
    if (payload && typeof payload === "object" && "data" in payload) {
      return payload.data;
    }
    return payload;
  }

  async function fetchJson(path, { timeoutMs = 30000 } = {}) {
    if (!path) {
      throw new Error("API connection is not configured.");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const bootstrapKey = bootstrapStorageKey(path);
    const cachedBootstrap = bootstrapKey ? readBootstrapCache(bootstrapKey) : null;

    try {
      const headers = buildRequestHeaders() || {};
      if (cachedBootstrap?.etag) {
        headers["If-None-Match"] = cachedBootstrap.etag;
      }
      const response = await fetch(path, {
        cache: "no-store",
        headers,
        signal: controller.signal
      });
      if (response.status === 304 && cachedBootstrap) {
        return cachedBootstrap.data;
      }
      if (!response.ok) {
        emitAuthLost(response.status);
        const error = new Error(`Failed to load ${path} (${response.status})`);
        error.status = response.status;
        throw error;
      }

      const payload = await response.json();
      const data = unwrapPayload(payload);
      if (bootstrapKey) {
        const etag = response.headers.get("etag");
        if (etag) writeBootstrapCache(bootstrapKey, etag, data);
      }
      return data;
    } catch (error) {
      if (!error?.status) emitNetworkLost();
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  function buildObjectPath(target, pathParts, value) {
    let cursor = target;
    for (let index = 0; index < pathParts.length - 1; index += 1) {
      const part = pathParts[index];
      if (!cursor[part] || typeof cursor[part] !== "object") {
        cursor[part] = {};
      }
      cursor = cursor[part];
    }
    cursor[pathParts[pathParts.length - 1]] = value;
  }

  function normalizeApiBaseUrl(value) {
    return String(value || "")
      .trim()
      .replace(/\/+$/, "");
  }

  function getApiBaseUrl() {
    return normalizeApiBaseUrl(
      window.TarotAppConfig?.getApiBaseUrl?.() || window.TarotAppConfig?.apiBaseUrl || ""
    );
  }

  function getApiKey() {
    return String(window.TarotAppConfig?.getApiKey?.() || window.TarotAppConfig?.apiKey || "")
      .trim();
  }

  function hasAdminCapability(auth) {
    const roles = Array.isArray(auth?.roles) ? auth.roles.map((value) => String(value || "").trim()) : [];
    const scopes = Array.isArray(auth?.scopes) ? auth.scopes.map((value) => String(value || "").trim()) : [];
    return roles.includes("admin") || scopes.includes("api:admin");
  }

  function isApiEnabled() {
    return Boolean(getApiBaseUrl());
  }

  function encodePathSegments(pathValue) {
    return String(pathValue || "")
      .split("/")
      .filter(Boolean)
      .map((segment) => {
        try {
          return encodeURIComponent(decodeURIComponent(segment));
        } catch {
          return encodeURIComponent(segment);
        }
      })
      .join("/");
  }

  function buildApiUrl(path, query = {}, connectionSettings = null) {
    const { apiBaseUrl } = resolveConnectionSettings(connectionSettings);
    if (!apiBaseUrl) {
      return "";
    }

    const url = new URL(path, `${apiBaseUrl}/`);
    Object.entries(query || {}).forEach(([key, value]) => {
      if (value == null) {
        return;
      }

      const normalizedValue = String(value).trim();
      if (!normalizedValue) {
        return;
      }

      url.searchParams.set(key, normalizedValue);
    });

    return url.toString();
  }

  function normalizeGeoKey(geo) {
    const latitude = Number(geo?.latitude);
    const longitude = Number(geo?.longitude);

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return "";
    }

    return `${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  }

  function isNowSnapshotPollingEnabled() {
    if (typeof document !== "undefined" && document.hidden === true) {
      return false;
    }

    const activeSection = String(window.TarotSectionStateUi?.getActiveSection?.() || "home").trim();
    return activeSection === "home" || activeSection === "sky";
  }

  // Media auth. <img>/<audio>/<script> cannot send headers, so media URLs carry
  // either a short-lived signed token (`ms`, from POST /media/token) or, against
  // an older API without that route (404/405), the legacy `apiKey` query param.
  // The long-lived key is only used as that fallback (and until the first token
  // arrives); the token is refreshed before it expires.
  const mediaAuth = { mode: "unknown", key: "", token: "", expiresAtMs: 0, timer: null, inflight: null, retryMs: 5000, gateDone: false };

  function resetMediaAuth(apiKey) {
    if (mediaAuth.timer) clearTimeout(mediaAuth.timer);
    Object.assign(mediaAuth, { mode: "unknown", key: apiKey, token: "", expiresAtMs: 0, timer: null, inflight: null, retryMs: 5000, gateDone: false });
    armMediaAuthGate();
  }

  function scheduleMediaAuth(delayMs, run) {
    if (mediaAuth.timer) clearTimeout(mediaAuth.timer);
    mediaAuth.timer = setTimeout(() => {
      mediaAuth.timer = null;
      run();
    }, delayMs);
  }

  function currentMediaParams() {
    if (mediaAuth.mode === "cookie" || mediaAuth.mode === "open") return {};
    if (mediaAuth.mode === "signed" && mediaAuth.token && mediaAuth.expiresAtMs > Date.now()) {
      return { ms: mediaAuth.token };
    }
    if (mediaAuth.mode === "legacy") {
      const apiKey = getApiKey();
      return apiKey ? { apiKey } : {};
    }
    return {};
  }


  // First-render gate: while the media token is still unknown, hold back API
  // media URLs that have no auth yet, so the browser does not request them,
  // get a 401 and need a retry. The gate opens as soon as the token request
  // settles (any outcome) or after MEDIA_AUTH_GATE_MS, whichever is first, so a
  // missing or slow token can never block rendering. rewriteLiveMediaUrls()
  // stays the safety net for anything that slipped through.
  const MEDIA_AUTH_GATE_MS = 1500;
  const heldMedia = new Map();
  let gateTimer = null;

  function armMediaAuthGate() {
    if (gateTimer) clearTimeout(gateTimer);
    gateTimer = setTimeout(() => {
      gateTimer = null;
      openMediaAuthGate();
    }, MEDIA_AUTH_GATE_MS);
  }

  function openMediaAuthGate() {
    if (mediaAuth.gateDone && !heldMedia.size) return;
    // Release held elements only once the token is known or the timeout fired.
    if (!mediaAuthSettled() && gateTimer) return;
    mediaAuth.gateDone = true;
    if (gateTimer) {
      clearTimeout(gateTimer);
      gateTimer = null;
    }
    const held = [...heldMedia.entries()];
    heldMedia.clear();
    held.forEach(([node, item]) => {
      try {
        item.set.call(node, item.url);
      } catch (_error) {}
    });
    if (held.length) rewriteLiveMediaUrls();
  }

  function mediaAuthSettled() {
    return mediaAuth.mode !== "unknown";
  }

  // True when `value` is an API media URL that would be sent without auth while
  // the token is still unknown.
  function shouldHoldMediaUrl(value) {
    if (mediaAuth.gateDone || mediaAuthSettled()) return false;
    if (!getApiKey()) return false;
    const text = String(value || "");
    if (!text || text.startsWith("blob:") || text.startsWith("data:")) return false;
    const { apiBaseUrl } = resolveConnectionSettings();
    if (!apiBaseUrl) return false;
    let url;
    let apiOrigin;
    try {
      apiOrigin = new URL(apiBaseUrl).origin;
      url = new URL(text, window.location.href);
    } catch (_error) {
      return false;
    }
    if (url.origin !== apiOrigin) return false;
    if (!/^\/api\/v1\/(assets|profile)\//.test(url.pathname)) return false;
    return !url.searchParams.has("ms") && !url.searchParams.has("apiKey") && !url.searchParams.has("api_key");
  }

  function installMediaAuthGate() {
    const patch = (proto, prop) => {
      const descriptor = Object.getOwnPropertyDescriptor(proto, prop);
      if (!descriptor || typeof descriptor.set !== "function") return;
      Object.defineProperty(proto, prop, {
        configurable: true,
        enumerable: descriptor.enumerable,
        get: descriptor.get,
        set(value) {
          if (shouldHoldMediaUrl(value)) {
            heldMedia.set(this, { url: value, set: descriptor.set });
            return;
          }
          heldMedia.delete(this);
          descriptor.set.call(this, value);
        }
      });
    };
    patch(HTMLImageElement.prototype, "src");
    patch(HTMLMediaElement.prototype, "src");

    const nativeSetAttribute = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, value) {
      const attr = String(name || "").toLowerCase();
      const isMedia = this instanceof HTMLImageElement || this instanceof HTMLMediaElement || this instanceof HTMLSourceElement;
      if (attr === "src" && isMedia) {
        if (shouldHoldMediaUrl(value)) {
          heldMedia.set(this, {
            url: value,
            set(next) { nativeSetAttribute.call(this, "src", next); }
          });
          return undefined;
        }
        heldMedia.delete(this);
      }
      return nativeSetAttribute.call(this, name, value);
    };
  }

  installMediaAuthGate();
  armMediaAuthGate();
  // Ask for the token right away so it is usually ready before the first images.
  refreshMediaAuth().catch(() => {});

  async function mediaCookieWorks() {
    const url = buildApiUrl("/api/v1/media/session");
    if (!url) return false;
    try {
      const response = await fetch(url, { method: "GET", credentials: "include", cache: "no-store" });
      return response.status === 204;
    } catch (_error) {
      return false;
    }
  }

  function clearMediaCookie() {
    const url = buildApiUrl("/api/v1/media/session/end");
    if (!url) return Promise.resolve();
    return fetch(url, { method: "POST", credentials: "include", cache: "no-store" }).catch(() => {});
  }

  function rewriteLiveMediaUrls() {
    const params = currentMediaParams();
    const stripAuth = mediaAuth.mode === "cookie" || mediaAuth.mode === "open";
    if (!Object.keys(params).length && !stripAuth) return;
    const { apiBaseUrl } = resolveConnectionSettings();
    if (!apiBaseUrl) return;
    let apiOrigin = "";
    try {
      apiOrigin = new URL(apiBaseUrl).origin;
    } catch (_error) {
      return;
    }
    document.querySelectorAll("img[src], audio[src], video[src], source[src], link[href]").forEach((node) => {
      const attr = node.hasAttribute("src") ? "src" : "href";
      const value = node.getAttribute(attr) || "";
      if (!value || value.startsWith("blob:") || value.startsWith("data:")) return;
      let url;
      try {
        url = new URL(value, window.location.href);
      } catch (_error) {
        return;
      }
      if (url.origin !== apiOrigin) return;
      // URLs built before the media token arrived carry no auth param at all, so
      // also fix up API media routes that have none; otherwise those images stay
      // 401 for the whole session.
      const hasAuthParam = url.searchParams.has("apiKey") || url.searchParams.has("api_key") || url.searchParams.has("ms");
      const isApiMediaPath = /^\/api\/v1\/(assets|profile)\//.test(url.pathname);
      if (!hasAuthParam && !isApiMediaPath) return;
      url.searchParams.delete("apiKey");
      url.searchParams.delete("api_key");
      url.searchParams.delete("x-api-key");
      url.searchParams.delete("ms");
      Object.entries(params).forEach(([name, paramValue]) => {
        if (paramValue) url.searchParams.set(name, paramValue);
      });
      const next = url.toString();
      if (next !== node.getAttribute(attr)) node.setAttribute(attr, next);
    });
  }

  function refreshMediaAuth() {
    const apiKey = getApiKey();
    const url = buildApiUrl("/api/v1/media/token");
    if (!apiKey || !url) return Promise.resolve(mediaAuth.mode);
    if (mediaAuth.key !== apiKey) resetMediaAuth(apiKey);
    if (mediaAuth.inflight) return mediaAuth.inflight;
    const forKey = apiKey;
    mediaAuth.inflight = requestJson("POST", url, { purpose: "media" }, { credentials: "include" })
      .then(async (payload) => {
        if (mediaAuth.key !== forKey) return mediaAuth.mode;
        mediaAuth.retryMs = 5000;
        const token = String(payload?.token || "").trim();
        if (!token) {
          mediaAuth.mode = "open";
          mediaAuth.token = "";
          openMediaAuthGate();
          rewriteLiveMediaUrls();
          return mediaAuth.mode;
        }
        const ttlMs = Math.max(30000, Number(payload?.ttlSeconds || 300) * 1000);
        mediaAuth.token = token;
        mediaAuth.expiresAtMs = Date.parse(payload?.expiresAt) || Date.now() + ttlMs;
        const cookieWorks = payload?.cookie === true && await mediaCookieWorks();
        mediaAuth.mode = cookieWorks ? "cookie" : "signed";
        const delay = Math.max(15000, mediaAuth.expiresAtMs - Date.now() - 60000);
        scheduleMediaAuth(delay, () => { refreshMediaAuth().catch(() => {}); });
        openMediaAuthGate();
        rewriteLiveMediaUrls();
        return mediaAuth.mode;
      })
      .catch((error) => {
        if (mediaAuth.key !== forKey) return mediaAuth.mode;
        if (error?.status === 404 || error?.status === 405) {
          mediaAuth.mode = "legacy";
          openMediaAuthGate();
          rewriteLiveMediaUrls();
          return mediaAuth.mode;
        }
        const delay = mediaAuth.retryMs || 5000;
        mediaAuth.retryMs = Math.min(delay * 2, 60000);
        scheduleMediaAuth(delay, () => { refreshMediaAuth().catch(() => {}); });
        return mediaAuth.mode;
      })
      .finally(() => { mediaAuth.inflight = null; });
    return mediaAuth.inflight;
  }

  // Query params that authenticate a media URL. The long-lived key is used only
  // after the server has said it has no /media/token route. Until then, omit auth
  // rather than put the key in the URL.
  function mediaAuthQuery() {
    const apiKey = getApiKey();
    if (!apiKey) return {};
    if (mediaAuth.key !== apiKey) resetMediaAuth(apiKey);
    if (mediaAuth.mode === "cookie" || mediaAuth.mode === "open") return {};
    if (mediaAuth.mode === "signed") {
      if (!mediaAuth.token || mediaAuth.expiresAtMs <= Date.now() + 60000) {
        refreshMediaAuth().catch(() => {});
      }
      return mediaAuth.token && mediaAuth.expiresAtMs > Date.now() ? { ms: mediaAuth.token } : {};
    }
    if (mediaAuth.mode === "legacy") return { apiKey };
    refreshMediaAuth().catch(() => {});
    return {};
  }

  function toApiAssetUrl(assetPath) {
    const { apiBaseUrl } = resolveConnectionSettings();
    const normalizedAssetPath = String(assetPath || "")
      .trim()
      .replace(/^\/+/, "")
      .replace(/^asset\//i, "");

    if (!apiBaseUrl || !normalizedAssetPath) {
      return "";
    }

    const url = new URL(`/api/v1/assets/${encodePathSegments(normalizedAssetPath)}`, `${apiBaseUrl}/`);
    Object.entries(mediaAuthQuery()).forEach(([name, value]) => url.searchParams.set(name, value));

    return url.toString();
  }

  function resetCaches() {
    magickManifestCache = null;
    magickDataCache = null;
    referenceDataCache = null;
    referenceDataPromise = null;
    deckOptionsCache = null;
    quizCategoriesCache = null;
    textLibraryCache = null;
    deckManifestCache.clear();
    quizTemplatesCache.clear();
    textSourceCache.clear();
    textSectionCache.clear();
    textReferenceCache.clear();
    textReferenceOccurrencesCache.clear();
      textReferenceSearchCache.clear();
      textSearchCache.clear();
      tarotCommentaryCache.clear();
    nowSnapshotCache = {
      geoKey: "",
      fetchedAtMs: 0,
      value: null,
      pendingGeoKey: "",
      pendingPromise: null
    };
  }

  function pruneMapCache(map, maxSize) {
    if (!(map instanceof Map) || map.size <= maxSize) return;
    const excess = map.size - maxSize;
    const keys = Array.from(map.keys());
    for (let i = 0; i < excess && i < keys.length; i++) {
      map.delete(keys[i]);
    }
  }

  function normalizeTarotName(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
  }

  function resolveTarotTrumpNumber(cardName) {
    const key = normalizeTarotName(cardName);
    if (!key) {
      return null;
    }
    if (Object.prototype.hasOwnProperty.call(TAROT_TRUMP_NUMBER_BY_NAME, key)) {
      return TAROT_TRUMP_NUMBER_BY_NAME[key];
    }

    const withoutLeadingThe = key.replace(/^the\s+/, "");
    if (Object.prototype.hasOwnProperty.call(TAROT_TRUMP_NUMBER_BY_NAME, withoutLeadingThe)) {
      return TAROT_TRUMP_NUMBER_BY_NAME[withoutLeadingThe];
    }

    return null;
  }

  function enrichAssociation(associations) {
    if (!associations || typeof associations !== "object") {
      return associations;
    }

    const next = { ...associations };

    if (next.tarotCard) {
      const trumpNumber = resolveTarotTrumpNumber(next.tarotCard);
      if (trumpNumber != null) {
        if (!Number.isFinite(Number(next.tarotTrumpNumber))) {
          next.tarotTrumpNumber = trumpNumber;
        }

        const hebrew = HEBREW_BY_TRUMP_NUMBER[trumpNumber];
        if (hebrew) {
          if (!next.hebrewLetterId) {
            next.hebrewLetterId = hebrew.hebrewLetterId;
          }
          if (!Number.isFinite(Number(next.kabbalahPathNumber))) {
            next.kabbalahPathNumber = hebrew.kabbalahPathNumber;
          }
        }
      }
    }

    const planetId = String(next.planetId || "").trim().toLowerCase();
    if (!next.iChingPlanetaryInfluence && planetId) {
      const influence = ICHING_PLANET_BY_PLANET_ID[planetId];
      if (influence) {
        next.iChingPlanetaryInfluence = influence;
      }
    }

    return next;
  }

  function enrichCalendarMonth(month) {
    const events = Array.isArray(month?.events)
      ? month.events.map((event) => ({
          ...event,
          associations: enrichAssociation(event?.associations)
        }))
      : [];

    return {
      ...month,
      associations: enrichAssociation(month?.associations),
      events
    };
  }

  function enrichCelestialHoliday(holiday) {
    return {
      ...holiday,
      associations: enrichAssociation(holiday?.associations)
    };
  }

  function enrichCalendarHoliday(holiday) {
    return {
      ...holiday,
      associations: enrichAssociation(holiday?.associations)
    };
  }

  async function loadMagickManifest() {
    if (magickManifestCache) {
      return magickManifestCache;
    }

    magickManifestCache = await fetchJson(buildApiUrl("/api/v1/bootstrap/magick-manifest"));
    return magickManifestCache;
  }

  async function loadMagickDataset() {
    if (magickDataCache) {
      return magickDataCache;
    }

    magickDataCache = await fetchJson(buildApiUrl("/api/v1/bootstrap/magick-dataset"));
    return magickDataCache;
  }

  async function loadReferenceData() {
    if (referenceDataCache) {
      return referenceDataCache;
    }
    if (referenceDataPromise) {
      return referenceDataPromise;
    }

    referenceDataPromise = fetchJson(buildApiUrl("/api/v1/bootstrap/reference-data"))
      .then((payload) => {
        referenceDataCache = payload;
        return payload;
      })
      .finally(() => {
        referenceDataPromise = null;
      });

    return referenceDataPromise;
  }

  async function fetchWeekEvents(geo, anchorDate = new Date()) {
    return fetchJson(buildApiUrl("/api/v1/calendar/week-events", {
      latitude: geo?.latitude,
      longitude: geo?.longitude,
      date: anchorDate instanceof Date ? anchorDate.toISOString() : anchorDate,
      utcOffsetMinutes: -new Date().getTimezoneOffset()
    }));
  }

  async function fetchNowSnapshot(geo, timestamp = new Date()) {
    const geoKey = normalizeGeoKey(geo);
    const nowMs = Date.now();

    if (!isNowSnapshotPollingEnabled()) {
      if (geoKey && nowSnapshotCache.pendingPromise && nowSnapshotCache.pendingGeoKey === geoKey) {
        return nowSnapshotCache.pendingPromise;
      }

      if (geoKey && geoKey === nowSnapshotCache.geoKey && nowSnapshotCache.value) {
        return nowSnapshotCache.value;
      }

      return null;
    }

    if (
      geoKey
      && geoKey === nowSnapshotCache.geoKey
      && nowSnapshotCache.value
      && Number.isFinite(nowSnapshotCache.fetchedAtMs)
      && (nowMs - nowSnapshotCache.fetchedAtMs) < NOW_SNAPSHOT_MIN_INTERVAL_MS
    ) {
      return nowSnapshotCache.value;
    }

    if (geoKey && nowSnapshotCache.pendingPromise && nowSnapshotCache.pendingGeoKey === geoKey) {
      return nowSnapshotCache.pendingPromise;
    }

    const requestPromise = fetchJson(buildApiUrl("/api/v1/now", {
      latitude: geo?.latitude,
      longitude: geo?.longitude,
      date: timestamp instanceof Date ? timestamp.toISOString() : timestamp,
      utcOffsetMinutes: -new Date().getTimezoneOffset()
    }))
      .then((snapshot) => {
        if (geoKey) {
          nowSnapshotCache.geoKey = geoKey;
          nowSnapshotCache.fetchedAtMs = Date.now();
          nowSnapshotCache.value = snapshot;
        }
        return snapshot;
      })
      .finally(() => {
        if (nowSnapshotCache.pendingPromise === requestPromise) {
          nowSnapshotCache.pendingPromise = null;
          nowSnapshotCache.pendingGeoKey = "";
        }
      });

    nowSnapshotCache.pendingPromise = requestPromise;
    nowSnapshotCache.pendingGeoKey = geoKey;
    return requestPromise;
  }

  async function loadTarotCards(filters = {}) {
    return fetchJson(buildApiUrl("/api/v1/tarot/cards", {
      q: filters?.query,
      arcana: filters?.arcana,
      suit: filters?.suit
    }));
  }

  async function loadTarotCardCommentaries(cardId, forceRefresh = false) {
    const normalizedCardId = String(cardId || "").trim();
    if (!normalizedCardId) {
      return { cardId: "", count: 0, collections: [] };
    }

    if (!forceRefresh && tarotCommentaryCache.has(normalizedCardId)) {
      return tarotCommentaryCache.get(normalizedCardId);
    }

    const request = fetchJson(buildApiUrl(`/api/v1/tarot/cards/${encodeURIComponent(normalizedCardId)}/commentaries`))
      .catch((error) => {
        tarotCommentaryCache.delete(normalizedCardId);
        throw error;
      });
    tarotCommentaryCache.set(normalizedCardId, request);
    return request;
  }

  async function pullTarotSpread(spreadId, options = {}) {
    const normalizedSpreadId = String(spreadId || "").trim() || "three-card";
    return fetchJson(buildApiUrl(`/api/v1/tarot/spreads/${encodeURIComponent(normalizedSpreadId)}/pull`, {
      seed: options?.seed,
      reversed: options?.reversed ? "true" : null
    }));
  }

  async function loadGematriaMethods() {
    return fetchJson(buildApiUrl("/api/v1/gematria/methods"));
  }

  async function calculateGematriaValue(text, options = {}) {
    const language = String(options?.language || "").trim().toLowerCase();
    return fetchJson(buildApiUrl("/api/v1/gematria/calculate", {
      text,
      language: language && language !== "english" ? language : null,
      method: language && language !== "english" ? String(options?.method || "").trim() || null : null
    }));
  }

  async function loadGematriaWordsByValue(value, options = {}) {
    const ciphers = Array.isArray(options?.ciphers)
      ? options.ciphers.map((cipherId) => String(cipherId || "").trim()).filter(Boolean).join(",")
      : String(options?.ciphers || "").trim();
    const language = String(options?.language || "").trim().toLowerCase();

    return fetchJson(buildApiUrl("/api/v1/gematria/words", {
      value,
      ciphers,
      language: language && language !== "english" ? language : null,
      method: language && language !== "english" ? String(options?.method || "").trim() || null : null
    }));
  }

  async function loadWordAnagrams(text) {
    return fetchJson(buildApiUrl("/api/v1/words/anagrams", {
      text
    }));
  }

  async function loadWordLookup(word) {
    return fetchJson(buildApiUrl("/api/v1/words/lookup", {
      word
    }));
  }

  async function loadWordsByPrefix(prefix, options = {}) {
    return fetchJson(buildApiUrl("/api/v1/words/prefix", {
      prefix,
      ...(options.limit ? { limit: String(options.limit) } : {})
    }));
  }

  async function loadWordTranslations(text, options = {}) {
    return fetchJson(buildApiUrl("/api/v1/words/translate", {
      text,
      ...(options.limit ? { limit: String(options.limit) } : {}),
      ...(options.mode ? { mode: String(options.mode) } : {})
    }));
  }

  async function loadTextLibrary(forceRefresh = false) {
    if (!forceRefresh && textLibraryCache) {
      return textLibraryCache;
    }

    textLibraryCache = await fetchJson(buildApiUrl("/api/v1/texts"));
    return textLibraryCache;
  }

  async function loadTextSource(sourceId, forceRefresh = false) {
    const normalizedSourceId = String(sourceId || "").trim().toLowerCase();
    if (!normalizedSourceId) {
      return null;
    }

    if (!forceRefresh && textSourceCache.has(normalizedSourceId)) {
      return textSourceCache.get(normalizedSourceId);
    }

    const payload = await fetchJson(buildApiUrl(`/api/v1/texts/${encodeURIComponent(normalizedSourceId)}`));
    textSourceCache.set(normalizedSourceId, payload);
    return payload;
  }

  async function loadTextSection(sourceId, workId, sectionId, forceRefresh = false) {
    const normalizedSourceId = String(sourceId || "").trim().toLowerCase();
    const normalizedWorkId = String(workId || "").trim().toLowerCase();
    const normalizedSectionId = String(sectionId || "").trim().toLowerCase();
    if (!normalizedSourceId || !normalizedWorkId || !normalizedSectionId) {
      return null;
    }

    const cacheKey = `${normalizedSourceId}::${normalizedWorkId}::${normalizedSectionId}`;
    if (!forceRefresh && textSectionCache.has(cacheKey)) {
      return textSectionCache.get(cacheKey);
    }

    const payload = await fetchJson(buildApiUrl(
      `/api/v1/texts/${encodeURIComponent(normalizedSourceId)}/works/${encodeURIComponent(normalizedWorkId)}/sections/${encodeURIComponent(normalizedSectionId)}`
    ));
    textSectionCache.set(cacheKey, payload);
    pruneMapCache(textSectionCache, MAX_SECTION_CACHE_ENTRIES);
    return payload;
  }

  async function loadTextReferenceEntry(referenceId, entryId, forceRefresh = false) {
    const normalizedReferenceId = String(referenceId || "").trim().toLowerCase();
    const normalizedEntryId = String(entryId || "").trim().toUpperCase();
    if (!normalizedReferenceId || !normalizedEntryId) {
      return null;
    }

    const cacheKey = `${normalizedReferenceId}::${normalizedEntryId}`;
    if (!forceRefresh && textReferenceCache.has(cacheKey)) {
      return textReferenceCache.get(cacheKey);
    }

    const payload = await fetchJson(buildApiUrl(
      `/api/v1/texts/references/${encodeURIComponent(normalizedReferenceId)}/entries/${encodeURIComponent(normalizedEntryId)}`
    ));
    textReferenceCache.set(cacheKey, payload);
    return payload;
  }

  async function searchTextReference(referenceId, query, options = {}, forceRefresh = false) {
    const normalizedReferenceId = String(referenceId || "").trim().toLowerCase();
    const normalizedQuery = String(query || "").trim().toLowerCase();
    const normalizedLimit = Number.parseInt(options?.limit, 10);
    const limit = Number.isFinite(normalizedLimit) ? normalizedLimit : 50;
    if (!normalizedReferenceId) {
      return null;
    }

    const cacheKey = `${normalizedReferenceId}::${normalizedQuery}::${limit}`;
    if (!forceRefresh && textReferenceSearchCache.has(cacheKey)) {
      return textReferenceSearchCache.get(cacheKey);
    }

    const payload = await fetchJson(buildApiUrl(
      `/api/v1/texts/references/${encodeURIComponent(normalizedReferenceId)}/search`,
      { q: normalizedQuery, limit }
    ));
    textReferenceSearchCache.set(cacheKey, payload);
    pruneMapCache(textReferenceSearchCache, MAX_SEARCH_CACHE_ENTRIES);
    return payload;
  }

  async function loadTextReferenceOccurrences(referenceId, entryId, options = {}, forceRefresh = false) {
    const normalizedReferenceId = String(referenceId || "").trim().toLowerCase();
    const normalizedEntryId = String(entryId || "").trim().toUpperCase();
    const normalizedLimit = Number.parseInt(options?.limit, 10);
    const limit = Number.isFinite(normalizedLimit) ? normalizedLimit : 100;
    if (!normalizedReferenceId || !normalizedEntryId) {
      return null;
    }

    const cacheKey = `${normalizedReferenceId}::${normalizedEntryId}::${limit}`;
    if (!forceRefresh && textReferenceOccurrencesCache.has(cacheKey)) {
      return textReferenceOccurrencesCache.get(cacheKey);
    }

    const payload = await fetchJson(buildApiUrl(
      `/api/v1/texts/references/${encodeURIComponent(normalizedReferenceId)}/entries/${encodeURIComponent(normalizedEntryId)}/occurrences`,
      { limit }
    ));
    textReferenceOccurrencesCache.set(cacheKey, payload);
    pruneMapCache(textReferenceOccurrencesCache, MAX_SEARCH_CACHE_ENTRIES);
    return payload;
  }

  async function searchTextLibrary(query, options = {}, forceRefresh = false) {
    const normalizedQuery = String(query || "").trim();
    const normalizedSourceId = String(options?.sourceId || "").trim().toLowerCase();
    const normalizedLimit = Number.parseInt(options?.limit, 10);
    const limit = Number.isFinite(normalizedLimit) ? normalizedLimit : 50;

    if (!normalizedQuery) {
      return {
        query: "",
        normalizedQuery: "",
        scope: normalizedSourceId ? { type: "source", sourceId: normalizedSourceId } : { type: "global" },
        limit,
        total: 0,
        truncated: false,
        matches: []
      };
    }

    const cacheKey = `${normalizedSourceId || "global"}::${limit}::${normalizedQuery.toLowerCase()}`;
    if (!forceRefresh && textSearchCache.has(cacheKey)) {
      return textSearchCache.get(cacheKey);
    }

    const path = normalizedSourceId
      ? `/api/v1/texts/${encodeURIComponent(normalizedSourceId)}/search`
      : "/api/v1/texts/search";

    const payload = await fetchJson(buildApiUrl(path, {
      q: normalizedQuery,
      limit
    }));
    textSearchCache.set(cacheKey, payload);
    pruneMapCache(textSearchCache, MAX_SEARCH_CACHE_ENTRIES);
    return payload;
  }

  async function loadDeckOptions(forceRefresh = false) {
    if (!forceRefresh && deckOptionsCache) {
      return deckOptionsCache;
    }

    deckOptionsCache = await fetchJson(buildApiUrl("/api/v1/decks/options"));
    return deckOptionsCache;
  }

  async function loadDeckManifest(deckId, forceRefresh = false) {
    const normalizedDeckId = String(deckId || "").trim().toLowerCase();
    if (!normalizedDeckId) {
      return null;
    }

    if (!forceRefresh && deckManifestCache.has(normalizedDeckId)) {
      return deckManifestCache.get(normalizedDeckId);
    }

    const manifest = await fetchJson(buildApiUrl(`/api/v1/decks/${encodeURIComponent(normalizedDeckId)}/manifest`));
    deckManifestCache.set(normalizedDeckId, manifest);
    return manifest;
  }

  async function loadQuizCategories(forceRefresh = false) {
    if (!forceRefresh && quizCategoriesCache) {
      return quizCategoriesCache;
    }

    quizCategoriesCache = await fetchJson(buildApiUrl("/api/v1/quiz/categories"));
    return quizCategoriesCache;
  }

  async function loadQuizTemplates(query = {}, forceRefresh = false) {
    const categoryId = String(query?.categoryId || "").trim();
    const cacheKey = categoryId || "__all__";

    if (!forceRefresh && quizTemplatesCache.has(cacheKey)) {
      return quizTemplatesCache.get(cacheKey);
    }

    const templates = await fetchJson(buildApiUrl("/api/v1/quiz/templates", {
      categoryId
    }));
    quizTemplatesCache.set(cacheKey, templates);
    return templates;
  }

  async function fetchBoardTopics() {
    return requestJson("GET", buildApiUrl("/api/v1/board/topics"));
  }

  async function fetchGames() {
    return requestJson("GET", buildApiUrl("/api/v1/games"));
  }

  async function fetchGameSessions() {
    return requestJson("GET", buildApiUrl("/api/v1/games/sessions"));
  }

  async function fetchGameSession(sessionId) {
    return requestJson("GET", buildApiUrl(`/api/v1/games/sessions/${encodeURIComponent(sessionId)}`));
  }

  async function createGameSession(payload) {
    return requestJson("POST", buildApiUrl("/api/v1/games/sessions"), payload);
  }

  async function acceptGameSession(sessionId) {
    return requestJson("POST", buildApiUrl(`/api/v1/games/sessions/${encodeURIComponent(sessionId)}/accept`), {});
  }

  async function declineGameSession(sessionId) {
    return requestJson("POST", buildApiUrl(`/api/v1/games/sessions/${encodeURIComponent(sessionId)}/decline`), {});
  }

  async function playGameMove(sessionId, move) {
    return requestJson("POST", buildApiUrl(`/api/v1/games/sessions/${encodeURIComponent(sessionId)}/moves`), move);
  }

  async function fetchBoardContributors(limit) {
    return requestJson("GET", buildApiUrl("/api/v1/board/contributors", { limit }));
  }

  async function reportBoardPost(payload) {
    return requestJson("POST", buildApiUrl("/api/v1/board/report"), payload);
  }

  async function watchBoardTopic(topicId, watching) {
    return requestJson(
      "POST",
      buildApiUrl(`/api/v1/board/topics/${encodeURIComponent(topicId)}/watch`),
      { watching }
    );
  }

  async function fetchBoardTopic(topicId) {
    return requestJson("GET", buildApiUrl(`/api/v1/board/topics/${encodeURIComponent(topicId)}`));
  }

  async function createBoardTopic(topic) {
    return requestJson("POST", buildApiUrl("/api/v1/board/topics"), topic);
  }

  async function deleteBoardTopic(topicId) {
    return requestJson("DELETE", buildApiUrl(`/api/v1/board/topics/${encodeURIComponent(topicId)}`));
  }

  async function createBoardReply(topicId, body) {
    return requestJson(
      "POST",
      buildApiUrl(`/api/v1/board/topics/${encodeURIComponent(topicId)}/replies`),
      { body }
    );
  }

  async function deleteBoardReply(topicId, replyId) {
    return requestJson(
      "DELETE",
      buildApiUrl(`/api/v1/board/topics/${encodeURIComponent(topicId)}/replies/${encodeURIComponent(replyId)}`)
    );
  }

  async function updateBoardTopic(topicId, patch) {
    return requestJson("PATCH", buildApiUrl(`/api/v1/board/topics/${encodeURIComponent(topicId)}`), patch);
  }

  async function updateBoardReply(topicId, replyId, body) {
    return requestJson(
      "PATCH",
      buildApiUrl(`/api/v1/board/topics/${encodeURIComponent(topicId)}/replies/${encodeURIComponent(replyId)}`),
      { body }
    );
  }

  async function pinBoardTopic(topicId, pinned) {
    return requestJson(
      "POST",
      buildApiUrl(`/api/v1/board/topics/${encodeURIComponent(topicId)}/pin`),
      { pinned }
    );
  }

  async function fetchQuizSession(query = {}) {
    return fetchJson(buildApiUrl("/api/v1/quiz/session", {
      categoryId: query?.categoryId,
      templateKey: query?.templateKey,
      difficulty: query?.difficulty,
      count: query?.count,
      seed: query?.seed,
      includeAnswer: query?.includeAnswer
    }));
  }

  async function pullQuizQuestion(query = {}) {
    return fetchJson(buildApiUrl("/api/v1/quiz/questions/pull", {
      categoryId: query?.categoryId,
      templateKey: query?.templateKey,
      difficulty: query?.difficulty,
      seed: query?.seed,
      includeAnswer: query?.includeAnswer
    }));
  }

  async function probeConnection(connectionSettings = null) {
    const resolvedConnection = resolveConnectionSettings(connectionSettings);
    const apiBaseUrl = resolvedConnection.apiBaseUrl;
    if (!apiBaseUrl) {
      return {
        ok: false,
        reason: "missing-base-url",
        message: "Enter an API Base URL to load KABBAK."
      };
    }

    const requestOptions = {
      cache: "no-store",
      headers: buildRequestHeaders(resolvedConnection)
    };

    try {
      let healthResponse = await fetch(buildApiUrl("/api/v1/health", {}, resolvedConnection), requestOptions);

      // The public health endpoint is lightly rate limited. If we land on a
      // 429, honor Retry-After (capped) and try once more before giving up.
      if (healthResponse.status === 429) {
        const retryAfterRaw = Number(healthResponse.headers.get("retry-after") || 0);
        const retryAfterMs = Number.isFinite(retryAfterRaw) && retryAfterRaw > 0
          ? Math.min(retryAfterRaw * 1000, 3000)
          : 1500;
        await new Promise((resolve) => setTimeout(resolve, retryAfterMs));
        healthResponse = await fetch(buildApiUrl("/api/v1/health", {}, resolvedConnection), requestOptions);
      }

      if (!healthResponse.ok) {
        if (healthResponse.status === 429) {
          return {
            ok: false,
            reason: "health-check-failed",
            message: "The API is rate-limiting health checks. Wait a few seconds and try again."
          };
        }
        return {
          ok: false,
          reason: "health-check-failed",
          message: `The API responded with ${healthResponse.status} during the health check.`
        };
      }

      const health = await healthResponse.json().catch(() => null);
      const presentedKey = Boolean(String(resolvedConnection.apiKey || "").trim());
      if (health?.apiKeyRequired === true && health?.auth?.authenticated !== true) {
        return {
          ok: false,
          reason: "auth-required",
          message: presentedKey
            ? "That API key is not valid."
            : "The API requires a valid API key.",
          health,
          auth: health?.auth || null
        };
      }

      let tarotAvailable = false;
      let deckCount = null;
      let deckResponse;
      try {
        deckResponse = await fetch(buildApiUrl("/api/v1/decks/options", {}, resolvedConnection), requestOptions);
      } catch (_error) {
        return {
          ok: false,
          reason: "cors-blocked",
          message: "The API is reachable, but this page's origin is blocked by CORS. Restart the API after updating KABBAK_ALLOWED_ORIGINS.",
          health,
          auth: health?.auth || null
        };
      }

      if (deckResponse.status === 401) {
        return {
          ok: false,
          reason: "auth-required",
          message: presentedKey
            ? "That API key is not valid."
            : (health?.apiKeyRequired
              ? "The API requires a valid API key."
              : "The API rejected this connection.")
        };
      }

      if (deckResponse.status === 403) {
        // 403 here means the key IS valid but the tier can't load decks.
        // Connect anyway (tarot hidden) so lower tiers and the demo user can
        // still use the rest of the app instead of bouncing off the gate.
        if (health?.auth?.authenticated !== true) {
          return {
            ok: false,
            reason: "auth-required",
            message: presentedKey
              ? "That API key is not valid."
              : (health?.apiKeyRequired
                ? "The API requires a valid API key."
                : "The API rejected this connection.")
          };
        }
        return {
          ok: true,
          reason: "connected",
          message: "Connected. Tarot decks are unavailable for this key's tier.",
          health,
          auth: health?.auth || null,
          deckCount: null,
          capabilities: {
            tarot: false,
            adminApiManagement: hasAdminCapability(health?.auth)
          }
        };
      }

      if (!deckResponse.ok) {
        return {
          ok: false,
          reason: "protected-route-failed",
          message: `The API responded with ${deckResponse.status} when loading connected data.`
        };
      }

      const decksPayload = await deckResponse.json().catch(() => null);
      const decksData = decksPayload && typeof decksPayload === "object" && "data" in decksPayload
        ? decksPayload.data
        : decksPayload;
      deckCount = Array.isArray(decksData?.decks) ? decksData.decks.length : null;
      tarotAvailable = true;

      return {
        ok: true,
        reason: "connected",
        message: tarotAvailable ? "Connected." : "Connected. Tarot features are unavailable for this API key.",
        health,
        auth: health?.auth || null,
        deckCount,
        capabilities: {
          tarot: tarotAvailable,
          adminApiManagement: hasAdminCapability(health?.auth)
        }
      };
    } catch (_error) {
      return {
        ok: false,
        reason: "network-error",
        message: "Unable to reach the API. Check the URL. If the server is running, this is a network/CORS block, not a bad API key."
      };
    }
  }

  async function requestJson(method, path, body = null, { timeoutMs = 30000, credentials } = {}) {
    if (!path) {
      throw new Error("API connection is not configured.");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(path, {
        method: String(method || "GET").toUpperCase(),
        cache: "no-store",
        ...(credentials ? { credentials } : {}),
        headers: {
          ...(buildRequestHeaders() || {}),
          ...(body ? { "content-type": "application/json" } : {})
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: controller.signal
      });
      if (!response.ok) {
        emitAuthLost(response.status);
        let message = `Request failed with status ${response.status}`;
        try {
          const errorPayload = await response.json();
          if (errorPayload && typeof errorPayload === "object") {
            message = errorPayload.message || errorPayload.error || message;
          }
        } catch (_error) {
          // keep generic message
        }
        const error = new Error(message);
        error.status = response.status;
        throw error;
      }

      const payload = await response.json();
      if (payload && typeof payload === "object" && "data" in payload) {
        return payload.data;
      }
      return payload;
    } catch (error) {
      if (!error?.status) emitNetworkLost();
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function requestBlob(method, path) {
    if (!path) {
      throw new Error("API connection is not configured.");
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 600000);
    try {
      const response = await fetch(path, {
        method: String(method || "GET").toUpperCase(),
        cache: "no-store",
        headers: buildRequestHeaders() || {},
        signal: controller.signal
      });
      if (!response.ok) {
        emitAuthLost(response.status);
        const error = new Error(`Request failed with status ${response.status}`);
        error.status = response.status;
        throw error;
      }
      return await response.blob();
    } catch (error) {
      if (!error?.status) emitNetworkLost();
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function fetchProfileEvents(from, to) {
    return requestJson("GET", buildApiUrl("/api/v1/profile/events", {
      ...(from ? { from } : {}),
      ...(to ? { to } : {})
    }));
  }

  async function fetchProfileEvent(eventId) {
    return requestJson("GET", buildApiUrl(`/api/v1/profile/events/${encodeURIComponent(eventId)}`));
  }

  async function createProfileEvent(event) {
    return requestJson("POST", buildApiUrl("/api/v1/profile/events"), event);
  }

  async function updateProfileEvent(eventId, event) {
    return requestJson("PATCH", buildApiUrl(`/api/v1/profile/events/${encodeURIComponent(eventId)}`), event);
  }

  async function deleteProfileEvent(eventId) {
    return requestJson("DELETE", buildApiUrl(`/api/v1/profile/events/${encodeURIComponent(eventId)}`));
  }

  async function fetchProfileCalendarFeed() {
    return requestJson("GET", buildApiUrl("/api/v1/profile/calendar-feed"));
  }

  async function updateProfileTagline(tagline) {
    return requestJson("PATCH", buildApiUrl("/api/v1/profile/tagline"), { tagline });
  }

  async function updateProfileJournalVisibility(visibility) {
    return requestJson("PATCH", buildApiUrl("/api/v1/profile/journal-visibility"), { visibility });
  }

  async function fetchUserJournal(clientId) {
    return requestJson(
      "GET",
      buildApiUrl(`/api/v1/profile/directory/users/${encodeURIComponent(clientId)}/journal`)
    );
  }

  async function fetchProfilePosts() {
    return requestJson("GET", buildApiUrl("/api/v1/profile/posts"));
  }

  async function fetchProfileFeed() {
    return requestJson("GET", buildApiUrl("/api/v1/profile/feed"));
  }

  async function createProfilePost(payload) {
    const body = typeof payload === "string" ? { noteId: payload } : (payload || {});
    return requestJson("POST", buildApiUrl("/api/v1/profile/posts"), body);
  }

  async function updateProfilePost(postId, payload) {
    return requestJson("PATCH", buildApiUrl(`/api/v1/profile/posts/${encodeURIComponent(postId)}`), payload);
  }

  async function addPostEntry(postId, entry) {
    return requestJson(
      "POST",
      buildApiUrl(`/api/v1/profile/posts/${encodeURIComponent(postId)}/entries`),
      entry
    );
  }

  async function updatePostEntry(postId, entryId, payload) {
    return requestJson(
      "PATCH",
      buildApiUrl(`/api/v1/profile/posts/${encodeURIComponent(postId)}/entries/${encodeURIComponent(entryId)}`),
      payload
    );
  }

  async function deletePostEntry(postId, entryId) {
    return requestJson(
      "DELETE",
      buildApiUrl(`/api/v1/profile/posts/${encodeURIComponent(postId)}/entries/${encodeURIComponent(entryId)}`)
    );
  }

  async function fetchEvidenceStore() {
    return requestJson("GET", buildApiUrl("/api/v1/profile/evidence"));
  }

  async function addEvidenceStoreItem(item) {
    return requestJson("POST", buildApiUrl("/api/v1/profile/evidence"), item);
  }

  async function deleteEvidenceStoreItem(evidenceId) {
    return requestJson("DELETE", buildApiUrl(`/api/v1/profile/evidence/${encodeURIComponent(evidenceId)}`));
  }

  async function addPostItem(postId, item) {
    return requestJson(
      "POST",
      buildApiUrl(`/api/v1/profile/posts/${encodeURIComponent(postId)}/items`),
      item
    );
  }

  async function deletePostItem(postId, itemId) {
    return requestJson(
      "DELETE",
      buildApiUrl(`/api/v1/profile/posts/${encodeURIComponent(postId)}/items/${encodeURIComponent(itemId)}`)
    );
  }

  async function deleteProfilePost(postId) {
    return requestJson("DELETE", buildApiUrl(`/api/v1/profile/posts/${encodeURIComponent(postId)}`));
  }

  async function previewProfilePost(draft) {
    const body = draft && typeof draft === "object" ? draft : {};
    return requestJson("POST", buildApiUrl("/api/v1/profile/posts/preview"), body);
  }

  async function getProfilePostShare(postId) {
    return requestJson("GET", buildApiUrl(`/api/v1/profile/posts/${encodeURIComponent(postId)}/share`));
  }

  async function fetchUserPosts(clientId) {
    return requestJson(
      "GET",
      buildApiUrl(`/api/v1/profile/directory/users/${encodeURIComponent(clientId)}/posts`)
    );
  }

  async function addUserPostComment(clientId, postId, text) {
    return requestJson(
      "POST",
      buildApiUrl(`/api/v1/profile/directory/users/${encodeURIComponent(clientId)}/posts/${encodeURIComponent(postId)}/comments`),
      { text }
    );
  }

  async function fetchProfileCalendarEvents(fromIso, toIso, layers) {
    // The planner passes its enabled layer filters so the in-app view follows
    // the toggles even before a subscription selection is saved.
    const layerList = Array.isArray(layers) ? layers.filter(Boolean) : [];
    return requestJson("GET", buildApiUrl("/api/v1/profile/calendar-events", {
      from: fromIso,
      to: toIso,
      utcOffsetMinutes: String(-new Date().getTimezoneOffset()),
      layers: layerList.length ? layerList.join(",") : undefined
    }));
  }

  async function createProfileLink(link) {
    return requestJson("POST", buildApiUrl("/api/v1/profile/links"), link);
  }

  async function listProfileLinks() {
    return requestJson("GET", buildApiUrl("/api/v1/profile/links"));
  }

  async function fetchInbox(filters = {}) {
    return requestJson("GET", buildApiUrl("/api/v1/profile/inbox", {
      kind: filters.kind,
      scope: filters.scope,
      unread: filters.unreadOnly ? "1" : undefined
    }));
  }

  async function fetchInboxMessage(scope, messageId) {
    return requestJson(
      "GET",
      buildApiUrl(`/api/v1/profile/inbox/${encodeURIComponent(scope)}/${encodeURIComponent(messageId)}`)
    );
  }

  async function markInboxItemRead(scope, messageId) {
    return requestJson(
      "POST",
      buildApiUrl(`/api/v1/profile/inbox/${encodeURIComponent(scope)}/${encodeURIComponent(messageId)}/read`),
      {}
    );
  }

  async function markInboxAllRead() {
    return requestJson("POST", buildApiUrl("/api/v1/profile/inbox/read-all"), {});
  }

  async function createBroadcast(message) {
    return requestJson("POST", buildApiUrl("/api/v1/admin/messages"), message);
  }

  async function fetchAdminMessages() {
    return requestJson("GET", buildApiUrl("/api/v1/admin/messages"));
  }

  async function fetchAdminMessageLog() {
    return requestJson("GET", buildApiUrl("/api/v1/admin/messages/log"));
  }

  async function clearAdminMessageLog() {
    return requestJson("DELETE", buildApiUrl("/api/v1/admin/messages/log/all"));
  }

  async function fetchAdminReplies() {
    return requestJson("GET", buildApiUrl("/api/v1/admin/messages/replies"));
  }

  async function fetchAdminReports() {
    return requestJson("GET", buildApiUrl("/api/v1/admin/reports"));
  }

  async function resolveAdminReport(reportId) {
    return requestJson("POST", buildApiUrl(`/api/v1/admin/reports/${encodeURIComponent(reportId)}/resolve`), {});
  }

  async function clearAdminReports() {
    return requestJson("DELETE", buildApiUrl("/api/v1/admin/reports/all"));
  }

  async function clearAdminReplies() {
    return requestJson("DELETE", buildApiUrl("/api/v1/admin/messages/replies/all"));
  }

  async function sendInboxReply(scope, messageId, body) {
    return requestJson(
      "POST",
      buildApiUrl(`/api/v1/profile/inbox/${encodeURIComponent(scope)}/${encodeURIComponent(messageId)}/reply`),
      { body }
    );
  }

  async function fetchQuietHours() {
    return requestJson("GET", buildApiUrl("/api/v1/profile/quiet-hours"));
  }

  async function fetchQuizProgress() {
    return requestJson("GET", buildApiUrl("/api/v1/profile/quiz-progress"));
  }

  async function fetchQuizLeaderboard(limit) {
    return requestJson("GET", buildApiUrl("/api/v1/quiz/leaderboard", { limit }));
  }

  async function fetchPlayingCards() {
    return requestJson("GET", buildApiUrl("/api/v1/playing-cards"));
  }

  async function fetchProfileDirectory() {
    return requestJson("GET", buildApiUrl("/api/v1/profile/directory"));
  }

  async function updateProfileDirectory(visibility) {
    return requestJson("PATCH", buildApiUrl("/api/v1/profile/directory"), { visibility });
  }

  async function fetchDirectory() {
    return requestJson("GET", buildApiUrl("/api/v1/directory"));
  }

  async function fetchDirectoryProfile(clientId) {
    return requestJson("GET", buildApiUrl(`/api/v1/profile/directory/users/${encodeURIComponent(clientId)}`));
  }

  // <img> cannot send headers, so directory avatars/banners carry a short-lived
  // signed token (or the legacy apiKey against an older API).
  function buildDirectoryImageUrl(clientId, kind = "avatar") {
    return buildApiUrl(
      `/api/v1/profile/directory/users/${encodeURIComponent(clientId)}/${encodeURIComponent(kind)}`,
      mediaAuthQuery()
    );
  }

  async function sendAdminMessage(message) {
    return requestJson("POST", buildApiUrl("/api/v1/admin/messages/send"), message);
  }

  async function fetchAdminRoles() {
    return requestJson("GET", buildApiUrl("/api/v1/admin/roles"));
  }

  async function fetchAdminAccessLevels() {
    return requestJson("GET", buildApiUrl("/api/v1/admin/access-levels"));
  }

  async function updateQuietHours(settings) {
    return requestJson("PATCH", buildApiUrl("/api/v1/profile/quiet-hours"), settings);
  }

  async function deleteAdminMessage(messageId) {
    return requestJson("DELETE", buildApiUrl(`/api/v1/admin/messages/${encodeURIComponent(messageId)}`));
  }

  // <img> tags cannot send headers, so attachment previews carry a short-lived
  // signed token (or the legacy apiKey against an older API).
  function buildInboxAttachmentUrl(scope, messageId, attachmentId) {
    return buildApiUrl(
      `/api/v1/profile/inbox/${encodeURIComponent(scope)}/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`,
      mediaAuthQuery()
    );
  }

  function buildEventAttachmentUrl(eventId, attachmentId) {
    return buildApiUrl(
      `/api/v1/profile/events/${encodeURIComponent(eventId)}/attachments/${encodeURIComponent(attachmentId)}`,
      mediaAuthQuery()
    );
  }

  async function updateProfileCalendarFeed(input) {
    const payload = typeof input === "string"
      ? { action: input }
      : (input && typeof input === "object" ? input : {});
    return requestJson("POST", buildApiUrl("/api/v1/profile/calendar-feed"), payload);
  }

  window.TarotDataService = {
    buildApiUrl,
    buildEventAttachmentUrl,
    buildInboxAttachmentUrl,
    createBoardReply,
    createBoardTopic,
    createBroadcast,
    createProfileEvent,
    createProfileLink,
    deleteBoardReply,
    deleteBoardTopic,
    deleteAdminMessage,
    deleteProfileEvent,
    clearAdminMessageLog,
    clearAdminReplies,
    clearAdminReports,
    fetchAdminAccessLevels,
    fetchAdminReplies,
    fetchAdminReports,
    resolveAdminReport,
    fetchAdminMessageLog,
    fetchAdminMessages,
    fetchAdminRoles,
    fetchDirectory,
    fetchDirectoryProfile,
    buildDirectoryImageUrl,
    acceptGameSession,
    createGameSession,
    declineGameSession,
    fetchGames,
    fetchGameSession,
    fetchGameSessions,
    playGameMove,
    fetchInbox,
    fetchInboxMessage,
    fetchBoardContributors,
    fetchBoardTopic,
    fetchBoardTopics,
    fetchJson,
    fetchProfileDirectory,
    fetchQuizLeaderboard,
    fetchQuizProgress,
    fetchQuizSession,
    fetchQuietHours,
    fetchNowSnapshot,
    fetchProfileCalendarFeed,
    fetchProfileCalendarEvents,
    fetchUserJournal,
    updateProfileTagline,
    updateProfileJournalVisibility,
    fetchProfilePosts,
    fetchProfileFeed,
    createProfilePost,
    updateProfilePost,
    addPostEntry,
    updatePostEntry,
    deletePostEntry,
    addPostItem,
    deletePostItem,
    fetchEvidenceStore,
    addEvidenceStoreItem,
    deleteEvidenceStoreItem,
    deleteProfilePost,
    previewProfilePost,
    getProfilePostShare,
    fetchUserPosts,
    addUserPostComment,
    fetchProfileEvent,
    fetchProfileEvents,
    fetchWeekEvents,
    getApiBaseUrl,
    getApiKey,
    isApiEnabled,
    loadDeckManifest,
    loadDeckOptions,
    loadGematriaWordsByValue,
    loadGematriaMethods,
    calculateGematriaValue,
    loadWordAnagrams,
    loadWordLookup,
    loadWordsByPrefix,
    loadWordTranslations,
    loadQuizCategories,
    loadQuizTemplates,
    loadTarotCards,
    loadTarotCardCommentaries,
    loadReferenceData,
    loadMagickManifest,
    loadMagickDataset,
    loadTextLibrary,
    loadTextSource,
    fetchPlayingCards,
    searchTextLibrary,
    loadTextSection,
    loadTextReferenceEntry,
    searchTextReference,
    listProfileLinks,
    markInboxAllRead,
    markInboxItemRead,
    pinBoardTopic,
    loadTextReferenceOccurrences,
    probeConnection,
    pullQuizQuestion,
    pullTarotSpread,
    reportBoardPost,
    requestBlob,
    requestJson,
    sendAdminMessage,
    sendInboxReply,
    toApiAssetUrl,
    mediaAuthQuery,
    refreshMediaAuth,
    updateBoardReply,
    updateBoardTopic,
    watchBoardTopic,
    updateProfileCalendarFeed,
    updateProfileDirectory,
    updateProfileEvent,
    updateQuietHours
  };

  document.addEventListener("connection:updated", () => {
    const apiKey = getApiKey();
    resetMediaAuth(apiKey);
    if (apiKey) refreshMediaAuth().catch(() => {});
    else clearMediaCookie();
    resetCaches();
  });
})();
