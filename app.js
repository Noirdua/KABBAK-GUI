const { getCenteredWeekStartDay, getDateKey } = window.TarotCalc;
const { loadReferenceData, loadMagickDataset } = window.TarotDataService;
const { buildWeekEvents } = window.TarotEventBuilder;
const { updateNowPanel } = window.TarotNowUi;
// Live lookups so lazy-loaded section modules are visible after first open.
const ensureTarotSection = (...args) => window.TarotSectionUi?.ensureTarotSection?.(...args);
const ensurePlanetSection = (...args) => window.PlanetSectionUi?.ensurePlanetSection?.(...args);
const ensureCyclesSection = (...args) => window.CyclesSectionUi?.ensureCyclesSection?.(...args);
const ensureElementsSection = (...args) => window.ElementsSectionUi?.ensureElementsSection?.(...args);
const ensureTattvasSection = (...args) => window.TattvasSectionUi?.ensureTattvasSection?.(...args);
const ensureModalitiesSection = (...args) => window.ModalitiesSectionUi?.ensureModalitiesSection?.(...args);
const ensureAudioCircleSection = (...args) => window.AudioCircleUi?.ensureAudioCircleSection?.(...args);
const ensureAudioNotesSection = (...args) => window.AudioNotesUi?.ensureAudioNotesSection?.(...args);
const ensureIChingSection = (...args) => window.IChingSectionUi?.ensureIChingSection?.(...args);
const ensureIChingTrigramSection = (...args) => window.IChingTrigramSectionUi?.ensureIChingTrigramSection?.(...args);
const ensureIChingBigramSection = (...args) => window.IChingBigramSectionUi?.ensureIChingBigramSection?.(...args);
const ensureIChingPhaseSection = (...args) => window.IChingPhaseSectionUi?.ensureIChingPhaseSection?.(...args);
const ensurePlayingCardsSection = (...args) => window.PlayingCardsSectionUi?.ensurePlayingCardsSection?.(...args);
const ensureKabbalahSection = (...args) => window.KabbalahSectionUi?.ensureKabbalahSection?.(...args);
const ensureCubeSection = (...args) => window.CubeSectionUi?.ensureCubeSection?.(...args);
const ensureAlphabetSection = (...args) => window.AlphabetSectionUi?.ensureAlphabetSection?.(...args);
const ensureAlphabetTextSection = (...args) => window.AlphabetTextUi?.ensureAlphabetTextSection?.(...args);
const ensureAlphabetReferenceSection = (...args) => window.AlphabetReferenceUi?.ensureAlphabetReferenceSection?.(...args);
const ensureScriberSection = (...args) => window.ScriberSectionUi?.ensureScriberSection?.(...args);
const ensureZodiacSection = (...args) => window.ZodiacSectionUi?.ensureZodiacSection?.(...args);
const ensureQuizSection = (...args) => window.QuizSectionUi?.ensureQuizSection?.(...args);
const ensureCommunitySection = (...args) => window.CommunitySectionUi?.ensureCommunitySection?.(...args);
const ensureGamesSection = (...args) => window.GamesSectionUi?.ensureGamesSection?.(...args);
const ensureProfileSection = () => window.ProfileUi?.ensureProfileSection?.();
const ensureGodsSection = (...args) => window.GodsSectionUi?.ensureGodsSection?.(...args);
const ensureEnochianSection = (...args) => window.EnochianSectionUi?.ensureEnochianSection?.(...args);
const ensureNatalPanel = (...args) => window.TarotNatalUi?.ensureNatalPanel?.(...args);
const ensureNumbersSection = (...args) => window.TarotNumbersUi?.ensureNumbersSection?.(...args);
const ensureNumPadSection = (...args) => window.NumPadUi?.ensureNumPadSection?.(...args);
const selectNumberEntry = (...args) => window.TarotNumbersUi?.selectNumberEntry?.(...args);
const normalizeNumberValue = (...args) => window.TarotNumbersUi?.normalizeNumberValue?.(...args);
const showBrowseView = (...args) => window.TarotNumbersUi?.showBrowseView?.(...args);
const showTheoryView = (...args) => window.TarotNumbersUi?.showTheoryView?.(...args);
const tarotSpreadUi = new Proxy({}, {
  get: (_target, prop) => (window.TarotSpreadUi || {})[prop]
});
const settingsUi = window.TarotSettingsUi || {};
const chromeUi = window.TarotChromeUi || {};
const navigationUi = window.TarotNavigationUi || {};
const homeUi = window.TarotHomeUi || {};
const sectionStateUi = window.TarotSectionStateUi || {};
const appRuntime = window.TarotAppRuntime || {};

const statusEl = document.getElementById("status");
const plannerSectionEl = document.getElementById("planner-section");
const settingsSectionEl = document.getElementById("settings-section");
const audioCircleSectionEl = document.getElementById("audio-circle-section");
const audioNotesSectionEl = document.getElementById("audio-notes-section");
const tarotSectionEl = document.getElementById("tarot-section");
const tarotFrameSectionEl = document.getElementById("tarot-frame-section");
const tarotHouseSectionEl = document.getElementById("tarot-house-section");
const astronomySectionEl = document.getElementById("astronomy-section");
const skySectionEl = document.getElementById("sky-section");
const natalSectionEl = document.getElementById("natal-section");
const planetSectionEl = document.getElementById("planet-section");
const cyclesSectionEl = document.getElementById("cycles-section");
const elementsSectionEl = document.getElementById("elements-section");
const tattvasSectionEl = document.getElementById("tattvas-section");
const modalitiesSectionEl = document.getElementById("modalities-section");
const ichingSectionEl = document.getElementById("iching-section");
const ichingTrigramSectionEl = document.getElementById("iching-trigram-section");
const ichingBigramSectionEl = document.getElementById("iching-bigram-section");
const ichingPhaseSectionEl = document.getElementById("iching-phase-section");
const playingCardsSectionEl = document.getElementById("playing-cards-section");
const kabbalahSectionEl = document.getElementById("kabbalah-section");
const kabbalahWorldsSectionEl = document.getElementById("kabbalah-worlds-section");
const kabbalahPathsSectionEl = document.getElementById("kabbalah-paths-section");
const kabbalahCrossSectionEl = document.getElementById("kabbalah-cross-section");
const kabbalahTreeSectionEl = document.getElementById("kabbalah-tree-section");
const cubeSectionEl = document.getElementById("cube-section");
const kabbalahTandemSectionEl = document.getElementById("kabbalah-tandem-section");
const alphabetSectionEl = document.getElementById("alphabet-section");
const alphabetLettersSectionEl = document.getElementById("alphabet-letters-section");
const alphabetTextSectionEl = document.getElementById("alphabet-text-section");
const alphabetReferenceSectionEl = document.getElementById("alphabet-reference-section");
const scriberSectionEl = document.getElementById("scriber-section");
const numbersSectionEl = document.getElementById("numbers-section");
const numPadSectionEl = document.getElementById("num-pad-section");
const zodiacSectionEl = document.getElementById("zodiac-section");
const quizSectionEl = document.getElementById("quiz-section");
const communitySectionEl = document.getElementById("community-section");
const gamesSectionEl = document.getElementById("games-section");
const godsSectionEl = document.getElementById("gods-section");
const enochianSectionEl = document.getElementById("enochian-section");
const openHomeEl = document.getElementById("open-home");
const openHomeMenuEl = document.getElementById("open-home-menu");
const openSettingsEl = document.getElementById("open-settings");
const openCalendarEl = document.getElementById("open-calendar");
const openAudioEl = document.getElementById("open-audio");
const openAudioCircleEl = document.getElementById("open-audio-circle");
const openAudioNotesEl = document.getElementById("open-audio-notes");
const openTarotEl = document.getElementById("open-tarot");
const openTarotCardsEl = document.getElementById("open-tarot-cards");
const openTarotSpreadEl = document.getElementById("open-tarot-spread");
const openTarotFrameEl = document.getElementById("open-tarot-frame");
const openTarotHouseEl = document.getElementById("open-tarot-house");
const settingsTarotPanelEl = document.getElementById("settings-tarot-panel");
const openAstronomyEl = document.getElementById("open-astronomy");
const openPlanetsEl = document.getElementById("open-planets");
const openCyclesEl = document.getElementById("open-cycles");
const openElementsEl = document.getElementById("open-elements");
const openTattvasEl = document.getElementById("open-tattvas");
const openModalitiesEl = document.getElementById("open-modalities");
const openIChingEl = document.getElementById("open-iching");
const openIChingHexagramsEl = document.getElementById("open-iching-hexagrams");
const openIChingTrigramsEl = document.getElementById("open-iching-trigrams");
const openIChingBigramsEl = document.getElementById("open-iching-bigrams");
const openIChingPhasesEl = document.getElementById("open-iching-phases");
const openPlayingCardsEl = document.getElementById("open-playing-cards");
const openKabbalahEl = document.getElementById("open-kabbalah");
const openKabbalahSephirotEl = document.getElementById("open-kabbalah-sephirot");
const openKabbalahWorldsEl = document.getElementById("open-kabbalah-worlds");
const openKabbalahPathsEl = document.getElementById("open-kabbalah-paths");
const openKabbalahCrossEl = document.getElementById("open-kabbalah-cross");
const openKabbalahTreeEl = document.getElementById("open-kabbalah-tree");
const openKabbalahCubeEl = document.getElementById("open-kabbalah-cube");
const openKabbalahTandemEl = document.getElementById("open-kabbalah-tandem");
const openAlphabetEl = document.getElementById("open-alphabet");
const openAlphabetWordEl = document.getElementById("open-alphabet-word");
const openAlphabetLettersEl = document.getElementById("open-alphabet-letters");
const openAlphabetTextEl = document.getElementById("open-alphabet-text");
const openAlphabetReferenceEl = document.getElementById("open-alphabet-reference");
const openScriberEl = document.getElementById("open-scriber");
const openNumbersEl = document.getElementById("open-numbers");
const openNumbersBrowseEl = document.getElementById("open-numbers-browse");
const openNumbersTheoryEl = document.getElementById("open-numbers-theory");
const openNumbersNumPadEl = document.getElementById("open-numbers-num-pad");
const openZodiacEl = document.getElementById("open-zodiac");
const openSkyEl = document.getElementById("open-sky");
const openNatalEl = document.getElementById("open-natal");
const openQuizEl = document.getElementById("open-quiz");
const openCommunityEl = document.getElementById("open-community");
const openGamesEl = document.getElementById("open-games");
const openGodsEl = document.getElementById("open-gods");
const openEnochianEl = document.getElementById("open-enochian");
const openProfileEl = document.getElementById("open-profile");
const openAdminEl = document.getElementById("open-admin");
const profileSectionEl = document.getElementById("profile-section");
const adminSectionEl = document.getElementById("admin-section");
const latEl = document.getElementById("now-lat") || document.getElementById("lat");
const lngEl = document.getElementById("now-lng") || document.getElementById("lng");
const nowSkyLayerEl = document.getElementById("now-sky-layer");
const nowPanelEl = document.getElementById("now-panel");
const homeWelcomeEl = document.getElementById("home-welcome");
const nowOverlayToggleEl = document.getElementById("now-overlay-toggle");
const KABBAK_GUI_VERSION = "1.0.0";
window.KABBAK_GUI_VERSION = KABBAK_GUI_VERSION;

const connectionGateEl = document.getElementById("connection-gate");
const connectionGateBaseUrlEl = document.getElementById("connection-gate-base-url");
const connectionGateApiKeyEl = document.getElementById("connection-gate-api-key");
const connectionGateStatusEl = document.getElementById("connection-gate-status");
const connectionGateConnectEl = document.getElementById("connection-gate-connect");
const appLoadingScreenEl = document.getElementById("app-loading-screen");

function hideLoadingScreen() {
  // Remember this boot so the splash never flashes again on refreshes within
  // this tab session — unless a custom skin still needs to mount.
  try {
    window.sessionStorage.setItem("kabbak-booted", "1");
    document.documentElement.setAttribute("data-kabbak-booted", "1");
    document.documentElement.removeAttribute("data-pending-skin");
  } catch (_error) {}
  if (!appLoadingScreenEl || appLoadingScreenEl.dataset.hidden === "1") {
    return;
  }
  appLoadingScreenEl.dataset.hidden = "1";
  appLoadingScreenEl.classList.add("is-hidden");
  window.setTimeout(() => {
    if (appLoadingScreenEl && appLoadingScreenEl.parentElement) {
      appLoadingScreenEl.remove();
    }
  }, 500);
}

// Never leave the splash up forever, even if boot hits an unexpected error.
window.setTimeout(hideLoadingScreen, 30000);

// --- Mobile zoom reset --------------------------------------------------------
// Zoom is disabled entirely via the viewport meta (maximum-scale=1,
// user-scalable=no). Safari keeps its zoom level across reloads, so re-apply
// the clamp on load and whenever a field loses focus to always land at 100%.
const VIEWPORT_ZOOM_LOCKED = "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover";

function resetViewportZoom() {
  const viewportMeta = document.querySelector('meta[name="viewport"]');
  if (!viewportMeta) {
    return;
  }
  if (viewportMeta.getAttribute("content") !== VIEWPORT_ZOOM_LOCKED) {
    viewportMeta.setAttribute("content", VIEWPORT_ZOOM_LOCKED);
  }
}

let zoomResetTimer = null;
function scheduleViewportZoomReset() {
  if (zoomResetTimer) {
    window.clearTimeout(zoomResetTimer);
  }
  zoomResetTimer = window.setTimeout(() => {
    zoomResetTimer = null;
    resetViewportZoom();
  }, 80);
}

document.addEventListener("focusout", (event) => {
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
    scheduleViewportZoomReset();
  }
}, true);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    scheduleViewportZoomReset();
  }
});
// Legacy iOS gesture events: swallow double-tap/pinch zoom attempts.
["gesturestart", "gesturechange"].forEach((eventName) => {
  document.addEventListener(eventName, (event) => {
    event.preventDefault();
  });
});
resetViewportZoom();
const tarotDropdownEl = openTarotEl?.closest(".topbar-dropdown") || null;

const TAROT_RESTRICTED_SECTIONS = new Set(["tarot", "tarot-frame", "tarot-house"]);

const nowElements = {
  nowHourEl: document.getElementById("now-hour"),
  nowHourTarotEl: document.getElementById("now-hour-tarot"),
  nowCountdownEl: document.getElementById("now-countdown"),
  nowHourNextEl: document.getElementById("now-hour-next"),
  nowHourCardEl: document.getElementById("now-hour-card"),
  nowMoonEl: document.getElementById("now-moon"),
  nowMoonTarotEl: document.getElementById("now-moon-tarot"),
  nowMoonCountdownEl: document.getElementById("now-moon-countdown"),
  nowMoonNextEl: document.getElementById("now-moon-next"),
  nowMoonCardEl: document.getElementById("now-moon-card"),
  nowDecanEl: document.getElementById("now-decan"),
  nowDecanTarotEl: document.getElementById("now-decan-tarot"),
  nowDecanCountdownEl: document.getElementById("now-decan-countdown"),
  nowDecanNextEl: document.getElementById("now-decan-next"),
  nowDecanCardEl: document.getElementById("now-decan-card"),
  nowStatsSabianEl: document.getElementById("now-stats-sabian"),
  nowStatsPlanetsEl: document.getElementById("now-stats-planets")
};

function hasTarotFeatureAccess() {
  return window.TarotAppConfig?.hasTarotAccess?.() === true;
}

function isSectionAccessible(section) {
  const name = String(section || "").trim();
  if (name === "admin") {
    return hasAdminAccess();
  }
  if (TAROT_RESTRICTED_SECTIONS.has(name)) {
    return hasTarotFeatureAccess();
  }

  return true;
}

function syncTarotFeatureVisibility() {
  const tarotVisible = hasTarotFeatureAccess();

  if (tarotDropdownEl) {
    tarotDropdownEl.hidden = !tarotVisible;
  }

  if (settingsTarotPanelEl) {
    settingsTarotPanelEl.hidden = !tarotVisible;
  }

  if (!tarotVisible && TAROT_RESTRICTED_SECTIONS.has(sectionStateUi.getActiveSection?.())) {
    sectionStateUi.setActiveSection?.("home");
  }
}

function restoreSystemMenuButton(button) {
  if (!(button instanceof HTMLElement)) return;
  button.classList.remove("mp-hidden");
  button.style.removeProperty("display");
  // Buttons intentionally nested in a nav group (e.g. Profile under Social)
  // must keep their place; only un-grouped system buttons get restored.
  if (button.closest(".topbar-dropdown")) return;
  const actions = document.getElementById("topbar-actions");
  if (actions && button.parentElement !== actions) {
    const settingsBtn = document.getElementById("open-settings");
    if (settingsBtn && settingsBtn.parentElement === actions && button !== settingsBtn) {
      actions.insertBefore(button, settingsBtn);
    } else {
      actions.appendChild(button);
    }
  }
}

function hasAdminAccess() {
  return window.TarotAppConfig?.hasAdminApiManagementAccess?.() === true;
}

function syncAdminVisibility() {
  // Admin used to "show" only because `.settings-trigger { display:flex }`
  // overrode the HTML `hidden` attribute. The button is unhidden here in the
  // always-loaded shell — ui-admin.js is lazy and cannot gate the menu item.
  const allowed = hasAdminAccess();
  if (openAdminEl) {
    restoreSystemMenuButton(openAdminEl);
    openAdminEl.hidden = !allowed;
  }
  if (!allowed && sectionStateUi.getActiveSection?.() === "admin") {
    sectionStateUi.setActiveSection?.("home");
  }
}

function readStartupSection() {
  try {
    const hash = String(window.location.hash || "").replace(/^#\/?/, "").split(/[?#]/)[0].trim().toLowerCase();
    if (hash) return hash;
    return String(window.localStorage.getItem("kabbak-active-section") || "").trim();
  } catch (_error) {
    return "";
  }
}

function writeSectionHash(section) {
  try {
    const id = String(section || "").trim();
    const url = new URL(window.location.href);
    const nextHash = !id || id === "home" ? "" : `#${id}`;
    const next = `${url.pathname}${url.search}${nextHash}`;
    const current = `${url.pathname}${url.search}${url.hash}`;
    if (next === current) return;
    syncingAdminHash = true;
    window.history.replaceState(window.history.state, "", next);
    syncingAdminHash = false;
    if (id) window.localStorage.setItem("kabbak-active-section", id);
  } catch (_error) {
    syncingAdminHash = false;
  }
}

function isAdminDeepLink() {
  try {
    const path = String(window.location.pathname || "").replace(/\/+$/, "");
    if (/(^|\/)admin$/i.test(path)) return true;
    const hash = String(window.location.hash || "").replace(/^#\/?/, "").split(/[?#]/)[0];
    if (hash.toLowerCase() === "admin") return true;
    const params = new URLSearchParams(window.location.search || "");
    return String(params.get("section") || "").trim().toLowerCase() === "admin";
  } catch (_error) {
    return false;
  }
}

let syncingAdminHash = false;

function writeAdminHash(isOpen) {
  try {
    const url = new URL(window.location.href);
    const hash = String(url.hash || "").replace(/^#\/?/, "").split(/[?#]/)[0];
    const next = `${url.pathname}${url.search}${isOpen ? "#admin" : ""}`;
    const current = `${url.pathname}${url.search}${url.hash}`;
    if (isOpen && hash.toLowerCase() !== "admin") {
      syncingAdminHash = true;
      window.history.replaceState(window.history.state, "", next);
      syncingAdminHash = false;
    } else if (!isOpen && hash.toLowerCase() === "admin" && current !== `${url.pathname}${url.search}`) {
      syncingAdminHash = true;
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
      syncingAdminHash = false;
    }
  } catch (_error) {
    syncingAdminHash = false;
  }
}

function applyAdminDeepLink() {
  if (!isAdminDeepLink() || !hasAdminAccess()) return;
  sectionStateUi.setActiveSection?.("admin");
}

function syncProfileVisibility() {
  // Profile features only work when the server has resolved the key to a real
  // client. A configured key alone is not enough — auth-disabled servers or
  // stale/invalid keys would otherwise show a broken profile page.
  const authenticated = window.TarotAppConfig?.isProfileAuthorized?.() === true;

  if (openProfileEl) {
    restoreSystemMenuButton(openProfileEl);
    openProfileEl.hidden = !authenticated;
  }

  if (!authenticated && sectionStateUi.getActiveSection?.() === "profile") {
    sectionStateUi.setActiveSection?.("home");
  }
}

const baseWeekOptions = {
  hourStart: 0,
  hourEnd: 24,
  eventView: ["allday", "time"],
  taskView: false
};

const PLANET_CALENDAR_ORDER = ["saturn", "jupiter", "mars", "sol", "venus", "mercury", "luna"];
const DEFAULT_TAROT_DECK = "ceremonial-magick";
const DEFAULT_SETTINGS = {
  latitude: 51.5074,
  longitude: -0.1278,
  timeFormat: "minutes",
  birthDate: "",
  birthTime: "",
  tarotDeck: DEFAULT_TAROT_DECK,
  stellariumBackgroundEnabled: false,
  detailTextScale: 1,
  menuLayout: "panel",
  hasExplicitLocation: false
};

const PLANET_CALENDAR_STYLES = {
  saturn: {
    name: "♄ Saturn",
    color: "#f4f4f5",
    backgroundColor: "#0a0a0a",
    borderColor: "#0a0a0a"
  },
  jupiter: {
    name: "♃ Jupiter",
    color: "#eff6ff",
    backgroundColor: "#1d4ed8",
    borderColor: "#1d4ed8"
  },
  mars: {
    name: "♂ Mars",
    color: "#fff1f2",
    backgroundColor: "#dc2626",
    borderColor: "#dc2626"
  },
  sol: {
    name: "☉ Sol",
    color: "#111827",
    backgroundColor: "#facc15",
    borderColor: "#eab308"
  },
  venus: {
    name: "♀ Venus",
    color: "#ecfdf5",
    backgroundColor: "#16a34a",
    borderColor: "#15803d"
  },
  mercury: {
    name: "☿ Mercury",
    color: "#111827",
    backgroundColor: "#fb923c",
    borderColor: "#f97316"
  },
  luna: {
    name: "☾ Luna",
    color: "#111827",
    backgroundColor: "#e2e8f0",
    borderColor: "#cbd5e1"
  }
};

// toast-ui Calendar ships a light default theme. Build the dark theme from the
// live --tt-* tokens so it follows every ui-theme palette, not hardcoded hex.
function readThemeToken(token, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return value || fallback;
}

// The month "more" popover has no intrinsic size (the library default is
// width/height null), which collapses it to a sliver. Give it a real, viewport
// aware box; the event list inside scrolls.
function calendarMoreViewWidth() {
  const viewport = typeof window === "undefined" ? 1024 : window.innerWidth;
  return Math.round(Math.min(380, Math.max(240, viewport - 48)));
}

function calendarMoreViewHeight() {
  const viewport = typeof window === "undefined" ? 800 : window.innerHeight;
  return Math.round(Math.min(480, Math.max(240, viewport - 160)));
}

function buildCalendarTheme() {
  const border = readThemeToken("--tt-border", "#3f3f46");
  const surface = readThemeToken("--tt-bg", "#18181b");
  const surfaceDeep = readThemeToken("--tt-bg-deep", "#111118");
  const text = readThemeToken("--tt-text", "#f4f4f5");
  const textSoft = readThemeToken("--tt-text-soft", "#d4d4d8");
  const textMuted = readThemeToken("--tt-text-muted", "#a1a1aa");
  const accent = readThemeToken("--tt-accent", "#6366f1");
  const accentStrong = readThemeToken("--tt-accent-strong", "#818cf8");
  const holiday = readThemeToken("--tt-danger", "#f87171");
  const faded = (color, percent) => `color-mix(in srgb, ${color} ${percent}%, transparent)`;

  return {
    common: {
      border: `1px solid ${border}`,
      backgroundColor: surface,
      holiday: { color: holiday },
      saturday: { color: textMuted },
      dayName: { color: text },
      gridSelection: {
        backgroundColor: faded(accent, 18),
        border: `1px solid ${accent}`
      }
    },
    week: {
      dayName: {
        borderLeft: "none",
        borderTop: `1px solid ${border}`,
        borderBottom: `1px solid ${border}`,
        backgroundColor: "inherit"
      },
      weekend: { backgroundColor: "inherit" },
      today: { color: "inherit", backgroundColor: faded(accent, 14) },
      pastDay: { color: textMuted },
      panelResizer: { border: `1px solid ${border}` },
      dayGrid: { borderRight: `1px solid ${border}`, backgroundColor: "inherit" },
      dayGridLeft: { borderRight: `1px solid ${border}`, backgroundColor: surfaceDeep, width: "72px" },
      timeGrid: { borderRight: `1px solid ${border}` },
      timeGridLeft: { backgroundColor: surfaceDeep, borderRight: `1px solid ${border}`, width: "72px" },
      timeGridLeftAdditionalTimezone: { backgroundColor: surfaceDeep },
      timeGridHourLine: { borderBottom: `1px solid ${border}` },
      timeGridHalfHourLine: { borderBottom: "none" },
      nowIndicatorLabel: { color: accentStrong },
      nowIndicatorPast: { border: `1px dashed ${accentStrong}` },
      nowIndicatorBullet: { backgroundColor: accentStrong },
      nowIndicatorToday: { border: `1px solid ${accentStrong}` },
      nowIndicatorFuture: { border: "none" },
      pastTime: { color: textMuted },
      futureTime: { color: textSoft },
      gridSelection: { color: accentStrong }
    },
    month: {
      dayName: { borderLeft: "none", backgroundColor: "inherit" },
      holidayExceptThisMonth: { color: holiday },
      dayExceptThisMonth: { color: textMuted },
      weekend: { backgroundColor: "inherit" },
      moreView: {
        border: `1px solid ${border}`,
        boxShadow: "0 2px 6px 0 rgba(0, 0, 0, 0.45)",
        backgroundColor: surfaceDeep,
        width: calendarMoreViewWidth(),
        height: calendarMoreViewHeight()
      },
      gridCell: { headerHeight: 31, footerHeight: null },
      moreViewTitle: { backgroundColor: "inherit" }
    }
  };
}

const planetaryCalendars = PLANET_CALENDAR_ORDER.map((planetId) => {
  const style = PLANET_CALENDAR_STYLES[planetId];
  return {
    id: `planet-${planetId}`,
    name: style.name,
    color: style.color,
    backgroundColor: style.backgroundColor,
    dragBackgroundColor: style.backgroundColor,
    borderColor: style.borderColor
  };
});

const calendar = new tui.Calendar("#calendar", {
  defaultView: "week",
  usageStatistics: false,
  isReadOnly: true,
  useFormPopup: false,
  useDetailPopup: false,
  gridSelection: false,
  theme: buildCalendarTheme(),
  calendars: [
    ...planetaryCalendars,
    {
      id: "planetary",
      name: "Planetary (Fallback)",
      color: "#f4f4f5",
      backgroundColor: "#52525b",
      dragBackgroundColor: "#52525b",
      borderColor: "#52525b"
    },
    {
      id: "astrology",
      name: "Astrology & Tarot",
      color: "#18181b",
      backgroundColor: "#fcd34d",
      dragBackgroundColor: "#fcd34d",
      borderColor: "#fcd34d"
    },
    {
      id: "user",
      name: "My Events",
      color: "#ffffff",
      backgroundColor: "#6366f1",
      dragBackgroundColor: "#6366f1",
      borderColor: "#6366f1"
    },
    {
      id: "holiday",
      name: "Holidays",
      color: "#1f2937",
      backgroundColor: "#fde68a",
      dragBackgroundColor: "#fde68a",
      borderColor: "#fde68a"
    },
    {
      id: "moon",
      name: "Moon",
      color: "#1f2937",
      backgroundColor: "#c7d2fe",
      dragBackgroundColor: "#c7d2fe",
      borderColor: "#c7d2fe"
    },
    {
      id: "sun",
      name: "Sunrise & Sunset",
      color: "#1f2937",
      backgroundColor: "#fb923c",
      dragBackgroundColor: "#fb923c",
      borderColor: "#fb923c"
    }
  ],
  week: {
    ...baseWeekOptions,
    startDayOfWeek: getCenteredWeekStartDay(new Date())
  }
});

function refreshCalendarTheme() {
  try {
    calendar.setTheme(buildCalendarTheme());
  } catch (_error) {
    // Theme refresh is best-effort; the constructor theme stays as a fallback.
  }
}

window.TarotAppCalendar = calendar;
window.TarotRefreshCalendarTheme = refreshCalendarTheme;

// ui-theme.js writes --tt-* inline on <html>, so mirror any palette change onto
// the calendar. Coalesced to one frame to avoid a burst while tokens apply.
let calendarThemeFrame = 0;
const calendarThemeObserver = new MutationObserver(() => {
  if (calendarThemeFrame) {
    return;
  }
  calendarThemeFrame = requestAnimationFrame(() => {
    calendarThemeFrame = 0;
    refreshCalendarTheme();
  });
});
calendarThemeObserver.observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["style", "class"]
});

appRuntime.init?.({
  calendar,
  baseWeekOptions,
  defaultSettings: DEFAULT_SETTINGS,
  latEl,
  lngEl,
  nowElements,
  homeUi,
  hasTarotAccess: () => hasTarotFeatureAccess(),
  shouldPollNow: () => (sectionStateUi.getActiveSection?.() || "home") === "sky" && document.hidden !== true,
  nowPollIntervalMs: 5 * 60 * 1000,
  onStatus: (text) => setStatus(text),
  services: {
    getCenteredWeekStartDay,
    getDateKey,
    loadReferenceData,
    loadMagickDataset,
    buildWeekEvents,
    updateNowPanel,
    startCountdownTicker: () => window.TarotNowUi?.startCountdownTicker?.(),
    stopCountdownTicker: () => window.TarotNowUi?.stopCountdownTicker?.()
  },
  ensure: {
    ensureTarotSection,
    ensurePlanetSection,
    ensureCyclesSection,
    ensureElementsSection,
    ensureTattvasSection,
    ensureModalitiesSection,
    ensureAudioCircleSection,
    ensureAudioNotesSection,
    ensureIChingSection,
    ensureIChingTrigramSection,
    ensureIChingBigramSection,
    ensureIChingPhaseSection,
    ensurePlayingCardsSection,
    ensureKabbalahSection,
    ensureCubeSection,
    ensureAlphabetSection,
    ensureAlphabetTextSection,
    ensureAlphabetReferenceSection,
    ensureScriberSection,
    ensureZodiacSection,
    ensureNatalPanel,
    ensureQuizSection,
    ensureCommunitySection,
    ensureGamesSection,
    ensureGodsSection,
    ensureEnochianSection,
    ensureNumbersSection,
    ensureTarotFrameSection: (...args) => window.TarotFrameUi?.ensureTarotFrameSection?.(...args)
  }
});

let currentSettings = { ...DEFAULT_SETTINGS };
let hasRenderedConnectedShell = false;

function setStatus(text) {
  if (!statusEl) {
    return;
  }

  statusEl.textContent = text;
}
function isBrowserZoomShortcut(event) {
  if (!(event?.ctrlKey || event?.metaKey)) {
    return false;
  }

  const key = String(event.key || "").toLowerCase();
  return key === "+"
    || key === "="
    || key === "-"
    || key === "_"
    || key === "0"
    || event.code === "NumpadAdd"
    || event.code === "NumpadSubtract"
    || event.code === "Digit0"
    || event.code === "Numpad0";
}

function preventBrowserZoom(event) {
  if (event.type === "wheel" && !event.ctrlKey) {
    return;
  }

  if (event.type === "touchmove" && Number(event.touches?.length || 0) < 2) {
    return;
  }

  event.preventDefault();
}

document.addEventListener("wheel", preventBrowserZoom, {
  capture: true,
  passive: false
});
document.addEventListener("touchmove", preventBrowserZoom, {
  capture: true,
  passive: false
});
["gesturestart", "gesturechange", "gestureend"].forEach((eventName) => {
  document.addEventListener(eventName, preventBrowserZoom, {
    capture: true,
    passive: false
  });
});
document.addEventListener("keydown", (event) => {
  if (!isBrowserZoomShortcut(event)) {
    return;
  }

  event.preventDefault();
});

function getConnectionSettings() {
  return window.TarotAppConfig?.getConnectionSettings?.() || {
    apiBaseUrl: "",
    apiKey: ""
  };
}

function normalizeConnectionSettingsInput(connectionSettings = null) {
  return {
    apiBaseUrl: String(connectionSettings?.apiBaseUrl || "").trim().replace(/\/+$/, ""),
    apiKey: String(connectionSettings?.apiKey || "").trim()
  };
}

function syncConnectionGateInputs(connectionSettings = getConnectionSettings()) {
  const normalizedConnectionSettings = normalizeConnectionSettingsInput(connectionSettings);
  const editorEl = document.getElementById("connection-gate-server-editor");
  const hostEl = document.getElementById("connection-gate-server-host");
  const portEl = document.getElementById("connection-gate-server-port");
  const userEditing = document.activeElement === hostEl
    || document.activeElement === portEl
    || document.activeElement === connectionGateBaseUrlEl;
  if (!normalizedConnectionSettings.apiBaseUrl) {
    const existing = String(connectionGateBaseUrlEl?.value || "").trim();
    if (existing) normalizedConnectionSettings.apiBaseUrl = existing;
  }

  if (connectionGateBaseUrlEl && !userEditing && normalizedConnectionSettings.apiBaseUrl) {
    connectionGateBaseUrlEl.value = normalizedConnectionSettings.apiBaseUrl;
    window.TarotAuthSignup?.syncServerFields?.();
  }

  if (connectionGateApiKeyEl) {
    connectionGateApiKeyEl.value = normalizedConnectionSettings.apiKey;
  }
}

function setConnectionGateStatus(text, tone = "default") {
  if (!connectionGateStatusEl) {
    return;
  }

  connectionGateStatusEl.textContent = text || "";
  if (tone && tone !== "default") {
    connectionGateStatusEl.dataset.tone = tone;
  } else {
    delete connectionGateStatusEl.dataset.tone;
  }
}

function showConnectionGate(message, tone = "default", connectionSettings = null) {
  const known = window.TarotAppConfig?.getConnectionSettings?.() || {};
  const incoming = connectionSettings || known;
  syncConnectionGateInputs({
    apiBaseUrl: incoming?.apiBaseUrl || known.apiBaseUrl || "",
    apiKey: incoming?.apiKey || known.apiKey || ""
  });
  if (connectionGateEl) {
    connectionGateEl.hidden = false;
  }
  document.body.classList.add("connection-gated");
  const savedKey = Boolean(String((connectionSettings || getConnectionSettings())?.apiKey || "").trim());
  document.body.classList.toggle("connection-has-session", savedKey && tone !== "error");
  let finalMessage = message;
  const storageHealth = window.TarotAppConfig?.getConnectionStorageHealth?.();
  if (storageHealth === "session") {
    finalMessage = `${message} The API key is saved for this session only — your browser blocks persistent storage, so it resets when the browser fully closes.`;
  }
  setConnectionGateStatus(finalMessage, tone);
  window.TarotAuthSignup?.prefillRemembered?.();
}

function hideConnectionGate() {
  if (connectionGateEl) {
    connectionGateEl.hidden = true;
  }
  document.body.classList.remove("connection-gated");
  document.body.classList.remove("connection-has-session");
}

let backgroundReconnectTimer = null;
let backgroundReconnectAttempts = 0;
let authLostHandled = false;

function stopBackgroundReconnect() {
  if (backgroundReconnectTimer) {
    window.clearTimeout(backgroundReconnectTimer);
    backgroundReconnectTimer = null;
  }
  backgroundReconnectAttempts = 0;
}

// While the gate is up because the server was unreachable, quietly re-probe
// with the SAVED settings. The delay grows with each failed attempt so a
// downed server isn't hammered (and multiple open tabs stay quiet).
function scheduleBackgroundReconnectProbe() {
  const delays = [3000, 5000, 10000, 30000];
  const delay = delays[Math.min(backgroundReconnectAttempts, delays.length - 1)];
  backgroundReconnectTimer = window.setTimeout(() => {
    backgroundReconnectTimer = null;
    backgroundReconnectAttempts += 1;
    void ensureConnectedApp();
  }, delay);
}

function startBackgroundReconnect() {
  if (backgroundReconnectTimer) {
    return;
  }
  // First retry immediately, then keep trying with backoff.
  void ensureConnectedApp();
  scheduleBackgroundReconnectProbe();
}

function hasConfiguredConnectionKey() {
  return Boolean(String(getConnectionSettings()?.apiKey || "").trim());
}

async function probeConnectionWithRetry(configuredConnection) {
  let lastResult = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    lastResult = await window.TarotDataService?.probeConnection?.(configuredConnection);
    if (!lastResult || !lastResult.ok) {
      if (lastResult?.reason !== "network-error" || attempt >= 2) {
        return lastResult;
      }
      await new Promise((resolve) => setTimeout(resolve, 800));
      continue;
    }
    return lastResult;
  }
  return lastResult;
}

function getConnectionSettingsFromGate() {
  return normalizeConnectionSettingsInput({
    apiBaseUrl: String(connectionGateBaseUrlEl?.value || "").trim(),
    apiKey: String(connectionGateApiKeyEl?.value || "").trim()
  });
}

async function warmActiveDeckCache() {
  const activeDeckId = String(
    appRuntime.getCurrentSettings?.()?.tarotDeck
    || currentSettings?.tarotDeck
    || window.TarotCardImages?.getActiveDeck?.()
    || DEFAULT_TAROT_DECK
  ).trim();

  if (activeDeckId && window.TarotCardImages?.setActiveDeck) {
    window.TarotCardImages.setActiveDeck(activeDeckId);
  }
  if (hasTarotFeatureAccess()) {
    window.TarotSettingsUi?.syncTarotDeckInputOptions?.();
    window.TarotSettingsUi?.syncActiveTarotDeck?.(activeDeckId);
  }

  // Unified cache loader: a loading screen that warms the data payloads and all
  // deck images (full images only for active deck + thumbs for all; others on demand).
  await window.CacheLoaderUi?.warmCache?.({
    dataService: window.TarotDataService,
    cardImages: hasTarotFeatureAccess() ? window.TarotCardImages : null,
    activeDeckId: activeDeckId
  });
}

async function ensureConnectedApp(nextConnectionSettings = null, options = null) {
  const reveal = !options || options.reveal !== false;
  const deferWarm = options?.deferWarm === true;
  const configuredConnection = nextConnectionSettings
    ? normalizeConnectionSettingsInput(nextConnectionSettings)
    : getConnectionSettings();

  if (!nextConnectionSettings) {
    syncConnectionGateInputs(configuredConnection);
  }

  if (!configuredConnection.apiBaseUrl) {
    showConnectionGate("Tap Server to set the API address, then sign in.", "error", configuredConnection);
    return false;
  }

  if (nextConnectionSettings) {
    showConnectionGate("Connecting to the API...", "pending", configuredConnection);
  }

  // Manual gate submits should respond immediately; boot probes retry a few
  // times so a brief server restart during a refresh doesn't leave the gate up.
  const probeResult = nextConnectionSettings
    ? await window.TarotDataService?.probeConnection?.(configuredConnection)
    : await probeConnectionWithRetry(configuredConnection);
  if (!probeResult?.ok && probeResult?.reason === "auth-required" && !nextConnectionSettings && !options?.skipRememberedLogin) {
    const recovered = await window.TarotAuthSignup?.tryRememberedLogin?.();
    if (recovered?.apiKey) {
      return ensureConnectedApp(recovered, { ...(options || {}), skipRememberedLogin: true });
    }
  }

  if (!probeResult?.ok) {
    const isNetworkError = probeResult?.reason === "network-error";
    const hasSavedKey = hasConfiguredConnectionKey();
    const gateMessage = isNetworkError && hasSavedKey
      ? "The API is unreachable. Your saved key is filled in below — reconnecting automatically…"
      : (probeResult?.message || "Unable to reach the API.");
    const gateTone = isNetworkError && hasSavedKey ? "pending" : "error";
    showConnectionGate(gateMessage, gateTone, configuredConnection);
    hideLoadingScreen();
    if (isNetworkError && !nextConnectionSettings) {
      startBackgroundReconnect();
    }
    return false;
  }
  stopBackgroundReconnect();
  authLostHandled = false;

  if (nextConnectionSettings) {
    window.TarotAppConfig?.updateConnectionSettings?.(configuredConnection);
    syncConnectionGateInputs(configuredConnection);
    await window.TarotAppConfig?.flushDurableSession?.();
  }

  window.TarotAppConfig?.updateConnectionAccess?.(probeResult);
  syncTarotFeatureVisibility();
  window.TarotSettingsUi?.syncTarotDeckInputOptions?.();

  hideConnectionGate();
  try {
    await window.TaroTimePluginHost?.refresh?.();
  } catch (_error) {}
  if (reveal) hideLoadingScreen();
  if (!hasRenderedConnectedShell) {
    sectionStateUi.setActiveSection?.(readStartupSection() || "home");
    hasRenderedConnectedShell = true;
  }

  setConnectionGateStatus("Connected.", "success");
  setStatus(`Connected to ${configuredConnection.apiBaseUrl}.`);

  // Fast first paint: reference data only. Skip magick (~1MB) and week-events
  // until Timeline/Calendar is opened.
  try {
    await appRuntime.bootstrapConnectedShell?.();
  } catch (error) {
    setStatus(error?.message || "Connected, but reference data failed to load.");
  }

  if (!deferWarm) await warmActiveDeckCache();

  return true;
}

function bindConnectionGate() {
  syncConnectionGateInputs();

  if (connectionGateConnectEl) {
    connectionGateConnectEl.addEventListener("click", () => {
      void ensureConnectedApp(getConnectionSettingsFromGate());
    });
  }

  let pluginRefreshTimer = null;
  [connectionGateBaseUrlEl, connectionGateApiKeyEl].forEach((element) => {
    if (!element) {
      return;
    }

    element.addEventListener("input", () => {
      stopBackgroundReconnect();
      if (element === connectionGateBaseUrlEl) {
        // Re-discover opted-in "public" plugins for the entered API URL so
        // things like the demo gate button can appear before login.
        if (pluginRefreshTimer) {
          window.clearTimeout(pluginRefreshTimer);
        }
        pluginRefreshTimer = window.setTimeout(() => {
          pluginRefreshTimer = null;
          void window.TaroTimePluginHost?.refresh?.();
        }, 450);
      }
    });

    element.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        void ensureConnectedApp(getConnectionSettingsFromGate());
      }
    });
  });

  document.addEventListener("connection:updated", () => {
    syncConnectionGateInputs();
  });
}

function logOutOfApi() {
  stopBackgroundReconnect();
  window.TarotAppConfig?.clearConnectionKey?.();
  window.TarotAppConfig?.updateConnectionAccess?.(null);
  authLostHandled = false;
  showConnectionGate("Signed out. Sign in again or create an account.", "pending");
  hideLoadingScreen();
  document.getElementById("connection-gate-login-username")?.focus?.();
}

window.logOutOfApi = logOutOfApi;

function bindApiLogout() {
  const button = document.getElementById("api-logout");
  if (!button) {
    return;
  }
  button.addEventListener("click", () => {
    logOutOfApi();
  });
}

const deferredUiInitState = {
  numbers: false,
  numPad: false,
  spread: false,
  frame: false
};

function ensureDeferredUiInits() {
  if (!deferredUiInitState.numbers && typeof window.TarotNumbersUi?.init === "function") {
    window.TarotNumbersUi.init({
      getReferenceData: () => appRuntime.getReferenceData?.() || null,
      getMagickDataset: () => appRuntime.getMagickDataset?.() || null,
      ensureTarotSection,
      getActiveSection: () => sectionStateUi.getActiveSection?.() || "home",
      setActiveSection: (section) => sectionStateUi.setActiveSection?.(section)
    });
    deferredUiInitState.numbers = true;
  }

  if (!deferredUiInitState.numPad && typeof window.NumPadUi?.init === "function") {
    window.NumPadUi.init({
      getActiveSection: () => sectionStateUi.getActiveSection?.() || "home"
    });
    deferredUiInitState.numPad = true;
  }

  if (!deferredUiInitState.spread && typeof window.TarotSpreadUi?.init === "function") {
    window.TarotSpreadUi.init({
      ensureTarotSection,
      getReferenceData: () => appRuntime.getReferenceData?.() || null,
      getMagickDataset: () => appRuntime.getMagickDataset?.() || null,
      getActiveSection: () => sectionStateUi.getActiveSection?.() || "home",
      setActiveSection: (section) => sectionStateUi.setActiveSection?.(section)
    });
    deferredUiInitState.spread = true;
  }

  if (!deferredUiInitState.frame && typeof window.TarotFrameUi?.init === "function") {
    window.TarotFrameUi.init({
      ensureTarotSection,
      getCards: () => window.TarotSectionUi?.getCards?.() || [],
      openCardLightbox: (cardId, options = {}) => window.TarotSectionUi?.openCardLightboxById?.(cardId, options),
      getHouseTopCardsVisible: () => window.TarotSectionUi?.getHouseTopCardsVisible?.() !== false,
      getHouseTopInfoModes: () => window.TarotSectionUi?.getHouseTopInfoModes?.() || {},
      getHouseBottomCardsVisible: () => window.TarotSectionUi?.getHouseBottomCardsVisible?.() !== false,
      getHouseBottomInfoModes: () => window.TarotSectionUi?.getHouseBottomInfoModes?.() || {},
      setHouseTopCardsVisible: (value) => window.TarotSectionUi?.setHouseTopCardsVisible?.(value),
      setHouseTopInfoMode: (mode, value) => window.TarotSectionUi?.setHouseTopInfoMode?.(mode, value),
      setHouseBottomCardsVisible: (value) => window.TarotSectionUi?.setHouseBottomCardsVisible?.(value),
      setHouseBottomInfoMode: (mode, value) => window.TarotSectionUi?.setHouseBottomInfoMode?.(mode, value)
    });
    deferredUiInitState.frame = true;
  }
}

window.TarotEnsureDeferredUiInits = ensureDeferredUiInits;
ensureDeferredUiInits();

sectionStateUi.init?.({
  calendar,
  tarotSpreadUi,
  settingsUi,
  homeUi,
  isSectionAccessible: (section) => isSectionAccessible(section),
  getReferenceData: () => appRuntime.getReferenceData?.() || null,
  getMagickDataset: () => appRuntime.getMagickDataset?.() || null,
  elements: {
    nowPanelEl,
    homeWelcomeEl,
    settingsSectionEl,
    plannerSectionEl,
    audioCircleSectionEl,
    audioNotesSectionEl,
    tarotSectionEl,
    tarotFrameSectionEl,
    tarotHouseSectionEl,
    astronomySectionEl,
    skySectionEl,
    natalSectionEl,
    planetSectionEl,
    cyclesSectionEl,
    elementsSectionEl,
    tattvasSectionEl,
    modalitiesSectionEl,
    ichingSectionEl,
    ichingTrigramSectionEl,
    ichingBigramSectionEl,
    ichingPhaseSectionEl,
    playingCardsSectionEl,
    kabbalahSectionEl,
    kabbalahWorldsSectionEl,
    kabbalahPathsSectionEl,
    kabbalahCrossSectionEl,
    kabbalahTreeSectionEl,
    cubeSectionEl,
    kabbalahTandemSectionEl,
    alphabetSectionEl,
    alphabetLettersSectionEl,
    alphabetTextSectionEl,
    alphabetReferenceSectionEl,
    scriberSectionEl,
    numbersSectionEl,
    numPadSectionEl,
    zodiacSectionEl,
    quizSectionEl,
    communitySectionEl,
    gamesSectionEl,
    godsSectionEl,
    enochianSectionEl,
    adminSectionEl,
    openHomeEl,
    openHomeMenuEl,
    openSettingsEl,
    openCalendarEl,
    openAudioEl,
    openAudioCircleEl,
    openAudioNotesEl,
    openTarotEl,
    openTarotCardsEl,
    openTarotSpreadEl,
    openTarotFrameEl,
    openTarotHouseEl,
    openAstronomyEl,
    openPlanetsEl,
    openCyclesEl,
    openElementsEl,
    openTattvasEl,
    openModalitiesEl,
    openIChingEl,
    openIChingHexagramsEl,
    openIChingTrigramsEl,
    openIChingBigramsEl,
    openIChingPhasesEl,
    openPlayingCardsEl,
    openKabbalahEl,
    openKabbalahSephirotEl,
    openKabbalahWorldsEl,
    openKabbalahPathsEl,
    openKabbalahCrossEl,
    openKabbalahTreeEl,
    openKabbalahCubeEl,
    openKabbalahTandemEl,
    openAlphabetEl,
    openAlphabetWordEl,
    openAlphabetLettersEl,
    openAlphabetTextEl,
    openAlphabetReferenceEl,
    openScriberEl,
    openNumbersEl,
    openNumbersBrowseEl,
    openNumbersTheoryEl,
    openNumbersNumPadEl,
    openZodiacEl,
    openSkyEl,
    openNatalEl,
    openQuizEl,
    openCommunityEl,
    openGamesEl,
    openGodsEl,
    openEnochianEl,
    openProfileEl,
    openAdminEl,
    profileSectionEl
  },
  ensure: {
    ensureTarotSection,
    ensureTarotFrameSection: (...args) => window.TarotFrameUi?.ensureTarotFrameSection?.(...args),
    ensurePlanetSection,
    ensureCyclesSection,
    ensureElementsSection,
    ensureTattvasSection,
    ensureModalitiesSection,
    ensureIChingSection,
    ensureIChingTrigramSection,
    ensureIChingBigramSection,
    ensureIChingPhaseSection,
    ensurePlayingCardsSection,
    ensureKabbalahSection,
    ensureCubeSection,
    ensureAlphabetSection,
    ensureAlphabetTextSection,
    ensureAlphabetReferenceSection,
    ensureScriberSection,
    ensureZodiacSection,
    ensureQuizSection,
    ensureCommunitySection,
    ensureGamesSection,
    ensureProfileSection,
    ensureGodsSection,
    ensureEnochianSection,
    ensureNatalPanel,
    ensureNumbersSection,
    ensureNumPadSection,
    ensureAudioCircleSection,
    ensureAudioNotesSection
  }
});

settingsUi.init?.({
  defaultSettings: DEFAULT_SETTINGS,
  onSettingsApplied: (settings) => {
    appRuntime.applySettings?.(settings);
    currentSettings = settings;
    const detailTextScale = Number(settings?.detailTextScale);
    document.documentElement.style.setProperty(
      "--detail-text-scale",
      Number.isFinite(detailTextScale) && detailTextScale > 0 ? String(detailTextScale) : "1"
    );
  },
  onSyncSkyBackground: (geo, options) => homeUi.syncNowSkyBackground?.(geo, options),
  onStatus: (text) => setStatus(text),
  onConnectionSaved: async () => ensureConnectedApp(),
  getActiveSection: () => sectionStateUi.getActiveSection?.() || "home",
  setActiveSection: (section) => sectionStateUi.setActiveSection?.(section),
  onReopenActiveSection: (section) => sectionStateUi.setActiveSection?.(section)
});

chromeUi.init?.();
homeUi.init?.({
  nowSkyLayerEl,
  nowPanelEl,
  getCurrentGeo: () => appRuntime.getCurrentGeo?.() || null,
  getCurrentSettings: () => appRuntime.getCurrentSettings?.() || currentSettings
});

if (nowOverlayToggleEl && nowPanelEl) {
  const syncNowOverlayVisibility = () => {
    nowPanelEl.classList.toggle("is-overlay-hidden", !nowOverlayToggleEl.checked);
  };

  nowOverlayToggleEl.addEventListener("change", syncNowOverlayVisibility);
  syncNowOverlayVisibility();
}

document.addEventListener("connection:auth-lost", () => {
  if (authLostHandled || document.body.classList.contains("connection-gated")) {
    return;
  }
  authLostHandled = true;
  stopBackgroundReconnect();
  window.TarotAppConfig?.updateConnectionAccess?.(null);
  showConnectionGate("Your session ended. Sign in again to continue.", "error");
  hideLoadingScreen();
});

document.addEventListener("connection:network-lost", () => {
  if (authLostHandled) {
    return;
  }
  if (!hasConfiguredConnectionKey()) {
    return;
  }
  if (!document.body.classList.contains("connection-gated")) {
    showConnectionGate("Lost connection to the API. Retrying…", "warning");
    hideLoadingScreen();
  }
  startBackgroundReconnect();
});

document.addEventListener("connection:access-updated", () => {
  syncTarotFeatureVisibility();
  syncProfileVisibility();
  syncAdminVisibility();
  applyAdminDeepLink();
});

document.addEventListener("connection:updated", () => {
  syncProfileVisibility();
  syncAdminVisibility();
  applyAdminDeepLink();
  void refreshServerBranding();
});

document.addEventListener("section:changed", (event) => {
  const section = String(event?.detail?.activeSection || "");
  writeSectionHash(section);
  writeAdminHash(section === "admin");
});

window.addEventListener("hashchange", () => {
  if (syncingAdminHash) return;
  if (isAdminDeepLink()) {
    applyAdminDeepLink();
    return;
  }
  if (sectionStateUi.getActiveSection?.() === "admin") {
    sectionStateUi.setActiveSection?.("home");
  }
});

document.addEventListener("taro-plugins-ready", () => {
  syncAdminVisibility();
  syncProfileVisibility();
});

navigationUi.init?.({
  tarotSpreadUi,
  getActiveSection: () => sectionStateUi.getActiveSection?.() || "home",
  setActiveSection: (section) => sectionStateUi.setActiveSection?.(section),
  getReferenceData: () => appRuntime.getReferenceData?.() || null,
  getMagickDataset: () => appRuntime.getMagickDataset?.() || null,
  normalizeNumberValue,
  selectNumberEntry,
  showNumbersBrowseView: showBrowseView,
  showNumbersTheoryView: showTheoryView,
  elements: {
    openHomeEl,
    openHomeMenuEl,
    openSettingsEl,
    openCalendarEl,
    openAudioEl,
    openAudioCircleEl,
    openAudioNotesEl,
    openTarotEl,
    openTarotCardsEl,
    openTarotSpreadEl,
    openTarotFrameEl,
    openTarotHouseEl,
    openAstronomyEl,
    openPlanetsEl,
    openCyclesEl,
    openElementsEl,
    openTattvasEl,
    openModalitiesEl,
    openIChingEl,
    openIChingHexagramsEl,
    openIChingTrigramsEl,
    openIChingBigramsEl,
    openIChingPhasesEl,
    openPlayingCardsEl,
    openKabbalahEl,
    openKabbalahSephirotEl,
    openKabbalahWorldsEl,
    openKabbalahPathsEl,
    openKabbalahCrossEl,
    openKabbalahTreeEl,
    openKabbalahCubeEl,
    openKabbalahTandemEl,
    openAlphabetEl,
    openAlphabetWordEl,
    openAlphabetLettersEl,
    openAlphabetTextEl,
    openAlphabetReferenceEl,
    openScriberEl,
    openNumbersEl,
    openNumbersBrowseEl,
    openNumbersTheoryEl,
    openNumbersNumPadEl,
    openZodiacEl,
    openSkyEl,
    openNatalEl,
    openQuizEl,
    openCommunityEl,
    openGamesEl,
    openGodsEl,
    openEnochianEl,
    openProfileEl,
    openAdminEl
  },
  ensure: {
    ensureTarotSection,
    ensureTarotFrameSection: (...args) => window.TarotFrameUi?.ensureTarotFrameSection?.(...args),
    ensurePlanetSection,
    ensureCyclesSection,
    ensureElementsSection,
    ensureTattvasSection,
    ensureModalitiesSection,
    ensureIChingSection,
    ensureIChingTrigramSection,
    ensureIChingBigramSection,
    ensureIChingPhaseSection,
    ensurePlayingCardsSection,
    ensureKabbalahSection,
    ensureCubeSection,
    ensureAlphabetSection,
    ensureAlphabetTextSection,
    ensureAlphabetReferenceSection,
    ensureScriberSection,
    ensureZodiacSection,
    ensureGodsSection,
    ensureAudioCircleSection,
    ensureProfileSection
  }
});

window.TarotNatal = {
  ...(window.TarotNatal || {}),
  getSettings() {
    return appRuntime.getCurrentSettings?.() || { ...currentSettings };
  },
  getContext() {
    return settingsUi.buildNatalContext?.(appRuntime.getCurrentSettings?.() || currentSettings) || null;
  },
  buildContextFromSettings(settings) {
    return settingsUi.buildNatalContext?.(settings) || null;
  }
};

let initialSettings = { ...DEFAULT_SETTINGS };
syncTarotFeatureVisibility();
syncProfileVisibility();
syncAdminVisibility();
applyAdminDeepLink();

let brandingBaseUrl = "";
let brandingRefreshPromise = null;

function normalizeBrandingBase(value) {
  return String(value || "").trim().replace(/\/+$/, "");
}

async function refreshServerBranding() {
  const base = normalizeBrandingBase(
    window.TarotDataService?.getApiBaseUrl?.() || window.TarotAppConfig?.getApiBaseUrl?.() || ""
  );
  if (!base) return;
  const applied = normalizeBrandingBase(window.TarotAppConfig?.getAppliedBrandingBase?.() || "");
  if (applied === base || brandingBaseUrl === base) {
    brandingBaseUrl = base;
    return;
  }
  if (brandingRefreshPromise) return brandingRefreshPromise;
  brandingRefreshPromise = (async () => {
    const ok = await window.TarotAppConfig?.applyConnectedBranding?.(base);
    if (ok) brandingBaseUrl = base;
  })().finally(() => {
    brandingRefreshPromise = null;
  });
  return brandingRefreshPromise;
}

document.addEventListener("connection:access-updated", () => {
  void refreshServerBranding();
});

window.addEventListener("pagehide", () => {
  void window.TarotAppConfig?.flushDurableSession?.();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    void window.TarotAppConfig?.flushDurableSession?.();
  }
});

(async () => {
  const gateUrl = String(document.getElementById("connection-gate-base-url")?.value || "").trim();
  if (gateUrl && !window.TarotAppConfig?.getApiBaseUrl?.()) {
    window.TarotAppConfig?.updateConnectionSettings?.({ apiBaseUrl: gateUrl }, { asDefault: true });
  }
  await window.TarotAppConfig?.loadConfigDefaults?.();

  const serverDefaults = window.TarotAppConfig?.getServerDefaults?.() || {};
  if (settingsUi.mergeServerDefaults) {
    initialSettings = settingsUi.mergeServerDefaults(serverDefaults) || initialSettings;
  } else {
    initialSettings = settingsUi.loadInitialSettingsAndApply?.() || { ...DEFAULT_SETTINGS, ...serverDefaults };
  }

  currentSettings = { ...initialSettings };
  appRuntime.applySettings?.(initialSettings);
  homeUi.syncNowSkyBackground?.(
    { latitude: initialSettings.latitude, longitude: initialSettings.longitude },
    true
  );

  bindConnectionGate();
  bindApiLogout();
  await window.TarotAppConfig?.hydrateDurableSession?.();
  const connected = await ensureConnectedApp(null, { reveal: false, deferWarm: true });
  if (connected) {
    await refreshServerBranding();
    if (!window.TarotAppConfig?.hasUserSavedSettings?.()) {
      const publishedDefaults = window.TarotAppConfig?.getServerDefaults?.() || {};
      initialSettings = settingsUi.mergeServerDefaults?.(publishedDefaults) || initialSettings;
      currentSettings = { ...initialSettings };
      appRuntime.applySettings?.(initialSettings);
    }
    try {
      await warmActiveDeckCache();
    } catch (_error) {}
  }
  hideLoadingScreen();
  if (!connected) {
    // Skip authenticated warmups when the gate is up: they would just fire
    // 401s. They re-run once the connection (or background reconnect) lands.
    return;
  }
  // Warm reference data only. Section modules load on first navigation.
  await window.TarotAppRuntime?.ensureReferenceData?.();
  window.TarotLazySections?.scheduleIdleWarmup?.(["planets", "cycles", "zodiac"]);
})();
