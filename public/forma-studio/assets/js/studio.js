/* =========================================================
   FORMA Studio — workspace demo interactions
   Chat-driven edits, section toggles, undo/redo, publish.
   ========================================================= */
(function () {
  "use strict";

  var $ = function (selector, root) { return (root || document).querySelector(selector); };
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var Sites = window.FormaSites;
  if (!Sites) return;

  var Api = window.FormaApi;
  var projectId = null;
  var publishedUrl = null;
  var versions = [];
  var versionIndex = -1;

  var STORAGE_KEY = "formaStudio.v1";

  var SECTIONS = [
    { key: "hero", sel: ".pv-hero, .tv-hero", label: "الواجهة الرئيسية" },
    { key: "strip", sel: ".pv-strip", label: "شريط المميزات" },
    { key: "sub", sel: ".pv-sub", label: "المحتوى التعريفي" },
    { key: "extra", sel: ".pv-extra", label: "قسم إضافي" }
  ];

  var CATEGORIES = {
    rashfa: "مقهى مختص",
    abaq: "متجر عطور",
    ibtisama: "عيادة أسنان",
    tavola: "مطعم إيطالي",
    lina: "معرض أعمال",
    sukna: "عقارات"
  };

  /* ---------- Elements ---------- */
  var stage = $("#studioStage");
  var urlEl = $("#studioUrl");
  var liveEl = $("#studioLive");
  var badge = $("#publishBadge");
  var nameInput = $("#projectName");
  var previewPanel = $("#previewPanel");
  var expandBtn = $("#expandBtn");
  var expandBackdrop = $("#expandBackdrop");
  var undoBtn = $("#undoBtn");
  var redoBtn = $("#redoBtn");
  var tplBtn = $("#tplBtn");
  var tplMenu = $("#tplMenu");
  var chatLog = $("#chatLog");
  var chatForm = $("#chatForm");
  var chatInput = $("#chatInput");
  var chatSend = $("#chatSend");
  var chatReset = $("#chatReset");
  var suggestWrap = $("#chatSuggest");
  var secPills = $("#secPills");
  var publishBtn = $("#publishBtn");
  var publishDialog = $("#publishDialog");
  var pubProgress = $("#pubProgress");
  var pubDone = $("#pubDone");
  var pubClose = $("#pubClose");
  var pubBack = $("#pubBack");
  var pubCopy = $("#pubCopy");
  var pubCopyText = $("#pubCopyText");
  var pubStatus = $("#pubStatus");
  var pubBar = $("#pubBar");
  var pubBarWrap = $("#pubBarWrap");
  var pubUrl = $("#pubUrl");
  var pubShare = $("#pubShare");
  var toastEl = $("#toast");

  /* ---------- Helpers ---------- */
  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function absolutePublicUrl(url) {
    var value = String(url || "").trim();
    if (!value) return "";
    return /^https?:\/\//i.test(value) ? value : "https://" + value;
  }

  function syncPublishedLinks(url) {
    var value = String(url || "").trim();
    if (!value && state && Sites.data[state.site]) value = Sites.data[state.site].url;
    var full = absolutePublicUrl(value);
    if (pubUrl) {
      pubUrl.textContent = value;
      if (pubUrl.tagName === "A") {
        if (full) pubUrl.setAttribute("href", full);
        else pubUrl.removeAttribute("href");
      }
    }
    if (pubShare) {
      if (full) {
        pubShare.setAttribute("href", "https://wa.me/?text=" + encodeURIComponent("شوف موقعي: " + full));
        pubShare.hidden = false;
      } else {
        pubShare.hidden = true;
      }
    }
  }

  function apiErrorMessage(error) {
    var messages = {
      LOGIN_REQUIRED: "سجّل الدخول أولًا عشان تحفظ تعديلاتك.",
      NOT_CONFIGURED: "الذكاء الاصطناعي غير مضبوط في الاستضافة.",
      AI_FAILED: "تعذّر تنفيذ الطلب. حاول مرة ثانية.",
      RATE_LIMITED: "وصلت للحد المسموح الآن. حاول بعد قليل.",
      INSUFFICIENT_CREDITS: "رصيد البناء غير كافٍ.",
      PROJECT_BUSY: "الموقع قيد التعديل الآن. انتظر قليلًا.",
      ALREADY_RUNNING: "الموقع قيد التعديل الآن. انتظر قليلًا.",
      INVALID_INPUT: "الطلب قصير أو غير واضح — اكتبه بشكل أوضح.",
      AI_INVALID_OUTPUT: "تعذّر توليد تعديل صالح. حاول مرة ثانية.",
      FILE_VALIDATION_FAILED: "الموقع كبير على التعديل الواحد. اطلب تعديلًا أصغر.",
      PUBLISH_FAILED: "تعذّر النشر. تأكد إن الموقع مبني ثم حاول مرة ثانية.",
      SLUG_TAKEN: "الرابط مستخدم. غيّر اسم المشروع وحاول مرة ثانية.",
    };
    return messages[error && error.code] || "حدث خطأ: " + (error && error.message ? error.message : "حاول مرة ثانية");
  }

  function autoName(key) {
    return "موقع " + Sites.data[key].name;
  }

  function siteDefaults(key) {
    var safeKey = Sites.data[key] ? key : "rashfa";
    return {
      site: safeKey,
      wa: false,
      light: false,
      promo: false,
      hidden: {},
      name: autoName(safeKey),
      nameAuto: true
    };
  }

  function sanitize(raw) {
    if (!raw || typeof raw !== "object") return siteDefaults("rashfa");
    var key = Sites.data[raw.site] ? raw.site : "rashfa";
    var next = siteDefaults(key);
    next.wa = !!raw.wa;
    next.light = !!raw.light;
    next.promo = !!raw.promo;
    if (raw.hidden && typeof raw.hidden === "object") {
      SECTIONS.forEach(function (sec) {
        if (raw.hidden[sec.key]) next.hidden[sec.key] = true;
      });
    }
    if (typeof raw.name === "string" && raw.name.trim()) {
      next.name = raw.name.trim().slice(0, 40);
      next.nameAuto = !!raw.nameAuto;
    }
    return next;
  }

  /* ---------- State & persistence ---------- */
  var saved = null;
  try { saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null"); } catch (err) { saved = null; }

  var state = sanitize(saved && saved.state);
  var published = !!(saved && saved.published);

  var params = new URLSearchParams(window.location.search);
  var paramSite = params.get("site");
  if (paramSite && Sites.data[paramSite]) {
    state = siteDefaults(paramSite);
    published = false;
  }

  var undoStack = [];
  var redoStack = [];
  var liveTimer = null;

  function persist() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: state, published: published }));
    } catch (err) { /* storage unavailable — demo still works */ }
  }

  /* ---------- Toast ---------- */
  var toastTimer = null;
  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove("is-visible");
    }, 2600);
  }

  /* ---------- Live pill ---------- */
  function renderLive() {
    if (!liveEl) return;
    liveEl.innerHTML = '<i class="live-dot" aria-hidden="true"></i> ' + (published ? "منشور" : "معاينة حية");
  }
  function flashLive(label) {
    if (!liveEl) return;
    liveEl.innerHTML = '<i class="live-dot" aria-hidden="true"></i> ' + esc(label);
    window.clearTimeout(liveTimer);
    liveTimer = window.setTimeout(renderLive, 1900);
  }

  /* ---------- Render ---------- */
  function render() {
    var site = Sites.data[state.site] || Sites.data.rashfa;

    if (
      stage.dataset.mounted !== state.site &&
      String(stage.dataset.mounted || "").indexOf("remote:") !== 0
    ) {
      stage.classList.add("is-fading");
      Sites.mount(stage, state.site);
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () { stage.classList.remove("is-fading"); });
      });
    }

    var root = stage.querySelector(".pv");
    if (root) {
      root.classList.toggle("pv--light", !!state.light);

      var wa = root.querySelector(".pv-wa");
      if (state.wa && !wa) root.insertAdjacentHTML("beforeend", Sites.whatsapp());
      else if (!state.wa && wa) wa.remove();

      var promo = root.querySelector(".pv-promo");
      if (state.promo && !promo) root.insertAdjacentHTML("afterbegin", Sites.promo());
      else if (!state.promo && promo) promo.remove();

      SECTIONS.forEach(function (sec) {
        var el = root.querySelector(sec.sel);
        if (el) el.style.display = state.hidden[sec.key] ? "none" : "";
      });
    }

    if (urlEl) urlEl.textContent = site.url;
    syncPublishedLinks(publishedUrl || site.url);
    if (nameInput && document.activeElement !== nameInput) nameInput.value = state.name;
    document.title = state.name + " — استوديو فورما";

    if (badge) {
      badge.textContent = published ? "منشور" : "مسودة";
      badge.classList.toggle("is-live", published);
      badge.classList.toggle("is-draft", !published);
    }
    renderLive();

    $$(".sec-pill", secPills).forEach(function (btn) {
      var on = !state.hidden[btn.dataset.section];
      btn.classList.toggle("is-on", on);
      btn.classList.toggle("is-off", !on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });

    $$(".tpl-opt", tplMenu).forEach(function (btn) {
      var active = btn.dataset.tpl === state.site;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", active ? "true" : "false");
    });

    updateHistoryButtons();
  }

  /* ---------- History ---------- */
  function commit(patch) {
    var previousSite = state.site;
    undoStack.push(clone(state));
    if (undoStack.length > 50) undoStack.shift();
    redoStack.length = 0;
    Object.assign(state, patch);
    if (state.site !== previousSite) published = false;
    render();
    persist();
    flashLive("تم التحديث ✓");
  }

  function updateHistoryButtons() {
    var real = Boolean(projectId && versions.length);
    if (undoBtn) undoBtn.disabled = real ? versionIndex <= 0 : undoStack.length === 0;
    if (redoBtn) {
      redoBtn.disabled = real
        ? versionIndex >= versions.length - 1
        : redoStack.length === 0;
    }
  }

  function setVersions(list) {
    versions = (list || [])
      .slice()
      .sort(function (a, b) { return a.versionNumber - b.versionNumber; });
    versionIndex = versions.length ? versions.length - 1 : -1;
    updateHistoryButtons();
  }

  function refreshVersions(id) {
    if (!Api || !id) return Promise.resolve(null);
    return Api.getProject(id).then(function (data) {
      setVersions(data.versions);
      return data.versions;
    }).catch(function () { return null; });
  }

  function restoreVersion(targetIndex) {
    if (!Api || !projectId || !versions[targetIndex]) return;
    var target = versions[targetIndex];
    if (chatBusy) {
      toast("الاستوديو مشغول الآن — انتظر شوي");
      return;
    }
    setChatBusy(true);
    Api.restoreVersion(projectId, target.id)
      .then(function () {
        versionIndex = targetIndex;
        setChatBusy(false);
        updateHistoryButtons();
        addMessage("assistant", esc("رجّعت الموقع للنسخة رقم " + target.versionNumber + " ✅"));
        return loadRemotePreview(projectId);
      })
      .catch(function (error) {
        setChatBusy(false);
        toast(apiErrorMessage(error));
      });
  }

  function undo() {
    if (projectId && versions.length) {
      if (versionIndex > 0) restoreVersion(versionIndex - 1);
      return;
    }
    if (!undoStack.length) return;
    redoStack.push(clone(state));
    state = undoStack.pop();
    render();
    persist();
    flashLive("تم التراجع ↩");
  }

  function redo() {
    if (projectId && versions.length) {
      if (versionIndex < versions.length - 1) restoreVersion(versionIndex + 1);
      return;
    }
    if (!redoStack.length) return;
    undoStack.push(clone(state));
    state = redoStack.pop();
    render();
    persist();
    flashLive("تمت الإعادة ↪");
  }

  function switchTemplate(key) {
    if (!Sites.data[key]) return false;
    var patch = { site: key, wa: false, light: false, promo: false, hidden: {} };
    if (state.nameAuto) patch.name = autoName(key);
    commit(patch);
    return true;
  }

  function switchTemplateWithBackend(key) {
    if (!Sites.data[key]) return false;
    if (!Api || !projectId) return switchTemplate(key);
    if (key === state.site) {
      toast("قالب «" + Sites.data[key].name + "» هو المفتوح حاليًا");
      return false;
    }
    var templateName = Sites.data[key].name;
    sendChat(
      "بدّل تصميم الموقع إلى نمط قالب «" +
        templateName +
        "» مع الحفاظ على المحتوى والأقسام.",
      function () {
        state.site = key;
        render();
        persist();
        toast("تم اختيار قالب " + templateName);
      },
    );
    return true;
  }

  function commitName() {
    var value = nameInput.value.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!value) {
      nameInput.value = state.name;
      document.title = state.name + " — استوديو فورما";
      return;
    }
    if (value === state.name) {
      nameInput.value = value;
      return;
    }
    commit({ name: value, nameAuto: false });
    if (projectId && Api) {
      Api.renameProject(projectId, value).catch(function (error) {
        toast(apiErrorMessage(error));
      });
    }
  }

  if (nameInput) {
    nameInput.addEventListener("input", function () {
      var value = nameInput.value.trim();
      if (value) document.title = value + " — استوديو فورما";
    });
    nameInput.addEventListener("change", commitName);
    nameInput.addEventListener("blur", commitName);
    nameInput.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        nameInput.blur();
      }
    });
  }

  /* ---------- Chat rendering ---------- */
  function scrollChat() {
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  function addMessage(role, html) {
    var msg = document.createElement("div");
    msg.className = "msg msg--" + role;
    if (role === "assistant") {
      msg.innerHTML =
        '<span class="msg-avatar" aria-hidden="true"><svg viewBox="0 0 48 48"><use href="#i-mascot"/></svg></span>' +
        '<div class="msg-bubble">' + html + "</div>";
    } else {
      msg.innerHTML = '<div class="msg-bubble">' + html + "</div>";
    }
    chatLog.appendChild(msg);
    scrollChat();
    return msg;
  }

  function addTyping() {
    var msg = document.createElement("div");
    msg.className = "msg msg--assistant msg--typing";
    msg.setAttribute("aria-hidden", "true");
    msg.innerHTML =
      '<span class="msg-avatar"><svg viewBox="0 0 48 48"><use href="#i-mascot"/></svg></span>' +
      '<div class="msg-bubble typing-bubble"><i></i><i></i><i></i></div>';
    chatLog.appendChild(msg);
    scrollChat();
    return msg;
  }

  function welcomeHtml() {
    var site = Sites.data[state.site];
    return (
      "أهلًا فيك 👋 أنا مساعد فورما. موقع <b>«" + esc(site.name) + "»</b> جاهز قدامك — اطلب أي تعديل بلغتك وأطبّقه على طول." +
      '<span class="msg-tip">جرّب: «أضف زر واتساب» أو «ألوان أفتح» أو «بدّل إلى عطور».</span>'
    );
  }

  function resetChat() {
    chatLog.innerHTML = "";
    addMessage("assistant", welcomeHtml());
  }

  var chatBusy = false;
  function setChatBusy(value) {
    chatBusy = value;
    if (chatSend) chatSend.disabled = value;
    $$(".suggest-chip", suggestWrap).forEach(function (btn) { btn.disabled = value; });
  }

  function shakeChat() {
    if (!chatForm) return;
    chatForm.classList.remove("is-shake");
    void chatForm.offsetWidth;
    chatForm.classList.add("is-shake");
    window.setTimeout(function () { chatForm.classList.remove("is-shake"); }, 450);
  }

  function sendChat(raw, onDone) {
    if (!Api || chatBusy) return;
    var text = String(raw == null ? "" : raw).trim();
    if (!text) {
      shakeChat();
      if (chatInput) chatInput.focus();
      toast("اكتب طلبك أولًا ✨");
      return;
    }

    setChatBusy(true);
    if (chatInput) chatInput.value = "";
    addMessage("user", esc(text));
    var typing = addTyping();
    var bubble = typing.querySelector(".msg-bubble");

    function onEvent(event) {
      if (!event || event.type !== "status" || !bubble) return;
      if (event.status === "planning") bubble.textContent = "أقرأ طلبك وأرتّب التعديل…";
      else if (event.status === "writing") bubble.textContent = "أكتب ملفات الموقع…";
      else if (event.status === "saving") bubble.textContent = "أحفظ النسخة الجديدة…";
    }

    var chain = projectId
      ? Api.chat(projectId, text, onEvent)
      : Api.createProject(text).then(function (project) {
          projectId = project.id;
          Api.setActiveProject(project.id);
          return Api.chat(project.id, null, onEvent);
        });

    chain
      .then(function (result) {
        typing.remove();
        setChatBusy(false);
        addMessage("assistant", esc((result && result.summary) || "تم التنفيذ ✨"));
        if (typeof onDone === "function") {
          try { onDone(result); } catch (err) { /* keep the chat responsive */ }
        }
        return loadRemotePreview(projectId).then(function (data) {
          return refreshVersions(projectId).then(function () { return data; });
        });
      })
      .catch(function (error) {
        typing.remove();
        setChatBusy(false);
        if (error && error.code === "LOGIN_REQUIRED") return;
        toast(apiErrorMessage(error));
        addMessage("assistant", esc(apiErrorMessage(error)));
      });
  }

  function handleUserMessage(raw) {
    sendChat(raw);
  }

  /* ---------- Language understanding ---------- */
  function normalize(text) {
    return String(text || "")
      .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[\u200e\u200f]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  var RESET_RE = /(استعاده|ارجع للاصل|ارجع للوضع|رجعه للاصل|رجع للاصل|رجع الموقع|الوضع الاصلي|شكله الاصلي|الغي التعديلات|الغ التعديلات|شيل التعديلات|احذف التعديلات|(شيل|احذف|امسح|ازل) كل|ريست|reset|من الصفر|ابدا من جديد|ابدأ من جديد|استرجع|ارجع كل شي)/;
  var REMOVE_RE = /(احذف|شيل|ازل|ازيل|الغي|ازاله|بدون|امسح|remove|delete)/;
  var WA_RE = /واتساب|whatsapp|واتس اب|وتس اب/;
  var PROMO_RE = /شريط(?!\s*(المميزات|الميزات|الثقه|الضمان|المحتوي|الاسفل|الاعلي))|خصم|برومو|بانر|promo|banner|(^| )عرضا?( |$)/;
  var DARK_RE = /غامق|اغمق|داكن|dark|الوان (الاصلي|الاصليه|الغامقه)|لون (الاصلي|الغامق)|(ارجع|رجع) (لي )?(الالوان|اللون)/;
  var LIGHT_RE = /الوان (افتح|فاتحه|فاتح|خفيفه|خفيف|ابيض|لايت)|لون (فاتح|فاتحه|خفيف|ابيض)|(^| )(فاتح|فاتحه|لايت|ابيض|light)( |$)/;
  var OPEN_LIGHT_RE = /(^| )افتح( |$)/;
  var COLORS_RE = /(الوان|لون|الشكل|التصميم)/;

  function tag(label) {
    return '<span class="msg-tag">✓ ' + esc(label) + "</span>";
  }

  function otherNames(key) {
    return Sites.order
      .filter(function (item) { return item !== key; })
      .map(function (item) { return "«" + esc(Sites.data[item].name) + "»"; })
      .join("، ");
  }

  function detectSite(raw, normalized) {
    var rawKey = Sites.detect(raw);
    if (rawKey) return rawKey;

    var rules = [
      [/رشفه|مقهي|قهوه|كافيه|كوفي|coffee|cafe/, "rashfa"],
      [/عبق|عطر|بخور|perfume|fragrance/, "abaq"],
      [/ابتسامه|اسنان|عياده|طبيب|dental|clinic/, "ibtisama"],
      [/تافولا|مطعم|ايطالي|طعام|بيتزا|restaurant|food/, "tavola"],
      [/لينا|معرض|اعمال|مصمم|بورتفوليو|portfolio|designer/, "lina"],
      [/سكني|عقار|شقه|فيلا|بيت|real estate|property/, "sukna"]
    ];
    for (var i = 0; i < rules.length; i++) {
      if (rules[i][0].test(normalized)) return rules[i][1];
    }
    return null;
  }

  function interpret(raw) {
    var t = normalize(raw);

    /* 1) Restore original template look & sections */
    if (RESET_RE.test(t)) {
      var hasEdits = state.wa || state.light || state.promo || Object.keys(state.hidden).length > 0;
      if (!hasEdits) {
        return "الموقع بأصله وألوانه الأساسية أصلًا 👌 قل لي وش تحب نغيّر؟";
      }
      commit({ wa: false, light: false, promo: false, hidden: {} });
      return "رجّعت لك الموقع لشكله الأصلي ✨ كل شيء صار مثل البداية." + tag("تمت الاستعادة");
    }

    /* 2) Direct edits: WhatsApp, promo bar, lighter/darker colors */
    var removal = REMOVE_RE.test(t);
    var saysWa = WA_RE.test(t);
    var saysPromo = PROMO_RE.test(t);
    var saysDark = DARK_RE.test(t);
    var saysLight = !saysDark && (
      LIGHT_RE.test(t) ||
      (OPEN_LIGHT_RE.test(t) && COLORS_RE.test(t)) ||
      t === "افتح"
    );

    if (saysWa || saysPromo || saysLight || saysDark) {
      var patch = {};
      var changed = false;
      var parts = [];
      var notes = [];

      if (saysWa) {
        if (removal) {
          if (state.wa) { patch.wa = false; changed = true; parts.push("شلت زر واتساب من الموقع 🧹"); }
          else notes.push("ما فيه زر واتساب أصلًا عشان أشيله 🤷");
        } else if (!state.wa) {
          patch.wa = true; changed = true;
          parts.push("أضفت زر واتساب للزوار 💬");
        } else {
          notes.push("زر واتساب موجود أصلًا 👍");
        }
      }

      if (saysPromo) {
        if (removal) {
          if (state.promo) { patch.promo = false; changed = true; parts.push("شلت شريط العرض من أعلى الموقع 🧹"); }
          else notes.push("ما فيه شريط عرض أصلًا عشان أشيله 🤷");
        } else if (!state.promo) {
          patch.promo = true; changed = true;
          parts.push("أضفت شريط عرض أعلى الموقع 🏷️");
        } else {
          notes.push("شريط العرض موجود أصلًا 👍");
        }
      }

      if (saysLight) {
        if (removal) {
          if (state.light) {
            patch.light = false; changed = true;
            parts.push("رجّعت الألوان الأصلية بدل الفاتحة 🎨");
          } else {
            notes.push("الألوان الأصلية مطبّقة أصلًا 👍");
          }
        } else if (!state.light) {
          patch.light = true; changed = true;
          parts.push("غيّرت الألوان لألوان أفتح 🎨");
        } else {
          notes.push("الألوان فاتحة أصلًا 😉 تقدر ترجّعها بـ«ألوان أغمق».");
        }
      } else if (saysDark) {
        if (state.light) {
          patch.light = false; changed = true;
          parts.push("رجّعت الألوان الأصلية 🎨");
        } else {
          notes.push("الألوان الأصلية مطبّقة أصلًا 👍");
        }
      }

      if (changed) commit(patch);
      var reply = parts.concat(notes).join(" ");
      if (changed) {
        reply += tag("تم التعديل");
        if (patch.light === true) reply += '<span class="msg-tip">ملاحظة: بعض القوالب الداكنة يصير شكلها أفتح وأهدأ.</span>';
      }
      return reply;
    }

    /* 3) Switch to another template */
    var key = detectSite(raw, t);
    if (key) {
      if (key === state.site) {
        return "قالب <b>«" + esc(Sites.data[key].name) + "»</b> هو المفتوح حاليًا 😉 جرّب قالب ثاني مثل «بدّل إلى عطور» أو «بدّل إلى مطعم».";
      }
      var newName = Sites.data[key].name;
      switchTemplate(key);
      return (
        "تمام! فتحت لك قالب <b>«" + esc(newName) + "»</b> — " + CATEGORIES[key] + "، وبدأت بتصميم نظيف ✨" +
        '<span class="msg-tip">جرّب: «أضف زر واتساب» أو «شريط عرض» أو «ألوان أفتح».</span>'
      );
    }

    /* 4) Helpful fallbacks */
    if (/قالب|قوالب/.test(t)) {
      return (
        "عندنا ٦ قوالب جاهزة: <b>رَشفة</b> (مقهى)، <b>عَبق</b> (عطور)، <b>ابتسامة</b> (أسنان)، <b>تافولا</b> (مطعم)، <b>لينا</b> (أعمال)، <b>سُكنى</b> (عقارات)." +
        '<span class="msg-tip">قل مثلًا: «بدّل إلى عطور» أو اختر من زر «القوالب» فوق.</span>'
      );
    }

    if (/شريط (المميزات|الميزات|الثقه|الضمان)|(اخف|اخفي|اظهر|شيل|احذف|الغي) (قسم|الواجهه|المحتوي|الاقسام)/.test(t)) {
      return (
        "تقدر تتحكم بكل قسم بضغطة وحدة من أزرار <b>«أقسام الصفحة»</b> تحت المعاينة 👇" +
        '<span class="msg-tip">اضغط على أي قسم عشان تخفيه أو ترجّعه، والتراجع متاح دائمًا.</span>'
      );
    }

    return (
      "ما وصلني طلب واضح 🤔" +
      '<span class="msg-tip">جرّب أحد هذي: «أضف زر واتساب»، «ألوان أفتح»، «شريط عرض»، «بدّل إلى مطعم»، أو «استعادة الأصل».</span>'
    );
  }

  /* ---------- Chat events ---------- */
  if (chatForm) {
    chatForm.addEventListener("submit", function (event) {
      event.preventDefault();
      handleUserMessage(chatInput.value);
    });
  }

  if (suggestWrap) {
    suggestWrap.addEventListener("click", function (event) {
      var chip = event.target.closest(".suggest-chip");
      if (!chip || chip.disabled) return;
      handleUserMessage(chip.dataset.say || chip.textContent);
    });
  }

  if (chatReset) {
    chatReset.addEventListener("click", function () {
      if (chatBusy) return;
      resetChat();
      toast("بدأنا محادثة جديدة ✨");
      if (chatInput) chatInput.focus({ preventScroll: true });
    });
  }

  /* ---------- Section toggles ---------- */
  if (secPills) {
    secPills.addEventListener("click", function (event) {
      var btn = event.target.closest(".sec-pill");
      if (!btn) return;
      var key = btn.dataset.section;
      var sec = null;
      for (var i = 0; i < SECTIONS.length; i++) {
        if (SECTIONS[i].key === key) { sec = SECTIONS[i]; break; }
      }
      if (!sec) return;

      var hidden = clone(state.hidden);
      var hiding = !hidden[key];

      if (projectId && Api) {
        var hints = {
          hero: "الواجهة الرئيسية (أول قسم في الصفحة)",
          strip: "شريط المميزات (الشريط القصير بعد الواجهة)",
          sub: "المحتوى التعريفي (قسم المحتوى الرئيسي)",
          extra: "القسم الإضافي (آخر قسم في الصفحة)",
        };
        sendChat(
          (hiding ? "أخفِ " : "أظهر ") + (hints[key] || sec.label) + " من الموقع",
          function () {
            var nextHidden = clone(state.hidden);
            if (hiding) nextHidden[key] = true;
            else delete nextHidden[key];
            state.hidden = nextHidden;
            render();
            persist();
            toast(
              hiding
                ? "أخفيت «" + sec.label + "» من المعاينة"
                : "أظهرت «" + sec.label + "» في المعاينة",
            );
          },
        );
        return;
      }

      if (hiding) hidden[key] = true;
      else delete hidden[key];

      commit({ hidden: hidden });
      toast(hiding ? "أخفيت «" + sec.label + "» من المعاينة" : "أظهرت «" + sec.label + "» في المعاينة");
    });
  }

  /* ---------- Template menu ---------- */
  function setTplMenu(open) {
    if (!tplBtn || !tplMenu) return;
    tplBtn.setAttribute("aria-expanded", open ? "true" : "false");
    tplMenu.hidden = !open;
    if (open) {
      var active = $(".tpl-opt.is-active", tplMenu) || $(".tpl-opt", tplMenu);
      if (active) active.focus({ preventScroll: true });
    }
  }

  if (tplBtn && tplMenu) {
    tplBtn.addEventListener("click", function () {
      setTplMenu(tplMenu.hidden);
    });

    tplMenu.addEventListener("click", function (event) {
      var option = event.target.closest(".tpl-opt");
      if (!option) return;
      var key = option.dataset.tpl;
      setTplMenu(false);
      if (!Sites.data[key]) return;

      if (projectId && Api) {
        if (key === state.site) {
          toast("قالب «" + Sites.data[key].name + "» هو المفتوح حاليًا");
          tplBtn.focus({ preventScroll: true });
          return;
        }
        switchTemplateWithBackend(key);
        tplBtn.focus({ preventScroll: true });
        return;
      }

      if (key === state.site) {
        toast("قالب «" + Sites.data[key].name + "» هو المفتوح حاليًا");
        tplBtn.focus({ preventScroll: true });
        return;
      }
      switchTemplate(key);
      addMessage(
        "assistant",
        "بدّلت الموقع إلى قالب <b>«" + esc(Sites.data[key].name) + "»</b> ✨" +
        '<span class="msg-tip">جرّب: «أضف زر واتساب» أو «ألوان أفتح» أو «شريط عرض».</span>'
      );
      toast("تم اختيار قالب " + Sites.data[key].name);
      tplBtn.focus({ preventScroll: true });
    });

    tplMenu.addEventListener("keydown", function (event) {
      var options = $$(".tpl-opt", tplMenu);
      var index = options.indexOf(document.activeElement);
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        var next = event.key === "ArrowDown" ? index + 1 : index - 1;
        if (next < 0) next = options.length - 1;
        if (next >= options.length) next = 0;
        options[next].focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        options[0].focus();
      } else if (event.key === "End") {
        event.preventDefault();
        options[options.length - 1].focus();
      } else if (event.key === "Escape") {
        event.preventDefault();
        setTplMenu(false);
        tplBtn.focus({ preventScroll: true });
      }
    });

    document.addEventListener("click", function (event) {
      if (tplMenu.hidden) return;
      if (event.target.closest(".tpl-wrap")) return;
      setTplMenu(false);
    });
  }

  /* ---------- Expand preview ---------- */
  function setExpanded(open) {
    if (!previewPanel || !expandBtn || !expandBackdrop) return;
    previewPanel.classList.toggle("is-expanded", open);
    expandBackdrop.hidden = !open;
    document.body.classList.toggle("has-expanded", open);
    expandBtn.setAttribute("aria-pressed", open ? "true" : "false");
    expandBtn.setAttribute("aria-label", open ? "إغلاق تكبير المعاينة" : "تكبير المعاينة");
    expandBtn.title = open ? "إغلاق التكبير" : "تكبير المعاينة";
    window.requestAnimationFrame(function () { Sites.fit(stage); });
    window.setTimeout(function () { Sites.fit(stage); }, reduceMotion ? 0 : 280);
  }

  if (expandBtn) {
    expandBtn.addEventListener("click", function () {
      setExpanded(!previewPanel.classList.contains("is-expanded"));
    });
  }
  if (expandBackdrop) {
    expandBackdrop.addEventListener("click", function () { setExpanded(false); });
  }

  /* ---------- Undo / redo ---------- */
  if (undoBtn) undoBtn.addEventListener("click", undo);
  if (redoBtn) redoBtn.addEventListener("click", redo);

  /* ---------- Publish flow ---------- */
  var pubTimers = [];
  var PUB_STEPS = [
    { pct: 12, status: "نرتّب ملفات الموقع…", active: 0 },
    { pct: 46, status: "نرفع الصور والخطوط…", active: 1 },
    { pct: 82, status: "نجهّز الرابط ونفحص كل شيء…", active: 2 },
    { pct: 100, status: "اكتمل — جاهز للانطلاق 🚀", active: -1 }
  ];

  function clearPubTimers() {
    pubTimers.forEach(window.clearTimeout);
    pubTimers = [];
  }

  function resetPubUI() {
    if (!pubProgress || !pubDone) return;
    if (publishDialog) publishDialog.setAttribute("aria-labelledby", "pubTitle");
    pubProgress.hidden = false;
    pubDone.hidden = true;
    if (pubBar) pubBar.style.width = "0%";
    if (pubBarWrap) pubBarWrap.setAttribute("aria-valuenow", "0");
    if (pubStatus) pubStatus.textContent = "نرتّب ملفات الموقع…";
    $$(".pub-steps span", publishDialog).forEach(function (step) {
      step.classList.remove("is-active", "is-done");
    });
  }

  function showPubDone() {
    clearPubTimers();
    if (!pubProgress || !pubDone) return;
    if (publishDialog) publishDialog.setAttribute("aria-labelledby", "pubDoneTitle");
    pubProgress.hidden = true;
    pubDone.hidden = false;
    syncPublishedLinks(publishedUrl || Sites.data[state.site].url);

    var firstTime = !published;
    if (firstTime) {
      published = true;
      persist();
      render();
      addMessage(
        "assistant",
        "تم نشر موقعك على <b dir=\"ltr\">" + esc(publishedUrl || Sites.data[state.site].url) + "</b> 🎉 أي تعديل تجيبه من هنا ينتشر على طول." + tag("تم النشر")
      );
    } else {
      render();
    }
    if (pubCopy) pubCopy.focus({ preventScroll: true });
  }

  function startPublishing() {
    resetPubUI();
    var stepDelay = reduceMotion ? 140 : 620;
    PUB_STEPS.forEach(function (step, index) {
      pubTimers.push(window.setTimeout(function () {
        if (pubBar) pubBar.style.width = step.pct + "%";
        if (pubBarWrap) pubBarWrap.setAttribute("aria-valuenow", String(step.pct));
        if (pubStatus) pubStatus.textContent = step.status;
        $$(".pub-steps span", publishDialog).forEach(function (chip, chipIndex) {
          chip.classList.toggle("is-active", chipIndex === step.active);
          chip.classList.toggle("is-done", step.active === -1 || chipIndex < step.active);
        });
      }, stepDelay * index));
    });

    if (!projectId || !Api) {
      pubTimers.push(window.setTimeout(showPubDone, stepDelay * PUB_STEPS.length + (reduceMotion ? 80 : 380)));
      return;
    }

    Api.publish(projectId, state.name).then(function (data) {
      clearPubTimers();
      publishedUrl = data && data.publication ? data.publication.url : null;
      if (pubBar) pubBar.style.width = "100%";
      if (pubBarWrap) pubBarWrap.setAttribute("aria-valuenow", "100");
      if (pubStatus) pubStatus.textContent = "اكتمل — جاهز للانطلاق 🚀";
      showPubDone();
    }).catch(function (error) {
      clearPubTimers();
      closePublish();
      toast(apiErrorMessage(error));
      addMessage("assistant", esc(apiErrorMessage(error)));
    });
  }

  function openPublish() {
    if (!publishDialog) return;
    clearPubTimers();
    if (typeof publishDialog.showModal === "function") {
      if (!publishDialog.open) publishDialog.showModal();
    } else {
      publishDialog.setAttribute("open", "");
    }
    if (published) showPubDone();
    else startPublishing();
  }

  function closePublish() {
    if (!publishDialog) return;
    clearPubTimers();
    if (typeof publishDialog.close === "function" && publishDialog.open) publishDialog.close();
    else publishDialog.removeAttribute("open");
  }

  if (publishBtn) publishBtn.addEventListener("click", openPublish);
  if (pubClose) pubClose.addEventListener("click", closePublish);
  if (pubBack) pubBack.addEventListener("click", closePublish);

  if (publishDialog) {
    publishDialog.addEventListener("close", clearPubTimers);
    publishDialog.addEventListener("cancel", clearPubTimers);
    publishDialog.addEventListener("click", function (event) {
      if (event.target === publishDialog) closePublish();
    });
  }

  function legacyCopy(text) {
    try {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "0";
      area.style.insetInlineStart = "-9999px";
      document.body.appendChild(area);
      area.select();
      area.setSelectionRange(0, area.value.length);
      var ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  if (pubCopy) {
    pubCopy.addEventListener("click", function () {
      var url = publishedUrl || Sites.data[state.site].url;
      Promise.resolve(copyText(url)).then(function (ok) {
        if (ok) {
          toast("تم نسخ الرابط ✨");
          if (pubCopyText) {
            pubCopyText.textContent = "تم النسخ ✓";
            window.setTimeout(function () { pubCopyText.textContent = "انسخ الرابط"; }, 2000);
          }
        } else {
          toast("انسخ الرابط يدويًا: " + url);
        }
      });
    });
  }

  /* ---------- Global keyboard shortcuts ---------- */
  document.addEventListener("keydown", function (event) {
    var target = event.target;
    var tagName = target && target.tagName ? target.tagName.toLowerCase() : "";
    var typing = tagName === "input" || tagName === "textarea" || (target && target.isContentEditable);
    var mod = event.ctrlKey || event.metaKey;
    var key = event.key ? event.key.toLowerCase() : "";

    if (mod && key === "z" && !typing) {
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
      return;
    }
    if (mod && key === "y" && !typing) {
      event.preventDefault();
      redo();
      return;
    }
    if (event.key === "Escape") {
      if (publishDialog && publishDialog.hasAttribute("open")) return;
      if (tplMenu && !tplMenu.hidden) {
        setTplMenu(false);
        if (tplBtn) tplBtn.focus({ preventScroll: true });
        return;
      }
      if (previewPanel && previewPanel.classList.contains("is-expanded")) {
        setExpanded(false);
      }
    }
  });

  function mountGeneratedPreview(html) {
    if (!stage || !html) return;
    stage.classList.add("is-fading");
    stage.innerHTML = "";
    var frame = document.createElement("iframe");
    frame.setAttribute("title", state.name + " — معاينة الموقع");
    frame.setAttribute("sandbox", "allow-scripts allow-forms allow-popups");
    frame.style.cssText = "width:1200px;height:800px;border:0;display:block;background:#fff";
    frame.srcdoc = html;
    stage.appendChild(frame);
    stage.dataset.mounted = "remote:" + (projectId || "local");
    Sites.fit(stage);
    window.requestAnimationFrame(function () {
      stage.classList.remove("is-fading");
    });
  }

  function loadRemotePreview(id) {
    if (!Api || !id) return Promise.resolve(null);
    return Api.preview(id).then(function (data) {
      mountGeneratedPreview(data.html);
      return data;
    }).catch(function (error) {
      if (error && error.code === "PREVIEW_EMPTY") return null;
      toast(apiErrorMessage(error));
      return null;
    });
  }

  function renderRemoteMessages(messages) {
    if (!chatLog) return;
    chatLog.innerHTML = "";
    if (!messages || !messages.length) {
      addMessage("assistant", welcomeHtml());
      return;
    }
    messages.forEach(function (message) {
      var html = esc(message.content).replace(/\n/g, "<br>");
      addMessage(message.role, html);
    });
    scrollChat();
  }

  function applyProjectBundle(data) {
    if (!data || !data.project) return;
    projectId = data.project.id;
    Api.setActiveProject(projectId);
    state.name = data.project.name || state.name;
    state.nameAuto = false;
    published =
      data.project.status === "published" ||
      Boolean(data.publication && data.publication.status === "published");
    publishedUrl =
      data.publication && data.publication.status === "published"
        ? data.publication.url
        : null;
    setVersions(data.versions);
    render();
    renderRemoteMessages(data.messages);
    if (data.hasFiles) return loadRemotePreview(projectId);
    return null;
  }

  function bootstrap() {
    if (!Api) return;
    var params = new URLSearchParams(window.location.search);
    var fromQuery = params.get("project");
    if (fromQuery) {
      projectId = fromQuery;
      Api.setActiveProject(projectId);
    }

    Api.session().then(function (data) {
      if (!data || !data.authenticated) {
        window.location.assign("/login?next=" + encodeURIComponent("/studio"));
        var error = new Error("login required");
        error.code = "LOGIN_REQUIRED";
        throw error;
      }

      if (projectId) {
        return Api.getProject(projectId).then(applyProjectBundle).catch(function (error) {
          if (error && error.status === 404) {
            projectId = null;
            Api.setActiveProject(null);
            return null;
          }
          throw error;
        });
      }

      var draft = Api.takeDraft();
      if (draft) {
        return Api.generate(draft, null, function () {}).then(function (generated) {
          Api.takeDraft();
          window.location.replace(
            "/studio?project=" + encodeURIComponent(generated.project.id),
          );
          return null;
        });
      }

      return Api.listProjects().then(function (projects) {
        if (!projects || !projects.length) return null;
        projectId = projects[0].id;
        Api.setActiveProject(projectId);
        return Api.getProject(projectId).then(applyProjectBundle);
      });
    }).catch(function (error) {
      if (error && error.code === "LOGIN_REQUIRED") return;
      toast(apiErrorMessage(error));
    });
  }

  /* ---------- Init ---------- */
  $$(".tpl-opt", tplMenu).forEach(function (btn) {
    btn.setAttribute("role", "menuitemradio");
    btn.setAttribute("aria-checked", "false");
  });

  resetChat();
  render();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { Sites.fit(stage); });
  }
  window.addEventListener("load", function () { Sites.fit(stage); });
  window.addEventListener("resize", function () { Sites.fit(stage); });
  bootstrap();
})();
