/* =========================================================
   FORMA — landing interactions
   ========================================================= */
(function () {
  "use strict";

  var $ = function (selector, root) { return (root || document).querySelector(selector); };
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var Sites = window.FormaSites;

  /* ---------- Toast ---------- */
  var toastEl = $("#toast");
  var toastTimer = null;
  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove("is-visible");
    }, 3000);
  }

  /* ---------- Sticky header ---------- */
  var header = $("#siteHeader");
  function updateHeader() {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", updateHeader, { passive: true });
  updateHeader();

  /* ---------- Mobile menu ---------- */
  var menuToggle = $("#menuToggle");
  var mobileMenu = $("#mobileMenu");

  function setMenu(open) {
    if (!menuToggle || !mobileMenu) return;
    menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
    menuToggle.setAttribute("aria-label", open ? "إغلاق القائمة" : "فتح القائمة");
    mobileMenu.hidden = !open;
    if (open) {
      var first = mobileMenu.querySelector("a");
      if (first) first.focus({ preventScroll: true });
    }
  }

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener("click", function () {
      setMenu(menuToggle.getAttribute("aria-expanded") !== "true");
    });
    $$("a", mobileMenu).forEach(function (link) {
      link.addEventListener("click", function () { setMenu(false); });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
        setMenu(false);
        menuToggle.focus();
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 1024 && menuToggle.getAttribute("aria-expanded") === "true") {
        setMenu(false);
      }
    });
  }

  /* ---------- Hero builder ---------- */
  var heroStage = $("#heroStage");
  var heroUrl = $("#heroUrl");
  var heroLive = $("#heroLive");
  var heroDock = $("#heroDock");
  var heroPrompt = $("#heroPrompt");
  var heroBuildBtn = $("#heroBuildBtn");
  var heroBtnText = $("#heroBtnText");
  var heroChips = $("#heroChips");
  var dockStatus = $("#dockStatus");
  var overlay = $("#genOverlay");
  var genStatus = $("#genStatus");
  var genBar = $("#genBar");
  var genProgress = $("#genProgress");
  var buildToast = $("#buildToast");
  var initialChips = heroChips ? heroChips.innerHTML : "";

  var state = {
    current: "rashfa",
    busy: false,
    built: false,
    timers: [],
    projectId: window.FormaApi ? window.FormaApi.getActiveProject() : null
  };

  var IDEAS = {
    rashfa: "موقع لمقهى مختص باسم «رَشفة»",
    abaq: "متجر عطور فاخر باسم «عَبق»",
    ibtisama: "عيادة أسنان عائلية باسم «ابتسامة»",
    tavola: "مطعم إيطالي باسم «تافولا»",
    lina: "معرض أعمال لمصممة باسم «لينا»",
    sukna: "موقع عقارات باسم «سُكنى»"
  };

  var BUILD_STEPS = [
    "أقرأ فكرتك وأفهم مشروعك…",
    "أرتّب الأقسام والمحتوى…",
    "أختار الألوان والخطوط…",
    "أضيف الصور والتفاصيل…",
    "آخر لمسة قبل العرض…"
  ];

  if (Sites && heroStage) {
    Sites.mount(heroStage, state.current);
    if (heroUrl) heroUrl.textContent = Sites.data[state.current].url;
  }

  function setStatus(text, success) {
    if (!dockStatus) return;
    dockStatus.classList.toggle("is-success", !!success);
    dockStatus.innerHTML =
      '<svg class="icon" aria-hidden="true"><use href="#i-' +
      (success ? "check" : "spark") +
      '"/></svg> ' +
      text;
  }

  function clearTimers() {
    state.timers.forEach(window.clearTimeout);
    state.timers = [];
  }

  function swapSite(key) {
    if (!Sites || !Sites.data[key] || !heroStage) return;
    heroStage.classList.add("is-fading");
    window.setTimeout(function () {
      Sites.mount(heroStage, key);
      heroStage.classList.remove("is-fading");
    }, reduceMotion ? 0 : 170);
  }

  function showBuildToast(message) {
    if (!buildToast) return;
    var label = buildToast.querySelector("span");
    if (label) label.textContent = message;
    buildToast.hidden = false;
    window.setTimeout(function () { buildToast.hidden = true; }, 2400);
  }

  function renderEdits() {
    if (!heroChips) return;
    heroChips.innerHTML =
      '<button class="chip is-edit" type="button" data-edit="wa">💬 أضف زر واتساب</button>' +
      '<button class="chip is-edit" type="button" data-edit="light">🎨 ألوان أفتح</button>' +
      '<button class="chip is-edit" type="button" data-edit="promo">🏷️ شريط عرض</button>' +
      '<button class="chip is-reset" type="button" data-edit="reset">↺ فكرة جديدة</button>';
  }

  function renderIdeas() {
    if (heroChips) heroChips.innerHTML = initialChips;
  }

  function applyEdit(kind) {
    if (!heroStage) return;

    if (kind === "reset") {
      renderIdeas();
      if (heroPrompt) {
        heroPrompt.value = "";
        heroPrompt.placeholder = "اكتب فكرتك… مثال: موقع لمقهى مختص باسم «رَشفة»";
        heroPrompt.focus();
      }
      setStatus("جاهز يبني معك");
      return;
    }

    var prompts = {
      wa: "أضف زر واتساب للموقع",
      light: "اجعل ألوان الموقع أفتح",
      promo: "أضف شريط عرض أعلى الموقع",
    };
    var prompt = prompts[kind];

    if (window.FormaApi && state.projectId && prompt) {
      setStatus("أطبّق التعديل…");
      window.FormaApi.chat(state.projectId, prompt, function (event) {
        if (!event || event.type !== "status") return;
        setStatus(
          event.status === "saving" ? "أحفظ التعديل…" : "أطبّق التعديل…",
        );
      }).then(function () {
        setStatus("تم التعديل ✨", true);
        showBuildToast("تم التعديل بنجاح");
        toast("تم التعديل ✨");
      }).catch(function (error) {
        setStatus(buildErrorMessage(error), false);
        toast(buildErrorMessage(error));
      });
      return;
    }

    /* Local preview fallback when no real project exists yet. */
    var root = heroStage.querySelector(".pv");
    if (!root) return;

    if (kind === "wa") {
      if (!root.querySelector(".pv-wa")) root.insertAdjacentHTML("beforeend", Sites.whatsapp());
      toast("أضفت زر واتساب للزوار 💬");
    } else if (kind === "light") {
      root.classList.toggle("pv--light");
      toast("غيّرت الألوان قدامك 🎨");
    } else if (kind === "promo") {
      if (!root.querySelector(".pv-promo")) root.insertAdjacentHTML("afterbegin", Sites.promo());
      toast("أضفت شريط العرض أعلى الموقع 🏷️");
    }

    setStatus("تم التعديل ✨", true);
    showBuildToast("تم التعديل بنجاح");
  }

  function setBuildProgress(percent, label) {
    if (genBar) genBar.style.width = percent + "%";
    if (genProgress) genProgress.setAttribute("aria-valuenow", String(percent));
    if (genStatus) genStatus.textContent = label;
  }

  function restoreBuilder() {
    state.busy = false;
    if (heroPrompt) {
      heroPrompt.disabled = false;
      heroPrompt.placeholder = "اكتب فكرة جديدة… مثال: متجر عطور";
    }
    if (heroBuildBtn) heroBuildBtn.disabled = false;
    if (heroBtnText) heroBtnText.textContent = "ابنِ الموقع";
    if (overlay) overlay.hidden = true;
  }

  function buildErrorMessage(error) {
    var messages = {
      LOGIN_REQUIRED: "سجّل الدخول أولًا عشان نحفظ موقعك.",
      NOT_CONFIGURED: "الذكاء الاصطناعي غير مضبوط في الاستضافة.",
      AI_FAILED: "تعذّر توليد الموقع. حاول مرة ثانية.",
      RATE_LIMITED: "وصلت للحد المسموح الآن. حاول بعد قليل.",
      INSUFFICIENT_CREDITS: "رصيد البناء غير كافٍ.",
      INVALID_INPUT: "اكتب فكرة أوضح (٨ أحرف على الأقل).",
      ALREADY_RUNNING: "الموقع قيد التنفيذ الآن. انتظر قليلًا.",
      AI_INVALID_OUTPUT: "تعذّر توليد الموقع بشكل صالح. حاول مرة ثانية.",
      FILE_VALIDATION_FAILED: "تعذّر حفظ ملفات الموقع. حاول مرة ثانية.",
    };
    return messages[error && error.code] || "ما قدرت أبني الموقع — حاول مرة ثانية.";
  }

  function startBuild(prompt, key) {
    if (!window.FormaApi || state.busy) return;

    var text = String(prompt || "").trim();
    if (!text) {
      if (heroDock) {
        heroDock.classList.add("is-shake");
        window.setTimeout(function () { heroDock.classList.remove("is-shake"); }, 420);
      }
      toast("اكتب فكرة بسيطة أولًا ✨");
      if (heroPrompt) heroPrompt.focus();
      return;
    }

    var siteKey = key || Sites.detect(text) || Sites.next(state.current);
    var site = Sites.data[siteKey] || Sites.data.rashfa;

    state.busy = true;
    clearTimers();
    if (heroPrompt) heroPrompt.disabled = true;
    if (heroBuildBtn) heroBuildBtn.disabled = true;
    if (heroBtnText) heroBtnText.textContent = "يبني…";
    setStatus("أبني الآن…");
    if (heroLive) heroLive.innerHTML = '<i class="live-dot"></i> يبني الآن…';
    if (overlay) overlay.hidden = false;
    setBuildProgress(6, BUILD_STEPS[0]);

    if (Sites.data[siteKey]) swapSite(siteKey);
    if (heroUrl) heroUrl.textContent = site.url;

    function onEvent(event) {
      if (!event || event.type !== "status") return;
      if (event.status === "planning") setBuildProgress(24, BUILD_STEPS[0]);
      else if (event.status === "writing") setBuildProgress(62, BUILD_STEPS[2]);
      else if (event.status === "saving") setBuildProgress(90, BUILD_STEPS[4]);
    }

    window.FormaApi.generate(text, "موقع " + site.name, onEvent)
      .then(function (data) {
        state.current = siteKey;
        state.built = true;
        state.projectId = data.project.id;
        window.FormaApi.setActiveProject(data.project.id);
        setBuildProgress(100, "اكتمل — جاهز للاستوديو 🚀");
        setStatus("تم البناء — افتح الاستوديو", true);
        if (heroLive) heroLive.innerHTML = '<i class="live-dot"></i> جاهز للنشر';
        showBuildToast("تم بناء " + site.name + " بنجاح");
        toast("تم بناء موقع " + site.name + " ✨");
        window.setTimeout(function () {
          window.location.assign("/studio?project=" + encodeURIComponent(data.project.id));
        }, reduceMotion ? 60 : 420);
      })
      .catch(function (error) {
        if (error && error.code === "LOGIN_REQUIRED") return;
        restoreBuilder();
        setStatus(buildErrorMessage(error), false);
        if (heroLive) heroLive.innerHTML = '<i class="live-dot"></i> جاهز للبناء';
        toast(buildErrorMessage(error));
      });
  }

  if (heroDock) {
    heroDock.addEventListener("submit", function (event) {
      event.preventDefault();
      startBuild(heroPrompt ? heroPrompt.value : "");
    });
  }

  if (heroChips) {
    heroChips.addEventListener("click", function (event) {
      var button = event.target.closest("button");
      if (!button) return;

      if (button.dataset.idea) {
        var ideaKey = button.dataset.idea;
        var ideaPrompt = IDEAS[ideaKey] || "";
        if (heroPrompt) heroPrompt.value = ideaPrompt;
        startBuild(ideaPrompt, ideaKey);
      } else if (button.dataset.edit) {
        applyEdit(button.dataset.edit);
      }
    });
  }

  /* ---------- Template gallery ---------- */
  var gallery = $("#gallery");
  var galleryEmpty = $("#galleryEmpty");
  var filters = $$(".filter");

  filters.forEach(function (button) {
    button.setAttribute("aria-pressed", button.classList.contains("is-active") ? "true" : "false");
    button.addEventListener("click", function () {
      var filter = button.dataset.filter;

      filters.forEach(function (other) {
        var active = other === button;
        other.classList.toggle("is-active", active);
        other.setAttribute("aria-pressed", active ? "true" : "false");
      });

      if (!gallery) return;
      var visible = 0;
      $$(".tpl-card", gallery).forEach(function (card) {
        var show = filter === "all" || card.dataset.category === filter;
        card.classList.toggle("is-hidden", !show);
        if (show) visible++;
      });
      if (galleryEmpty) galleryEmpty.hidden = visible > 0;
    });
  });

  $$("[data-use]").forEach(function (button) {
    button.addEventListener("click", function () {
      if (!Sites) return;
      var key = button.dataset.use;
      var site = Sites.data[key];
      if (!site) return;

      var buildSection = $("#build");
      if (buildSection) {
        buildSection.scrollIntoView({
          behavior: reduceMotion ? "auto" : "smooth",
          block: "start"
        });
      }

      var prompt = "أبغى موقعًا مثل قالب " + site.name;
      if (heroPrompt) heroPrompt.value = prompt;
      window.setTimeout(function () {
        startBuild(prompt, key);
      }, reduceMotion ? 80 : 600);
    });
  });

  /* ---------- CTA form ---------- */
  var ctaForm = $("#ctaForm");
  var ctaInput = $("#ctaInput");

  if (ctaForm) {
    ctaForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var text = ctaInput ? ctaInput.value.trim() : "";

      var buildSection = $("#build");
      if (buildSection) {
        buildSection.scrollIntoView({
          behavior: reduceMotion ? "auto" : "smooth",
          block: "start"
        });
      }

      if (!text) {
        window.setTimeout(function () {
          if (heroPrompt) heroPrompt.focus({ preventScroll: true });
          toast("اكتب فكرتك أولًا ✨");
        }, reduceMotion ? 80 : 650);
        return;
      }

      if (heroPrompt) heroPrompt.value = text;
      if (ctaInput) ctaInput.value = "";
      window.setTimeout(function () {
        startBuild(text);
      }, reduceMotion ? 120 : 700);
    });
  }

  /* ---------- Pricing ---------- */
  var billingButtons = $$(".billing-btn");

  function setBilling(mode) {
    billingButtons.forEach(function (button) {
      var active = button.dataset.billing === mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    $$(".price-num").forEach(function (element) {
      var value = mode === "yearly" ? element.dataset.yearly : element.dataset.monthly;
      if (value != null) element.textContent = value;
    });

    $$(".price-note").forEach(function (element) {
      var value = mode === "yearly" ? element.dataset.noteYearly : element.dataset.noteMonthly;
      if (value) element.textContent = value;
    });
  }

  billingButtons.forEach(function (button) {
    button.setAttribute("aria-pressed", button.classList.contains("is-active") ? "true" : "false");
    button.addEventListener("click", function () {
      setBilling(button.dataset.billing);
    });
  });

  /* ---------- FAQ ---------- */
  var faqItems = $$(".faq-item");
  faqItems.forEach(function (item) {
    var question = item.querySelector(".faq-q");
    if (!question) return;
    question.addEventListener("click", function () {
      var wasOpen = item.classList.contains("is-open");

      faqItems.forEach(function (other) {
        other.classList.remove("is-open");
        var otherQuestion = other.querySelector(".faq-q");
        if (otherQuestion) otherQuestion.setAttribute("aria-expanded", "false");
      });

      if (!wasOpen) {
        item.classList.add("is-open");
        question.setAttribute("aria-expanded", "true");
      }
    });
  });

  /* ---------- Bento color swatches ---------- */
  $$(".swatch").forEach(function (swatch) {
    swatch.setAttribute("aria-pressed", swatch.classList.contains("is-active") ? "true" : "false");
    swatch.addEventListener("click", function () {
      var mock = swatch.closest(".edit-mock");
      if (!mock) return;

      $$(".swatch", mock).forEach(function (other) {
        other.classList.remove("is-active");
        other.setAttribute("aria-pressed", "false");
      });
      swatch.classList.add("is-active");
      swatch.setAttribute("aria-pressed", "true");

      if (swatch.dataset.accent) {
        mock.style.setProperty("--demo-accent", swatch.dataset.accent);
      }

      var reply = mock.querySelector(".edit-reply");
      if (reply) {
        reply.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-spark"/></svg> تم التعديل ✨';
      }
    });
  });

  /* ---------- Demo-only links ---------- */
  $$("[data-demo-link]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      toast("هذا رابط تجريبي في النموذج ✨");
    });
  });

  /* ---------- Reveal on scroll ---------- */
  document.body.classList.add("reveal-ready");
  var revealItems = $$(".reveal");

  if ("IntersectionObserver" in window && !reduceMotion) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -40px" });

    revealItems.forEach(function (element) { revealObserver.observe(element); });
  } else {
    revealItems.forEach(function (element) { element.classList.add("in-view"); });
  }

  /* ---------- Preview mounting ---------- */
  if (Sites) {
    Sites.mountAll(document);
    window.addEventListener("load", function () { Sites.fitAll(); });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { Sites.fitAll(); });
    }
  }
})();
