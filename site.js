/* ==========================================================================
   Stacking Legends: Card Craft — Interactive Bilingual & Gallery Controller
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "stacking_legends_lang";
  let currentLang = "en";
  let lightboxIndex = 0;
  let galleryItems = [];
  let lastTriggerEl = null;

  function detectInitialLang() {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = (params.get("lang") || "").toLowerCase();
      if (q === "zh" || q === "zh-cn" || q === "zh-hans") return "zh";
      if (q === "en") return "en";
    } catch (_) {}

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "zh" || saved === "en") return saved;
    } catch (_) {}

    return "en";
  }

  function applyLanguage(lang, persistAndSyncUrl) {
    currentLang = lang === "zh" ? "zh" : "en";
    document.documentElement.lang = currentLang === "zh" ? "zh-Hans" : "en";

    const body = document.body;
    if (body) {
      const nextTitle = body.getAttribute(currentLang === "zh" ? "data-title-zh" : "data-title-en");
      if (nextTitle) document.title = nextTitle;
    }

    document.querySelectorAll("[data-en][data-zh]").forEach(function (el) {
      el.textContent = el.getAttribute(currentLang === "zh" ? "data-zh" : "data-en");
    });

    document.querySelectorAll("[data-en-html][data-zh-html]").forEach(function (el) {
      el.innerHTML = el.getAttribute(currentLang === "zh" ? "data-zh-html" : "data-en-html");
    });

    document.querySelectorAll("img[data-src-en][data-src-zh]").forEach(function (img) {
      const nextSrc = img.getAttribute(currentLang === "zh" ? "data-src-zh" : "data-src-en");
      if (nextSrc && img.getAttribute("src") !== nextSrc) {
        img.setAttribute("src", nextSrc);
      }
      const nextAlt = img.getAttribute(currentLang === "zh" ? "data-alt-zh" : "data-alt-en");
      if (nextAlt) img.setAttribute("alt", nextAlt);
    });

    document.querySelectorAll("[data-aria-en][data-aria-zh]").forEach(function (el) {
      el.setAttribute("aria-label", el.getAttribute(currentLang === "zh" ? "data-aria-zh" : "data-aria-en"));
    });

    document.querySelectorAll(".lang-btn[data-set-lang]").forEach(function (btn) {
      const active = btn.getAttribute("data-set-lang") === currentLang;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    if (persistAndSyncUrl) {
      try {
        localStorage.setItem(STORAGE_KEY, currentLang);
      } catch (_) {}
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("lang", currentLang);
        window.history.replaceState({}, "", url.toString());
      } catch (_) {}
    }

    const lb = document.getElementById("gallery-lightbox");
    if (lb && lb.classList.contains("open")) {
      renderLightboxSlide();
    }
  }

  function renderLightboxSlide() {
    if (!galleryItems.length) return;
    const item = galleryItems[lightboxIndex];
    const lbImg = document.getElementById("lightbox-img");
    const lbTitle = document.getElementById("lightbox-title");
    const lbDesc = document.getElementById("lightbox-desc");
    const lbCounter = document.getElementById("lightbox-counter");

    const imgEl = item.querySelector("img");
    const titleEl = item.querySelector("h3");
    const descEl = item.querySelector("p");

    if (lbImg && imgEl) {
      lbImg.src = imgEl.getAttribute(currentLang === "zh" ? "data-src-zh" : "data-src-en") || imgEl.src;
      lbImg.alt = imgEl.getAttribute(currentLang === "zh" ? "data-alt-zh" : "data-alt-en") || imgEl.alt;
    }
    if (lbTitle && titleEl) {
      lbTitle.textContent = titleEl.getAttribute(currentLang === "zh" ? "data-zh" : "data-en") || titleEl.textContent;
    }
    if (lbDesc && descEl) {
      lbDesc.textContent = descEl.getAttribute(currentLang === "zh" ? "data-zh" : "data-en") || descEl.textContent;
    }
    if (lbCounter) {
      const tag = currentLang === "zh" ? "实机截图" : "REAL ENGINE CAPTURE";
      lbCounter.textContent = tag + " · " + (lightboxIndex + 1) + " / " + galleryItems.length;
    }
  }

  function openLightbox(idx, trigger) {
    const lb = document.getElementById("gallery-lightbox");
    if (!lb || !galleryItems.length) return;
    lightboxIndex = (idx + galleryItems.length) % galleryItems.length;
    lastTriggerEl = trigger || null;
    renderLightboxSlide();
    lb.classList.add("open");
    lb.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    const closeBtn = document.getElementById("lightbox-close");
    if (closeBtn) closeBtn.focus();
  }

  function closeLightbox() {
    const lb = document.getElementById("gallery-lightbox");
    if (!lb || !lb.classList.contains("open")) return;
    lb.classList.remove("open");
    lb.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
      lastTriggerEl.focus();
    }
  }

  function stepLightbox(delta) {
    if (!galleryItems.length) return;
    lightboxIndex = (lightboxIndex + delta + galleryItems.length) % galleryItems.length;
    renderLightboxSlide();
  }

  function initGallery() {
    galleryItems = Array.from(document.querySelectorAll(".gallery-card"));
    if (!galleryItems.length) return;

    galleryItems.forEach(function (card, idx) {
      card.addEventListener("click", function () {
        openLightbox(idx, card);
      });
    });

    const lb = document.getElementById("gallery-lightbox");
    const closeBtn = document.getElementById("lightbox-close");
    const prevBtn = document.getElementById("lightbox-prev");
    const nextBtn = document.getElementById("lightbox-next");

    if (closeBtn) closeBtn.addEventListener("click", closeLightbox);
    if (prevBtn) prevBtn.addEventListener("click", function () { stepLightbox(-1); });
    if (nextBtn) nextBtn.addEventListener("click", function () { stepLightbox(1); });

    if (lb) {
      lb.addEventListener("click", function (ev) {
        if (ev.target === lb) closeLightbox();
      });

      let touchStartX = null;
      lb.addEventListener("touchstart", function (ev) {
        if (ev.touches && ev.touches.length === 1) {
          touchStartX = ev.touches[0].clientX;
        }
      }, { passive: true });
      lb.addEventListener("touchend", function (ev) {
        if (touchStartX === null || !ev.changedTouches || !ev.changedTouches.length) return;
        const dx = ev.changedTouches[0].clientX - touchStartX;
        touchStartX = null;
        if (Math.abs(dx) > 48) {
          stepLightbox(dx < 0 ? 1 : -1);
        }
      }, { passive: true });
    }

    document.addEventListener("keydown", function (ev) {
      if (!lb || !lb.classList.contains("open")) return;
      if (ev.key === "Escape") closeLightbox();
      else if (ev.key === "ArrowLeft") stepLightbox(-1);
      else if (ev.key === "ArrowRight") stepLightbox(1);
    });
  }

  function initCopyEmail() {
    const copyBtn = document.getElementById("copy-email-btn");
    const feedback = document.getElementById("copy-feedback");
    if (!copyBtn) return;

    copyBtn.addEventListener("click", function () {
      const email = copyBtn.getAttribute("data-email") || "moyuziya@163.com";
      const showDone = function () {
        if (!feedback) return;
        feedback.textContent = currentLang === "zh"
          ? "已复制 moyuziya@163.com 到剪贴板"
          : "Copied moyuziya@163.com to clipboard";
        setTimeout(function () {
          feedback.textContent = "";
        }, 3200);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(showDone).catch(showDone);
      } else {
        const ta = document.createElement("textarea");
        ta.value = email;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (_) {}
        document.body.removeChild(ta);
        showDone();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll(".lang-btn[data-set-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyLanguage(btn.getAttribute("data-set-lang"), true);
      });
    });

    initGallery();
    initCopyEmail();
    applyLanguage(detectInitialLang(), false);
  });
})();
