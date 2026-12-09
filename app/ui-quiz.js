/* ui-quiz.js — Correspondences quiz */
(function () {
  "use strict";

  const dataService = window.TarotDataService || {};

  const state = {
    initialized: false,
    scoreCorrect: 0,
    scoreAnswered: 0,
    selectedCategory: "random",
    selectedDifficulty: "normal",
    questionBank: [],
    templateByKey: new Map(),
    runUnseenKeys: [],
    runRetryKeys: [],
    runRetrySet: new Set(),
    runQuestions: [],
    currentQuestion: null,
    answeredCurrent: false,
    loadingQuestion: false,
    autoAdvanceTimer: null,
    autoAdvanceDelayMs: 1500,
    phase: "board"
  };

  const FIXED_CATEGORY_OPTIONS = [
    { value: "random", label: "Random" },
    { value: "all", label: "All" }
  ];

  const CATEGORY_META = [
    { id: "english-gematria", label: "English Gematria" },
    { id: "hebrew-numerology", label: "Hebrew Gematria" },
    { id: "english-hebrew-mapping", label: "Alphabet Mapping" },
    { id: "zodiac-rulers", label: "Zodiac Rulers" },
    { id: "zodiac-elements", label: "Zodiac Elements" },
    { id: "planetary-weekdays", label: "Planetary Weekdays" },
    { id: "zodiac-tarot", label: "Zodiac ↔ Tarot" },
    { id: "kabbalah-path-between-sephirot", label: "Kabbalah: Path Between Sephirot" },
    { id: "kabbalah-path-letter", label: "Kabbalah: Path Number ↔ Letter" },
    { id: "kabbalah-path-tarot", label: "Kabbalah: Path ↔ Tarot Trump" },
    { id: "sephirot-planets", label: "Sephirot ↔ Planet" },
    { id: "tarot-decan-sign", label: "Tarot Decans: Card ↔ Decan" },
    { id: "tarot-decan-ruler", label: "Tarot Decans: Card ↔ Ruler" },
    { id: "tarot-cube-location", label: "Tarot ↔ Cube Location" },
    { id: "cube-hebrew-letter", label: "Cube ↔ Hebrew Letter" },
    { id: "playing-card-tarot", label: "Playing Card ↔ Tarot" }
  ];

  // Dynamic category plugin registry — populated by registerQuizCategory()
  const DYNAMIC_CATEGORY_REGISTRY = [];
  const quizQuestionBank = window.QuizQuestionBank || {};

  function registerQuizCategory(id, label, builder) {
    if (typeof id !== "string" || !id || typeof builder !== "function") {
      return;
    }

    const existingIndex = DYNAMIC_CATEGORY_REGISTRY.findIndex((entry) => entry.id === id);
    if (existingIndex >= 0) {
      DYNAMIC_CATEGORY_REGISTRY[existingIndex] = { id, label: String(label || id), builder };
    } else {
      DYNAMIC_CATEGORY_REGISTRY.push({ id, label: String(label || id), builder });
    }

    if (!CATEGORY_META.some((item) => item.id === id)) {
      CATEGORY_META.push({ id, label: String(label || id) });
    }
  }

  let categoryEl;
  let difficultyEl;
  let questionTypeEl;
  let questionEl;
  let optionsEl;
  let feedbackEl;
  let runSerial = 0;
  let resetEl;
  let startEl;
  let endEl;
  let boardNoteEl;
  let scoreCorrectEl;
  let scoreAnsweredEl;
  let scoreAccuracyEl;
  let highScoresEl;

  function getElements() {
    categoryEl = document.getElementById("quiz-category");
    difficultyEl = document.getElementById("quiz-difficulty");
    questionTypeEl = document.getElementById("quiz-question-type");
    questionEl = document.getElementById("quiz-question");
    optionsEl = document.getElementById("quiz-options");
    feedbackEl = document.getElementById("quiz-feedback");
    resetEl = document.getElementById("quiz-reset");
    startEl = document.getElementById("quiz-start");
    endEl = document.getElementById("quiz-end");
    boardNoteEl = document.getElementById("quiz-board-note");
    scoreCorrectEl = document.getElementById("quiz-score-correct");
    scoreAnsweredEl = document.getElementById("quiz-score-answered");
    scoreAccuracyEl = document.getElementById("quiz-score-accuracy");
    highScoresEl = document.getElementById("quiz-high-scores");
  }

  // Personal bests, split by difficulty, from the profile's quiz history.
  async function renderHighScores() {
    if (!highScoresEl || typeof window.TarotDataService?.fetchQuizProgress !== "function") {
      return;
    }
    if (!window.TarotAppConfig?.isProfileAuthorized?.() || window.TarotAppConfig?.hasPersonalFeatures?.() === false) {
      highScoresEl.hidden = true;
      return;
    }
    try {
      const progress = await window.TarotDataService.fetchQuizProgress();
      const byDifficulty = Array.isArray(progress?.stats?.byDifficulty) ? progress.stats.byDifficulty : [];
      highScoresEl.textContent = "";
      if (!byDifficulty.some((entry) => entry.attempts > 0)) {
        highScoresEl.hidden = true;
        return;
      }
      const labels = { easy: "Easy", normal: "Normal", hard: "Hard" };
      byDifficulty.forEach((entry) => {
        const row = document.createElement("div");
        row.className = "quiz-high-score-row";
        const name = document.createElement("span");
        name.className = "quiz-high-score-name";
        name.textContent = labels[entry.difficulty] || entry.difficulty;
        const value = document.createElement("span");
        value.className = "quiz-high-score-value";
        value.textContent = entry.best
          ? `${Math.round(entry.best.accuracy * 100)}% (${entry.best.score}/${entry.best.total}) · ${entry.attempts} run${entry.attempts === 1 ? "" : "s"}`
          : "No runs yet";
        row.append(name, value);
        highScoresEl.appendChild(row);
      });
      highScoresEl.hidden = false;
    } catch (_error) {
      highScoresEl.hidden = true;
    }
  }

  // Internal leaderboard: only players who opted into the public directory.
  async function renderLeaderboard() {
    const block = document.getElementById("quiz-leaderboard");
    const list = document.getElementById("quiz-leaderboard-list");
    if (!block || !list || typeof window.TarotDataService?.fetchQuizLeaderboard !== "function") {
      return;
    }
    if (!window.TarotAppConfig?.isProfileAuthorized?.() || window.TarotAppConfig?.hasPersonalFeatures?.() === false) {
      block.hidden = true;
      return;
    }
    try {
      const result = await window.TarotDataService.fetchQuizLeaderboard(25);
      const entries = Array.isArray(result?.entries) ? result.entries : [];
      list.textContent = "";
      if (!entries.length) {
        block.hidden = true;
        return;
      }
      entries.forEach((entry, index) => {
        const row = document.createElement("div");
        row.className = "quiz-leaderboard-row";
        const rank = document.createElement("span");
        rank.className = "quiz-leaderboard-rank";
        rank.textContent = `${index + 1}.`;
        const name = document.createElement("span");
        name.className = "quiz-leaderboard-name";
        name.textContent = entry.displayName || entry.clientId || "Anonymous";
        const score = document.createElement("span");
        score.className = "quiz-leaderboard-score";
        score.textContent = `${Math.round((entry.accuracy || 0) * 100)}% · ${entry.totalCorrect}/${entry.totalQuestions} · ${entry.attempts} run${entry.attempts === 1 ? "" : "s"}`;
        row.append(rank, name, score);
        list.appendChild(row);
      });
      block.hidden = false;
    } catch (_error) {
      block.hidden = true;
    }
  }

  function isReady() {
    return Boolean(
      categoryEl
      && difficultyEl
      && questionTypeEl
      && questionEl
      && optionsEl
      && feedbackEl
      && resetEl
      && scoreCorrectEl
      && scoreAnsweredEl
      && scoreAccuracyEl
    );
  }

  function clearAutoAdvanceTimer() {
    if (!state.autoAdvanceTimer) {
      return;
    }
    clearTimeout(state.autoAdvanceTimer);
    state.autoAdvanceTimer = null;
  }

  function queueAutoAdvance() {
    clearAutoAdvanceTimer();
    state.autoAdvanceTimer = setTimeout(() => {
      state.autoAdvanceTimer = null;
      showNextQuestion();
    }, state.autoAdvanceDelayMs);
  }

  function toTitleCase(value) {
    const text = String(value || "").trim().toLowerCase();
    if (!text) {
      return "";
    }
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function normalizeOption(value) {
    return String(value || "").trim();
  }

  function normalizeKey(value) {
    return normalizeOption(value).toLowerCase();
  }

  function toUniqueOptionList(values) {
    const seen = new Set();
    const unique = [];

    (values || []).forEach((value) => {
      const formatted = normalizeOption(value);
      if (!formatted) {
        return;
      }

      const key = normalizeKey(formatted);
      if (seen.has(key)) {
        return;
      }

      seen.add(key);
      unique.push(formatted);
    });

    return unique;
  }

  function shuffle(list) {
    const clone = list.slice();
    for (let index = clone.length - 1; index > 0; index -= 1) {
      const nextIndex = Math.floor(Math.random() * (index + 1));
      [clone[index], clone[nextIndex]] = [clone[nextIndex], clone[index]];
    }
    return clone;
  }

  function pickMany(list, count) {
    if (!Array.isArray(list) || !list.length || count <= 0) {
      return [];
    }
    return shuffle(list).slice(0, Math.min(count, list.length));
  }

  function getActiveDifficulty() {
    const value = String(state.selectedDifficulty || "normal").toLowerCase();
    if (value === "easy" || value === "hard") {
      return value;
    }
    return "normal";
  }

  function resolveDifficultyValue(valueByDifficulty, difficulty = getActiveDifficulty()) {
    if (valueByDifficulty == null) {
      return "";
    }

    if (typeof valueByDifficulty !== "object" || Array.isArray(valueByDifficulty)) {
      return valueByDifficulty;
    }

    if (Object.prototype.hasOwnProperty.call(valueByDifficulty, difficulty)) {
      return valueByDifficulty[difficulty];
    }

    if (Object.prototype.hasOwnProperty.call(valueByDifficulty, "normal")) {
      return valueByDifficulty.normal;
    }

    if (Object.prototype.hasOwnProperty.call(valueByDifficulty, "easy")) {
      return valueByDifficulty.easy;
    }

    if (Object.prototype.hasOwnProperty.call(valueByDifficulty, "hard")) {
      return valueByDifficulty.hard;
    }

    return "";
  }

  function buildOptions(correctValue, poolValues) {
    const correct = normalizeOption(correctValue);
    if (!correct) {
      return null;
    }

    const uniquePool = toUniqueOptionList(poolValues || []);
    if (!uniquePool.some((value) => normalizeKey(value) === normalizeKey(correct))) {
      uniquePool.push(correct);
    }

    const distractors = uniquePool.filter((value) => normalizeKey(value) !== normalizeKey(correct));
    if (distractors.length < 3) {
      return null;
    }

    const selectedDistractors = pickMany(distractors, 3);
    const options = shuffle([correct, ...selectedDistractors]);
    const correctIndex = options.findIndex((value) => normalizeKey(value) === normalizeKey(correct));

    if (correctIndex < 0 || options.length < 4) {
      return null;
    }

    return {
      options,
      correctIndex
    };
  }

  async function buildQuestionBank(referenceData, magickDataset) {
    const payload = await dataService.loadQuizTemplates?.();
    return Array.isArray(payload?.templates)
      ? payload.templates
      : (Array.isArray(payload) ? payload : []);
  }

  async function refreshQuestionBank(referenceData, magickDataset) {
    state.questionBank = await buildQuestionBank(referenceData, magickDataset);
    state.templateByKey = new Map(state.questionBank.map((template) => [template.key, template]));

    const hasTemplate = (key) => state.templateByKey.has(key);
    state.runUnseenKeys = state.runUnseenKeys.filter(hasTemplate);
    state.runRetryKeys = state.runRetryKeys.filter(hasTemplate);
    state.runRetrySet = new Set(state.runRetryKeys);

    if (state.currentQuestion && !state.templateByKey.has(state.currentQuestion.key)) {
      state.currentQuestion = null;
      state.answeredCurrent = true;
    }
  }

  function getScopedTemplates() {
    if (!state.questionBank.length) {
      return [];
    }

    const mode = state.selectedCategory || "random";
    if (mode === "random" || mode === "all") {
      return state.questionBank.slice();
    }

    return state.questionBank.filter((template) => template.categoryId === mode);
  }

  function getCategoryOptions() {
    const availableCategoryIds = new Set(state.questionBank.map((template) => template.categoryId));
    const labelByCategoryId = new Map(CATEGORY_META.map((item) => [item.id, item.label]));

    state.questionBank.forEach((template) => {
      const categoryId = String(template?.categoryId || "").trim();
      const category = String(template?.category || "").trim();
      if (categoryId && category && !labelByCategoryId.has(categoryId)) {
        labelByCategoryId.set(categoryId, category);
      }
    });

    const dynamic = [...availableCategoryIds]
      .sort((left, right) => {
        const leftLabel = String(labelByCategoryId.get(left) || left);
        const rightLabel = String(labelByCategoryId.get(right) || right);
        return leftLabel.localeCompare(rightLabel);
      })
      .map((categoryId) => ({
        value: categoryId,
        label: String(labelByCategoryId.get(categoryId) || categoryId)
      }));

    return [...FIXED_CATEGORY_OPTIONS, ...dynamic];
  }

  function renderCategoryOptions() {
    if (!categoryEl) {
      return false;
    }

    const options = getCategoryOptions();
    const preservedValue = state.selectedCategory;
    categoryEl.innerHTML = "";

    options.forEach((optionDef) => {
      const option = document.createElement("option");
      option.value = optionDef.value;
      option.textContent = optionDef.label;
      categoryEl.appendChild(option);
    });

    const validValues = new Set(options.map((optionDef) => optionDef.value));
    const nextSelected = validValues.has(preservedValue) ? preservedValue : "random";
    state.selectedCategory = nextSelected;
    categoryEl.value = nextSelected;
    return nextSelected !== preservedValue;
  }

  function syncDifficultyControl() {
    if (!difficultyEl) {
      return;
    }

    const difficulty = getActiveDifficulty();
    state.selectedDifficulty = difficulty;
    difficultyEl.value = difficulty;
  }

  function getRunLabel() {
    const mode = state.selectedCategory || "random";
    if (mode === "random") {
      return "Random";
    }
    if (mode === "all") {
      return "All";
    }
    return CATEGORY_META.find((item) => item.id === mode)?.label
      || state.questionBank.find((template) => template.categoryId === mode)?.category
      || "Category";
  }

  async function startRun(resetScore = false) {
    clearAutoAdvanceTimer();
    const serial = ++runSerial;

    if (resetScore) {
      state.scoreCorrect = 0;
      state.scoreAnswered = 0;
    }

    const templates = getScopedTemplates();
    const mode = state.selectedCategory || "random";

    if (!templates.length) {
      state.runUnseenKeys = [];
      state.runRetryKeys = [];
      state.runRetrySet = new Set();
      state.currentQuestion = null;
      state.answeredCurrent = true;
      updateScoreboard();
      renderNoQuestionState();
      return;
    }

    let orderedTemplates;
    if (mode === "all") {
      orderedTemplates = templates
        .slice()
        .sort((left, right) => {
          const leftCategory = String(left.category || "");
          const rightCategory = String(right.category || "");
          if (leftCategory === rightCategory) {
            return String(left.key || "").localeCompare(String(right.key || ""));
          }
          return leftCategory.localeCompare(rightCategory);
        });
    } else {
      orderedTemplates = shuffle(templates);
    }

    state.runUnseenKeys = orderedTemplates.map((template) => template.key);
    state.runRetryKeys = [];
    state.runRetrySet = new Set();
    state.runQuestions = [];
    state.currentQuestion = null;
    state.answeredCurrent = true;

    // Prefer one batch request for the round (the server picks distinct
    // questions and answers so the client can still grade). Falls back to the
    // local per-template pull when the API is unavailable.
    if (mode !== "all" && typeof dataService.fetchQuizSession === "function") {
      try {
        const session = await dataService.fetchQuizSession({
          categoryId: mode === "random" ? "" : mode,
          difficulty: getActiveDifficulty(),
          count: Math.min(12, orderedTemplates.length),
          includeAnswer: true
        });
        const usable = (Array.isArray(session?.questions) ? session.questions : [])
          .filter((question) => question && question.prompt && Array.isArray(question.options) && Number.isInteger(question.correctIndex));
        if (usable.length) {
          state.runQuestions = usable;
          state.runUnseenKeys = usable.map((question) => String(question.key || ""));
          state.runRetryKeys = [];
          state.runRetrySet = new Set();
        }
      } catch (_error) {
        // Keep the locally ordered run.
      }
    }

    updateScoreboard();
    await showNextQuestion(serial);
  }

  function popNextQuestionFromRun() {
    while (state.runQuestions.length) {
      const question = state.runQuestions.shift();
      const key = String(question?.key || "");
      const index = state.runUnseenKeys.indexOf(key);
      if (index >= 0) {
        state.runUnseenKeys.splice(index, 1);
      }
      if (question && question.prompt && Array.isArray(question.options)) {
        return question;
      }
    }
    return null;
  }

  function popNextTemplateFromRun() {
    while (state.runUnseenKeys.length) {
      const key = state.runUnseenKeys.shift();
      const template = state.templateByKey.get(key);
      if (template) {
        return template;
      }
    }

    while (state.runRetryKeys.length) {
      const key = state.runRetryKeys.shift();
      state.runRetrySet.delete(key);
      const template = state.templateByKey.get(key);
      if (template) {
        return template;
      }
    }

    return null;
  }

  function renderRunCompleteState() {
    state.loadingQuestion = false;
    state.currentQuestion = null;
    state.answeredCurrent = true;
    questionTypeEl.textContent = getRunLabel();
    questionEl.textContent = "Run complete. All previously missed questions are now correct.";
    optionsEl.innerHTML = "";
    feedbackEl.textContent = "Back on the board.";
    setBoardNote(`Run complete. ${state.scoreCorrect} correct of ${state.scoreAnswered}.`);
    showPhase("board");

    recordRunToProfile();
  }

  const lastProfileAttemptSignature = { value: "" };

  async function recordRunToProfile() {
    if (state.scoreAnswered <= 0) {
      return;
    }
    if (!window.TarotAppConfig?.isProfileAuthorized?.() || window.TarotAppConfig?.hasPersonalFeatures?.() === false) {
      return;
    }

    const signature = [
      String(state.selectedCategory || ""),
      String(state.selectedDifficulty || ""),
      String(state.scoreCorrect),
      String(state.scoreAnswered)
    ].join("|");
    if (lastProfileAttemptSignature.value === signature) {
      return;
    }
    lastProfileAttemptSignature.value = signature;

    if (!window.ProfileUi) {
      try {
        await window.TarotLazySections?.loadScriptGroup?.("profile");
      } catch (_error) {
        return;
      }
    }

    void window.ProfileUi?.recordQuizAttempt?.({
      categoryId: String(state.selectedCategory || ""),
      templateKey: "",
      difficulty: String(state.selectedDifficulty || ""),
      score: state.scoreCorrect,
      total: state.scoreAnswered
    }).then?.(() => {
      void renderHighScores();
      void renderLeaderboard();
    });
  }

  function updateScoreboard() {
    if (!isReady()) {
      return;
    }

    const answered = state.scoreAnswered;
    const correct = state.scoreCorrect;
    const accuracy = answered > 0
      ? `${Math.round((correct / answered) * 100)}%`
      : "0%";

    scoreCorrectEl.textContent = String(correct);
    scoreAnsweredEl.textContent = String(answered);
    scoreAccuracyEl.textContent = accuracy;
  }

  function showPhase(phase) {
    state.phase = phase === "play" ? "play" : "board";
    const section = document.getElementById("quiz-section");
    const play = section?.querySelector(".quiz-play");
    const board = section?.querySelector(".quiz-board");
    section?.classList.toggle("is-quiz-play", state.phase === "play");
    if (play instanceof HTMLElement) play.hidden = state.phase !== "play";
    if (board instanceof HTMLElement) board.hidden = state.phase === "play";
  }

  function setBoardNote(message) {
    if (boardNoteEl instanceof HTMLElement) {
      boardNoteEl.textContent = message || "";
    }
  }

  function appendQuizRichText(parent, text) {
    const source = String(text || "");
    const pattern = /⟦iching:(hexagram|trigram|binary):([^⟧]+)⟧/g;
    let cursor = 0;
    let match = pattern.exec(source);
    if (!match) {
      parent.append(document.createTextNode(source));
      return;
    }
    while (match) {
      if (match.index > cursor) {
        parent.append(document.createTextNode(source.slice(cursor, match.index)));
      }
      const glyph = window.KabbakFonts?.createGlyph?.("iching", match[1], match[2], "quiz-glyph iching-font-glyph");
      if (glyph) {
        parent.append(glyph);
      } else {
        parent.append(document.createTextNode(match[2]));
      }
      cursor = match.index + match[0].length;
      match = pattern.exec(source);
    }
    if (cursor < source.length) {
      parent.append(document.createTextNode(source.slice(cursor)));
    }
  }

  function renderQuestion(question) {
    if (!isReady()) {
      return;
    }

    state.loadingQuestion = false;
    state.currentQuestion = question;
    state.answeredCurrent = false;

    showPhase("play");
    questionTypeEl.textContent = question.category;
    questionEl.textContent = "";
    appendQuizRichText(questionEl, question.prompt);
    feedbackEl.textContent = "Choose the best answer.";

    optionsEl.innerHTML = "";
    question.options.forEach((optionText, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "quiz-option";
      const marker = document.createElement("span");
      marker.textContent = `${String.fromCharCode(65 + index)}. `;
      button.append(marker);
      appendQuizRichText(button, optionText);
      button.dataset.optionIndex = String(index);
      button.addEventListener("click", () => {
        submitAnswer(index);
      });
      optionsEl.appendChild(button);
    });
  }

  function renderNoQuestionState() {
    if (!isReady()) {
      return;
    }

    state.loadingQuestion = false;
    state.currentQuestion = null;
    state.answeredCurrent = true;

    questionTypeEl.textContent = getRunLabel();
    questionEl.textContent = "Not enough variation for this category yet.";
    optionsEl.innerHTML = "";
    feedbackEl.textContent = "Try Random/All or switch to another category.";
  }

  async function createQuestionFromTemplate(template) {
    if (!template) {
      return null;
    }

    return dataService.pullQuizQuestion?.({
      templateKey: template.key,
      difficulty: getActiveDifficulty(),
      includeAnswer: true
    });
  }

  async function showNextQuestion(serial = 0) {
    clearAutoAdvanceTimer();

    if (state.loadingQuestion) {
      return;
    }

    if (!isReady() || !(feedbackEl instanceof HTMLElement)) {
      return;
    }

    const totalPending = state.runUnseenKeys.length + state.runRetryKeys.length;
    if (totalPending <= 0) {
      if (state.questionBank.length) {
        renderRunCompleteState();
      } else {
        renderNoQuestionState();
      }
      return;
    }

    const maxAttempts = totalPending + 1;
    state.loadingQuestion = true;
    feedbackEl.textContent = "Loading question...";

    for (let index = 0; index < maxAttempts; index += 1) {
      const readyQuestion = popNextQuestionFromRun();
      if (readyQuestion) {
        renderQuestion(readyQuestion);
        return;
      }

      const template = popNextTemplateFromRun();
      if (!template) {
        continue;
      }

      let question = null;
      try {
        question = await createQuestionFromTemplate(template);
      } catch (error) {
        feedbackEl.textContent = `Could not reach the API. ${error?.message || "Check your connection."}`;
        state.loadingQuestion = false;
        return;
      }
      if (question) {
        renderQuestion(question);
        return;
      }
    }

    renderNoQuestionState();
  }

  function submitAnswer(optionIndex) {
    if (!state.currentQuestion || state.answeredCurrent) {
      return;
    }

    state.answeredCurrent = true;
    state.scoreAnswered += 1;

    const isCorrect = optionIndex === state.currentQuestion.correctIndex;
    if (isCorrect) {
      state.scoreCorrect += 1;
    }

    const optionButtons = optionsEl.querySelectorAll(".quiz-option");
    optionButtons.forEach((button, index) => {
      button.disabled = true;
      if (index === state.currentQuestion.correctIndex) {
        button.classList.add("is-correct");
      } else if (index === optionIndex) {
        button.classList.add("is-wrong");
      }
    });

    if (isCorrect) {
      feedbackEl.textContent = "Correct. Next question incoming…";
    } else {
      feedbackEl.textContent = `Not quite. Correct answer: ${state.currentQuestion.answer}. Next question incoming…`;
      const failedKey = state.currentQuestion.key;
      if (!state.runRetrySet.has(failedKey)) {
        state.runRetrySet.add(failedKey);
        state.runRetryKeys.push(failedKey);
      }
    }

    updateScoreboard();
    queueAutoAdvance();
  }

  function bindEvents() {
    if (!isReady()) {
      return;
    }

    categoryEl.addEventListener("change", () => {
      state.selectedCategory = String(categoryEl.value || "random");
    });

    difficultyEl.addEventListener("change", () => {
      state.selectedDifficulty = String(difficultyEl.value || "normal").toLowerCase();
      syncDifficultyControl();
    });

    startEl?.addEventListener("click", () => {
      setBoardNote("");
      void startRun(false);
    });

    endEl?.addEventListener("click", () => {
      clearAutoAdvanceTimer();
      state.currentQuestion = null;
      state.answeredCurrent = true;
      state.runUnseenKeys = [];
      state.runRetryKeys = [];
      state.runQuestions = [];
      setBoardNote(state.scoreAnswered
        ? `Quiz ended. ${state.scoreCorrect} correct of ${state.scoreAnswered}.`
        : "");
      showPhase("board");
      recordRunToProfile();
    });

    resetEl.addEventListener("click", () => {
      state.scoreCorrect = 0;
      state.scoreAnswered = 0;
      updateScoreboard();
      setBoardNote("Score reset.");
    });
  }

  async function ensureQuizSection(referenceData, magickDataset) {
    ensureQuizSection._referenceData = referenceData;
    ensureQuizSection._magickDataset = magickDataset;

    if (!state.initialized) {
      getElements();
      if (!isReady()) {
        return;
      }

      bindEvents();
      state.initialized = true;
      updateScoreboard();
      void renderHighScores();
      void renderLeaderboard();
    }

    const isQuizActive = window.TarotSectionStateUi?.getActiveSection?.() === "quiz";
    if (!isQuizActive) {
      return;
    }

    try {
      await window.KabbakFonts?.load?.();
    } catch (_error) {}
    await refreshQuestionBank(referenceData, magickDataset);
    renderCategoryOptions();
    syncDifficultyControl();
    if (state.phase !== "play") {
      showPhase("board");
    }
    updateScoreboard();
  }

  document.addEventListener("fonts:loaded", () => {
    if (window.TarotSectionStateUi?.getActiveSection?.() !== "quiz" || state.phase === "play") {
      return;
    }
    const referenceData = ensureQuizSection._referenceData;
    const magickDataset = ensureQuizSection._magickDataset;
    if (!referenceData && !magickDataset) return;
    void refreshQuestionBank(referenceData, magickDataset).then(() => {
      renderCategoryOptions();
    });
  });

  window.QuizSectionUi = {
    ensureQuizSection,
    registerQuizCategory
  };
})();
