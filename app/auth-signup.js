/* auth-signup.js — username/email + password sign-in, trial signup, and email
 * verification in the connection gate. On success it seeds the gate's API key
 * (hidden behind the "advanced" option) and triggers the normal connect flow. */
(function () {
  "use strict";

  const USERNAME_STORAGE_KEY = "tarot-time-account-username";
  const REMEMBER_STORAGE_KEY = "tarot-time-remember-me";

  function whenReady(callback) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", callback, { once: true });
    } else {
      callback();
    }
  }

  whenReady(function () {
    const panelEl = document.getElementById("connection-gate-account");
    const panelStatusEl = document.getElementById("connection-gate-account-status");
    const baseUrlEl = document.getElementById("connection-gate-base-url");
    const keyEl = document.getElementById("connection-gate-api-key");
    const statusEl = document.getElementById("connection-gate-status");
    const connectEl = document.getElementById("connection-gate-connect");
    const advancedToggleEl = document.getElementById("connection-gate-advanced-toggle");
    const advancedEl = document.getElementById("connection-gate-advanced");
    const serverToggleEl = document.getElementById("connection-gate-server-toggle");
    const serverEditorEl = document.getElementById("connection-gate-server-editor");
    const serverHostEl = document.getElementById("connection-gate-server-host");
    const serverPortEl = document.getElementById("connection-gate-server-port");
    const serverApplyEl = document.getElementById("connection-gate-server-apply");
    const serverLabelEl = document.getElementById("connection-gate-server-label");
    const serverProtocolEl = document.getElementById("connection-gate-server-protocol");
    const serverHintEl = document.getElementById("connection-gate-server-hint");

    const signupUsernameEl = document.getElementById("connection-gate-signup-username");
    const signupEmailEl = document.getElementById("connection-gate-signup-email");
    const signupPasswordEl = document.getElementById("connection-gate-signup-password");
    const signupEl = document.getElementById("connection-gate-signup");
    const signinSwitchEl = document.getElementById("connection-gate-signin-switch");
    const captchaPromptEl = document.getElementById("connection-gate-captcha-prompt");
    const captchaChoicesEl = document.getElementById("connection-gate-captcha-choices");
    const captchaAnswerEl = document.getElementById("connection-gate-captcha-answer");
    const captchaRefreshEl = document.getElementById("connection-gate-captcha-refresh");

    const loginUsernameEl = document.getElementById("connection-gate-login-username");
    const loginPasswordEl = document.getElementById("connection-gate-login-password");
    const rememberEl = document.getElementById("connection-gate-remember");
    const loginFormEl = document.getElementById("connection-gate-login-form");
    const signinEl = document.getElementById("connection-gate-signin");
    const signupSwitchEl = document.getElementById("connection-gate-signup-switch");

    const verifyEmailEl = document.getElementById("connection-gate-verify-email");
    const verifyCodeEl = document.getElementById("connection-gate-verify-code");
    const verifyEl = document.getElementById("connection-gate-verify");
    const resendEl = document.getElementById("connection-gate-resend");

    const forgotSwitchEl = document.getElementById("connection-gate-forgot-switch");
    const forgotIdentifierEl = document.getElementById("connection-gate-forgot-identifier");
    const forgotSubmitEl = document.getElementById("connection-gate-forgot-submit");
    const forgotCancelEl = document.getElementById("connection-gate-forgot-cancel");
    const resetCodeEl = document.getElementById("connection-gate-reset-code");
    const resetPasswordEl = document.getElementById("connection-gate-reset-password");
    const resetSubmitEl = document.getElementById("connection-gate-reset-submit");
    const resetCancelEl = document.getElementById("connection-gate-reset-cancel");

    if (!panelEl || !signupEl || !signinEl) {
      return;
    }

    panelEl.querySelectorAll(".connection-gate-password-toggle").forEach((button) => {
      const field = button.parentElement?.querySelector("input");
      if (!field) return;
      button.addEventListener("click", () => {
        const showing = field.type === "text";
        field.type = showing ? "password" : "text";
        button.textContent = showing ? "Show" : "Hide";
        button.setAttribute("aria-label", showing ? "Show password" : "Hide password");
        button.setAttribute("aria-pressed", showing ? "false" : "true");
      });
    });

    const state = {
      step: "login",
      username: "",
      email: "",
      captchaToken: "",
      challengeReady: false,
      devFallback: false
    };
    let probeTimer = 0;
    let serverEditorTouched = false;

    function readStored(key) {
      try {
        return String(window.localStorage.getItem(key) || "");
      } catch (_error) {
        return "";
      }
    }

    function writeStored(key, value) {
      try {
        if (value) window.localStorage.setItem(key, value);
        else window.localStorage.removeItem(key);
      } catch (_error) {}
    }

    function sessionLogin() {
      return window.TarotAppConfig?.readSessionCookie?.() || {};
    }

    function readRememberedUsername() {
      return readStored(USERNAME_STORAGE_KEY).trim()
        || readSessionStored(USERNAME_STORAGE_KEY).trim()
        || String(sessionLogin().username || "").trim();
    }

    function readSessionStored(key) {
      try {
        return String(window.sessionStorage.getItem(key) || "");
      } catch (_error) {
        return "";
      }
    }

    function writeSessionStored(key, value) {
      try {
        if (value) window.sessionStorage.setItem(key, value);
        else window.sessionStorage.removeItem(key);
      } catch (_error) {}
    }

    // "Remember me" only ever keeps the API key (the session) and the username,
    // never the password. It defaults to off: remembered = explicit "1".
    function rememberEnabled() {
      const stored = (readStored(REMEMBER_STORAGE_KEY) || readSessionStored(REMEMBER_STORAGE_KEY)).trim().toLowerCase();
      if (stored) return stored === "1" || stored === "true" || stored === "on";
      return sessionLogin().remember === true;
    }

    // The remember flag decides where app-config keeps the API key, so it is
    // written before the connection settings are saved.
    function writeRememberFlag(keep) {
      writeStored(REMEMBER_STORAGE_KEY, keep ? "1" : "0");
      writeSessionStored(REMEMBER_STORAGE_KEY, keep ? "1" : "0");
    }

    function rememberLogin(username, _password, remember) {
      const name = String(username || "").trim();
      const keep = remember === true;
      writeRememberFlag(keep);
      writeStored(USERNAME_STORAGE_KEY, keep ? name : "");
      writeSessionStored(USERNAME_STORAGE_KEY, keep ? "" : name);
      window.TarotAppConfig?.writeSessionCookie?.({
        username: name,
        remember: keep
      });
    }

    // Gate "Connect" with a typed key, and boot: record the checkbox choice so
    // the key is persisted (or kept for this browser session only) accordingly.
    function syncRememberChoice() {
      if (!rememberEl) return;
      writeRememberFlag(rememberEl.checked === true);
    }

    function prefillRemembered() {
      const username = readRememberedUsername();
      if (rememberEl) rememberEl.checked = rememberEnabled();
      if (username && loginUsernameEl && !String(loginUsernameEl.value || "").trim()) {
        loginUsernameEl.value = username;
      }
    }

    function setStatus(text, tone) {
      const message = String(text || "");
      if (statusEl) {
        statusEl.textContent = message;
        if (tone) statusEl.dataset.tone = tone;
        else delete statusEl.dataset.tone;
      }
      if (panelStatusEl) {
        panelStatusEl.textContent = message;
        if (tone) panelStatusEl.dataset.tone = tone;
        else delete panelStatusEl.dataset.tone;
      }
      if (message) {
        console.debug(`[auth-signup] ${tone || "info"}: ${message}`);
      }
    }

    function setBusy(busy) {
      [signupEl, signinEl, verifyEl, resendEl, captchaRefreshEl, forgotSubmitEl].forEach((button) => {
        if (button) button.disabled = busy;
      });
      panelEl.classList.toggle("is-busy", busy);
    }

    function baseUrl() {
      return String(baseUrlEl?.value || "").trim().replace(/\/+$/, "");
    }

    // The Server editor writes baseUrlEl; fall back to the saved connection and
    // the data service so the captcha/login still work when the hidden input was
    // never populated on this device.
    function resolvedBaseUrl() {
      const typed = baseUrl();
      if (typed) return typed;
      const configured = String(
        window.TarotAppConfig?.getConnectionSettings?.()?.apiBaseUrl || ""
      ).trim().replace(/\/+$/, "");
      if (configured) return configured;
      return String(window.TarotDataService?.getApiBaseUrl?.() || "").trim().replace(/\/+$/, "");
    }

    function defaultProtocol() {
      return window.location.protocol === "https:" ? "https:" : "http:";
    }

    function parseServerUrl(raw) {
      const value = String(raw || "").trim();
      if (!value) {
        return { protocol: defaultProtocol(), host: "", port: "" };
      }
      try {
        const url = new URL(/^[a-z]+:\/\//i.test(value) ? value : `${defaultProtocol()}//${value}`);
        return {
          protocol: url.protocol || defaultProtocol(),
          host: url.hostname || "",
          port: url.port || ""
        };
      } catch (_error) {
        return { protocol: defaultProtocol(), host: value, port: "" };
      }
    }

    function composeServerUrl() {
      const parsed = parseServerUrl(baseUrl());
      const host = String(serverHostEl?.value || parsed.host || "").trim()
        .replace(/^[a-z]+:\/\//i, "")
        .split("/")[0]
        .split(":")[0];
      if (!host) {
        return "";
      }
      const protocol = String(serverProtocolEl?.value || parsed.protocol || defaultProtocol());
      const rawPort = String(serverPortEl?.value || "").trim();
      const port = rawPort || (protocol === "https:" ? "443" : "3100");
      const isDefault = (protocol === "https:" && port === "443")
        || (protocol === "http:" && port === "80");
      return isDefault ? `${protocol}//${host}` : `${protocol}//${host}:${port}`;
    }

    function isServerLocked() {
      return document.documentElement.getAttribute("data-kabbak-server-locked") === "1";
    }

    function applyKnownServer() {
      const configured = String(window.TarotAppConfig?.getApiBaseUrl?.() || "")
        .trim()
        .replace(/\/+$/, "");
      if (configured && baseUrlEl && document.activeElement !== baseUrlEl && document.activeElement !== serverHostEl && document.activeElement !== serverPortEl) {
        baseUrlEl.value = configured;
      }
      syncServerFields();
      if (serverPortEl && !String(serverPortEl.value || "").trim() && baseUrl()) {
        const protocol = String(serverProtocolEl?.value || defaultProtocol());
        serverPortEl.value = protocol === "https:" ? "443" : "3100";
        if (serverLabelEl && serverHostEl?.value) {
          serverLabelEl.textContent = `${serverHostEl.value}:${serverPortEl.value}`;
        }
      }
      if (serverEditorEl && isServerLocked()) {
        // Locked to the server default: no editable server fields.
        serverEditorEl.hidden = true;
        serverToggleEl?.setAttribute("aria-expanded", "false");
      } else if (!serverEditorTouched && baseUrl() && serverEditorEl) {
        serverEditorEl.hidden = false;
        serverToggleEl?.setAttribute("aria-expanded", "true");
      }
      const copyEl = document.getElementById("connection-gate-copy");
      if (copyEl) {
        const label = serverLabelEl?.textContent && serverLabelEl.textContent !== "Server"
          ? serverLabelEl.textContent
          : baseUrl();
        copyEl.textContent = baseUrl()
          ? `Sign in with your username or email and password. Server ${label} is filled in.`
          : "Sign in with your username or email and password. Tap Server to set the API address.";
      }
    }

    function syncServerFields() {
      const parsed = parseServerUrl(baseUrl());
      if (serverHostEl && document.activeElement !== serverHostEl) {
        serverHostEl.value = parsed.host;
      }
      if (serverPortEl && document.activeElement !== serverPortEl) {
        serverPortEl.value = parsed.port;
      }
      if (serverProtocolEl && document.activeElement !== serverProtocolEl) {
        serverProtocolEl.value = parsed.protocol || defaultProtocol();
      }
      if (serverLabelEl) {
        serverLabelEl.textContent = parsed.host
          ? `${parsed.host}${parsed.port ? `:${parsed.port}` : ""}`
          : "Server";
      }
      syncPortPlaceholder();
    }

    function setServerHealth(tone) {
      if (serverToggleEl) {
        serverToggleEl.dataset.health = tone;
      }
    }

    function setServerHint(message) {
      if (serverHintEl) {
        serverHintEl.textContent = String(message || "");
      }
    }

    function unlockServerForRepair() {
      if (!isServerLocked()) return;
      document.documentElement.removeAttribute("data-kabbak-server-locked");
      if (serverEditorEl) serverEditorEl.hidden = false;
      if (serverApplyEl) serverApplyEl.hidden = false;
      if (serverHostEl) serverHostEl.readOnly = false;
      if (serverPortEl) serverPortEl.readOnly = false;
      if (serverProtocolEl) serverProtocolEl.disabled = false;
      if (serverToggleEl) {
        serverToggleEl.removeAttribute("data-locked");
        serverToggleEl.removeAttribute("aria-disabled");
        serverToggleEl.setAttribute("aria-expanded", "true");
      }
    }

    function syncPortPlaceholder() {
      if (!serverPortEl) {
        return;
      }
      const protocol = String(serverProtocolEl?.value || defaultProtocol());
      serverPortEl.placeholder = protocol === "https:" ? "443" : "3100";
    }

    async function probeServerHealth() {
      const base = baseUrl();
      if (!base) {
        setServerHealth("unknown");
        setServerHint("Tap Server to set the API address.");
        return;
      }

      // An https page cannot call an http API: the browser blocks it before the
      // request leaves, which would otherwise look like "unreachable".
      if (window.location.protocol === "https:" && /^http:\/\//i.test(base)) {
        setServerHealth("bad");
        unlockServerForRepair();
        setServerHint(`${base} is blocked: this page is HTTPS and the API is HTTP (mixed content). Use https:// (put the API behind TLS), or serve the GUI over HTTP.`);
        return;
      }

      setServerHealth("pending");
      setServerHint(`Checking ${base}…`);
      try {
        const response = await fetch(`${base}/api/v1/health`, { cache: "no-store" });
        if (response.ok) {
          const payload = await response.json().catch(() => null);
          if (payload && (payload.ok === true || payload.service || payload.status === "ok")) {
            setServerHealth("ok");
            setServerHint(`Connected to ${base}.`);
          } else {
            setServerHealth("bad");
            unlockServerForRepair();
            setServerHint(`${base} answered, but it did not look like the KABBAK API. Check that this is the API root (no /api/v1 path) and not the static GUI address.`);
          }
          return;
        }
        setServerHealth("bad");
        unlockServerForRepair();
        setServerHint(`${base} answered HTTP ${response.status}. Check that this is the API root.`);
      } catch (_error) {
        setServerHealth("bad");
        unlockServerForRepair();
        const httpsPage = window.location.protocol === "https:";
        let detail = "";
        try {
          await fetch(`${base}/api/v1/health`, { mode: "no-cors", cache: "no-store" });
          detail = ` ${base} answered, but the browser could not read it. Check the URL path (it must be the API root, not the static GUI), the reverse proxy rules, and that ${window.location.origin || "this origin"} is allowed for authenticated requests (KABBAK_ALLOWED_ORIGINS).`;
        } catch (_reachError) {
          detail = ` ${base} did not answer from this browser. Check the host, protocol, and port, and make sure the API is publicly reachable (the bot may still reach it internally).`;
        }
        setServerHint(`Could not reach ${base}.${httpsPage ? " On an HTTPS page the API must also be HTTPS; an http:// API is blocked as mixed content." : ""}${detail}`);
      }
    }

    function applyServerEditor() {
      const next = composeServerUrl();
      if (!next) {
        setStatus("Enter a host (and port) for the API server.", "error");
        serverHostEl?.focus();
        return;
      }
      if (baseUrlEl) {
        baseUrlEl.value = next;
      }
      const current = window.TarotAppConfig?.getConnectionSettings?.() || {};
      window.TarotAppConfig?.updateConnectionSettings?.({
        apiBaseUrl: next,
        apiKey: current.apiKey || ""
      });
      syncServerFields();
      if (serverEditorEl) {
        serverEditorEl.hidden = true;
      }
      serverToggleEl?.setAttribute("aria-expanded", "false");
      setServerHint(`Saved ${next}.`);
      void probeServerHealth();
      void refreshProviders();
      // If the captcha step is already open, load its challenge now that we
      // finally have a server address.
      if ((state.step === "signup" || state.step === "forgot") && !state.challengeReady) {
        void refreshChallenge();
      }
    }

    async function apiPost(path, body) {
      const base = resolvedBaseUrl();
      if (!base) {
        setStatus("Set the API server first — tap Server.", "error");
        return { ok: false, offline: true };
      }

      let response;
      try {
        response = await fetch(`${base}/api/v1${path}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body)
        });
      } catch (_error) {
        setStatus(`Could not reach the API at ${base}. Check the URL, Tailscale, and CORS.`, "error");
        return { ok: false, offline: true };
      }

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const message = payload?.message || payload?.error || `Request to ${path} failed (HTTP ${response.status}).`;
        return {
          ok: false,
          status: response.status,
          error: payload?.error || "request_failed",
          message: response.status === 404 && !payload?.error
            ? "This API server is out of date and has no signup routes. Restart or update the API."
            : message
        };
      }
      return { ok: true, data: payload?.data || payload };
    }

    function showStep(name) {
      state.step = name;
      panelEl.querySelectorAll("[data-account-step]").forEach((stepEl) => {
        stepEl.hidden = stepEl.dataset.accountStep !== name;
      });
      const captchaEl = document.getElementById("connection-gate-captcha");
      const needsCaptcha = name === "signup" || name === "forgot";
      if (captchaEl) captchaEl.hidden = !needsCaptcha;
      if (!needsCaptcha) {
        return;
      }
      if (!resolvedBaseUrl()) {
        // Never leave the prompt parked on "Loading challenge…".
        if (captchaPromptEl) captchaPromptEl.textContent = "Set the server address first (tap Server)";
        return;
      }
      if (name === "forgot" || !state.challengeReady) {
        void refreshChallenge();
      }
    }

    function renderCaptchaChoices(choices) {
      if (!captchaChoicesEl) return;
      captchaChoicesEl.innerHTML = "";
      (Array.isArray(choices) ? choices : []).forEach((choice) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "connection-gate-captcha-choice";
        button.textContent = String(choice);
        button.addEventListener("click", () => {
          if (captchaAnswerEl) {
            captchaAnswerEl.value = String(choice);
            captchaAnswerEl.focus();
          }
        });
        captchaChoicesEl.appendChild(button);
      });
    }

    // Signup/resend succeed server-side even when the provider rejects the
    // message, so never claim the email was sent when it was not.
    function describeEmailFailure(data) {
      if (data?.emailConfigured === false) {
        return "Email is not configured on the server. Set it up in Admin → Server → Email.";
      }
      const status = Number(data?.emailStatus);
      if (status === 403 || status === 422) {
        return "The provider rejected that recipient. A Resend test sender can only email your own account address — verify a domain and set the sender in Admin → Server → Email.";
      }
      return "The server could not send the verification email. Check Admin → Server → Email.";
    }

    async function refreshChallenge() {
      state.challengeReady = false;
      state.captchaToken = "";
      if (captchaPromptEl) captchaPromptEl.textContent = "Loading challenge…";
      if (captchaChoicesEl) captchaChoicesEl.innerHTML = "";
      if (captchaAnswerEl) captchaAnswerEl.value = "";

      let result;
      try {
        result = await apiPost("/auth/challenge");
      } catch (error) {
        result = { ok: false, message: error?.message || "Could not load the challenge." };
      }
      if (!result.ok) {
        // Always leave a terminal message so the prompt can never stay "Loading…".
        if (captchaPromptEl) {
          captchaPromptEl.textContent = result.message
            ? `Challenge unavailable — ${result.message}`
            : "Challenge unavailable — press New to retry";
        }
        return false;
      }
      state.captchaToken = result.data?.token || "";
      state.challengeReady = Boolean(state.captchaToken);
      if (captchaPromptEl) captchaPromptEl.textContent = result.data?.prompt || "Answer the question";
      renderCaptchaChoices(result.data?.choices);
      return state.challengeReady;
    }

    function finishConnect(apiKey, expiresAt) {
      if (baseUrlEl) baseUrlEl.value = baseUrl();
      if (keyEl) keyEl.value = apiKey;
      const until = expiresAt ? new Date(expiresAt).toLocaleDateString() : "";
      setStatus(until ? `Trial ready — valid until ${until}. Connecting…` : "Trial ready. Connecting…", "success");
      connectEl?.click();
    }

    // Send the person to the sign-in step with their username filled in.
    function goToSignIn(username, message) {
      const name = String(username || "").trim();
      if (name) {
        state.username = name;
        if (loginUsernameEl) loginUsernameEl.value = name;
      }
      if (verifyCodeEl) verifyCodeEl.value = "";
      showStep("login");
      if (loginPasswordEl && !loginPasswordEl.value) loginPasswordEl.focus();
      setStatus(message, "success");
    }

    async function submitSignup() {
      const username = String(signupUsernameEl?.value || "").trim();
      const email = String(signupEmailEl?.value || "").trim();
      const password = String(signupPasswordEl?.value || "");
      const answer = String(captchaAnswerEl?.value || "").trim();

      if (!username) { setStatus("Choose a username.", "error"); signupUsernameEl?.focus(); return; }
      if (!/^[A-Za-z0-9_]{3,24}$/.test(username)) { setStatus("Username must be 3-24 letters, numbers, or underscores.", "error"); return; }
      if (!email) { setStatus("Enter your email address (kept private).", "error"); signupEmailEl?.focus(); return; }
      if (password.length < 8) { setStatus("Password must be at least 8 characters.", "error"); signupPasswordEl?.focus(); return; }
      if (!answer) { setStatus("Answer the captcha question.", "error"); captchaAnswerEl?.focus(); return; }

      setBusy(true);
      try {
        if (!state.challengeReady) {
          setStatus("Fetching a fresh captcha…", "pending");
          const ready = await refreshChallenge();
          setStatus(ready
            ? "A new captcha was issued — answer it and press Start trial again."
            : "The captcha could not load from this server. If you just updated the API, restart it and reload this page.",
            ready ? "pending" : "error");
          return;
        }

        setStatus("Creating your account…", "pending");
        const result = await apiPost("/auth/signup", {
          username,
          email,
          password,
          captchaToken: state.captchaToken,
          captchaAnswer: answer
        });

        // The API consumes the captcha token on every attempt, so it is spent now.
        state.challengeReady = false;
        if (!result.ok) {
          await refreshChallenge();
          setStatus(result.message, "error");
          return;
        }

        state.username = username;
        state.email = email;
          rememberLogin(username || state.identifier, password, rememberEl ? rememberEl.checked : false);
        if (loginUsernameEl) loginUsernameEl.value = username;
        if (verifyEmailEl) verifyEmailEl.textContent = email;
        if (verifyCodeEl) verifyCodeEl.value = "";
        showStep("verify");

        if (result.data?.devCode) {
          if (verifyCodeEl) verifyCodeEl.value = String(result.data.devCode);
          setStatus("Email sending is not configured on this server, so the code is filled in for testing. Press Verify.", "pending");
        } else if (result.data?.emailDelivered === false) {
          setStatus(`Account created, but the verification email did not send. ${describeEmailFailure(result.data)} You can press Resend code to try again.`, "error");
        } else {
          setStatus("Account created. Check your email for the 6-digit code.", "success");
        }
      } catch (error) {
        setStatus(`Signup failed: ${error?.message || error}`, "error");
      } finally {
        setBusy(false);
      }
    }

    async function submitVerify() {
      const code = String(verifyCodeEl?.value || "").trim();
      if (!code) { setStatus("Enter the 6-digit code from your email.", "error"); verifyCodeEl?.focus(); return; }

      setBusy(true);
      setStatus("Verifying…", "pending");
      try {
        const result = await apiPost("/auth/verify", { username: state.username, code });
        if (!result.ok) {
          if (result.error === "already_verified") {
            // The email was already verified (for example from the emailed link).
            // The API never returns a key here, so continue at sign-in.
            goToSignIn(state.username, "That account is already verified. Sign in with your password.");
            return;
          }
          setStatus(result.message, "error");
          return;
        }
        if (!result.data?.apiKey) {
          goToSignIn(state.username, "Email verified. Sign in with your password to start your trial.");
          return;
        }
        finishConnect(result.data.apiKey, result.data.expiresAt);
      } catch (error) {
        setStatus(`Verification failed: ${error?.message || error}`, "error");
      } finally {
        setBusy(false);
      }
    }

    async function submitResend() {
      setBusy(true);
      setStatus("Sending a new code…", "pending");
      try {
        const result = await apiPost("/auth/resend", { username: state.username });
        if (!result.ok) {
          setStatus(result.message, "error");
          return;
        }
        if (result.data?.devCode) {
          if (verifyCodeEl) verifyCodeEl.value = String(result.data.devCode);
          setStatus("New code generated (shown here because email is not configured).", "pending");
        } else if (result.data?.emailDelivered === false) {
          setStatus(`The new code could not be emailed. ${describeEmailFailure(result.data)}`, "error");
        } else {
          setStatus("A new code is on its way. Check your email.", "success");
        }
      } catch (error) {
        setStatus(`Resend failed: ${error?.message || error}`, "error");
      } finally {
        setBusy(false);
      }
    }

    async function submitLogin() {
      const username = String(loginUsernameEl?.value || "").trim();
      const password = String(loginPasswordEl?.value || "");
      if (!username) { setStatus("Enter your username or email.", "error"); loginUsernameEl?.focus(); return; }
      if (!password) { setStatus("Enter your password.", "error"); loginPasswordEl?.focus(); return; }

      setBusy(true);
      setStatus("Signing in…", "pending");
      try {
        const result = await apiPost("/auth/login", { username, password });
        if (!result.ok) {
          if (result.error === "email_not_verified") {
            state.username = username;
            if (verifyEmailEl && username.includes("@")) verifyEmailEl.textContent = username;
            showStep("verify");
          }
          setStatus(result.message, "error");
          return;
        }
        state.username = username;
        rememberLogin(username, password, rememberEl ? rememberEl.checked : false);
        try { window.sessionStorage.removeItem("kabbak-signed-out"); } catch (_error) {}
        if (loginPasswordEl && rememberEl && !rememberEl.checked) loginPasswordEl.value = "";
        finishConnect(result.data?.apiKey, result.data?.expiresAt);
      } catch (error) {
        setStatus(`Sign-in failed: ${error?.message || error}`, "error");
      } finally {
        setBusy(false);
      }
    }

    async function submitForgot() {
      const identifier = String(forgotIdentifierEl?.value || "").trim();
      const answer = String(captchaAnswerEl?.value || "").trim();
      if (!identifier) { setStatus("Enter your username or email.", "error"); forgotIdentifierEl?.focus(); return; }
      if (!answer) { setStatus("Answer the captcha question.", "error"); captchaAnswerEl?.focus(); return; }

      setBusy(true);
      setStatus("Sending a reset code…", "pending");
      try {
        if (!state.challengeReady) {
          setStatus("Fetching a fresh captcha…", "pending");
          const ready = await refreshChallenge();
          setStatus(ready
            ? "A new captcha was issued — answer it and press Email me a reset code again."
            : "The captcha could not load from this server.",
          ready ? "pending" : "error");
          return;
        }
        const result = await apiPost("/auth/forgot", {
          identifier,
          captchaToken: state.captchaToken,
          captchaAnswer: answer
        });
        // The API consumes the captcha token on every attempt, so it is spent now.
        state.challengeReady = false;
        if (!result.ok) {
          await refreshChallenge();
          setStatus(result.message, "error");
          return;
        }
        state.identifier = identifier;
        if (resetCodeEl) resetCodeEl.value = "";
        if (resetPasswordEl) resetPasswordEl.value = "";
        showStep("reset");
        if (result.data?.devCode) {
          if (resetCodeEl) resetCodeEl.value = String(result.data.devCode);
          setStatus("Email is not configured on this server, so the reset code is filled in for testing.", "pending");
        } else {
          setStatus("If that account exists, a reset code is on its way. Enter it below.", "success");
        }
      } catch (error) {
        setStatus(`Could not request a reset: ${error?.message || error}`, "error");
      } finally {
        setBusy(false);
      }
    }

    async function submitReset() {
      const code = String(resetCodeEl?.value || "").trim();
      const password = String(resetPasswordEl?.value || "");
      if (!code) { setStatus("Enter the reset code from your email.", "error"); resetCodeEl?.focus(); return; }
      if (password.length < 8) { setStatus("New password must be at least 8 characters.", "error"); resetPasswordEl?.focus(); return; }

      setBusy(true);
      setStatus("Updating your password…", "pending");
      try {
        const result = await apiPost("/auth/reset", { identifier: state.identifier, code, password });
        if (!result.ok) {
          setStatus(result.message, "error");
          return;
        }
        const username = result.data?.account?.username;
        if (username) {
          if (loginUsernameEl) loginUsernameEl.value = username;
        rememberLogin(username, password, rememberEl ? rememberEl.checked : false);
        }
        const apiKey = result.data?.apiKey;
        if (apiKey) {
          finishConnect(apiKey, result.data?.expiresAt);
          return;
        }
        if (resetPasswordEl) resetPasswordEl.value = "";
        showStep("login");
        setStatus("Password updated. Sign in with your new password.", "success");
      } catch (error) {
        setStatus(`Password reset failed: ${error?.message || error}`, "error");
      } finally {
        setBusy(false);
      }
    }

    async function refreshProviders() {
      const base = resolvedBaseUrl();
      if (!base) return;
      try {
        const response = await fetch(`${base}/api/v1/auth/providers`, { cache: "no-store" });
        if (!response.ok) {
          setStatus(`This server returned HTTP ${response.status} for signup info. Restart or update the API.`, "error");
          return;
        }
        const payload = await response.json().catch(() => null);
        const data = payload?.data || payload;
        if (!data) return;
        const days = Number(data.trialDays) || 30;
        if (signupEl) signupEl.textContent = `Start ${days}-day trial`;
        state.devFallback = data.emailVerification?.devFallback === true;
        // Trust the API flags. Requiring both configured and devFallback hid
        // reset on a working mail server and in the normal dev-fallback case.
        state.emailAvailable = data.emailAvailable === true
          || data.emailVerification?.configured === true
          || data.emailVerification?.devFallback === true;
        const signupAvailable = data.signupEnabled === true || (data.signupEnabled !== false && state.emailAvailable);
        const resetAvailable = data.passwordReset === true || (data.passwordReset !== false && state.emailAvailable);
        if (signupSwitchEl) signupSwitchEl.hidden = !signupAvailable;
        if (forgotSwitchEl) forgotSwitchEl.hidden = !resetAvailable;
        if (!signupAvailable && state.step === "signup") {
          showStep("login");
        }
        if (!resetAvailable && state.step === "forgot") {
          showStep("login");
        }
      } catch (_error) {}
    }

    function setAdvancedOpen(open) {
      if (advancedEl) advancedEl.hidden = !open;
      if (panelEl) panelEl.hidden = open;
      if (advancedToggleEl) {
        advancedToggleEl.textContent = open ? "Sign in with username/email" : "Use an API key instead";
        advancedToggleEl.setAttribute("aria-expanded", open ? "true" : "false");
      }
      if (open) {
        keyEl?.focus();
      } else {
        loginUsernameEl?.focus();
      }
    }

    signupEl.addEventListener("click", () => { void submitSignup(); });
    loginFormEl?.addEventListener("submit", (event) => {
      event.preventDefault();
      void submitLogin();
    });
    if (!loginFormEl) {
      signinEl.addEventListener("click", () => { void submitLogin(); });
    }
    rememberEl?.addEventListener("change", () => {
      const username = String(loginUsernameEl?.value || "").trim() || readRememberedUsername();
      rememberLogin(username, "", rememberEl.checked);
      // Re-save the current connection so the key moves between persistent and
      // session-only storage right away.
      const config = window.TarotAppConfig;
      const current = config?.getConnectionSettings?.();
      if (current) config.updateConnectionSettings?.(current);
    });
    connectEl?.addEventListener("click", () => {
      syncRememberChoice();
    }, true);
    verifyEl.addEventListener("click", () => { void submitVerify(); });
    resendEl.addEventListener("click", () => { void submitResend(); });
    captchaRefreshEl?.addEventListener("click", () => { void refreshChallenge(); });
    advancedToggleEl?.addEventListener("click", () => setAdvancedOpen(advancedEl.hidden));
    signinSwitchEl?.addEventListener("click", () => {
      setStatus("Sign in with your username or email and password.", "default");
      showStep("login");
      loginUsernameEl?.focus();
    });
    signupSwitchEl?.addEventListener("click", () => {
      showStep("signup");
      signupUsernameEl?.focus();
    });
    forgotSwitchEl?.addEventListener("click", () => {
      const identifier = String(loginUsernameEl?.value || "").trim() || readRememberedUsername();
      if (forgotIdentifierEl && identifier) forgotIdentifierEl.value = identifier;
      showStep("forgot");
      forgotIdentifierEl?.focus();
    });
    forgotSubmitEl?.addEventListener("click", () => { void submitForgot(); });
    forgotCancelEl?.addEventListener("click", () => { showStep("login"); });
    resetSubmitEl?.addEventListener("click", () => { void submitReset(); });
    resetCancelEl?.addEventListener("click", () => { showStep("login"); });
    resetPasswordEl?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") { event.preventDefault(); void submitReset(); }
    });

    signupPasswordEl?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") { event.preventDefault(); void submitSignup(); }
    });
    loginPasswordEl?.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !loginFormEl) { event.preventDefault(); void submitLogin(); }
    });
    verifyCodeEl?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") { event.preventDefault(); void submitVerify(); }
    });

    baseUrlEl?.addEventListener("input", () => {
      window.clearTimeout(probeTimer);
      probeTimer = window.setTimeout(() => {
        void refreshProviders();
        if (state.step === "signup" && !state.challengeReady && baseUrl()) {
          void refreshChallenge();
        }
      }, 450);
    });

    prefillRemembered();
    const rememberedUsername = readRememberedUsername();
    showStep("login");
    setAdvancedOpen(false);
    function withPort(rawUrl, port) {
      const value = String(rawUrl || "").trim().replace(/\/+$/, "");
      if (!value) return "";
      try {
        const url = new URL(/^[a-z]+:\/\//i.test(value) ? value : `http://${value}`);
        if (port && !url.port) url.port = String(port);
        if (!url.port && url.protocol === "http:") url.port = "3100";
        return `${url.protocol}//${url.host}`;
      } catch (_error) {
        return value;
      }
    }

    function isPrivateOrLocalHost(value) {
      if (typeof window.__kabbakIsPrivateHostUrl === "function") {
        return window.__kabbakIsPrivateHostUrl(value);
      }
      try {
        const host = new URL(value).hostname.toLowerCase();
        return !host || host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
      } catch (_error) {
        return false;
      }
    }

    async function prefillServerFromDefaults() {
      if (window.__kabbakGateProbe) {
        await Promise.race([
          window.__kabbakGateProbe.catch(() => ""),
          new Promise((resolve) => setTimeout(resolve, 5000))
        ]);
      }
      if (baseUrl() || window.TarotAppConfig?.getApiBaseUrl?.()) {
        applyKnownServer();
        void probeServerHealth();
        return;
      }
      const native = document.documentElement.getAttribute("data-kabbak-native") === "1"
        || window.Capacitor?.isNativePlatform?.() === true;
      const pageHost = String(window.location.hostname || "");
      const loopback = pageHost === "localhost" || pageHost === "127.0.0.1" || pageHost === "::1";
      const candidates = [];
      const pushCandidate = (value) => {
        const url = String(value || "").trim().replace(/\/+$/, "");
        if (url && !candidates.includes(url)) candidates.push(url);
      };
      try {
        const response = await fetch(`config.json?_=${Date.now()}`, { cache: "no-cache" });
        if (response.ok) {
          const config = await response.json().catch(() => null);
          pushCandidate(config?.apiBaseUrl);
        }
      } catch (_error) {}
      if (!native && loopback) {
        pushCandidate("http://127.0.0.1:3100");
        pushCandidate("http://localhost:3100");
      } else if (!native && pageHost) {
        const protocol = window.location.protocol === "https:" ? "https:" : "http:";
        pushCandidate(`${protocol}//${pageHost}:3100`);
      }
      let chosen = "";
      for (const candidate of candidates) {
        try {
          const response = await fetch(`${candidate}/api/v1/branding`, { cache: "no-cache" });
          if (!response.ok) continue;
          const payload = await response.json().catch(() => null);
          const published = payload?.apiBaseUrl ? String(payload.apiBaseUrl).trim() : "";
          const usePublished = published && !isPrivateOrLocalHost(published);
          chosen = withPort(usePublished ? published : candidate, usePublished ? payload?.apiPort : undefined);
          if (chosen) break;
        } catch (_error) {}
      }
      if (!chosen && !native && loopback) chosen = "http://localhost:3100";
      if (!chosen || baseUrl()) return;
      if (baseUrlEl) baseUrlEl.value = chosen;
      window.TarotAppConfig?.updateConnectionSettings?.({
        apiBaseUrl: chosen
      }, { asDefault: true });
      applyKnownServer();
      void probeServerHealth();
    }

    applyKnownServer();
    void prefillServerFromDefaults();
    document.addEventListener("connection:updated", () => {
      applyKnownServer();
      void probeServerHealth();
    });
    document.addEventListener("config:defaults-loaded", () => {
      applyKnownServer();
      void probeServerHealth();
    });
    serverToggleEl?.addEventListener("click", () => {
      if (isServerLocked()) return;
      serverEditorTouched = true;
      const open = Boolean(serverEditorEl?.hidden);
      if (serverEditorEl) serverEditorEl.hidden = !open;
      serverToggleEl.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        syncServerFields();
        serverHostEl?.focus();
      }
    });
    serverApplyEl?.addEventListener("click", () => applyServerEditor());
    serverProtocolEl?.addEventListener("change", () => syncPortPlaceholder());
    serverPortEl?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        applyServerEditor();
      }
    });
    serverHostEl?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        applyServerEditor();
      }
    });
    if (rememberedUsername) loginPasswordEl?.focus();
    void probeServerHealth();

    // Auto-login after a reload uses the saved API key (handled by app.js and
    // app-config), never a stored password. Kept as a no-op for callers.
    async function tryRememberedLogin() {
      return null;
    }

    window.TarotAuthSignup = {
      ...(window.TarotAuthSignup || {}),
      syncServerFields,
      probeServerHealth,
      prefillRemembered,
      tryRememberedLogin
    };

    console.debug("[auth-signup] ready", {
      captcha: Boolean(captchaRefreshEl),
      rememberedUsername: Boolean(rememberedUsername),
      steps: panelEl.querySelectorAll("[data-account-step]").length
    });
    void refreshProviders();
  });
})();
