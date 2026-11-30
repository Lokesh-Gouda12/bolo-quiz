// Bolo Quiz SPA controller: Student Voice Quiz + Doubt Desk + Results + Teacher Dashboard.
(() => {
  const root = document.getElementById("app-root");
  const mainNavTabs = document.getElementById("main-nav-tabs");
  const navStudent = document.getElementById("nav-student");
  const navStudy = document.getElementById("nav-study");
  const navRanking = document.getElementById("nav-ranking");
  const navDoubts = document.getElementById("nav-doubts");
  const navTeacher = document.getElementById("nav-teacher");
  const navStudents = document.getElementById("nav-students");
  const navRegister = document.getElementById("nav-register");
  const navDoubtsBadge = document.getElementById("nav-doubts-badge");
  const navTeacherBadge = document.getElementById("nav-teacher-badge");
  const accountPill = document.getElementById("account-pill");
  const accountPillText = document.getElementById("account-pill-text");
  const accountAvatarEl = document.getElementById("account-avatar");
  const signoutBtn = document.getElementById("signout-btn");
  const brandHome = document.getElementById("brand-home");
  const serverPill = document.getElementById("server-pill");
  const serverPillText = document.getElementById("server-pill-text");
  const themeToggle = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");
  const toastEl = document.getElementById("toast");

  function loadStoredUser() {
    try {
      const raw = localStorage.getItem("bolo_current_user");
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  const storedUser = loadStoredUser();

  const state = {
    view: !storedUser
      ? "register"
      : storedUser.role === "teacher"
      ? "teacher"
      : "home", // "home" | "quiz" | "results" | "doubts" | "teacher" | "students" | "register"
    connected: false,
    languages: [],
    currentUser: storedUser,
    registerRole: "student", // "student" | "teacher"
    studentName:
      (storedUser?.role === "student" ? storedUser.full_name : "") ||
      localStorage.getItem("bolo_student_name") ||
      "Aarav",
    teacherName:
      (storedUser?.role === "teacher" ? storedUser.full_name : "") ||
      localStorage.getItem("bolo_teacher_name") ||
      "Meena Ma'am",
    studentsList: [],
    studentSearch: "",
    studentClassFilter: "all",
    selectedStudentDetail: null,
    rankingData: null,
    teacherRankingClass: "all",
    studyDetailsData: null,
    pack: "core",
    topic: "all",
    selectedLang: null,
    questions: [],
    currentIndex: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    results: [],
    answered: false,
    lastCheck: null,
    lastMisconception: null,
    lastSpoken: "",
    lastMode: "voice",
    hintVisible: false,
    voiceOnlyMode: false,
    slowAudio: false,
    isListening: false,
    dictatingKey: null,
    transcriptText: "",
    questionStartAt: 0,
    questionFaqs: [],
    doubts: [],
    homeFaqs: [],
    doubtFilterStatus: "all",
    doubtFilterLang: "all",
    doubtMineOnly: false,
    doubtForm: {
      lang: "hi",
      topic: "Math",
      question_id: "",
      doubt_text: "",
      input_mode: "type",
      questionsCache: [],
    },
    doubtModalOpen: false,
    doubtModalDraft: null,
    teacherFilterLang: "all",
    teacherTab: "overview", // "overview" | "doubts" | "leaderboard"
    teacherDoubtFilter: "open", // "open" | "all" | "answered"
    teacherAutoRefresh: false,
    teacherReplyDrafts: {},
    dashboardData: null,
    modalOpen: false,
    heroDemoIdx: 0,
    serverWaking: false,
    serverWakingRetry: 0,
  };

  const HERO_DEMOS = [
    { lang: "Hindi (hi-IN)", spoken: '"jawab aath hai"', token: "aath", result: "Matched 8 ✓" },
    { lang: "Kannada (kn-IN)", spoken: '"uttara yentu"', token: "yentu", result: "Matched 8 ✓" },
    { lang: "Tamil (ta-IN)", spoken: '"vidai ettu"', token: "ettu", result: "Matched 8 ✓" },
    { lang: "English (en-IN)", spoken: '"it is photosynthesis"', token: "photosynthesis", result: "Matched ✓" },
  ];

  let liveRefreshTimer = null;

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function langMetaById(id) {
    return state.languages.find((l) => l.id === id) || {
      id,
      name: id?.toUpperCase() || "",
      english: id || "English",
      speech_code: "en-IN",
    };
  }

  function formatRelTime(isoStr) {
    if (!isoStr) return "";
    const diffSec = Math.max(0, Math.round((Date.now() - new Date(isoStr).getTime()) / 1000));
    if (diffSec < 60) return "just now";
    const mins = Math.round(diffSec / 60);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.round(mins / 60);
    return `${hrs}h ago`;
  }

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3000);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
    localStorage.setItem("bolo_theme", theme);
  }

  function initTheme() {
    const saved = localStorage.getItem("bolo_theme");
    if (saved) {
      applyTheme(saved);
    } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      applyTheme("dark");
    } else {
      applyTheme("light");
    }
  }

  themeToggle?.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  function stopLiveRefresh() {
    if (liveRefreshTimer) {
      clearInterval(liveRefreshTimer);
      liveRefreshTimer = null;
    }
  }

  function syncLiveRefresh() {
    stopLiveRefresh();
    if (state.view === "teacher" && state.teacherAutoRefresh) {
      liveRefreshTimer = setInterval(() => {
        loadDashboard({ silent: true });
      }, 5000);
    }
  }

  function stopAllVoice() {
    Speech.stopListening();
    state.isListening = false;
    state.dictatingKey = null;
  }

  function setCurrentUser(user) {
    state.currentUser = user || null;
    if (user) {
      localStorage.setItem("bolo_current_user", JSON.stringify(user));
      if (user.role === "student") {
        state.studentName = user.full_name;
        localStorage.setItem("bolo_student_name", user.full_name);
        if (user.preferred_lang) state.doubtForm.lang = user.preferred_lang;
      } else if (user.role === "teacher") {
        state.teacherName = user.full_name;
        localStorage.setItem("bolo_teacher_name", user.full_name);
      }
    } else {
      localStorage.removeItem("bolo_current_user");
    }
    updateNavTabs();
  }

  function isTeacher() {
    return state.currentUser?.role === "teacher";
  }

  function isStudent() {
    return state.currentUser?.role === "student";
  }

  function guardView(requestedView) {
    if (!state.currentUser) return "register";
    if (isStudent()) {
      const allowedForStudent = new Set(["home", "quiz", "results", "doubts", "ranking", "study"]);
      return allowedForStudent.has(requestedView) ? requestedView : "home";
    }
    return requestedView;
  }

  function updateNavTabs() {
    const loggedIn = Boolean(state.currentUser);
    const teacher = isTeacher();
    const student = isStudent();

    if (mainNavTabs) mainNavTabs.hidden = !loggedIn;
    if (navTeacher) navTeacher.hidden = !teacher;
    if (navStudents) navStudents.hidden = !teacher;
    if (navRegister) navRegister.hidden = !teacher;
    if (navStudy) navStudy.hidden = !student;
    if (navRanking) navRanking.hidden = !loggedIn;
    if (navStudent) navStudent.hidden = !loggedIn;
    if (navDoubts) navDoubts.hidden = !loggedIn;

    navStudent.classList.toggle("active", state.view === "home" || state.view === "quiz" || state.view === "results");
    navStudy?.classList.toggle("active", state.view === "study");
    navRanking?.classList.toggle("active", state.view === "ranking");
    navDoubts.classList.toggle("active", state.view === "doubts");
    navTeacher.classList.toggle("active", state.view === "teacher");
    navStudents?.classList.toggle("active", state.view === "students");
    navRegister?.classList.toggle("active", state.view === "register");

    if (accountPill && accountPillText) {
      accountPill.hidden = !loggedIn;
      if (loggedIn) {
        const fullName = state.currentUser.full_name || "";
        const initials = fullName.trim().split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase()).join("");
        if (accountAvatarEl) accountAvatarEl.textContent = initials;
        accountPillText.textContent = teacher
          ? `${state.currentUser.full_name}${state.currentUser.subject ? ` • ${state.currentUser.subject}` : ""}`
          : `${state.currentUser.full_name} (${state.currentUser.usn_roll})`;
      }
    }
    if (signoutBtn) signoutBtn.hidden = !loggedIn;

    const openDoubts = state.dashboardData?.open_doubts_count ?? state.doubts.filter((d) => d.status === "open").length;
    const totalDoubts = state.dashboardData?.total_doubts_count ?? state.doubts.length;

    if (navDoubtsBadge) {
      navDoubtsBadge.hidden = !loggedIn || totalDoubts <= 0;
      navDoubtsBadge.textContent = String(totalDoubts);
    }
    if (navTeacherBadge) {
      navTeacherBadge.hidden = !teacher || openDoubts <= 0;
      navTeacherBadge.textContent = String(openDoubts);
    }
  }

  function setServerStatus(online) {
    state.connected = online;
    state.serverWaking = false;
    state.serverWakingRetry = 0;
    serverPill.classList.remove("checking", "online", "offline");
    serverPill.classList.add(online ? "online" : "offline");
    serverPillText.textContent = online ? "Live API" : "Offline";
  }

  function setServerWaking(retry) {
    state.serverWaking = true;
    state.serverWakingRetry = retry;
    serverPill.classList.remove("checking", "online", "offline");
    serverPill.classList.add("checking");
    serverPillText.textContent = `Waking… (${retry}/3)`;
  }

  async function refreshGlobalBadges() {
    try {
      const classParam = isStudent() ? state.currentUser.student_class : state.teacherRankingClass;
      const [summary, doubts, faqs, ranking] = await Promise.all([
        API.dashboardSummary("all"),
        API.doubts(),
        API.doubts({ faq_only: true }),
        API.ranking(classParam),
      ]);
      state.dashboardData = summary;
      state.doubts = doubts;
      state.homeFaqs = faqs;
      state.rankingData = ranking;
      updateNavTabs();
    } catch (_) {}
  }

  async function bootstrap() {
    initTheme();
    // Show UI immediately — user never stares at a blank white page
    render();

    const MAX_RETRIES = 3;
    let retries = 0;

    async function tryConnect() {
      try {
        const [_, langs] = await Promise.all([
          API.health(),
          API.languages(),
        ]);
        setServerStatus(true);
        state.languages = langs;
        if (state.languages.length && !state.languages.some((l) => l.id === state.doubtForm.lang)) {
          state.doubtForm.lang = state.languages[0].id;
        }
        render();

        const tasks = [
          refreshGlobalBadges(),
          loadDoubtFormQuestions(state.doubtForm.lang),
        ];
        if (isTeacher() && state.view === "teacher") {
          tasks.push(loadDashboard({ silent: true }));
          syncLiveRefresh();
        }
        await Promise.allSettled(tasks);
        // Keep the server warm: ping every 10 min to prevent Render cold-start
        setInterval(() => { if (state.connected) API.health().catch(() => {}); }, 600000);
      } catch (err) {
        const isTimeout = err.message === "Request timed out" || err.name === "AbortError" || String(err.message).includes("timeout");
        if (isTimeout && retries < MAX_RETRIES) {
          retries++;
          setServerWaking(retries);
          render();
          setTimeout(tryConnect, 3000);
          return;
        }
        setServerStatus(false);
      }
      render();
    }

    await tryConnect();
  }

  async function loadDoubtFormQuestions(langId) {
    try {
      state.doubtForm.questionsCache = await API.quiz(langId, { pack: "all", topic: "all" });
    } catch (_) {
      state.doubtForm.questionsCache = [];
    }
  }

  async function loadDoubtsView() {
    try {
      state.doubts = await API.doubts({
        lang: state.doubtFilterLang,
        status: state.doubtFilterStatus === "faq" ? "answered" : state.doubtFilterStatus,
        student_name: state.doubtMineOnly ? state.studentName.trim() : "",
        faq_only: state.doubtFilterStatus === "faq",
      });
      updateNavTabs();
      render();
    } catch (err) {
      showToast("Could not load doubts: " + err.message);
    }
  }

  async function loadQuestionFaqs(langId, questionId) {
    state.questionFaqs = [];
    try {
      const list = await API.doubts({ lang: langId, status: "answered", question_id: questionId });
      state.questionFaqs = list;
      if (state.view === "quiz") render();
    } catch (_) {}
  }

  async function loadDashboard({ silent = false } = {}) {
    try {
      const [summary, doubts] = await Promise.all([
        API.dashboardSummary(state.teacherFilterLang),
        API.doubts({ lang: state.teacherFilterLang }),
      ]);
      state.dashboardData = summary;
      state.doubts = doubts;
      updateNavTabs();
      render();
    } catch (err) {
      if (!silent) showToast("Could not load dashboard data: " + err.message);
    }
  }

  async function loadStudentsView() {
    try {
      state.studentsList = await API.students({
        search: state.studentSearch,
        student_class: state.studentClassFilter,
      });
      render();
    } catch (err) {
      showToast("Could not load students directory: " + err.message);
    }
  }

  async function openStudentDetail(studentId) {
    try {
      state.selectedStudentDetail = await API.studentDetail(studentId);
      render();
    } catch (err) {
      showToast("Could not load student details: " + err.message);
    }
  }

  async function loadRankingView() {
    try {
      const classFilter = isStudent()
        ? state.currentUser.student_class
        : state.teacherRankingClass;
      state.rankingData = await API.ranking(classFilter);
      render();
    } catch (err) {
      showToast("Could not load class ranking: " + err.message);
    }
  }

  async function loadStudyDetailsView() {
    try {
      const name = state.currentUser?.full_name || state.studentName;
      state.studyDetailsData = await API.studyDetails(name);
      render();
    } catch (err) {
      showToast("Could not load study details: " + err.message);
    }
  }

  navStudent.addEventListener("click", () => {
    stopAllVoice();
    stopLiveRefresh();
    state.view = guardView("home");
    render();
  });

  navStudy?.addEventListener("click", async () => {
    if (!isStudent()) return;
    stopAllVoice();
    stopLiveRefresh();
    state.view = "study";
    render();
    await loadStudyDetailsView();
  });

  navRanking?.addEventListener("click", async () => {
    if (!state.currentUser) return;
    stopAllVoice();
    stopLiveRefresh();
    state.view = "ranking";
    render();
    await loadRankingView();
  });

  brandHome.addEventListener("click", () => {
    stopAllVoice();
    stopLiveRefresh();
    state.view = guardView(isTeacher() ? "teacher" : "home");
    render();
  });

  navDoubts.addEventListener("click", async () => {
    stopAllVoice();
    stopLiveRefresh();
    state.view = guardView("doubts");
    render();
    if (state.currentUser) await loadDoubtsView();
  });

  navTeacher.addEventListener("click", async () => {
    if (!isTeacher()) return;
    stopAllVoice();
    state.view = "teacher";
    render();
    await loadDashboard();
    syncLiveRefresh();
  });

  navStudents?.addEventListener("click", async () => {
    if (!isTeacher()) return;
    stopAllVoice();
    stopLiveRefresh();
    state.view = "students";
    render();
    await loadStudentsView();
  });

  navRegister?.addEventListener("click", () => {
    if (!isTeacher()) return;
    stopAllVoice();
    stopLiveRefresh();
    state.view = "register";
    render();
  });

  signoutBtn?.addEventListener("click", () => {
    stopAllVoice();
    stopLiveRefresh();
    setCurrentUser(null);
    state.view = "register";
    showToast("Signed out.");
    render();
  });

  async function startQuiz(langObj, customQuestionSet = null) {
    stopAllVoice();
    stopLiveRefresh();
    state.selectedLang = langObj;
    try {
      let qs = customQuestionSet;
      if (!qs) {
        qs = await API.quiz(langObj.id, { pack: state.pack, topic: state.topic });
        if (!qs.length) {
          showToast("No questions match that topic yet — loading full set.");
          state.topic = "all";
          qs = await API.quiz(langObj.id, { pack: "all", topic: "all" });
        }
      }
      state.questions = qs;
      state.currentIndex = 0;
      state.score = 0;
      state.streak = 0;
      state.bestStreak = 0;
      state.results = [];
      state.answered = false;
      state.lastCheck = null;
      state.lastSpoken = "";
      state.hintVisible = false;
      state.transcriptText = "";
      state.questionStartAt = Date.now();
      state.view = "quiz";
      render();
      if (state.questions[0]) {
        loadQuestionFaqs(langObj.id, state.questions[0].id);
      }
    } catch (err) {
      showToast("Failed to start quiz: " + err.message);
    }
  }

  async function submitAnswer(answerText, inputMode) {
    if (state.answered) return;
    const trimmed = (answerText || "").trim();
    if (!trimmed) {
      showToast("Please speak, type, or tap an answer first.");
      return;
    }
    stopAllVoice();
    const q = state.questions[state.currentIndex];
    const elapsedMs = Math.max(200, Date.now() - state.questionStartAt);

    try {
      const res = await API.check(state.selectedLang.id, q.id, trimmed);
      state.answered = true;
      state.lastCheck = res;
      state.lastSpoken = trimmed;
      state.lastMode = inputMode;
      state.transcriptText = trimmed;

      if (res.correct) {
        state.streak += 1;
        state.bestStreak = Math.max(state.bestStreak, state.streak);
        state.score += 10 + (state.streak > 1 ? (state.streak - 1) * 2 : 0);
        Confetti.burst(42);
        if (state.streak >= 3) showStreakCelebration(state.streak);
      } else {
        state.streak = 0;
      }
      Speech.playChime(res.correct);

      const misconceptionData = !res.correct && res.misconception_code
        ? {
            code: res.misconception_code,
            label: res.misconception_label || "",
            feedback: res.misconception_feedback || "",
            feedback_native: res.misconception_feedback_native || "",
          }
        : null;
      state.lastMisconception = misconceptionData;

      state.results.push({
        question: q,
        spoken: trimmed,
        mode: inputMode,
        correct: res.correct,
        explanation: res.explanation,
        explanation_native: res.explanation_native || res.explanation || "",
        correctAnswer: res.correct_answer,
        elapsedMs,
        misconception: misconceptionData,
      });

      API.logAttempt({
        student_name: state.studentName.trim() || "Guest Student",
        lang: state.selectedLang.id,
        question_id: q.id,
        spoken_text: trimmed,
        input_mode: inputMode,
        correct: res.correct,
        response_time_ms: elapsedMs,
        misconception_code: res.misconception_code || "",
        misconception_label: res.misconception_label || "",
      })
        .then(() => refreshGlobalBadges())
        .catch(() => {});

      render();
    } catch (err) {
      showToast("Error checking answer: " + err.message);
    }
  }

  function nextQuestion() {
    stopAllVoice();
    if (state.currentIndex + 1 < state.questions.length) {
      state.currentIndex += 1;
      state.answered = false;
      state.lastCheck = null;
      state.lastSpoken = "";
      state.hintVisible = false;
      state.transcriptText = "";
      state.questionStartAt = Date.now();
      render();
      const q = state.questions[state.currentIndex];
      if (q) loadQuestionFaqs(state.selectedLang.id, q.id);
    } else {
      state.view = "results";
      const correctCount = state.results.filter((r) => r.correct).length;
      if (correctCount >= Math.ceil(state.results.length / 2)) {
        Confetti.burst(90);
      }
      render();
    }
  }

  function toggleQuizMic() {
    if (state.answered) return;
    if (state.isListening && !state.dictatingKey) {
      stopAllVoice();
      render();
      return;
    }
    if (!Speech.isRecognitionSupported()) {
      showToast("Browser mic unsupported here — try the sample voice chips or text input!");
      return;
    }
    stopAllVoice();
    state.isListening = true;
    state.transcriptText = "Listening...";
    render();

    Speech.startListening({
      langCode: state.selectedLang.speech_code,
      onInterim: (txt) => {
        state.transcriptText = txt;
        const box = document.getElementById("live-transcript");
        if (box) box.textContent = txt;
      },
      onResult: (finalTxt) => {
        state.isListening = false;
        submitAnswer(finalTxt, "voice");
      },
      onError: (msg) => {
        state.isListening = false;
        state.transcriptText = "";
        showToast(msg);
        render();
      },
      onEnd: () => {
        if (state.isListening && !state.dictatingKey) {
          state.isListening = false;
          render();
        }
      },
    });
  }

  // Shared voice dictation helper for Student Doubts & Teacher Replies
  function toggleDictation({ key, langCode, onText }) {
    if (state.dictatingKey === key) {
      stopAllVoice();
      render();
      return;
    }
    if (!Speech.isRecognitionSupported()) {
      showToast("Browser mic unsupported here — please type your message instead.");
      return;
    }
    stopAllVoice();
    state.isListening = true;
    state.dictatingKey = key;
    render();

    Speech.startListening({
      langCode: langCode || "en-IN",
      onResult: (finalTxt) => {
        state.isListening = false;
        state.dictatingKey = null;
        onText(finalTxt);
        render();
      },
      onError: (msg) => {
        state.isListening = false;
        state.dictatingKey = null;
        showToast(msg);
        render();
      },
      onEnd: () => {
        if (state.dictatingKey === key) {
          state.isListening = false;
          state.dictatingKey = null;
          render();
        }
      },
    });
  }

  function openDoubtModalForQuestion(question, spokenAnswer = "") {
    stopAllVoice();
    const langId = state.selectedLang?.id || "en";
    state.doubtModalDraft = {
      lang: langId,
      topic: question.topic || "General",
      question_id: question.id,
      question_text: question.text,
      student_answer: spokenAnswer || "",
      doubt_text: "",
      input_mode: "type",
    };
    state.doubtModalOpen = true;
    render();
  }

  async function speakDoubtOrReply(langId, text) {
    const meta = langMetaById(langId);
    const res = await Speech.speakSmart({
      nativeText: text,
      phoneticText: text,
      langCode: meta.speech_code || "en-IN",
      langId,
      slow: state.slowAudio,
    });
    if (!res.ok) showToast("Speech playback unavailable in this browser.");
  }

  function renderDoubtModal() {
    if (!state.doubtModalOpen || !state.doubtModalDraft) return "";
    const draft = state.doubtModalDraft;
    const langMeta = langMetaById(draft.lang);
    const isMicOn = state.dictatingKey === "modal_doubt";

    return `
      <div class="modal-backdrop" id="doubt-modal">
        <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="doubt-modal-title">
          <div class="modal-head">
            <h2 id="doubt-modal-title">🙋 Ask Your Teacher a Doubt</h2>
            <button id="close-doubt-modal-btn" class="icon-btn" type="button" aria-label="Close">✕</button>
          </div>
          <div class="doubt-context">
            <div><strong>Question (${esc(langMeta.english)} • ${esc(draft.topic)}):</strong> ${esc(draft.question_text)}</div>
            ${draft.student_answer ? `<div style="margin-top:4px;">Your answer: <code>${esc(draft.student_answer)}</code></div>` : ""}
          </div>
          <form id="quiz-doubt-form" class="form-grid">
            <div class="field-group">
              <label for="md-student-name">Your Name</label>
              <input id="md-student-name" class="input" type="text" maxlength="40" value="${esc(state.studentName)}" required>
            </div>
            <div class="field-group">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                <label for="md-doubt-text" style="margin:0;">What part is confusing?</label>
                <button id="md-voice-btn" class="btn btn-ghost btn-sm ${isMicOn ? "btn-active-pill" : ""}" type="button">
                  ${isMicOn ? "⏹️ Listening..." : "🎙️ Speak Doubt"}
                </button>
              </div>
              <textarea id="md-doubt-text" class="textarea" placeholder="e.g., Why is 8 the answer? Can you explain step-by-step?" required>${esc(draft.doubt_text)}</textarea>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:10px;">
              <button id="cancel-doubt-modal-btn" class="btn btn-ghost" type="button">Cancel</button>
              <button class="btn btn-primary" type="submit">Send Doubt to Teacher →</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function wireDoubtModalEvents() {
    if (!state.doubtModalOpen) return;
    document.getElementById("close-doubt-modal-btn")?.addEventListener("click", () => {
      stopAllVoice();
      state.doubtModalOpen = false;
      render();
    });
    document.getElementById("cancel-doubt-modal-btn")?.addEventListener("click", () => {
      stopAllVoice();
      state.doubtModalOpen = false;
      render();
    });
    document.getElementById("md-student-name")?.addEventListener("input", (e) => {
      state.studentName = e.target.value;
      localStorage.setItem("bolo_student_name", state.studentName);
    });
    document.getElementById("md-doubt-text")?.addEventListener("input", (e) => {
      if (state.doubtModalDraft) state.doubtModalDraft.doubt_text = e.target.value;
    });
    document.getElementById("md-voice-btn")?.addEventListener("click", () => {
      const langMeta = langMetaById(state.doubtModalDraft.lang);
      toggleDictation({
        key: "modal_doubt",
        langCode: langMeta.speech_code,
        onText: (txt) => {
          const prev = state.doubtModalDraft.doubt_text.trim();
          state.doubtModalDraft.doubt_text = prev ? `${prev} ${txt}` : txt;
          state.doubtModalDraft.input_mode = "voice";
        },
      });
    });
    document.getElementById("quiz-doubt-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = (document.getElementById("md-doubt-text")?.value || "").trim();
      if (text.length < 3) {
        showToast("Please write or speak at least a few words for your doubt.");
        return;
      }
      try {
        await API.createDoubt({
          student_name: state.studentName.trim() || "Guest Student",
          lang: state.doubtModalDraft.lang,
          topic: state.doubtModalDraft.topic,
          question_id: state.doubtModalDraft.question_id,
          question_text: state.doubtModalDraft.question_text,
          student_answer: state.doubtModalDraft.student_answer,
          doubt_text: text,
          input_mode: state.doubtModalDraft.input_mode || "type",
        });
        state.doubtModalOpen = false;
        showToast("Doubt sent to Teacher! Check Doubt Desk for the reply.");
        await refreshGlobalBadges();
        render();
      } catch (err) {
        showToast("Could not send doubt: " + err.message);
      }
    });
  }


  // ── HELPER: animated counter ───────────────────────────────
  function animateCounter(el, target, suffix = "%", durationMs = 900) {
    if (!el) return;
    const start = 0;
    const startTime = performance.now();
    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      const val = Math.round(start + (target - start) * eased);
      el.textContent = val + suffix;
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // ── HELPER: streak celebration ──────────────────────────────
  let streakCelebTimer = null;
  function showStreakCelebration(streak) {
    const existing = document.getElementById("streak-celeb");
    if (existing) existing.remove();
    clearTimeout(streakCelebTimer);
    const el = document.createElement("div");
    el.id = "streak-celeb";
    el.className = "streak-celebration";
    const msgs = ["On fire!", "Unstoppable!", "Amazing streak!", "Keep going!"];
    el.innerHTML = `<span class="s-emoji">🔥</span><div><div style="font-size:1.1rem;">${streak}x Streak!</div><div style="font-size:0.78rem;opacity:0.9;">${msgs[(streak - 3) % msgs.length]}</div></div>`;
    document.body.appendChild(el);
    streakCelebTimer = setTimeout(() => el.remove(), 2800);
  }

  // ── HELPER: page transition wrapper ───────────────────────
  function withPageTransition(renderFn) {
    root.classList.add("page-enter");
    renderFn();
    root.addEventListener("animationend", () => root.classList.remove("page-enter"), { once: true });
  }

  // -------------------- RENDERERS --------------------

  function render() {
    state.view = guardView(state.view);
    updateNavTabs();
    root.classList.remove("page-enter");
    void root.offsetWidth; // force reflow for animation restart
    root.classList.add("page-enter");
    if (state.view === "home") renderHome();
    else if (state.view === "quiz") renderQuiz();
    else if (state.view === "results") renderResults();
    else if (state.view === "study") renderStudyDetails();
    else if (state.view === "ranking") renderRanking();
    else if (state.view === "doubts") renderDoubts();
    else if (state.view === "teacher") renderTeacher();
    else if (state.view === "students") renderStudents();
    else if (state.view === "register") renderRegister();
  }

  function renderHome() {
    const demo = HERO_DEMOS[state.heroDemoIdx % HERO_DEMOS.length];

    const offlineBanner = state.connected
      ? ""
      : state.serverWaking
      ? `<div class="card" style="border-color: var(--warning, #f59e0b); margin-bottom: 22px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
          <div>
            <strong style="color:var(--warning, #f59e0b);">⏳ Server is Waking Up…</strong>
            <div style="font-size:0.9rem; color:var(--ink-muted);">Render's free server sleeps after 15 min. Usually ready in 30–60 seconds. Retrying automatically…</div>
          </div>
          <button id="retry-conn-btn" class="btn btn-primary btn-sm" type="button">↺ Retry Now</button>
        </div>`
      : `<div class="card" style="border-color: var(--danger); margin-bottom: 22px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
          <div>
            <strong style="color:var(--danger);">Backend server unreachable</strong>
            <div style="font-size:0.9rem; color:var(--ink-muted);">Make sure FastAPI is running on port 8000 (or via Docker on :3000).</div>
          </div>
          <button id="retry-conn-btn" class="btn btn-primary btn-sm" type="button">Retry Connection</button>
        </div>`;

    const langCards = state.languages
      .map(
        (l) => `
      <article class="lang-card">
        <div>
          <div class="lang-card-top">
            <div class="lang-script">${esc(l.name)}</div>
            <span class="lang-code-badge">${esc(l.speech_code)}</span>
          </div>
          <div class="lang-meta">${esc(l.english)} • ${l.question_count || 3} questions</div>
        </div>
        <div class="lang-greeting">${esc(l.greeting || "Speak your answer out loud.")}</div>
        <div class="lang-actions">
          <button class="btn btn-ghost btn-sm speak-greeting-btn" type="button" data-lang-id="${esc(l.id)}" title="Hear greeting">
            🔊 Listen
          </button>
          <button class="btn btn-primary btn-sm start-quiz-btn" type="button" data-lang-id="${esc(l.id)}">
            Start Quiz →
          </button>
        </div>
      </article>`
      )
      .join("");

    const rankingList = state.rankingData?.rankings || [];
    const topStars = rankingList.slice(0, 3);
    const starsHtml = topStars.length
      ? topStars
          .map(
            (s) => `
          <div class="mini-row">
            <div style="display:flex; align-items:center; gap:10px;">
              <span class="rank-chip">#${s.rank}</span>
              <div>
                <strong>${esc(s.student_name)}</strong>
                <div style="font-size:0.78rem; color:var(--ink-muted);">${esc(s.student_class)} • ${s.accuracy_pct}% acc • ${s.voice_pct}% voice</div>
              </div>
            </div>
            <span class="tag">${s.points} pts</span>
          </div>`
          )
          .join("")
      : `<div style="color:var(--ink-muted); font-size:0.9rem;">Play a quiz to climb your class ranking!</div>`;

    const faqPreview = state.homeFaqs.slice(0, 2);
    const faqsHtml = faqPreview.length
      ? faqPreview
          .map(
            (d) => `
          <div class="mini-row" style="align-items:flex-start;">
            <div>
              <div style="font-size:0.86rem; font-weight:700;">“${esc(d.doubt_text)}”</div>
              <div style="font-size:0.78rem; color:var(--success); margin-top:3px;">✓ ${esc(d.teacher_name)}: ${esc(d.reply_text)}</div>
            </div>
            <button class="btn btn-ghost btn-sm listen-home-faq-btn" type="button" data-lang="${esc(d.lang)}" data-text="${esc(d.reply_text)}" title="Listen">🔊</button>
          </div>`
          )
          .join("")
      : `<div style="color:var(--ink-muted); font-size:0.9rem;">Ask a question in the Doubt Desk to see teacher answers here.</div>`;

    // Build live stats strip
    const ds = state.dashboardData || {};
    const statsHtml = `
      <div class="live-stats-strip">
        <div class="live-stat-item">
          <div class="live-stat-num" style="color:var(--brand);">${ds.total_students || 0}</div>
          <div class="live-stat-label">Students</div>
        </div>
        <div class="live-stat-item">
          <div class="live-stat-num" style="color:var(--success);">${ds.total_attempts || 0}</div>
          <div class="live-stat-label">Total Attempts</div>
        </div>
        <div class="live-stat-item">
          <div class="live-stat-num" style="color:var(--accent);">${ds.open_doubts_count || 0}</div>
          <div class="live-stat-label">Open Doubts</div>
        </div>
        <div class="live-stat-item">
          <div class="live-stat-num" style="color:var(--purple);">${ds.overall_accuracy_pct || 0}%</div>
          <div class="live-stat-label">Class Accuracy</div>
        </div>
        <div class="live-stat-item">
          <div class="live-stat-num" style="color:var(--cyan);">${state.languages.length}</div>
          <div class="live-stat-label">Languages</div>
        </div>
      </div>`;

    root.innerHTML = `
      <section class="hero">
        <div>
          <div class="hero-badge">🎙️ Voice-First EdTech for India</div>
          <h1>Speak your answer.<br><span class="highlight">Learn in your language.</span></h1>
          <p class="hero-sub">
            Students answer out loud in Hindi, Kannada, Tamil, or English — even mixing words like
            <em>"jawab aath hai"</em>. Ask doubts to teachers anytime & track mastery live.
          </p>
          <div class="hero-features">
            <span class="feature-chip">🗣️ Code-Mixed Speech</span>
            <span class="feature-chip">🙋 Voice Doubt Desk</span>
            <span class="feature-chip">🐢 Slow/Normal Audio</span>
            <span class="feature-chip">🏆 Live Leaderboard</span>
          </div>
        </div>

        <aside class="speech-demo-card" aria-label="Speech matching preview">
          <div class="speech-demo-header">
            <span>LIVE SPEECH ENGINE PREVIEW</span>
            <button id="cycle-demo-btn" class="btn btn-ghost btn-sm" type="button">Next Example ↻</button>
          </div>
          <div class="speech-demo-bubble">
            <span style="font-size:0.78rem; font-weight:700; color:var(--ink-muted);">${esc(demo.lang)}</span>
            <span class="spoken-quote">${esc(demo.spoken)}</span>
          </div>
          <div class="pipeline-steps">
            <div class="pipeline-step"><strong>1. Normalize</strong>Digits & script</div>
            <div class="pipeline-step"><strong>2. Extract</strong>"${esc(demo.token)}"</div>
            <div class="pipeline-step"><strong style="color:var(--success);">3. Verify</strong>${esc(demo.result)}</div>
          </div>
        </aside>
      </section>

      ${offlineBanner}
      ${statsHtml}

      <section class="setup-bar" aria-label="Quiz settings">
        <div class="field-group">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
            <label for="student-name-input" style="margin:0;">Student Name</label>
            ${
              state.currentUser?.role === "student"
                ? `<span class="tag">${esc(state.currentUser.student_class)} • ${esc(state.currentUser.usn_roll)}</span>`
                : isTeacher()
                ? `<button id="home-goto-register-btn" class="btn btn-ghost btn-sm" type="button" style="padding:2px 8px; font-size:0.74rem;">📝 Register Student</button>`
                : ""
            }
          </div>
          <input id="student-name-input" class="input" type="text" maxlength="40" placeholder="Enter your name" value="${esc(state.studentName)}" ${
            state.currentUser?.role === "student" ? "readonly" : ""
          }>
        </div>
        <div class="field-group">
          <label for="pack-select">Quiz Length</label>
          <select id="pack-select" class="select">
            <option value="core" ${state.pack === "core" ? "selected" : ""}>Quick Warmup (3 Questions)</option>
            <option value="all" ${state.pack === "all" ? "selected" : ""}>Full Challenge (All Questions)</option>
          </select>
        </div>
        <div class="field-group">
          <label for="topic-select">Topic Focus</label>
          <select id="topic-select" class="select">
            <option value="all" ${state.topic === "all" ? "selected" : ""}>All Topics</option>
            <option value="Math" ${state.topic === "Math" ? "selected" : ""}>Math</option>
            <option value="Science" ${state.topic === "Science" ? "selected" : ""}>Science</option>
            <option value="India & GK" ${state.topic === "India & GK" ? "selected" : ""}>India & GK</option>
          </select>
        </div>
      </section>

      <section>
        <div class="section-head">
          <h2>Choose Your Language</h2>
          <span>Tap a card to begin speaking or typing</span>
        </div>
        <div class="lang-grid">
          ${langCards || `<div class="card">Loading languages...</div>`}
        </div>
      </section>

      <section class="home-highlights">
        <div class="card">
          <div class="section-head" style="margin-bottom:0;">
            <h2 style="font-size:1.12rem;">🏆 ${isStudent() ? `${esc(state.currentUser.student_class)} Top Stars` : "Classroom Top Stars"}</h2>
            <button id="home-open-ranking-btn" class="btn btn-ghost btn-sm" type="button">Class Ranking →</button>
          </div>
          <div class="mini-list">${starsHtml}</div>
        </div>
        <div class="card">
          <div class="section-head" style="margin-bottom:0;">
            <h2 style="font-size:1.12rem;">💡 Solved Class Doubts</h2>
            <button id="home-open-doubts-btn" class="btn btn-ghost btn-sm" type="button">Ask a Doubt →</button>
          </div>
          <div class="mini-list">${faqsHtml}</div>
        </div>
      </section>
    `;

    document.getElementById("retry-conn-btn")?.addEventListener("click", bootstrap);
    document.getElementById("cycle-demo-btn")?.addEventListener("click", () => {
      state.heroDemoIdx = (state.heroDemoIdx + 1) % HERO_DEMOS.length;
      renderHome();
    });

    const nameInput = document.getElementById("student-name-input");
    nameInput?.addEventListener("input", (e) => {
      state.studentName = e.target.value;
      localStorage.setItem("bolo_student_name", state.studentName);
    });
    document.getElementById("home-goto-register-btn")?.addEventListener("click", () => {
      state.view = "register";
      render();
    });
    document.getElementById("pack-select")?.addEventListener("change", (e) => {
      state.pack = e.target.value;
    });
    document.getElementById("topic-select")?.addEventListener("change", (e) => {
      state.topic = e.target.value;
    });

    root.querySelectorAll(".speak-greeting-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const lang = state.languages.find((x) => x.id === btn.dataset.langId);
        if (lang) {
          const res = await Speech.speakSmart({
            nativeText: lang.greeting || lang.name,
            phoneticText: lang.greeting_phonetic || lang.greeting || lang.name,
            langCode: lang.speech_code,
            langId: lang.id,
            slow: state.slowAudio,
          });
          if (!res.ok) {
            showToast("Speech playback unavailable in this browser.");
          } else if (!res.isIndian) {
            showToast("Tip: Install an Indian voice (hi-IN/kn-IN/en-IN) in your OS or Chrome for native accent.");
          }
        }
      });
    });

    root.querySelectorAll(".start-quiz-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lang = state.languages.find((x) => x.id === btn.dataset.langId);
        if (lang) startQuiz(lang);
      });
    });

    root.querySelectorAll(".listen-home-faq-btn").forEach((btn) => {
      btn.addEventListener("click", () => speakDoubtOrReply(btn.dataset.lang, btn.dataset.text));
    });

    document.getElementById("home-open-doubts-btn")?.addEventListener("click", async () => {
      state.view = "doubts";
      render();
      await loadDoubtsView();
    });

    document.getElementById("home-open-ranking-btn")?.addEventListener("click", async () => {
      state.view = "ranking";
      render();
      await loadRankingView();
    });
  }

  function renderQuiz() {
    const q = state.questions[state.currentIndex];
    const total = state.questions.length;
    const pct = Math.round(((state.currentIndex + (state.answered ? 1 : 0)) / total) * 100);
    const micSupported = Speech.isRecognitionSupported();
    const isMicActive = state.isListening && !state.dictatingKey;

    const sampleChips = (q.sample_phrases || [])
      .map(
        (phrase) =>
          `<button class="phrase-chip" type="button" data-phrase="${esc(phrase)}" ${
            state.answered ? "disabled" : ""
          }>“${esc(phrase)}”</button>`
      )
      .join("");

    const optionsHtml = state.voiceOnlyMode
      ? ""
      : `<div class="options-section">
          <div style="font-size:0.78rem; font-weight:700; text-transform:uppercase; letter-spacing:0.04em; color:var(--ink-muted);">
            Or Tap an Option
          </div>
          <div class="options-grid">
            ${q.options
              .map((opt) => {
                let cls = "option-btn";
                if (state.answered) {
                  if (state.lastMode === "tap" && state.lastSpoken === opt) {
                    cls += state.lastCheck.correct ? " correct" : " wrong";
                  } else if (state.lastCheck.correct_answer === opt) {
                    cls += " correct";
                  }
                }
                return `<button class="${cls}" type="button" data-opt="${esc(opt)}" ${
                  state.answered ? "disabled" : ""
                }>${esc(opt)}</button>`;
              })
              .join("")}
          </div>
        </div>`;

    let feedbackHtml = "";
    if (state.answered && state.lastCheck) {
      const ok = state.lastCheck.correct;
      const isLast = state.currentIndex + 1 >= total;
      const normWords = state.lastCheck.normalized_words || [];
      const matchedTokens = (state.lastCheck.matched_form || "").toLowerCase().split(/\s+/).filter(Boolean);
      const pipelineTokensHtml = normWords.length
        ? `<div class="pipeline-breakdown">
            <span>Heard tokens:</span>
            ${normWords
              .map((w) => {
                const isHit = ok && matchedTokens.includes(w.toLowerCase());
                return `<span class="word-token ${isHit ? "matched" : ""}">${esc(w)}</span>`;
              })
              .join("")}
          </div>`
        : "";

      feedbackHtml = `
        <div class="feedback-card ${ok ? "correct" : "wrong"}">
          <div class="feedback-head">
            <h3 class="feedback-title">${ok ? "🎉 Shabash! Correct!" : "💡 Almost there!"}</h3>
            <span class="tag">${
              state.lastCheck.matched_form
                ? `Matched: "${esc(state.lastCheck.matched_form)}"`
                : `You answered: "${esc(state.lastSpoken)}"`
            }</span>
          </div>
          ${pipelineTokensHtml}
          ${
            !ok && state.lastMisconception?.code
              ? `<div class="misconception-card">
                  <div class="misconception-head">🧠 What Went Wrong</div>
                  <p class="misconception-label-text">${esc(state.lastMisconception.label)}</p>
                  <p class="misconception-feedback-text">${esc(state.lastMisconception.feedback_native || state.lastMisconception.feedback)}</p>
                  <button id="speak-misconception-btn" class="btn btn-ghost btn-sm" type="button">🔊 Hear Explanation</button>
                </div>`
              : ""
          }
          ${
            !ok && state.lastCheck.correct_answer
              ? `<p style="margin:0 0 6px; font-weight:700;">Correct answer: ${esc(
                  state.lastCheck.correct_answer
                )}</p>`
              : ""
          }
          <p style="margin:0;">${esc(state.lastCheck.explanation_native || state.lastCheck.explanation)}</p>
          <div class="feedback-actions">
            <button id="speak-exp-btn" class="btn btn-ghost btn-sm" type="button">🔊 Read Explanation</button>
            <button id="feedback-ask-doubt-btn" class="btn btn-ghost btn-sm" type="button">🙋 Ask Teacher a Doubt</button>
            <button id="next-q-btn" class="btn btn-primary" type="button">
              ${isLast ? "See Quiz Results →" : "Next Question →"}
            </button>
          </div>
        </div>
      `;
    }

    const questionFaqHtml = state.questionFaqs.length
      ? `<div class="faq-callout">
          <div class="faq-callout-head">
            <span>💡 Teacher Answered Class Doubt on This Question</span>
            <button id="listen-q-faq-btn" class="btn btn-ghost btn-sm" type="button">🔊 Listen</button>
          </div>
          <div style="font-size:0.86rem; font-weight:700; margin-bottom:4px;">Student asked: “${esc(state.questionFaqs[0].doubt_text)}”</div>
          <div style="font-size:0.86rem;"><strong>${esc(state.questionFaqs[0].teacher_name)}:</strong> ${esc(state.questionFaqs[0].reply_text)}</div>
        </div>`
      : "";

    root.innerHTML = `
      <div class="quiz-shell">
        <div class="quiz-topbar">
          <button id="exit-quiz-btn" class="btn btn-ghost btn-sm" type="button">← Languages</button>
          <div class="quiz-stats">
            <span class="stat-pill">${esc(state.selectedLang.name)} (${esc(state.selectedLang.speech_code)})</span>
            <span class="stat-pill">Question ${state.currentIndex + 1} / ${total}</span>
            <span class="stat-pill">⭐ ${state.score} pts</span>
            ${state.streak > 0 ? `<span class="stat-pill streak">🔥 ${state.streak} Streak</span>` : ""}
          </div>
        </div>

        <div class="progress-track" aria-label="Quiz progress">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>

        <div class="timer-bar-wrap" aria-label="Time remaining" title="30 seconds per question">
          <div class="timer-bar${state.answered ? " timer-paused" : ""}" id="q-timer-bar"
            style="animation-duration:30s; animation-play-state:${state.answered ? "paused" : "running"}">
          </div>
        </div>

        <section class="card question-card">
          <div class="question-meta">
            <div class="tag-group">
              <span class="tag">${esc(q.topic || "General")}</span>
              <span class="tag diff">${esc(q.difficulty || "Easy")}</span>
            </div>
            <button id="voice-only-toggle" class="btn btn-ghost btn-sm" type="button">
              ${state.voiceOnlyMode ? "👁️ Show Options" : "🎙️ Voice-Only Mode"}
            </button>
          </div>

          <h2 class="question-text">${esc(q.text)}</h2>

          <div class="question-tools">
            <button id="speak-q-btn" class="btn btn-ghost btn-sm" type="button">🔊 Listen to Question</button>
            <button id="slow-audio-toggle" class="btn btn-ghost btn-sm ${state.slowAudio ? "btn-active-pill" : ""}" type="button" title="Toggle slower audio speed">
              ${state.slowAudio ? "🐢 0.8x Slow ON" : "🐢 0.8x Speed"}
            </button>
            <button id="toggle-hint-btn" class="btn btn-ghost btn-sm" type="button">
              ${state.hintVisible ? "Hide Hint" : "💡 Show Hint"}
            </button>
            <button id="ask-doubt-q-btn" class="btn btn-ghost btn-sm" type="button">
              🙋 Ask Doubt
            </button>
          </div>

          ${state.hintVisible ? `<div class="hint-box">Hint: ${esc(q.hint)}</div>` : ""}

          <div class="voice-studio">
            <div class="mic-wrapper ${isMicActive ? "listening" : ""}">
              <span class="mic-ring"></span>
              <span class="mic-ring ring-2"></span>
              <button id="mic-btn" class="mic-btn" type="button" ${
                state.answered ? "disabled" : ""
              } aria-label="${isMicActive ? "Stop listening" : "Tap and speak answer"}">
                <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                  <line x1="12" x2="12" y1="19" y2="22"/>
                </svg>
              </button>
            </div>

            <div class="eq-bars ${isMicActive ? "active" : ""}" aria-hidden="true">
              <span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span>
            </div>

            <div style="font-weight:700; margin-bottom:10px;">
              ${
                isMicActive
                  ? `Listening in ${esc(state.selectedLang.english)}... Speak now!`
                  : micSupported
                  ? `Tap the mic & speak in ${esc(state.selectedLang.english)} (or mix languages)`
                  : `Voice mic unavailable in this browser — tap a phrase or type below`
              }
            </div>

            <div class="transcript-box">
              <span id="live-transcript" class="${state.transcriptText ? "" : "transcript-placeholder"}">
                ${
                  state.transcriptText
                    ? esc(state.transcriptText)
                    : "Your spoken answer will appear here..."
                }
              </span>
            </div>

            ${
              sampleChips
                ? `<div class="demo-phrases">
                    <div class="demo-phrase-label">Quick Spoken Demo Phrases (Tap to Simulate Voice)</div>
                    ${sampleChips}
                  </div>`
                : ""
            }

            <form id="type-answer-form" class="type-row">
              <input id="type-answer-input" class="input" type="text" placeholder="Or type what you would say..." ${
                state.answered ? "disabled" : ""
              }>
              <button class="btn btn-accent" type="submit" ${state.answered ? "disabled" : ""}>Check</button>
            </form>

            ${!state.answered && !state.voiceOnlyMode ? `<div class="kbd-hints">
              <span><kbd class="kbd">Space</kbd> Toggle mic</span>
              <span><kbd class="kbd">1–4</kbd> Tap option</span>
              <span><kbd class="kbd">Enter</kbd> Submit text</span>
              ${state.answered ? `<span><kbd class="kbd">→</kbd> Next question</span>` : ""}
            </div>` : ""}

            ${optionsHtml}
          </div>

          ${feedbackHtml}
          ${questionFaqHtml}
        </section>
      </div>
      ${renderDoubtModal()}
    `;

    document.getElementById("exit-quiz-btn")?.addEventListener("click", () => {
      stopAllVoice();
      state.view = "home";
      render();
    });

    document.getElementById("speak-q-btn")?.addEventListener("click", async () => {
      const res = await Speech.speakSmart({
        nativeText: q.speak_native || q.text,
        phoneticText: q.speak_phonetic || q.text,
        langCode: state.selectedLang.speech_code,
        langId: state.selectedLang.id,
        slow: state.slowAudio,
      });
      if (!res.ok) {
        showToast("Text-to-speech is not available in this browser.");
      } else if (!res.isIndian) {
        showToast(`Using system voice (${res.voiceName}) — no Indian voice pack detected on this device.`);
      }
    });

    document.getElementById("slow-audio-toggle")?.addEventListener("click", () => {
      state.slowAudio = !state.slowAudio;
      showToast(state.slowAudio ? "Slow audio mode (0.8x) enabled." : "Normal audio speed restored.");
      render();
    });

    document.getElementById("toggle-hint-btn")?.addEventListener("click", () => {
      state.hintVisible = !state.hintVisible;
      render();
    });

    document.getElementById("voice-only-toggle")?.addEventListener("click", () => {
      state.voiceOnlyMode = !state.voiceOnlyMode;
      render();
    });

    document.getElementById("ask-doubt-q-btn")?.addEventListener("click", () => {
      openDoubtModalForQuestion(q, state.lastSpoken);
    });

    document.getElementById("feedback-ask-doubt-btn")?.addEventListener("click", () => {
      openDoubtModalForQuestion(q, state.lastSpoken);
    });

    document.getElementById("listen-q-faq-btn")?.addEventListener("click", () => {
      if (state.questionFaqs[0]) {
        speakDoubtOrReply(state.questionFaqs[0].lang, state.questionFaqs[0].reply_text);
      }
    });

    document.getElementById("mic-btn")?.addEventListener("click", toggleQuizMic);

    root.querySelectorAll(".phrase-chip").forEach((btn) => {
      btn.addEventListener("click", () => submitAnswer(btn.dataset.phrase, "voice"));
    });

    document.getElementById("type-answer-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = document.getElementById("type-answer-input")?.value || "";
      submitAnswer(val, "type");
    });

    root.querySelectorAll(".option-btn").forEach((btn) => {
      btn.addEventListener("click", () => submitAnswer(btn.dataset.opt, "tap"));
    });

    document.getElementById("speak-exp-btn")?.addEventListener("click", async () => {
      await Speech.speakSmart({
        nativeText: state.lastCheck?.explanation_native || state.lastCheck?.explanation || "",
        phoneticText: state.lastCheck?.explanation || "",
        langCode: state.selectedLang.speech_code,
        langId: state.selectedLang.id,
        slow: state.slowAudio,
      });
    });

    document.getElementById("speak-misconception-btn")?.addEventListener("click", async () => {
      if (state.lastMisconception) {
        await Speech.speakSmart({
          nativeText: state.lastMisconception.feedback_native || state.lastMisconception.feedback,
          phoneticText: state.lastMisconception.feedback,
          langCode: state.selectedLang.speech_code,
          langId: state.selectedLang.id,
          slow: state.slowAudio,
        });
      }
    });

    document.getElementById("next-q-btn")?.addEventListener("click", nextQuestion);

    // Keyboard shortcuts: Enter=submit typed, Space=toggle mic, 1-4=tap option
    function quizKeyHandler(e) {
      if (state.view !== "quiz" || state.doubtModalOpen) return;
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "Enter" && !state.answered) {
        const val = document.getElementById("type-answer-input")?.value || "";
        if (val.trim()) submitAnswer(val.trim(), "type");
      } else if (e.key === " " && !state.answered) {
        e.preventDefault();
        toggleQuizMic();
      } else if (!state.answered && ["1","2","3","4"].includes(e.key)) {
        const q = state.questions[state.currentIndex];
        const idx = parseInt(e.key, 10) - 1;
        const opt = q?.options?.[idx];
        if (opt) submitAnswer(opt, "tap");
      } else if (e.key === "ArrowRight" && state.answered) {
        nextQuestion();
      }
    }
    document.addEventListener("keydown", quizKeyHandler);
    // Remove handler when leaving quiz view
    const origNextQ = document.getElementById("next-q-btn");
    if (origNextQ) {
      origNextQ._quizKeyCleanup = () => document.removeEventListener("keydown", quizKeyHandler);
    }
    wireDoubtModalEvents();
  }

  function renderResults() {
    const total = state.results.length;
    const correctCount = state.results.filter((r) => r.correct).length;
    const accPct = total ? Math.round((correctCount / total) * 100) : 0;
    const voiceCount = state.results.filter((r) => r.mode === "voice").length;
    const voicePct = total ? Math.round((voiceCount / total) * 100) : 0;
    const avgMs = total ? state.results.reduce((s, r) => s + r.elapsedMs, 0) / total : 0;
    const avgSec = (avgMs / 1000).toFixed(1);
    const missedQuestions = state.results.filter((r) => !r.correct).map((r) => r.question);

    const earnedBadges = [];
    if (voicePct >= 75 && voiceCount > 0) earnedBadges.push("🎙️ Voice Champion");
    if (accPct === 100 && total > 0) earnedBadges.push("🎯 100% Accuracy");
    if (state.bestStreak >= 2) earnedBadges.push(`🔥 ${state.bestStreak}x Streak`);
    if (avgMs > 0 && avgMs <= 3500) earnedBadges.push("⚡ Quick Thinker");

    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference - (accPct / 100) * circumference;

    const reviewItems = state.results
      .map(
        (r, i) => `
      <div class="review-item">
        <div>
          <div style="font-weight:700; margin-bottom:4px;">${i + 1}. ${esc(r.question.text)}</div>
          <div style="font-size:0.86rem; color:var(--ink-muted);">
            Your answer: <strong>“${esc(r.spoken)}”</strong> (${esc(r.mode)}) • ${(r.elapsedMs / 1000).toFixed(1)}s
          </div>
          <div style="font-size:0.84rem; color:var(--ink-muted); margin-top:4px;">${esc(r.explanation_native || r.explanation)}</div>
        </div>
        <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;">
          <span class="review-badge ${r.correct ? "ok" : "no"}">${r.correct ? "✓ Correct" : "✕ Review"}</span>
          <button class="btn btn-ghost btn-sm review-ask-doubt-btn" type="button" data-idx="${i}">🙋 Ask Doubt</button>
        </div>
      </div>`
      )
      .join("");

    root.innerHTML = `
      <section class="card results-card">
        <div class="score-ring-wrap">
          <svg width="148" height="148" viewBox="0 0 148 148">
            <circle cx="74" cy="74" r="${radius}" fill="none" stroke="var(--line)" stroke-width="12"/>
            <circle cx="74" cy="74" r="${radius}" fill="none" stroke="url(#scoreGrad)" stroke-width="12"
              stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="${dashOffset}"
              transform="rotate(-90 74 74)"/>
            <defs>
              <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="var(--brand)"/>
                <stop offset="100%" stop-color="var(--accent)"/>
              </linearGradient>
            </defs>
          </svg>
          <div class="score-ring-text">
            <strong>${accPct}%</strong>
            <span>${correctCount}/${total} Correct</span>
          </div>
        </div>

        <h1 style="font-family:var(--font-display); margin:0 0 6px;">
          ${accPct >= 80 ? "Outstanding work" : accPct >= 50 ? "Great effort" : "Keep practicing"}, ${esc(
            state.studentName || "Champion"
          )}!
        </h1>
        <p style="color:var(--ink-muted); margin:0;">
          Completed ${esc(state.selectedLang.name)} (${esc(state.selectedLang.english)}) quiz • ${state.score} points earned
        </p>

        ${
          earnedBadges.length
            ? `<div class="badges-row">${earnedBadges
                .map((b) => `<span class="achievement-badge">${esc(b)}</span>`)
                .join("")}</div>`
            : ""
        }

        <div class="results-stats">
          <div class="result-stat">
            <strong>🔥 ${state.bestStreak}</strong>
            <span>Best Streak</span>
          </div>
          <div class="result-stat">
            <strong>🎤 ${voicePct}%</strong>
            <span>Voice Answers</span>
          </div>
          <div class="result-stat">
            <strong>⚡ ${avgSec}s</strong>
            <span>Avg Response</span>
          </div>
        </div>

        <div class="review-list">${reviewItems}</div>

        <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
          ${
            missedQuestions.length
              ? `<button id="retry-missed-btn" class="btn btn-accent" type="button">🎯 Practice Missed (${missedQuestions.length})</button>`
              : ""
          }
          <button id="play-again-btn" class="btn btn-primary" type="button">Play Again ↻</button>
          <button id="switch-lang-btn" class="btn btn-ghost" type="button">Change Language</button>
          <button id="goto-doubts-btn" class="btn btn-ghost" type="button">🙋 Open Doubt Desk</button>
          ${isTeacher() ? `<button id="goto-teacher-btn" class="btn btn-ghost" type="button">Teacher Dashboard →</button>` : ""}
        </div>
      </section>
      ${renderDoubtModal()}
    `;

    // Animate score counter
    const scoreEl = document.querySelector(".score-ring-text strong");
    if (scoreEl) animateCounter(scoreEl, accPct, "%", 1000);

    document.getElementById("retry-missed-btn")?.addEventListener("click", () => {
      startQuiz(state.selectedLang, missedQuestions);
    });
    document.getElementById("play-again-btn")?.addEventListener("click", () => startQuiz(state.selectedLang));
    document.getElementById("switch-lang-btn")?.addEventListener("click", () => {
      state.view = "home";
      render();
    });
    document.getElementById("goto-doubts-btn")?.addEventListener("click", async () => {
      state.view = "doubts";
      render();
      await loadDoubtsView();
    });
    document.getElementById("goto-teacher-btn")?.addEventListener("click", async () => {
      state.view = "teacher";
      render();
      await loadDashboard();
      syncLiveRefresh();
    });

    root.querySelectorAll(".review-ask-doubt-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.idx);
        const r = state.results[idx];
        if (r) openDoubtModalForQuestion(r.question, r.spoken);
      });
    });
    wireDoubtModalEvents();
  }

  const DOUBT_I18N = {
    en: {
      title: "Student Doubt Desk",
      subtitle: "Speak or type any question you didn't understand — teachers answer directly & pin helpful Class FAQs",
      backBtn: "← Back to Quiz",
      askTitle: "🙋 Ask a New Doubt",
      yourName: "Your Name",
      language: "Language",
      topic: "Topic",
      relatedQuestion: "Related Quiz Question (Optional)",
      generalDoubtOpt: "General Doubt (Not tied to a quiz question)",
      askLabel: "Ask Your Doubt in English or Mix Languages",
      listening: "⏹️ Listening...",
      speakBtn: "🎙️ Speak in English",
      placeholder: "e.g., Ma'am, why does photosynthesis need sunlight?",
      submitBtn: "Submit Doubt to Teacher →",
      tabAll: "All Doubts",
      tabAnswered: "✓ Answered",
      tabOpen: "⏳ Waiting",
      tabFaq: "⭐ Class FAQs",
      mineOnly: "My Doubts Only",
      allLangs: "All Languages",
      empty: "No doubts match your current filter yet. Ask one above!",
      statusAnswered: "✓ Answered",
      statusWaiting: "⏳ Waiting for Teacher",
      linkedQ: "Linked Question:",
      studentSaid: "Student said:",
      replied: "replied",
      listenExp: "🔊 Listen to Explanation",
      hearDoubt: "🔊 Hear Doubt",
      sameDoubt: "👍 Same Doubt",
      classFaq: "⭐ Class FAQ",
      voiceMode: "🎤 Voice",
      typedMode: "⌨️ Typed",
    },
    hi: {
      title: "छात्र संदेह डेस्क (Doubt Desk)",
      subtitle: "जो भी प्रश्न समझ न आया हो उसे बोलकर या लिखकर पूछें — शिक्षक सीधे उत्तर देंगे",
      backBtn: "← क्विज़ पर वापस जाएँ",
      askTitle: "🙋 नया संदेह पूछें",
      yourName: "आपका नाम",
      language: "भाषा",
      topic: "विषय",
      relatedQuestion: "संबंधित क्विज़ प्रश्न (वैकल्पिक)",
      generalDoubtOpt: "सामान्य संदेह (किसी प्रश्न से जुड़ा नहीं)",
      askLabel: "अपना संदेह हिन्दी में बोलें या लिखें",
      listening: "⏹️ सुन रहे हैं...",
      speakBtn: "🎙️ हिन्दी में बोलें",
      placeholder: "जैसे: मैम, पौधे धूप से खाना कैसे बनाते हैं?",
      submitBtn: "शिक्षक को संदेह भेजें →",
      tabAll: "सभी संदेह",
      tabAnswered: "✓ उत्तरित",
      tabOpen: "⏳ प्रतीक्षा में",
      tabFaq: "⭐ कक्षा FAQ",
      mineOnly: "केवल मेरे संदेह",
      allLangs: "सभी भाषाएँ",
      empty: "अभी कोई संदेह नहीं मिला। ऊपर एक नया संदेह पूछें!",
      statusAnswered: "✓ उत्तरित",
      statusWaiting: "⏳ शिक्षक के उत्तर की प्रतीक्षा",
      linkedQ: "संबंधित प्रश्न:",
      studentSaid: "छात्र ने कहा:",
      replied: "ने उत्तर दिया",
      listenExp: "🔊 व्याख्या सुनें",
      hearDoubt: "🔊 संदेह सुनें",
      sameDoubt: "👍 मेरा भी यही संदेह",
      classFaq: "⭐ कक्षा FAQ",
      voiceMode: "🎤 आवाज़",
      typedMode: "⌨️ टाइप किया",
    },
    kn: {
      title: "ವಿದ್ಯಾರ್ಥಿ ಸಂದೇಹ ಡೆಸ್ಕ್ (Doubt Desk)",
      subtitle: "ನಿಮಗೆ ಅರ್ಥವಾಗದ ಯಾವುದೇ ಪ್ರಶ್ನೆಯನ್ನು ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ ಕೇಳಿ — ಶಿಕ್ಷಕರು ನೇರವಾಗಿ ಉತ್ತರಿಸುತ್ತಾರೆ",
      backBtn: "← ಕ್ವಿಜ್‌ಗೆ ಹಿಂತಿರುಗಿ",
      askTitle: "🙋 ಹೊಸ ಸಂದೇಹ ಕೇಳಿ",
      yourName: "ನಿಮ್ಮ ಹೆಸರು",
      language: "ಭಾಷೆ",
      topic: "ವಿಷಯ",
      relatedQuestion: "ಸಂಬಂಧಿತ ಕ್ವಿಜ್ ಪ್ರಶ್ನೆ (ಐಚ್ಛಿಕ)",
      generalDoubtOpt: "ಸಾಮಾನ್ಯ ಸಂದೇಹ (ಪ್ರಶ್ನೆಗೆ ಸಂಬಂಧಿಸಿಲ್ಲ)",
      askLabel: "ನಿಮ್ಮ ಸಂದೇಹವನ್ನು ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ ಅಥವಾ ಬರೆಯಿರಿ",
      listening: "⏹️ ಕೇಳುತ್ತಿದ್ದೇವೆ...",
      speakBtn: "🎙️ ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ",
      placeholder: "ಉದಾ: ಸರ್, ಗಿಡಗಳಿಗೆ ಆಹಾರ ತಯಾರು ಮಾಡಲು ಬೆಳಕು ಯಾಕೆ ಬೇಕು?",
      submitBtn: "ಶಿಕ್ಷಕರಿಗೆ ಸಂದೇಹ ಕಳುಹಿಸಿ →",
      tabAll: "ಎಲ್ಲಾ ಸಂದೇಹಗಳು",
      tabAnswered: "✓ ಉತ್ತರಿಸಲಾಗಿದೆ",
      tabOpen: "⏳ ಕಾಯುತ್ತಿದೆ",
      tabFaq: "⭐ ತರಗತಿ FAQ",
      mineOnly: "ನನ್ನ ಸಂದೇಹಗಳು ಮಾತ್ರ",
      allLangs: "ಎಲ್ಲಾ ಭಾಷೆಗಳು",
      empty: "ಈ ಫಿಲ್ಟರ್‌ಗೆ ಯಾವುದೇ ಸಂದೇಹಗಳಿಲ್ಲ. ಮೇಲೆ ಹೊಸ ಸಂದೇಹ ಕೇಳಿ!",
      statusAnswered: "✓ ಉತ್ತರಿಸಲಾಗಿದೆ",
      statusWaiting: "⏳ ಶಿಕ್ಷಕರ ಉತ್ತರಕ್ಕಾಗಿ ಕಾಯುತ್ತಿದೆ",
      linkedQ: "ಸಂಬಂಧಿತ ಪ್ರಶ್ನೆ:",
      studentSaid: "ವಿದ್ಯಾರ್ಥಿ ಹೇಳಿದ್ದು:",
      replied: "ಉತ್ತರಿಸಿದ್ದಾರೆ",
      listenExp: "🔊 ವಿವರಣೆ ಕೇಳಿ",
      hearDoubt: "🔊 ಸಂದೇಹ ಕೇಳಿ",
      sameDoubt: "👍 ನನಗೂ ಇದೇ ಸಂದೇಹ",
      classFaq: "⭐ ತರಗತಿ FAQ",
      voiceMode: "🎤 ಧ್ವನಿ",
      typedMode: "⌨️ ಟೈಪ್",
    },
    ta: {
      title: "மாணவர் சந்தேக மேசை (Doubt Desk)",
      subtitle: "புரியாத கேள்விகளைப் பேசியோ தட்டச்சு செய்தோ கேளுங்கள் — ஆசிரியர்கள் நேரடியாக பதிலளிப்பார்கள்",
      backBtn: "← வினாடி-வினாவிற்குத் திரும்பு",
      askTitle: "🙋 புதிய சந்தேகம் கேளுங்கள்",
      yourName: "உங்கள் பெயர்",
      language: "மொழி",
      topic: "தலைப்பு",
      relatedQuestion: "தொடர்புடைய கேள்வி (விருப்பம்)",
      generalDoubtOpt: "பொதுவான சந்தேகம் (கேள்வியுடன் இணைக்கப்படவில்லை)",
      askLabel: "உங்கள் சந்தேகத்தைத் தமிழில் பேசுங்கள் அல்லது எழுதுங்கள்",
      listening: "⏹️ கேட்கிறது...",
      speakBtn: "🎙️ தமிழில் பேசுங்கள்",
      placeholder: "எ.கா: மேம், 1/2 + 1/2 எப்படி 1 ஆகும்?",
      submitBtn: "ஆசிரியருக்கு சந்தேகம் அனுப்பு →",
      tabAll: "அனைத்து சந்தேகங்கள்",
      tabAnswered: "✓ பதிலளிக்கப்பட்டது",
      tabOpen: "⏳ காத்திருக்கிறது",
      tabFaq: "⭐ வகுப்பு FAQ",
      mineOnly: "என் சந்தேகங்கள் மட்டும்",
      allLangs: "அனைத்து மொழிகள்",
      empty: "இந்த வடிகட்டிக்கு சந்தேகங்கள் இல்லை. மேலே புதிய சந்தேகம் கேளுங்கள்!",
      statusAnswered: "✓ பதிலளிக்கப்பட்டது",
      statusWaiting: "⏳ ஆசிரியர் பதிலுக்காக காத்திருக்கிறது",
      linkedQ: "தொடர்புடைய கேள்வி:",
      studentSaid: "மாணவர் கூறியது:",
      replied: "பதிலளித்தார்",
      listenExp: "🔊 விளக்கத்தைக் கேளுங்கள்",
      hearDoubt: "🔊 சந்தேகத்தைக் கேளுங்கள்",
      sameDoubt: "👍 எனக்கும் இதே சந்தேகம்",
      classFaq: "⭐ வகுப்பு FAQ",
      voiceMode: "🎤 குரல்",
      typedMode: "⌨️ தட்டச்சு",
    },
  };

  function renderDoubts() {
    const df = state.doubtForm;
    const langMeta = langMetaById(df.lang);
    const t = DOUBT_I18N[df.lang] || DOUBT_I18N.en;
    const isMicOn = state.dictatingKey === "desk_doubt";

    const questionOptions = [
      `<option value="">${esc(t.generalDoubtOpt)}</option>`,
      ...(df.questionsCache || []).map(
        (q) =>
          `<option value="${esc(q.id)}" ${df.question_id === q.id ? "selected" : ""}>[${esc(q.topic)}] ${esc(
            q.speak_native || q.text
          )}</option>`
      ),
    ].join("");

    const doubtCards = state.doubts.length
      ? state.doubts
          .map(
            (d) => `
          <article class="doubt-card ${d.status === "answered" ? "is-answered" : "is-open"}">
            <div class="doubt-head">
              <div class="doubt-meta">
                <strong>${esc(d.student_name)}</strong>
                <span class="tag">${esc(d.lang_english)} • ${esc(d.topic)}</span>
                <span class="mode-pill">${d.input_mode === "voice" ? t.voiceMode : t.typedMode}</span>
                <span>${formatRelTime(d.created_at)}</span>
                ${d.pinned_faq ? `<span class="tag" style="background:var(--accent-soft); color:var(--accent);">${esc(t.classFaq)}</span>` : ""}
              </div>
              <span class="doubt-status ${d.status}">
                ${d.status === "answered" ? t.statusAnswered : t.statusWaiting}
              </span>
            </div>

            ${
              d.question_text
                ? `<div class="doubt-context">
                    <strong>${esc(t.linkedQ)}</strong> ${esc(d.question_text)}
                    ${d.student_answer ? ` • <span>${esc(t.studentSaid)} <code>${esc(d.student_answer)}</code></span>` : ""}
                  </div>`
                : ""
            }

            <p class="doubt-question">“${esc(d.doubt_text)}”</p>

            ${
              d.status === "answered" && d.reply_text
                ? `<div class="teacher-reply-box">
                    <div class="teacher-reply-head">
                      <span>👩‍🏫 ${esc(d.teacher_name || "Teacher")} ${esc(t.replied)} ${d.replied_at ? `• ${formatRelTime(d.replied_at)}` : ""}</span>
                      <button class="btn btn-ghost btn-sm listen-doubt-reply-btn" type="button" data-lang="${esc(d.lang)}" data-text="${esc(d.reply_text)}">
                        ${esc(t.listenExp)}
                      </button>
                    </div>
                    <div>${esc(d.reply_text)}</div>
                  </div>`
                : ""
            }

            <div class="doubt-actions-row">
              <button class="btn btn-ghost btn-sm listen-doubt-q-btn" type="button" data-lang="${esc(d.lang)}" data-text="${esc(d.doubt_text)}">
                ${esc(t.hearDoubt)}
              </button>
              <button class="btn btn-ghost btn-sm upvote-doubt-btn" type="button" data-id="${esc(d.id)}">
                ${esc(t.sameDoubt)} (${d.upvotes || 0})
              </button>
            </div>
          </article>`
          )
          .join("")
      : `<div class="card" style="text-align:center; color:var(--ink-muted);">${esc(t.empty)}</div>`;

    root.innerHTML = `
      <div class="doubt-shell">
        <div class="dash-header" style="margin-bottom:0;">
          <div>
            <h1>${esc(t.title)}</h1>
            <div style="color:var(--ink-muted); font-size:0.95rem;">
              ${esc(t.subtitle)}
            </div>
          </div>
          <button id="doubt-back-quiz-btn" class="btn btn-ghost btn-sm" type="button">${esc(t.backBtn)}</button>
        </div>

        <section class="card">
          <h2 style="margin:0 0 14px; font-family:var(--font-display); font-size:1.18rem;">${esc(t.askTitle)}</h2>
          <form id="desk-doubt-form">
            <div class="doubt-composer-grid">
              <div class="field-group">
                <label for="df-student-name">${esc(t.yourName)}</label>
                <input id="df-student-name" class="input" type="text" maxlength="40" value="${esc(state.studentName)}" required>
              </div>
              <div class="field-group">
                <label for="df-lang">${esc(t.language)}</label>
                <select id="df-lang" class="select">
                  ${state.languages
                    .map((l) => `<option value="${esc(l.id)}" ${df.lang === l.id ? "selected" : ""}>${esc(l.english)} (${esc(l.name)})</option>`)
                    .join("")}
                </select>
              </div>
              <div class="field-group">
                <label for="df-topic">${esc(t.topic)}</label>
                <select id="df-topic" class="select">
                  ${["Math", "Science", "India & GK", "General"]
                    .map((topicItem) => `<option value="${esc(topicItem)}" ${df.topic === topicItem ? "selected" : ""}>${esc(topicItem)}</option>`)
                    .join("")}
                </select>
              </div>
            </div>

            <div class="field-group" style="margin-bottom:12px;">
              <label for="df-question">${esc(t.relatedQuestion)}</label>
              <select id="df-question" class="select">${questionOptions}</select>
            </div>

            <div class="field-group" style="margin-bottom:14px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px; flex-wrap:wrap;">
                <label for="df-text" style="margin:0;">${esc(t.askLabel)}</label>
                <button id="df-voice-btn" class="btn btn-ghost btn-sm ${isMicOn ? "btn-active-pill" : ""}" type="button">
                  ${isMicOn ? esc(t.listening) : esc(t.speakBtn)}
                </button>
              </div>
              <textarea id="df-text" class="textarea" placeholder="${esc(t.placeholder)}" required>${esc(df.doubt_text)}</textarea>
            </div>

            <div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap;">
              <button class="btn btn-primary" type="submit">${esc(t.submitBtn)}</button>
            </div>
          </form>
        </section>

        <section class="filter-bar">
          <div class="subtabs" style="margin-bottom:0;">
            ${[
              ["all", t.tabAll],
              ["answered", t.tabAnswered],
              ["open", t.tabOpen],
              ["faq", t.tabFaq],
            ]
              .map(
                ([val, label]) =>
                  `<button class="subtab doubt-status-tab ${state.doubtFilterStatus === val ? "active" : ""}" type="button" data-status="${val}">${esc(label)}</button>`
              )
              .join("")}
          </div>

          <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
            <label class="checkbox-inline">
              <input id="df-mine-only" type="checkbox" ${state.doubtMineOnly ? "checked" : ""}>
              ${esc(t.mineOnly)}
            </label>
            <select id="df-filter-lang" class="select" style="width:auto; min-width:150px;">
              <option value="all" ${state.doubtFilterLang === "all" ? "selected" : ""}>${esc(t.allLangs)}</option>
              ${state.languages
                .map((l) => `<option value="${esc(l.id)}" ${state.doubtFilterLang === l.id ? "selected" : ""}>${esc(l.english)} (${esc(l.name)})</option>`)
                .join("")}
            </select>
          </div>
        </section>

        <section class="doubt-list">${doubtCards}</section>
      </div>
    `;

    document.getElementById("doubt-back-quiz-btn")?.addEventListener("click", () => {
      stopAllVoice();
      state.view = "home";
      render();
    });
    document.getElementById("df-student-name")?.addEventListener("input", (e) => {
      state.studentName = e.target.value;
      localStorage.setItem("bolo_student_name", state.studentName);
    });
    document.getElementById("df-lang")?.addEventListener("change", async (e) => {
      state.doubtForm.lang = e.target.value;
      state.doubtForm.question_id = "";
      await loadDoubtFormQuestions(state.doubtForm.lang);
      render();
    });
    document.getElementById("df-topic")?.addEventListener("change", (e) => {
      state.doubtForm.topic = e.target.value;
    });
    document.getElementById("df-question")?.addEventListener("change", (e) => {
      state.doubtForm.question_id = e.target.value;
      const chosen = state.doubtForm.questionsCache.find((q) => q.id === e.target.value);
      if (chosen?.topic) {
        state.doubtForm.topic = chosen.topic;
        const topicEl = document.getElementById("df-topic");
        if (topicEl) topicEl.value = chosen.topic;
      }
    });
    document.getElementById("df-text")?.addEventListener("input", (e) => {
      state.doubtForm.doubt_text = e.target.value;
    });
    document.getElementById("df-voice-btn")?.addEventListener("click", () => {
      toggleDictation({
        key: "desk_doubt",
        langCode: langMeta.speech_code,
        onText: (txt) => {
          const prev = state.doubtForm.doubt_text.trim();
          state.doubtForm.doubt_text = prev ? `${prev} ${txt}` : txt;
          state.doubtForm.input_mode = "voice";
        },
      });
    });

    document.getElementById("desk-doubt-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = (document.getElementById("df-text")?.value || "").trim();
      if (text.length < 3) {
        showToast("Please describe your doubt in a few words.");
        return;
      }
      const chosen = state.doubtForm.questionsCache.find((q) => q.id === state.doubtForm.question_id);
      try {
        await API.createDoubt({
          student_name: state.studentName.trim() || "Guest Student",
          lang: state.doubtForm.lang,
          topic: chosen?.topic || state.doubtForm.topic,
          question_id: chosen?.id || null,
          question_text: chosen?.text || "",
          doubt_text: text,
          input_mode: state.doubtForm.input_mode || "type",
        });
        state.doubtForm.doubt_text = "";
        state.doubtForm.input_mode = "type";
        showToast("Doubt posted! Teachers can now reply on the Dashboard.");
        await loadDoubtsView();
        await refreshGlobalBadges();
        render();
      } catch (err) {
        showToast("Could not post doubt: " + err.message);
      }
    });

    root.querySelectorAll(".doubt-status-tab").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.doubtFilterStatus = btn.dataset.status;
        await loadDoubtsView();
      });
    });
    document.getElementById("df-filter-lang")?.addEventListener("change", async (e) => {
      state.doubtFilterLang = e.target.value;
      await loadDoubtsView();
    });
    document.getElementById("df-mine-only")?.addEventListener("change", async (e) => {
      state.doubtMineOnly = e.target.checked;
      await loadDoubtsView();
    });

    root.querySelectorAll(".listen-doubt-reply-btn, .listen-doubt-q-btn").forEach((btn) => {
      btn.addEventListener("click", () => speakDoubtOrReply(btn.dataset.lang, btn.dataset.text));
    });

    root.querySelectorAll(".upvote-doubt-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await API.upvoteDoubt(btn.dataset.id);
          await loadDoubtsView();
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  }

  function renderTeacher() {
    const d = state.dashboardData;
    const langOptions = [
      `<option value="all" ${state.teacherFilterLang === "all" ? "selected" : ""}>All Languages</option>`,
      ...state.languages.map(
        (l) =>
          `<option value="${esc(l.id)}" ${state.teacherFilterLang === l.id ? "selected" : ""}>${esc(
            l.english
          )} (${esc(l.name)})</option>`
      ),
    ].join("");

    if (!d) {
      const isWaking = state.serverWaking;
      const retryNum = state.serverWakingRetry || 1;
      root.innerHTML = `
        <div class="card" style="text-align:center; padding:48px 24px; max-width:520px; margin:40px auto;">
          <div style="font-size:2.8rem; margin-bottom:16px;">${isWaking ? "⏳" : "📡"}</div>
          <h2 style="font-family:var(--font-display); margin:0 0 10px; font-size:1.4rem;">
            ${isWaking ? "Server is Waking Up…" : "Loading Class Analytics…"}
          </h2>
          ${isWaking
            ? `<p style="color:var(--ink-muted); margin:0 0 20px; line-height:1.6;">
                Render's free server sleeps after 15 min of inactivity.<br>
                It will be ready in <strong>~30–60 seconds</strong>. Please wait…
               </p>
               <div class="spinner-ring" style="margin:0 auto 20px;"></div>
               <p style="font-size:0.82rem; color:var(--ink-muted); margin:0 0 16px;">
                 Auto-retry attempt <strong>${retryNum}</strong> of 3…
               </p>
               <button id="manual-retry-btn" class="btn btn-primary" style="margin-top:4px;" type="button">↺ Retry Now</button>`
            : `<div class="spinner-ring" style="margin:0 auto;"></div>`}
        </div>`;
      document.getElementById("manual-retry-btn")?.addEventListener("click", () => bootstrap());
      return;
    }

    const alertsHtml = (d.attention_alerts || []).length
      ? `<section class="alerts-strip" aria-label="Attention alerts">
          ${d.attention_alerts
            .map(
              (a) => `
            <div class="alert-item">
              <span aria-hidden="true">${a.kind === "tricky_question" ? "⚠️" : "🩺"}</span>
              <div>
                <strong>${esc(a.title)}</strong>
                <span>${esc(a.detail)}</span>
              </div>
            </div>`
            )
            .join("")}
        </section>`
      : "";

    const langBars = d.by_language
      .map(
        (item) => `
      <div>
        <div class="bar-row-head">
          <span>${esc(item.name)} (${esc(item.english)})</span>
          <span>${item.accuracy_pct}% (${item.correct}/${item.attempts})</span>
        </div>
        <div class="bar-track"><div class="bar-fill" style="width:${item.accuracy_pct}%"></div></div>
      </div>`
      )
      .join("");

    const topicBars = (d.by_topic || [])
      .map(
        (item) => `
      <div>
        <div class="bar-row-head">
          <span>${esc(item.topic)}</span>
          <span>${item.accuracy_pct}% (${item.correct}/${item.attempts})</span>
        </div>
        <div class="bar-track"><div class="bar-fill" style="width:${item.accuracy_pct}%"></div></div>
      </div>`
      )
      .join("");

    const insightsRows = (d.question_insights || [])
      .map(
        (q) => `
      <tr>
        <td><strong>${esc(q.lang_english)}</strong> • ${esc(q.topic)}</td>
        <td>${esc(q.question_text)}</td>
        <td>${q.accuracy_pct}% <small style="color:var(--ink-muted);">(${q.correct}/${q.attempts})</small></td>
        <td>${q.sample_spoken.map((s) => `<span class="mode-pill">“${esc(s)}”</span>`).join(" ")}</td>
      </tr>`
      )
      .join("");

    const feedRows = (d.recent_attempts || [])
      .map((a) => {
        const modeLabel = a.input_mode === "voice" ? "🎤 Voice" : a.input_mode === "tap" ? "👆 Tap" : "⌨️ Typed";
        return `
        <tr>
          <td><strong>${esc(a.student_name)}</strong></td>
          <td>${esc(a.lang.toUpperCase())} • ${esc(a.topic)}</td>
          <td>${esc(a.question_text)}</td>
          <td><code>${esc(a.spoken_text)}</code></td>
          <td><span class="mode-pill">${modeLabel}</span></td>
          <td>${a.response_time_ms ? (a.response_time_ms / 1000).toFixed(1) + "s" : "—"}</td>
          <td><span class="review-badge ${a.correct ? "ok" : "no"}">${a.correct ? "✓ Correct" : "✕ Wrong"}</span></td>
        </tr>`;
      })
      .join("");

    let tabContentHtml = "";

    if (state.teacherTab === "overview") {
      tabContentHtml = `
        <section class="dash-two-col">
          <div class="card">
            <h2 style="margin:0; font-family:var(--font-display); font-size:1.15rem;">Accuracy by Language</h2>
            <div class="bar-list">${langBars}</div>
          </div>
          <div class="card">
            <h2 style="margin:0; font-family:var(--font-display); font-size:1.15rem;">Mastery by Topic</h2>
            <div class="bar-list">${topicBars || "<p style='color:var(--ink-muted)'>No attempts yet.</p>"}</div>
          </div>
        </section>

        <section class="card" style="margin-bottom:20px;">
          <h2 style="margin:0; font-family:var(--font-display); font-size:1.15rem;">Question Insights & Spoken Phrases</h2>
          <div class="table-wrap">
            <table class="dash-table">
              <thead>
                <tr><th>Language & Topic</th><th>Question</th><th>Accuracy</th><th>Recent Spoken Answers</th></tr>
              </thead>
              <tbody>${insightsRows || `<tr><td colspan="4">No question data yet.</td></tr>`}</tbody>
            </table>
          </div>
        </section>

        <section class="card">
          <h2 style="margin:0; font-family:var(--font-display); font-size:1.15rem;">Live Student Activity Feed</h2>
          <div class="table-wrap">
            <table class="dash-table">
              <thead>
                <tr><th>Student</th><th>Language</th><th>Question</th><th>What Was Said</th><th>Mode</th><th>Speed</th><th>Status</th></tr>
              </thead>
              <tbody>${feedRows || `<tr><td colspan="7">No student attempts yet.</td></tr>`}</tbody>
            </table>
          </div>
        </section>`;
    } else if (state.teacherTab === "doubts") {
      const visibleDoubts = [...state.doubts].sort((a, b) => {
        if (state.teacherDoubtFilter === "open" && a.status !== b.status) {
          return a.status === "open" ? -1 : 1;
        }
        return new Date(b.created_at) - new Date(a.created_at);
      }).filter((item) => {
        if (state.teacherDoubtFilter === "answered") return item.status === "answered";
        return true;
      });

      const doubtCards = visibleDoubts.length
        ? visibleDoubts
            .map((item) => {
              const draft = state.teacherReplyDrafts[item.id] ?? item.reply_text ?? "";
              const isVoiceOn = state.dictatingKey === `teacher_reply:${item.id}`;
              return `
              <article class="doubt-card ${item.status === "answered" ? "is-answered" : "is-open"}">
                <div class="doubt-head">
                  <div class="doubt-meta">
                    <strong>${esc(item.student_name)}</strong>
                    <span class="tag">${esc(item.lang_english)} • ${esc(item.topic)}</span>
                    <span class="mode-pill">👍 ${item.upvotes || 0}</span>
                    <span>${formatRelTime(item.created_at)}</span>
                    ${item.pinned_faq ? `<span class="tag" style="background:var(--accent-soft); color:var(--accent);">⭐ Pinned FAQ</span>` : ""}
                  </div>
                  <div style="display:flex; gap:8px; align-items:center;">
                    <button class="btn btn-ghost btn-sm t-listen-doubt-btn" type="button" data-lang="${esc(item.lang)}" data-text="${esc(item.doubt_text)}">🔊 Hear</button>
                    <span class="doubt-status ${item.status}">${item.status === "answered" ? "✓ Answered" : "⏳ Needs Reply"}</span>
                  </div>
                </div>

                ${
                  item.question_text
                    ? `<div class="doubt-context">
                        <strong>Question:</strong> ${esc(item.question_text)}
                        ${item.student_answer ? ` • <span>Student said: <code>${esc(item.student_answer)}</code></span>` : ""}
                      </div>`
                    : ""
                }

                <p class="doubt-question">“${esc(item.doubt_text)}”</p>

                <form class="teacher-reply-form" data-doubt-id="${esc(item.id)}" data-lang="${esc(item.lang)}">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                    <span style="font-size:0.82rem; font-weight:700; color:var(--ink-muted);">
                      ${item.status === "answered" ? `Answered by ${esc(item.teacher_name || "Teacher")} (edit below to update)` : "Write or dictate your explanation"}
                    </span>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                      <button class="btn btn-ghost btn-sm t-suggest-btn" type="button" data-id="${esc(item.id)}">✨ Smart Draft</button>
                      <button class="btn btn-ghost btn-sm t-voice-reply-btn ${isVoiceOn ? "btn-active-pill" : ""}" type="button" data-id="${esc(item.id)}" data-lang="${esc(item.lang)}">
                        ${isVoiceOn ? "⏹️ Listening..." : "🎙️ Voice Reply"}
                      </button>
                      ${
                        item.status === "answered"
                          ? `<button class="btn btn-ghost btn-sm t-pin-btn" type="button" data-id="${esc(item.id)}">
                              ${item.pinned_faq ? "Unpin FAQ" : "📌 Pin to FAQ"}
                            </button>`
                          : ""
                      }
                    </div>
                  </div>
                  <textarea class="textarea t-reply-textarea" data-id="${esc(item.id)}" placeholder="Explain clearly in simple words..." required>${esc(draft)}</textarea>
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                    <label class="checkbox-inline">
                      <input type="checkbox" class="t-pin-checkbox" data-id="${esc(item.id)}" ${item.pinned_faq ? "checked" : ""}>
                      Pin as Class FAQ for all students
                    </label>
                    <button class="btn btn-primary btn-sm" type="submit">
                      ${item.status === "answered" ? "Update Reply" : "Send Reply to Student →"}
                    </button>
                  </div>
                </form>
              </article>`;
            })
            .join("")
        : `<div class="card">No student doubts in this view.</div>`;

      tabContentHtml = `
        <section class="card" style="margin-bottom:18px;">
          <div class="filter-bar">
            <div class="field-group" style="min-width:220px;">
              <label for="teacher-name-input">Teacher Name (shown on replies)</label>
              <input id="teacher-name-input" class="input" type="text" maxlength="40" value="${esc(state.teacherName)}">
            </div>
            <div class="subtabs" style="margin-bottom:0;">
              ${[
                ["open", "Open First"],
                ["all", "All Doubts"],
                ["answered", "Answered"],
              ]
                .map(
                  ([val, label]) =>
                    `<button class="subtab t-doubt-filter-btn ${state.teacherDoubtFilter === val ? "active" : ""}" type="button" data-filter="${val}">${label}</button>`
                )
                .join("")}
            </div>
          </div>
        </section>
        <section class="doubt-list">${doubtCards}</section>
      `;
    } else if (state.teacherTab === "leaderboard") {
      const rows = (d.leaderboard || [])
        .map(
          (stu, idx) => `
        <tr>
          <td><span class="rank-chip">#${idx + 1}</span></td>
          <td><strong>${esc(stu.student_name)}</strong></td>
          <td><strong>${stu.points} pts</strong></td>
          <td>${stu.accuracy_pct}% <small style="color:var(--ink-muted);">(${stu.correct}/${stu.attempts})</small></td>
          <td>${stu.voice_pct}%</td>
          <td>${stu.avg_response_ms ? (stu.avg_response_ms / 1000).toFixed(1) + "s" : "—"}</td>
          <td><div class="badge-row-left">${(stu.badges || []).map((b) => `<span class="achievement-badge">${esc(b)}</span>`).join("") || "—"}</div></td>
        </tr>`
        )
        .join("");

      tabContentHtml = `
        <section class="card">
          <div class="section-head">
            <h2>🏆 Classroom Leaderboard & Badges</h2>
            <span>Points reward accuracy, speaking aloud, and cross-language practice</span>
          </div>
          <div class="table-wrap">
            <table class="dash-table">
              <thead>
                <tr><th>Rank</th><th>Student</th><th>Points</th><th>Accuracy</th><th>Voice %</th><th>Avg Speed</th><th>Badges</th></tr>
              </thead>
              <tbody>${rows || `<tr><td colspan="7">No student scores yet.</td></tr>`}</tbody>
            </table>
          </div>
        </section>
      `;
    } else if (state.teacherTab === "misconceptions") {
      const insights = (d.misconception_insights || []).slice().sort((a, b) => (b.student_count || 0) - (a.student_count || 0));
      const insightCards = insights.length
        ? insights.map((item) => `
          <div class="misconception-card" style="margin-bottom:14px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap;">
              <div>
                <div class="misconception-head">🧠 ${esc(item.label || "Unknown Pattern")}</div>
                <p class="misconception-label-text" style="font-size:0.88rem; color:var(--ink-muted); margin:4px 0;">
                  <strong>${item.student_count || 1} student${(item.student_count || 1) > 1 ? "s" : ""}</strong> gave this wrong answer pattern
                </p>
                ${item.feedback ? `<p class="misconception-feedback-text" style="margin:6px 0 8px;">💡 <em>${esc(item.feedback)}</em></p>` : ""}
              </div>
              <span class="tag" style="background:var(--accent-soft); color:var(--accent); flex-shrink:0;">${esc(item.question_id || "")}</span>
            </div>
            ${item.sample_spoken && item.sample_spoken.length ? `
              <div style="font-size:0.8rem; color:var(--ink-muted); font-weight:700; text-transform:uppercase; margin-bottom:4px;">What they said:</div>
              <div style="display:flex; flex-wrap:wrap; gap:6px;">
                ${item.sample_spoken.map(s => `<span class="mode-pill">"${esc(s)}"</span>`).join("")}
              </div>
            ` : ""}
          </div>`
        ).join("")
        : `<div class="card" style="text-align:center; color:var(--ink-muted);">No misconception patterns detected yet. Have students attempt quizzes to see diagnostic data here.</div>`;

      tabContentHtml = `
        <section class="card" style="margin-bottom:20px;">
          <div class="section-head">
            <h2>🧠 Student Misconception Diagnostics</h2>
            <span>Common wrong-answer patterns detected — no AI required, just rule-based analysis</span>
          </div>
          <p style="font-size:0.88rem; color:var(--ink-muted); margin:0 0 18px;">
            Each wrong option in a question is linked to a specific misconception. When students answer incorrectly, the system identifies
            <em>why</em> — e.g., "14 students think 5+3=9 (counted start number twice)". Use this to target your teaching.
          </p>
          ${insightCards}
        </section>
      `;
    }

    const modalHtml = state.modalOpen
      ? `
      <div class="modal-backdrop" id="custom-q-modal">
        <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div class="modal-head">
            <h2 id="modal-title">Add Custom Voice Question</h2>
            <button id="close-modal-btn" class="icon-btn" type="button" aria-label="Close">✕</button>
          </div>
          <form id="custom-q-form" class="form-grid">
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
              <div class="field-group">
                <label for="cq-lang">Language</label>
                <select id="cq-lang" class="select" required>
                  ${state.languages
                    .map((l) => `<option value="${esc(l.id)}">${esc(l.english)} (${esc(l.name)})</option>`)
                    .join("")}
                </select>
              </div>
              <div class="field-group">
                <label for="cq-topic">Topic</label>
                <input id="cq-topic" class="input" type="text" value="Classroom" required>
              </div>
            </div>
            <div class="field-group">
              <label for="cq-text">Question Prompt</label>
              <input id="cq-text" class="input" type="text" placeholder="e.g., How many sides does a triangle have?" required>
            </div>
            <div class="field-group">
              <label for="cq-hint">Hint</label>
              <input id="cq-hint" class="input" type="text" placeholder="e.g., Think of 3 corners">
            </div>
            <div class="field-group">
              <label for="cq-accepted">Accepted Spoken Answers (comma-separated)</label>
              <input id="cq-accepted" class="input" type="text" placeholder="e.g., 3, three, teen, तीन" required>
            </div>
            <div class="field-group">
              <label for="cq-options">3 Multiple-Choice Options (comma-separated)</label>
              <input id="cq-options" class="input" type="text" placeholder="e.g., 3, 4, 5" required>
            </div>
            <div class="field-group">
              <label for="cq-exp">Explanation</label>
              <input id="cq-exp" class="input" type="text" placeholder="e.g., A triangle always has 3 sides." required>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:4px;">
              <button id="cancel-modal-btn" class="btn btn-ghost" type="button">Cancel</button>
              <button class="btn btn-primary" type="submit">Publish Question</button>
            </div>
          </form>
        </div>
      </div>`
      : "";

    root.innerHTML = `
      <div class="dash-header">
        <div>
          <h1>Teacher Class Dashboard</h1>
          <div style="color:var(--ink-muted); font-size:0.95rem;">
            Real-time spoken comprehension, student doubts, leaderboard & classroom alerts
          </div>
        </div>
        <div class="dash-controls">
          <select id="dash-lang-filter" class="select" style="width:auto; min-width:160px;">
            ${langOptions}
          </select>
          <button id="live-refresh-btn" class="btn btn-ghost btn-sm ${state.teacherAutoRefresh ? "btn-active-pill" : ""}" type="button">
            ${state.teacherAutoRefresh ? "⚡ Live: ON" : "⚡ Live: OFF"}
          </button>
          <a id="export-csv-link" class="btn btn-ghost btn-sm" href="${esc(API.exportDashboardCsvUrl(state.teacherFilterLang))}" download="bolo-quiz-report.csv" style="text-decoration:none;">
            📥 Export CSV
          </a>
          <button id="open-students-dir-btn" class="btn btn-ghost btn-sm" type="button">👨‍🎓 Students Details</button>
          <button id="open-custom-q-btn" class="btn btn-primary btn-sm" type="button">+ Add Question</button>
          <button id="refresh-dash-btn" class="btn btn-ghost btn-sm" type="button">↻ Refresh</button>
          <button id="reset-dash-btn" class="btn btn-ghost btn-sm" type="button">Reset Demo</button>
        </div>
      </div>

      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Total Responses</div>
          <div class="kpi-value">${d.total_attempts}</div>
          <div class="kpi-sub">${d.correct_attempts} correct answers</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Class Accuracy</div>
          <div class="kpi-value" style="color:var(--success);">${d.accuracy_pct}%</div>
          <div class="kpi-sub">Across selected filter</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Voice Adoption</div>
          <div class="kpi-value" style="color:var(--accent);">${d.voice_pct}%</div>
          <div class="kpi-sub">Spoken aloud vs tap/typed</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Active Students</div>
          <div class="kpi-value">${d.active_students}</div>
          <div class="kpi-sub">Avg response ${(d.avg_response_ms / 1000).toFixed(1)}s</div>
        </div>
        <div class="kpi-card" style="cursor:pointer;" id="kpi-doubts-card">
          <div class="kpi-label">Open Doubts</div>
          <div class="kpi-value" style="color:${d.open_doubts_count > 0 ? "var(--accent)" : "var(--success)"};">${d.open_doubts_count ?? 0}</div>
          <div class="kpi-sub">${d.total_doubts_count ?? 0} total doubts • Click to view</div>
        </div>
      </section>

      ${alertsHtml}

      <div class="subtabs" role="tablist" aria-label="Teacher sections">
        <button class="subtab teacher-subtab ${state.teacherTab === "overview" ? "active" : ""}" type="button" data-tab="overview">
          📊 Class Overview
        </button>
        <button class="subtab teacher-subtab ${state.teacherTab === "doubts" ? "active" : ""}" type="button" data-tab="doubts">
          🙋 Student Doubts ${(d.open_doubts_count || 0) > 0 ? `<span class="nav-badge alert">${d.open_doubts_count}</span>` : ""}
        </button>
        <button class="subtab teacher-subtab ${state.teacherTab === "leaderboard" ? "active" : ""}" type="button" data-tab="leaderboard">
          🏆 Leaderboard & Badges
        </button>
        <button class="subtab teacher-subtab ${state.teacherTab === "misconceptions" ? "active" : ""}" type="button" data-tab="misconceptions">
          🧠 Misconceptions ${(d.misconception_insights || []).length > 0 ? `<span class="nav-badge">${(d.misconception_insights || []).length}</span>` : ""}
        </button>
      </div>

      ${tabContentHtml}
      ${modalHtml}
    `;

    document.getElementById("dash-lang-filter")?.addEventListener("change", async (e) => {
      state.teacherFilterLang = e.target.value;
      await loadDashboard();
    });
    document.getElementById("open-students-dir-btn")?.addEventListener("click", async () => {
      stopLiveRefresh();
      state.view = "students";
      render();
      await loadStudentsView();
    });
    document.getElementById("live-refresh-btn")?.addEventListener("click", () => {
      state.teacherAutoRefresh = !state.teacherAutoRefresh;
      syncLiveRefresh();
      showToast(state.teacherAutoRefresh ? "Live auto-refresh enabled (every 5s)." : "Live auto-refresh paused.");
      render();
    });
    document.getElementById("refresh-dash-btn")?.addEventListener("click", () => loadDashboard());
    document.getElementById("reset-dash-btn")?.addEventListener("click", async () => {
      state.dashboardData = await API.resetDashboard();
      state.languages = await API.languages();
      state.doubts = await API.doubts({ lang: state.teacherFilterLang });
      state.homeFaqs = await API.doubts({ faq_only: true });
      state.teacherReplyDrafts = {};
      updateNavTabs();
      showToast("Demo classroom data & doubts reset.");
      render();
    });

    document.getElementById("kpi-doubts-card")?.addEventListener("click", () => {
      state.teacherTab = "doubts";
      render();
    });

    root.querySelectorAll(".teacher-subtab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.teacherTab = btn.dataset.tab;
        render();
      });
    });

    // Teacher Doubt Queue bindings
    document.getElementById("teacher-name-input")?.addEventListener("input", (e) => {
      state.teacherName = e.target.value;
      localStorage.setItem("bolo_teacher_name", state.teacherName);
    });
    root.querySelectorAll(".t-doubt-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.teacherDoubtFilter = btn.dataset.filter;
        render();
      });
    });
    root.querySelectorAll(".t-listen-doubt-btn").forEach((btn) => {
      btn.addEventListener("click", () => speakDoubtOrReply(btn.dataset.lang, btn.dataset.text));
    });
    root.querySelectorAll(".t-reply-textarea").forEach((ta) => {
      ta.addEventListener("input", (e) => {
        state.teacherReplyDrafts[ta.dataset.id] = e.target.value;
      });
    });
    root.querySelectorAll(".t-suggest-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const res = await API.suggestDoubtReply(btn.dataset.id);
          state.teacherReplyDrafts[btn.dataset.id] = res.suggested_reply;
          render();
          showToast("Smart reply drafted — review and send!");
        } catch (err) {
          showToast("Could not draft reply: " + err.message);
        }
      });
    });
    root.querySelectorAll(".t-voice-reply-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        const langMeta = langMetaById(btn.dataset.lang);
        toggleDictation({
          key: `teacher_reply:${id}`,
          langCode: langMeta.speech_code,
          onText: (txt) => {
            const prev = (state.teacherReplyDrafts[id] || "").trim();
            state.teacherReplyDrafts[id] = prev ? `${prev} ${txt}` : txt;
          },
        });
      });
    });
    root.querySelectorAll(".t-pin-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await API.togglePinDoubt(btn.dataset.id);
          await loadDashboard();
          state.homeFaqs = await API.doubts({ faq_only: true });
          showToast("Updated Class FAQ pin.");
        } catch (err) {
          showToast(err.message);
        }
      });
    });
    root.querySelectorAll(".teacher-reply-form").forEach((form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const id = form.dataset.doubtId;
        const ta = form.querySelector(".t-reply-textarea");
        const pinEl = form.querySelector(".t-pin-checkbox");
        const replyText = (ta?.value || "").trim();
        if (replyText.length < 2) {
          showToast("Please write an explanation before sending.");
          return;
        }
        try {
          await API.replyDoubt(id, {
            teacher_name: state.teacherName.trim() || "Teacher",
            reply_text: replyText,
            pin_to_faq: Boolean(pinEl?.checked),
          });
          delete state.teacherReplyDrafts[id];
          showToast("Reply sent to student!");
          await loadDashboard();
          state.homeFaqs = await API.doubts({ faq_only: true });
        } catch (err) {
          showToast("Could not send reply: " + err.message);
        }
      });
    });

    // Custom question modal bindings
    document.getElementById("open-custom-q-btn")?.addEventListener("click", () => {
      state.modalOpen = true;
      render();
    });
    document.getElementById("close-modal-btn")?.addEventListener("click", () => {
      state.modalOpen = false;
      render();
    });
    document.getElementById("cancel-modal-btn")?.addEventListener("click", () => {
      state.modalOpen = false;
      render();
    });

    document.getElementById("custom-q-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const accepted = document
        .getElementById("cq-accepted")
        .value.split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const options = document
        .getElementById("cq-options")
        .value.split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (accepted.length < 1 || options.length < 2) {
        showToast("Please provide at least 1 accepted keyword and 2 options.");
        return;
      }
      try {
        await API.createCustomQuestion({
          lang: document.getElementById("cq-lang").value,
          topic: document.getElementById("cq-topic").value,
          difficulty: "Easy",
          text: document.getElementById("cq-text").value,
          hint: document.getElementById("cq-hint").value || "Say your answer out loud",
          accepted,
          options: options.slice(0, 4),
          explanation: document.getElementById("cq-exp").value,
        });
        state.modalOpen = false;
        state.languages = await API.languages();
        showToast("Custom question published! Switch to Student Quiz → Full Challenge to try it.");
        render();
      } catch (err) {
        showToast("Could not create question: " + err.message);
      }
    });
  }

  function renderStudents() {
    const list = state.studentsList || [];
    const uniqueClasses = [...new Set(list.map((s) => s.student_class).filter(Boolean))].sort();
    if (state.studentClassFilter !== "all" && !uniqueClasses.includes(state.studentClassFilter)) {
      uniqueClasses.push(state.studentClassFilter);
    }

    const totalStudents = list.length;
    const activeQuizTakers = list.filter((s) => s.attempts > 0).length;
    const studentsWithDoubts = list.filter((s) => s.open_doubts_count > 0).length;

    const studentNotice =
      state.currentUser?.role === "student"
        ? `<div class="alert-item" style="margin-bottom:18px; justify-content:space-between; align-items:center; flex-wrap:wrap;">
            <div>
              <strong>Student Account Active (${esc(state.currentUser.full_name)})</strong>
              <span>Viewing the Teacher Students Details directory. Switch to or register a Teacher account for teacher mode.</span>
            </div>
            <button id="switch-teacher-reg-btn" class="btn btn-primary btn-sm" type="button">Register / Switch as Teacher</button>
          </div>`
        : "";

    const rows = list.length
      ? list
          .map((s) => {
            const initials = s.full_name
              .split(/\s+/)
              .slice(0, 2)
              .map((p) => p[0]?.toUpperCase() || "")
              .join("");
            return `
            <tr>
              <td>
                <div style="display:flex; align-items:center; gap:10px;">
                  <span class="avatar-badge">${esc(initials || "S")}</span>
                  <div>
                    <strong>${esc(s.full_name)}</strong>
                    <div style="font-size:0.78rem; color:var(--ink-muted);">${esc(s.preferred_lang_english || s.preferred_lang.toUpperCase())}</div>
                  </div>
                </div>
              </td>
              <td>
                <code>${esc(s.usn_roll)}</code>
                <button class="copy-btn" type="button" title="Copy USN" data-copy="${esc(s.usn_roll)}">📋</button>
              </td>
              <td>${esc(s.student_class)}${s.section ? ` (${esc(s.section)})` : ""}</td>
              <td>
                <div>${esc(s.email)}</div>
                ${s.phone ? `<div style="font-size:0.78rem; color:var(--ink-muted);">${esc(s.phone)}</div>` : ""}
              </td>
              <td>
                <strong>${s.points} pts</strong>
                <div style="font-size:0.78rem; color:var(--ink-muted);">${s.accuracy_pct}% acc (${s.correct}/${s.attempts})</div>
              </td>
              <td>
                ${
                  s.open_doubts_count > 0
                    ? `<span class="doubt-status open">${s.open_doubts_count} open / ${s.doubts_count}</span>`
                    : `<span class="mode-pill">${s.doubts_count} asked</span>`
                }
              </td>
              <td>
                <button class="btn btn-ghost btn-sm view-student-detail-btn" type="button" data-id="${esc(s.id)}">
                  View Details →
                </button>
              </td>
            </tr>`;
          })
          .join("")
      : `<tr><td colspan="7" style="text-align:center; color:var(--ink-muted); padding:24px;">No registered students match your filter.</td></tr>`;

    const detail = state.selectedStudentDetail;
    const detailModalHtml = detail
      ? (() => {
          const s = detail.student;
          const attemptsHtml = detail.attempts.length
            ? detail.attempts
                .slice(0, 8)
                .map(
                  (a) => `
                <div class="mini-row">
                  <div>
                    <div style="font-size:0.86rem; font-weight:700;">${esc(a.question_text)}</div>
                    <div style="font-size:0.78rem; color:var(--ink-muted);">Said: “${esc(a.spoken_text)}” (${esc(a.input_mode)}) • ${esc(a.topic)}</div>
                  </div>
                  <span class="review-badge ${a.correct ? "ok" : "no"}">${a.correct ? "✓ Correct" : "✕ Wrong"}</span>
                </div>`
                )
                .join("")
            : `<div style="color:var(--ink-muted); font-size:0.88rem;">No quiz attempts recorded yet.</div>`;

          const doubtsHtml = detail.doubts.length
            ? detail.doubts
                .map(
                  (d) => `
                <div class="mini-row" style="align-items:flex-start;">
                  <div>
                    <div style="font-size:0.86rem; font-weight:700;">“${esc(d.doubt_text)}”</div>
                    ${
                      d.reply_text
                        ? `<div style="font-size:0.8rem; color:var(--success); margin-top:3px;">✓ ${esc(d.teacher_name)}: ${esc(d.reply_text)}</div>`
                        : `<div style="font-size:0.78rem; color:var(--accent); margin-top:3px;">⏳ Waiting for Teacher reply</div>`
                    }
                  </div>
                  <span class="tag">${esc(d.topic)}</span>
                </div>`
                )
                .join("")
            : `<div style="color:var(--ink-muted); font-size:0.88rem;">No doubts asked yet.</div>`;

          return `
          <div class="modal-backdrop" id="student-detail-modal">
            <div class="modal-card" style="max-width:680px;" role="dialog" aria-modal="true" aria-labelledby="sd-title">
              <div class="modal-head">
                <h2 id="sd-title">👨‍🎓 ${esc(s.full_name)} — Student Details</h2>
                <button id="close-sd-modal-btn" class="icon-btn" type="button" aria-label="Close">✕</button>
              </div>
              <div class="profile-summary-box" style="margin-bottom:16px;">
                <div class="profile-kv"><span>Full Name</span><strong>${esc(s.full_name)}</strong></div>
                <div class="profile-kv"><span>USN / Roll Number</span><strong><code>${esc(s.usn_roll)}</code></strong></div>
                <div class="profile-kv"><span>Class & Section</span><strong>${esc(s.student_class)}${s.section ? ` — Section ${esc(s.section)}` : ""}</strong></div>
                <div class="profile-kv"><span>Email</span><strong>${esc(s.email)}</strong></div>
                <div class="profile-kv"><span>Phone</span><strong>${esc(s.phone || "Not provided")}</strong></div>
                <div class="profile-kv"><span>Preferred Language</span><strong>${esc(s.preferred_lang_english || s.preferred_lang)}</strong></div>
                <div class="profile-kv"><span>Quiz Performance</span><strong>${s.points} pts • ${s.accuracy_pct}% accuracy (${s.correct}/${s.attempts}) • ${s.voice_pct}% voice</strong></div>
              </div>
              <h3 style="margin:0 0 8px; font-size:0.98rem;">Recent Quiz Attempts</h3>
              <div class="mini-list" style="margin-top:0; margin-bottom:16px;">${attemptsHtml}</div>
              <h3 style="margin:0 0 8px; font-size:0.98rem;">Doubts Asked (${detail.doubts.length})</h3>
              <div class="mini-list" style="margin-top:0;">${doubtsHtml}</div>
            </div>
          </div>`;
        })()
      : "";

    root.innerHTML = `
      <div class="dash-header">
        <div>
          <h1>Students Details Directory</h1>
          <div style="color:var(--ink-muted); font-size:0.95rem;">
            ${
              state.currentUser?.role === "teacher"
                ? `Signed in as <strong>${esc(state.currentUser.full_name)}</strong> (${esc(state.currentUser.subject)}) • `
                : ""
            }View registered students' Class, USN/Roll Number, Email, Quiz Progress & Doubts
          </div>
        </div>
        <div class="dash-controls">
          <a class="btn btn-ghost btn-sm" href="${esc(API.exportStudentsCsvUrl({ search: state.studentSearch, student_class: state.studentClassFilter }))}" download="bolo-quiz-students.csv" style="text-decoration:none;">
            📥 Export Students CSV
          </a>
          <button id="sd-register-new-btn" class="btn btn-primary btn-sm" type="button">+ Register Student</button>
          <button id="sd-refresh-btn" class="btn btn-ghost btn-sm" type="button">↻ Refresh</button>
        </div>
      </div>

      ${studentNotice}

      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Registered Students</div>
          <div class="kpi-value">${totalStudents}</div>
          <div class="kpi-sub">Matching current filter</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Classes Represented</div>
          <div class="kpi-value">${uniqueClasses.length}</div>
          <div class="kpi-sub">${uniqueClasses.join(", ") || "—"}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Active Quiz Takers</div>
          <div class="kpi-value" style="color:var(--success);">${activeQuizTakers}</div>
          <div class="kpi-sub">Students with ≥ 1 attempt</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Pending Doubts</div>
          <div class="kpi-value" style="color:${studentsWithDoubts > 0 ? "var(--accent)" : "var(--success)"};">${studentsWithDoubts}</div>
          <div class="kpi-sub">Students awaiting teacher reply</div>
        </div>
      </section>

      <section class="card">
        <div class="students-toolbar" style="margin-bottom:14px;">
          <div class="students-search-group">
            <input id="students-search-input" class="input" type="search" style="max-width:340px;" placeholder="Search by Name, USN / Roll No, or Email..." value="${esc(state.studentSearch)}">
            <select id="students-class-filter" class="select" style="width:auto; min-width:160px;">
              <option value="all" ${state.studentClassFilter === "all" ? "selected" : ""}>All Classes</option>
              ${uniqueClasses
                .map((c) => `<option value="${esc(c)}" ${state.studentClassFilter === c ? "selected" : ""}>${esc(c)}</option>`)
                .join("")}
            </select>
          </div>
          <span style="font-size:0.84rem; color:var(--ink-muted); font-weight:600;">Showing ${totalStudents} student(s)</span>
        </div>

        <div class="table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Full Name</th>
                <th>USN / Roll No</th>
                <th>Class</th>
                <th>Email & Phone</th>
                <th>Performance</th>
                <th>Doubts</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>

      ${detailModalHtml}
    `;

    document.getElementById("switch-teacher-reg-btn")?.addEventListener("click", () => {
      state.registerRole = "teacher";
      state.view = "register";
      render();
    });
    document.getElementById("sd-register-new-btn")?.addEventListener("click", () => {
      state.registerRole = "student";
      state.view = "register";
      render();
    });
    document.getElementById("sd-refresh-btn")?.addEventListener("click", loadStudentsView);

    const searchInput = document.getElementById("students-search-input");
    let searchDebounce = null;
    searchInput?.addEventListener("input", (e) => {
      state.studentSearch = e.target.value;
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(loadStudentsView, 220);
    });
    document.getElementById("students-class-filter")?.addEventListener("change", async (e) => {
      state.studentClassFilter = e.target.value;
      await loadStudentsView();
    });
    root.querySelectorAll(".view-student-detail-btn").forEach((btn) => {
      btn.addEventListener("click", () => openStudentDetail(btn.dataset.id));
    });
    document.getElementById("close-sd-modal-btn")?.addEventListener("click", () => {
      state.selectedStudentDetail = null;
      render();
    });
  }

  function renderRegister() {
    const isStudent = state.registerRole === "student";
    const u = state.currentUser;

    const formFieldsHtml = isStudent
      ? `
        <div class="field-group">
          <label for="reg-stu-name">Full Name *</label>
          <input id="reg-stu-name" class="input" type="text" maxlength="80" placeholder="e.g., Priya Nair" required>
        </div>
        <div class="form-two-col">
          <div class="field-group">
            <label for="reg-stu-class">Class / Grade *</label>
            <input id="reg-stu-class" class="input" list="class-suggestions" maxlength="30" placeholder="e.g., Class 8" required>
            <datalist id="class-suggestions">
              <option value="Class 5"><option value="Class 6"><option value="Class 7">
              <option value="Class 8"><option value="Class 9"><option value="Class 10">
              <option value="Class 11"><option value="Class 12"><option value="B.E. / B.Tech">
            </datalist>
          </div>
          <div class="field-group">
            <label for="reg-stu-usn">USN / Roll Number *</label>
            <input id="reg-stu-usn" class="input" type="text" maxlength="40" placeholder="e.g., 1BG23CS045 or Roll 14" required>
          </div>
        </div>
        <div class="form-two-col">
          <div class="field-group">
            <label for="reg-stu-email">Email Address *</label>
            <input id="reg-stu-email" class="input" type="email" maxlength="120" placeholder="e.g., priya@school.edu.in" required>
          </div>
          <div class="field-group">
            <label for="reg-stu-section">Section (Optional)</label>
            <input id="reg-stu-section" class="input" type="text" maxlength="20" placeholder="e.g., A">
          </div>
        </div>
        <div class="form-two-col">
          <div class="field-group">
            <label for="reg-stu-phone">Phone Number (Optional)</label>
            <input id="reg-stu-phone" class="input" type="tel" maxlength="25" placeholder="e.g., +91 98765 43210">
          </div>
          <div class="field-group">
            <label for="reg-stu-lang">Preferred Quiz Language</label>
            <select id="reg-stu-lang" class="select">
              ${state.languages
                .map((l) => `<option value="${esc(l.id)}">${esc(l.english)} (${esc(l.name)})</option>`)
                .join("")}
            </select>
          </div>
        </div>`
      : `
        <div class="field-group">
          <label for="reg-tch-name">Full Name *</label>
          <input id="reg-tch-name" class="input" type="text" maxlength="80" placeholder="e.g., Dr. Ramesh Kulkarni" required>
        </div>
        <div class="form-two-col">
          <div class="field-group">
            <label for="reg-tch-subject">Subject *</label>
            <input id="reg-tch-subject" class="input" list="subject-suggestions" maxlength="60" placeholder="e.g., Mathematics" required>
            <datalist id="subject-suggestions">
              <option value="Mathematics"><option value="Science"><option value="English">
              <option value="Hindi"><option value="Kannada"><option value="Tamil">
              <option value="General Knowledge"><option value="Computer Science">
            </datalist>
          </div>
          <div class="field-group">
            <label for="reg-tch-email">Email Address *</label>
            <input id="reg-tch-email" class="input" type="email" maxlength="120" placeholder="e.g., ramesh@school.edu.in" required>
          </div>
        </div>
        <div class="form-two-col">
          <div class="field-group">
            <label for="reg-tch-dept">Department / School (Optional)</label>
            <input id="reg-tch-dept" class="input" type="text" maxlength="60" placeholder="e.g., STEM Department">
          </div>
          <div class="field-group">
            <label for="reg-tch-phone">Phone Number (Optional)</label>
            <input id="reg-tch-phone" class="input" type="tel" maxlength="25" placeholder="e.g., +91 99000 12345">
          </div>
        </div>`;

    const activeProfileCard = u
      ? `<section class="card" style="margin-bottom:18px;">
          <div class="section-head" style="margin-bottom:12px;">
            <h2 style="font-size:1.12rem;">✅ Active Account</h2>
            <button id="sign-out-btn" class="btn btn-ghost btn-sm" type="button">Sign Out</button>
          </div>
          <div class="profile-summary-box" style="margin-bottom:14px;">
            <div class="profile-kv"><span>Role</span><strong>${u.role === "teacher" ? "👩‍🏫 Teacher" : "🎓 Student"}</strong></div>
            <div class="profile-kv"><span>Full Name</span><strong>${esc(u.full_name)}</strong></div>
            ${
              u.role === "student"
                ? `<div class="profile-kv"><span>Class</span><strong>${esc(u.student_class)}${u.section ? ` (${esc(u.section)})` : ""}</strong></div>
                   <div class="profile-kv"><span>USN / Roll No</span><strong><code>${esc(u.usn_roll)}</code></strong></div>`
                : `<div class="profile-kv"><span>Subject</span><strong>${esc(u.subject)}</strong></div>
                   ${u.department ? `<div class="profile-kv"><span>Department</span><strong>${esc(u.department)}</strong></div>` : ""}`
            }
            <div class="profile-kv"><span>Email</span><strong>${esc(u.email)}</strong></div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${
              u.role === "teacher"
                ? `<button id="reg-goto-students-btn" class="btn btn-primary btn-sm" type="button">👨‍🎓 View Students Details →</button>
                   <button id="reg-goto-dash-btn" class="btn btn-ghost btn-sm" type="button">📊 Teacher Dashboard</button>`
                : `<button id="reg-goto-quiz-btn" class="btn btn-primary btn-sm" type="button">🎙️ Start Student Quiz →</button>
                   <button id="reg-goto-doubts-btn" class="btn btn-ghost btn-sm" type="button">🙋 Ask a Doubt</button>`
            }
          </div>
        </section>`
      : "";

    const loginCardHtml = `
      <section class="card" style="${!u ? "border-color: color-mix(in srgb, var(--brand) 38%, var(--line)); box-shadow: var(--shadow-lg);" : ""}">
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:18px;">
          <div style="width:40px;height:40px;border-radius:12px;background:var(--grad-brand);display:grid;place-items:center;color:#fff;font-size:1.1rem;">🔑</div>
          <div>
            <h2 style="margin:0; font-family:var(--font-display); font-size:1.18rem;">Sign In to Your Account</h2>
            <p style="margin:0; font-size:0.80rem; color:var(--ink-muted);">Use your registered email to continue</p>
          </div>
        </div>
        <form id="login-form" class="form-grid">
          <div class="field-group">
            <label for="login-email-input">Registered Email Address</label>
            <input id="login-email-input" class="input" type="email" placeholder="e.g., aarav.sharma@school.edu.in" required autocomplete="email">
          </div>
          <button class="btn btn-primary" type="submit">Sign In →</button>
        </form>
        <div style="margin-top:18px; padding-top:16px; border-top:1px dashed var(--line);">
          <div style="font-size:0.72rem; font-weight:800; color:var(--ink-muted); text-transform:uppercase; letter-spacing:0.06em; margin-bottom:10px;">Try a Demo Account</div>
          <div class="demo-login-grid">
            <button class="demo-login-card quick-login-btn" type="button" data-email="aarav.sharma@school.edu.in">
              <span class="dlc-role">Student</span>
              <span class="dlc-name">🎓 Aarav Sharma</span>
              <span class="dlc-email">aarav.sharma@school.edu.in</span>
            </button>
            <button class="demo-login-card quick-login-btn" type="button" data-email="meena.math@school.edu.in">
              <span class="dlc-role">Teacher</span>
              <span class="dlc-name">👩‍🏫 Meena Ma'am</span>
              <span class="dlc-email">meena.math@school.edu.in</span>
            </button>
          </div>
        </div>
      </section>`;

    const registerCardHtml = `
      <section class="card">
        <h2 style="margin:0 0 12px; font-family:var(--font-display); font-size:1.18rem;">
          ${u ? "📝 Register New Student or Teacher" : "📝 New User? Create Account"}
        </h2>
        <div class="role-switch" role="tablist" aria-label="Registration role">
          <button id="role-btn-student" class="role-card-btn ${isStudent ? "active" : ""}" type="button">
            <strong>🎓 Register as Student</strong>
            <span>Full Name • Class • USN / Roll No • Email</span>
          </button>
          <button id="role-btn-teacher" class="role-card-btn ${!isStudent ? "active" : ""}" type="button">
            <strong>👩‍🏫 Register as Teacher</strong>
            <span>Name • Subject • Email • Student Directory</span>
          </button>
        </div>

        <form id="register-form" class="form-grid">
          ${formFieldsHtml}
          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:4px;">
            <button class="btn btn-accent" type="submit">
              ${isStudent ? "Complete Student Registration →" : "Complete Teacher Registration →"}
            </button>
          </div>
        </form>
      </section>`;

    const heroPanel = `
      <div class="auth-hero-banner">
        <h2>🎙️ Voice-First Learning for India</h2>
        <p>Bolo Quiz helps students speak answers in Hindi, Kannada, Tamil &amp; English — building real fluency through voice, smart feedback &amp; misconception diagnostics.</p>
        <div class="auth-hero-features">
          <div class="auth-hero-feature"><span class="auth-hero-feature-dot"></span>Multilingual voice recognition (code-mixed)</div>
          <div class="auth-hero-feature"><span class="auth-hero-feature-dot"></span>Misconception diagnostics &amp; targeted feedback</div>
          <div class="auth-hero-feature"><span class="auth-hero-feature-dot"></span>Live teacher dashboard &amp; class doubt desk</div>
          <div class="auth-hero-feature"><span class="auth-hero-feature-dot"></span>Class ranking, study analytics &amp; heatmap</div>
          <div class="auth-hero-feature"><span class="auth-hero-feature-dot"></span>Works offline · No AI keys required</div>
        </div>
      </div>`;

    root.innerHTML = `
      <div class="dash-header">
        <div>
          <h1>${u ? "Classroom Registration & Accounts" : "Welcome to Bolo Quiz"}</h1>
          <div style="color:var(--ink-muted); font-size:0.95rem;">
            ${
              u
                ? "Register new Students (Full Name, Class, USN/Roll No, Email) or Teachers (Name, Subject, Email)"
                : "Sign in to your account, or register to get started — it's free & instant"
            }
          </div>
        </div>
      </div>

      <div class="auth-grid">
        <div>
          ${loginCardHtml}
          ${registerCardHtml}
        </div>
        <aside>
          ${heroPanel}
          ${u ? activeProfileCard : ""}
        </aside>
      </div>
    `;

    document.getElementById("role-btn-student")?.addEventListener("click", () => {
      state.registerRole = "student";
      renderRegister();
    });
    document.getElementById("role-btn-teacher")?.addEventListener("click", () => {
      state.registerRole = "teacher";
      renderRegister();
    });

    document.getElementById("register-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const wasTeacherSession = isTeacher();
      try {
        if (state.registerRole === "student") {
          const user = await API.registerStudent({
            full_name: document.getElementById("reg-stu-name").value,
            student_class: document.getElementById("reg-stu-class").value,
            usn_roll: document.getElementById("reg-stu-usn").value,
            email: document.getElementById("reg-stu-email").value,
            section: document.getElementById("reg-stu-section").value,
            phone: document.getElementById("reg-stu-phone").value,
            preferred_lang: document.getElementById("reg-stu-lang").value,
          });
          if (wasTeacherSession) {
            showToast(`Student ${user.full_name} (${user.usn_roll}) registered!`);
            state.view = "students";
            render();
            await loadStudentsView();
          } else {
            setCurrentUser(user);
            await refreshGlobalBadges();
            showToast(`Welcome ${user.full_name}! Student registration complete.`);
            state.view = "home";
            render();
          }
        } else {
          const user = await API.registerTeacher({
            full_name: document.getElementById("reg-tch-name").value,
            subject: document.getElementById("reg-tch-subject").value,
            email: document.getElementById("reg-tch-email").value,
            department: document.getElementById("reg-tch-dept").value,
            phone: document.getElementById("reg-tch-phone").value,
          });
          if (wasTeacherSession) {
            showToast(`Teacher ${user.full_name} registered!`);
            e.target.reset();
          } else {
            setCurrentUser(user);
            await refreshGlobalBadges();
            showToast(`Welcome, ${user.full_name}! 🎉`); Confetti.burst(60);
            state.view = "teacher";
            render();
            await loadDashboard();
            syncLiveRefresh();
          }
        }
      } catch (err) {
        showToast("Registration failed: " + err.message);
      }
    });

    async function doLogin(email) {
      try {
        const user = await API.loginByEmail(email);
        setCurrentUser(user);
        await refreshGlobalBadges();
        showToast(`Welcome, ${user.full_name}! 🎉`);
        Confetti.burst(60);
        if (user.role === "teacher") {
          state.view = "teacher";
          render();
          await loadDashboard();
          syncLiveRefresh();
        } else {
          state.view = "home";
          render();
        }
      } catch (err) {
        showToast(err.message);
      }
    }

    document.getElementById("login-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("login-email-input").value;
      await doLogin(email);
    });

    root.querySelectorAll(".quick-login-btn").forEach((btn) => {
      btn.addEventListener("click", () => doLogin(btn.dataset.email));
    });

    document.getElementById("sign-out-btn")?.addEventListener("click", () => {
      setCurrentUser(null);
      showToast("Signed out.");
      renderRegister();
    });
    document.getElementById("reg-goto-students-btn")?.addEventListener("click", async () => {
      state.view = "students";
      render();
      await loadStudentsView();
    });
    document.getElementById("reg-goto-dash-btn")?.addEventListener("click", async () => {
      state.view = "teacher";
      render();
      await loadDashboard();
      syncLiveRefresh();
    });
    document.getElementById("reg-goto-quiz-btn")?.addEventListener("click", () => {
      state.view = "home";
      render();
    });
    document.getElementById("reg-goto-doubts-btn")?.addEventListener("click", async () => {
      state.view = "doubts";
      render();
      await loadDoubtsView();
    });
  }

  function renderRanking() {
    const data = state.rankingData;
    const teacher = isTeacher();
    const currentClass = teacher
      ? state.teacherRankingClass
      : state.currentUser?.student_class || "all";

    if (!data) {
      root.innerHTML = `<div class="card">Loading class ranking...</div>`;
      return;
    }

    const classes = data.available_classes || [];
    const list = data.rankings || [];
    const currentUserName = (state.currentUser?.full_name || "").trim().toLowerCase();

    const rows = list.length
      ? list
          .map((s) => {
            const isSelf = isStudent() && s.student_name.trim().toLowerCase() === currentUserName;
            const medal = s.rank === 1 ? "🥇" : s.rank === 2 ? "🥈" : s.rank === 3 ? "🥉" : `#${s.rank}`;
            return `
            <tr class="${isSelf ? "row-self" : ""}">
              <td><span class="rank-chip">${medal}</span></td>
              <td>
                <strong>${esc(s.student_name)}</strong>
                ${isSelf ? `<span class="tag" style="margin-left:6px;">You</span>` : ""}
              </td>
              <td>
                <code>${esc(s.usn_roll)}</code>
                <button class="copy-btn" type="button" title="Copy USN" data-copy="${esc(s.usn_roll)}">📋</button>
              </td>
              <td>${esc(s.student_class)}${s.section ? ` (${esc(s.section)})` : ""}</td>
              <td><strong>${s.points} pts</strong></td>
              <td>${s.accuracy_pct}% <small style="color:var(--ink-muted);">(${s.correct}/${s.attempts})</small></td>
              <td>${s.voice_pct}%</td>
              <td><div class="badge-row-left">${(s.badges || []).map((b) => `<span class="achievement-badge">${esc(b)}</span>`).join("") || "—"}</div></td>
            </tr>`;
          })
          .join("")
      : `<tr><td colspan="8" style="text-align:center; color:var(--ink-muted); padding:24px;">No students found in this class yet.</td></tr>`;

    root.innerHTML = `
      <div class="dash-header">
        <div>
          <h1>🏆 ${teacher ? (currentClass === "all" ? "All Classes Ranking" : `${esc(currentClass)} Ranking`) : `${esc(currentClass)} Student Ranking`}</h1>
          <div style="color:var(--ink-muted); font-size:0.95rem;">
            ${
              teacher
                ? "Select any class below to view its student leaderboard & badges"
                : `Showing classmates in ${esc(currentClass)} only — earn points by answering accurately and speaking aloud!`
            }
          </div>
        </div>
        <div class="dash-controls">
          ${
            teacher
              ? `<select id="ranking-class-select" class="select" style="width:auto; min-width:170px;">
                  <option value="all" ${state.teacherRankingClass === "all" ? "selected" : ""}>All Classes</option>
                  ${classes
                    .map(
                      (c) =>
                        `<option value="${esc(c)}" ${state.teacherRankingClass === c ? "selected" : ""}>${esc(c)}</option>`
                    )
                    .join("")}
                </select>`
              : `<span class="stat-pill">🔒 ${esc(currentClass)} Only</span>`
          }
          <button id="refresh-ranking-btn" class="btn btn-ghost btn-sm" type="button">↻ Refresh</button>
        </div>
      </div>

      <section class="card">
        <div class="table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Student</th>
                <th>USN / Roll No</th>
                <th>Class</th>
                <th>Points</th>
                <th>Accuracy</th>
                <th>Voice %</th>
                <th>Badges</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>
    `;

    document.getElementById("ranking-class-select")?.addEventListener("change", async (e) => {
      state.teacherRankingClass = e.target.value;
      await loadRankingView();
    });
    document.getElementById("refresh-ranking-btn")?.addEventListener("click", loadRankingView);
    root.querySelectorAll(".copy-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        navigator.clipboard?.writeText(btn.dataset.copy || "").then(() => {
          btn.textContent = "✅";
          setTimeout(() => { btn.textContent = "📋"; }, 1500);
        }).catch(() => showToast("Copy not supported in this browser."));
      });
    });
  }

  function renderStudyDetails() {
    const data = state.studyDetailsData;
    if (!data) {
      root.innerHTML = `<div class="card">Loading your study details...</div>`;
      return;
    }

    const stu = data.student || {};
    const s = data.summary || {};
    const total = s.total_attempts || 0;
    const voiceShare = total ? Math.round((s.voice_attempts / total) * 100) : 0;
    const tapShare = total ? Math.round((s.tap_attempts / total) * 100) : 0;
    const typeShare = total ? Math.round((s.type_attempts / total) * 100) : 0;

    const topicBars = (data.topics_studied || []).length
      ? data.topics_studied
          .map(
            (t) => `
          <div>
            <div class="bar-row-head">
              <span>${esc(t.topic)} <span class="tag diff">${esc(t.mastery_label)}</span></span>
              <span>${t.accuracy_pct}% (${t.correct}/${t.attempts} • ${t.questions_practiced} question(s))</span>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${t.accuracy_pct}%"></div></div>
          </div>`
          )
          .join("")
      : `<p style="color:var(--ink-muted); margin:0;">No topics studied yet. Complete a quiz to see your subject mastery!</p>`;

    const langRows = (data.languages_studied || []).length
      ? data.languages_studied
          .map(
            (l) => `
          <div class="mini-row">
            <div>
              <strong>${esc(l.name)} (${esc(l.english)})</strong>
              <div style="font-size:0.78rem; color:var(--ink-muted);">${l.attempts} attempt(s) • ${l.voice_pct}% spoken aloud</div>
            </div>
            <span class="tag">${l.accuracy_pct}% acc</span>
          </div>`
          )
          .join("")
      : `<p style="color:var(--ink-muted); margin:0;">No languages practiced yet.</p>`;

    const studiedQuestionsRows = (data.studied_questions || []).length
      ? data.studied_questions
          .map(
            (q, idx) => `
          <div class="review-item">
            <div style="flex:1;">
              <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:4px;">
                <span class="tag">${esc(q.lang_english)} • ${esc(q.topic)}</span>
                <span class="mode-pill">${q.attempts} attempt(s)</span>
                <span style="font-size:0.78rem; color:var(--ink-muted);">${formatRelTime(q.last_studied_at)}</span>
              </div>
              <div style="font-weight:700; margin-bottom:4px;">${idx + 1}. ${esc(q.question_text)}</div>
              <div style="font-size:0.84rem; color:var(--ink-muted);">
                Last response: <strong>“${esc(q.last_spoken_text)}”</strong> (${esc(q.last_mode)})
              </div>
              ${
                q.explanation
                  ? `<div style="font-size:0.84rem; color:var(--ink-muted); margin-top:4px;">💡 ${esc(q.explanation)}</div>`
                  : ""
              }
            </div>
            <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;">
              <span class="review-badge ${q.status === "Mastered" ? "ok" : "no"}">
                ${q.status === "Mastered" ? "✓ Mastered" : "🔁 Needs Revision"}
              </span>
              ${
                q.explanation
                  ? `<button class="btn btn-ghost btn-sm study-listen-btn" type="button" data-lang="${esc(q.lang)}" data-text="${esc(q.explanation)}">🔊 Listen</button>`
                  : ""
              }
            </div>
          </div>`
          )
          .join("")
      : `<div style="color:var(--ink-muted);">You haven't completed any questions yet. Head to Student Quiz to start studying!</div>`;

    const doubtsRows = (data.doubts || []).length
      ? data.doubts
          .map(
            (d) => `
          <div class="mini-row" style="align-items:flex-start;">
            <div>
              <div style="font-size:0.86rem; font-weight:700;">“${esc(d.doubt_text)}”</div>
              ${
                d.reply_text
                  ? `<div style="font-size:0.8rem; color:var(--success); margin-top:3px;">✓ ${esc(d.teacher_name)}: ${esc(d.reply_text)}</div>`
                  : `<div style="font-size:0.78rem; color:var(--accent); margin-top:3px;">⏳ Waiting for teacher reply</div>`
              }
            </div>
            <span class="tag">${esc(d.topic)}</span>
          </div>`
          )
          .join("")
      : `<div style="color:var(--ink-muted); font-size:0.9rem;">No doubts asked yet.</div>`;

    root.innerHTML = `
      <div class="dash-header">
        <div>
          <h1>📚 My Study Details</h1>
          <div style="color:var(--ink-muted); font-size:0.95rem;">
            ${esc(stu.full_name || state.studentName)}${stu.student_class ? ` • ${esc(stu.student_class)}` : ""}${stu.usn_roll ? ` • ${esc(stu.usn_roll)}` : ""} — Track how you study, topics covered & concepts mastered
          </div>
        </div>
        <div class="dash-controls">
          <button id="study-start-quiz-btn" class="btn btn-primary btn-sm" type="button">🎙️ Practice Quiz →</button>
          <button id="study-print-btn" class="btn btn-ghost btn-sm" type="button">📄 Export PDF</button>
          <button id="study-refresh-btn" class="btn btn-ghost btn-sm" type="button">↻ Refresh</button>
        </div>
      </div>

      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Class Rank & Points</div>
          <div class="kpi-value" style="color:var(--brand);">${s.class_rank ? `#${s.class_rank}` : "—"}</div>
          <div class="kpi-sub">${s.points || 0} pts${s.class_total_students ? ` out of ${s.class_total_students} in class` : ""}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Overall Accuracy</div>
          <div class="kpi-value" style="color:var(--success);">${s.accuracy_pct || 0}%</div>
          <div class="kpi-sub">${s.correct_attempts || 0}/${total} correct answers</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">How You Study (Voice)</div>
          <div class="kpi-value" style="color:var(--accent);">${s.voice_pct || 0}%</div>
          <div class="kpi-sub">${s.voice_attempts || 0} spoken • ${s.tap_attempts || 0} tap • ${s.type_attempts || 0} typed</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Active Study Time</div>
          <div class="kpi-value">${s.total_study_time_sec || 0}s</div>
          <div class="kpi-sub">Avg ${((s.avg_response_ms || 0) / 1000).toFixed(1)}s per question</div>
        </div>
      </section>


      <section class="card" style="margin-bottom:20px;">
        <div class="section-head">
          <h2>📅 7-Day Study Activity</h2>
          <span>Days you practiced this week</span>
        </div>
        <div class="heatmap-grid" aria-label="Study activity last 7 days">
          ${(() => {
            const days = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
            const now = new Date();
            const cells = [];
            const studiedDays = new Set();
            (data.studied_questions || []).forEach(q => {
              if (q.last_studied_at) {
                const d = new Date(q.last_studied_at);
                const diff = Math.floor((now - d) / 86400000);
                if (diff < 7) studiedDays.add(diff);
              }
            });
            for (let i = 6; i >= 0; i--) {
              const active = studiedDays.has(i);
              const label = i === 0 ? "Today" : i === 1 ? "Yesterday" : days[(now.getDay() - i + 7) % 7];
              cells.push(`<div class="heatmap-cell${active ? " active" : ""}" title="${label}">${label[0]}</div>`);
            }
            return cells.join("");
          })()}
        </div>
        <p style="font-size:0.8rem; color:var(--ink-muted); margin:8px 0 0;">
          ${(data.studied_questions || []).filter(q => {
            if (!q.last_studied_at) return false;
            const diff = Math.floor((new Date() - new Date(q.last_studied_at)) / 86400000);
            return diff < 7;
          }).length > 0 ? "Great consistency! Keep studying daily to build retention." : "No activity in the last 7 days. Start a quiz to light up your heatmap!"}
        </p>
      </section>

      <section class="dash-two-col">
        <div class="card">
          <h2 style="margin:0; font-family:var(--font-display); font-size:1.15rem;">🧠 How You Study (Learning Style)</h2>
          <div class="bar-list">
            <div>
              <div class="bar-row-head"><span>🎙️ Speaking Aloud (Voice)</span><span>${voiceShare}% (${s.voice_attempts || 0})</span></div>
              <div class="bar-track"><div class="bar-fill" style="width:${voiceShare}%"></div></div>
            </div>
            <div>
              <div class="bar-row-head"><span>👆 Multiple-Choice Tap</span><span>${tapShare}% (${s.tap_attempts || 0})</span></div>
              <div class="bar-track"><div class="bar-fill" style="width:${tapShare}%"></div></div>
            </div>
            <div>
              <div class="bar-row-head"><span>⌨️ Typed Answers</span><span>${typeShare}% (${s.type_attempts || 0})</span></div>
              <div class="bar-track"><div class="bar-fill" style="width:${typeShare}%"></div></div>
            </div>
          </div>
          ${
            (s.badges || []).length
              ? `<div class="badge-row-left" style="margin-top:14px;">${s.badges
                  .map((b) => `<span class="achievement-badge">${esc(b)}</span>`)
                  .join("")}</div>`
              : ""
          }
          <div class="study-tips-list">
            ${(data.recommendations || []).map((r) => `<div class="study-tip">💡 ${esc(r)}</div>`).join("")}
          </div>
        </div>

        <div class="card">
          <h2 style="margin:0; font-family:var(--font-display); font-size:1.15rem;">📖 What You Studied (By Topic)</h2>
          <div class="bar-list">${topicBars}</div>
          <h3 style="margin:20px 0 10px; font-family:var(--font-display); font-size:1rem;">🌐 Languages Practiced</h3>
          <div class="mini-list" style="margin-top:0;">${langRows}</div>
        </div>
      </section>

      <section class="card" style="margin-bottom:20px;">
        <div class="section-head">
          <h2>📝 Studied Questions & Revision Notes</h2>
          <span>${(data.studied_questions || []).length} unique question(s) studied</span>
        </div>
        <div class="review-list" style="margin:0;">${studiedQuestionsRows}</div>
      </section>

      <section class="card">
        <div class="section-head">
          <h2>🙋 Your Doubts & Teacher Explanations</h2>
          <button id="study-open-doubts-btn" class="btn btn-ghost btn-sm" type="button">Ask a Doubt →</button>
        </div>
        <div class="mini-list" style="margin-top:0;">${doubtsRows}</div>
      </section>
    `;

    document.getElementById("study-start-quiz-btn")?.addEventListener("click", () => {
      state.view = "home";
      render();
    });
    document.getElementById("study-refresh-btn")?.addEventListener("click", loadStudyDetailsView);
    document.getElementById("study-print-btn")?.addEventListener("click", () => window.print());
    document.getElementById("study-open-doubts-btn")?.addEventListener("click", async () => {
      state.view = "doubts";
      render();
      await loadDoubtsView();
    });
    root.querySelectorAll(".study-listen-btn").forEach((btn) => {
      btn.addEventListener("click", () => speakDoubtOrReply(btn.dataset.lang, btn.dataset.text));
    });
  }

  // Offline / online detection
  window.addEventListener("offline", () => {
    showToast("📵 You are offline. Quiz works but scores won't save until reconnected.");
    state.connected = false;
    if (state.view === "home") renderHome();
  });
  window.addEventListener("online", () => {
    showToast("✅ Back online! Scores are being synced.");
    bootstrap();
  });

  bootstrap();
})();
