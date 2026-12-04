/* ==========================================================================
   Stacking Legends: Card Craft — Interactive Site Controller
   5-Language Engine · Frontier Gramophone Audio & SFX · Interactive Showcase
   Steam Planned Channel Tooltip · Gallery Lightbox · Ambient Embers
   ========================================================================== */

(function () {
  "use strict";

  const I18N = window.SL_I18N;
  if (!I18N) return;

  const STORAGE_KEY = "stacking_legends_lang_v2";
  const LEGACY_KEY = "stacking_legends_lang";
  const VALID_CODES = I18N.LANGUAGES.map(function (l) { return l.code; });

  const state = {
    lang: "en",
    assetPrefix: "./",
    activeTab: "cards",
    activeReel: "flagship",
    // Audio state — strictly MUTED on initial load (LAUNCH-SITE-AUDIO-01)
    audioPlaying: false,
    sfxEnabled: true,
    trackIndex: 0,
    audioEl: null,
    audioCtx: null,
    fadeTimer: null,
    // Modal state
    modalMode: null, // "gallery" | "dossier"
    lightboxIndex: 0,
    dossierList: [],
    lastTrigger: null
  };

  let galleryCards = [];
  const reducedMotionQuery = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");

  function prefersReducedMotion() {
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  function normalizeLang(raw) {
    if (!raw) return null;
    const s = String(raw).trim().toLowerCase().replace(/_/g, "-");
    if (!s) return null;
    if (s === "hant" || s === "tw" || s === "hk" || s === "mo") return "zh-Hant";
    if (s === "hans" || s === "cn" || s === "sg") return "zh-Hans";
    if (s === "jp") return "ja";
    if (s === "kr") return "ko";
    if (s === "zh" || s.indexOf("zh-") === 0) {
      const parts = s.split("-");
      if (
        parts.indexOf("hant") !== -1 ||
        parts.indexOf("tw") !== -1 ||
        parts.indexOf("hk") !== -1 ||
        parts.indexOf("mo") !== -1
      ) {
        return "zh-Hant";
      }
      return "zh-Hans";
    }
    if (s === "ja" || s.indexOf("ja-") === 0) return "ja";
    if (s === "ko" || s.indexOf("ko-") === 0) return "ko";
    if (s === "en" || s.indexOf("en-") === 0) return "en";
    return null;
  }

  function detectSystemLang() {
    try {
      const candidates = [];
      if (Array.isArray(navigator.languages)) {
        for (let i = 0; i < navigator.languages.length; i++) candidates.push(navigator.languages[i]);
      }
      if (navigator.language) candidates.push(navigator.language);
      if (navigator.userLanguage) candidates.push(navigator.userLanguage);
      for (let j = 0; j < candidates.length; j++) {
        const hit = normalizeLang(candidates[j]);
        if (hit) return hit;
      }
    } catch (_) {}
    return "en";
  }

  function hasExplicitLangOverride() {
    try {
      const params = new URLSearchParams(window.location.search);
      if (normalizeLang(params.get("lang"))) return true;
    } catch (_) {}
    try {
      if (normalizeLang(localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY))) return true;
    } catch (_) {}
    return false;
  }

  function detectInitialLang() {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = normalizeLang(params.get("lang"));
      if (fromUrl) return fromUrl;
    } catch (_) {}

    try {
      const saved = normalizeLang(localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY));
      if (saved) return saved;
    } catch (_) {}

    return detectSystemLang();
  }

  function t(key) {
    const table = I18N.DICT[state.lang] || I18N.DICT.en;
    if (Object.prototype.hasOwnProperty.call(table, key)) return table[key];
    return Object.prototype.hasOwnProperty.call(I18N.DICT.en, key) ? I18N.DICT.en[key] : "";
  }

  function getLangMeta(code) {
    for (let i = 0; i < I18N.LANGUAGES.length; i++) {
      if (I18N.LANGUAGES[i].code === code) return I18N.LANGUAGES[i];
    }
    return I18N.LANGUAGES[0];
  }

  function assetUrl(relPath) {
    return state.assetPrefix + relPath;
  }

  /* ========================================================================
     Tactile Web Audio SFX (Only when audio is actively ON)
     ======================================================================== */
  function ensureAudioCtx() {
    if (!state.audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        try {
          state.audioCtx = new Ctx();
        } catch (_) {}
      }
    }
    if (state.audioCtx && state.audioCtx.state === "suspended") {
      try { state.audioCtx.resume(); } catch (_) {}
    }
    return state.audioCtx;
  }

  function playSfx(kind) {
    if (!state.audioPlaying || !state.sfxEnabled) return;
    const ctx = ensureAudioCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    try {
      if (kind === "brass") {
        // Subtle 1897 brass latch click
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(1180, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.055, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.06);
      } else if (kind === "card") {
        // Warm cardstock snap on pinewood
        const bufferSize = Math.floor(ctx.sampleRate * 0.045);
        const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(920, now);
        filter.Q.setValueAtTime(1.4, now);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(now);
      } else if (kind === "wax") {
        // Soft warm wax-seal pop
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.075);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.075, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.085);
      }
    } catch (_) {}
  }

  /* ========================================================================
     Frontier Gramophone Audio Player (Default MUTED — Opt-In Only)
     ======================================================================== */
  function clearFade() {
    if (state.fadeTimer) {
      window.clearInterval(state.fadeTimer);
      state.fadeTimer = null;
    }
  }

  function fadeVolumeTo(target, durationMs, onDone) {
    clearFade();
    const audio = state.audioEl;
    if (!audio) return;
    const startVol = audio.volume;
    const steps = 16;
    const stepMs = Math.max(15, Math.floor(durationMs / steps));
    let n = 0;
    state.fadeTimer = window.setInterval(function () {
      n++;
      const p = Math.min(1, n / steps);
      audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * p));
      if (p >= 1) {
        clearFade();
        if (typeof onDone === "function") onDone();
      }
    }, stepMs);
  }

  function ensureAudioEl() {
    if (!state.audioEl) {
      const a = document.createElement("audio");
      a.preload = "none";
      a.loop = true;
      a.volume = 0;
      state.audioEl = a;
    }
    return state.audioEl;
  }

  function updateAudioUi() {
    const pill = document.getElementById("audio-pill");
    const toggleBtn = document.getElementById("audio-toggle-btn");
    const labelEl = document.getElementById("audio-label-text");
    const statusEl = document.getElementById("audio-drawer-status");

    if (pill) pill.classList.toggle("is-playing", state.audioPlaying);
    if (toggleBtn) toggleBtn.setAttribute("aria-pressed", state.audioPlaying ? "true" : "false");
    if (labelEl) labelEl.textContent = state.audioPlaying ? t("audio.btn.playing") : t("audio.btn.muted");
    if (statusEl) {
      if (state.audioPlaying) {
        const tr = I18N.AUDIO_TRACKS[state.trackIndex];
        statusEl.textContent = t("audio.status.playing") + " · " + (tr.title[state.lang] || tr.title.en);
      } else {
        statusEl.textContent = t("audio.status.paused");
      }
    }

    document.querySelectorAll(".audio-track-btn[data-track-idx]").forEach(function (btn) {
      const idx = parseInt(btn.getAttribute("data-track-idx"), 10);
      const active = idx === state.trackIndex && state.audioPlaying;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function startTrack(index) {
    // Mute any actively playing unmuted preview video so two audios never clash
    document.querySelectorAll("video").forEach(function (v) {
      if (!v.paused && !v.muted) {
        try { v.muted = true; } catch (_) {}
      }
    });

    state.trackIndex = (index + I18N.AUDIO_TRACKS.length) % I18N.AUDIO_TRACKS.length;
    const track = I18N.AUDIO_TRACKS[state.trackIndex];
    const audio = ensureAudioEl();
    const targetSrc = assetUrl(track.file);

    if (audio.getAttribute("data-track-id") !== track.id) {
      audio.src = targetSrc;
      audio.setAttribute("data-track-id", track.id);
      audio.currentTime = 0;
    }

    audio.volume = 0.01;
    state.audioPlaying = true;
    updateAudioUi();
    playSfx("brass");

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise.then(function () {
        fadeVolumeTo(0.42, 650);
      }).catch(function () {
        state.audioPlaying = false;
        updateAudioUi();
      });
    } else {
      fadeVolumeTo(0.42, 650);
    }
  }

  function stopAudio() {
    if (!state.audioPlaying) return;
    state.audioPlaying = false;
    updateAudioUi();
    const audio = state.audioEl;
    if (!audio) return;
    fadeVolumeTo(0, 260, function () {
      try { audio.pause(); } catch (_) {}
    });
  }

  function renderAudioDrawer() {
    const list = document.getElementById("audio-track-list");
    if (!list) return;
    list.innerHTML = "";
    I18N.AUDIO_TRACKS.forEach(function (track, idx) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "audio-track-btn";
      btn.setAttribute("data-track-idx", String(idx));
      btn.innerHTML =
        '<span class="audio-track-info">' +
          '<span class="audio-track-title"></span>' +
          '<span class="audio-track-sub"></span>' +
        '</span>' +
        '<span class="audio-track-badge">' + track.duration + '</span>';
      btn.querySelector(".audio-track-title").textContent = track.title[state.lang] || track.title.en;
      btn.querySelector(".audio-track-sub").textContent = track.sub[state.lang] || track.sub.en;
      btn.addEventListener("click", function () {
        if (state.audioPlaying && state.trackIndex === idx) {
          stopAudio();
        } else {
          startTrack(idx);
        }
      });
      list.appendChild(btn);
    });
    updateAudioUi();
  }

  function closeAudioDrawer() {
    const drawer = document.getElementById("audio-drawer");
    const btn = document.getElementById("audio-drawer-btn");
    if (drawer) drawer.classList.remove("open");
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  function initAudioControls() {
    const toggleBtn = document.getElementById("audio-toggle-btn");
    const drawerBtn = document.getElementById("audio-drawer-btn");
    const drawer = document.getElementById("audio-drawer");
    const closeBtn = document.getElementById("audio-drawer-close");
    const sfxCheck = document.getElementById("audio-sfx-toggle");

    if (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        if (state.audioPlaying) {
          stopAudio();
        } else {
          startTrack(state.trackIndex);
        }
      });
    }

    if (drawerBtn && drawer) {
      drawerBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        closeLangMenu();
        closeAllSteamPopovers();
        const nextOpen = !drawer.classList.contains("open");
        drawer.classList.toggle("open", nextOpen);
        drawerBtn.setAttribute("aria-expanded", nextOpen ? "true" : "false");
        playSfx("brass");
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener("click", closeAudioDrawer);
    }

    if (sfxCheck) {
      sfxCheck.checked = state.sfxEnabled;
      sfxCheck.addEventListener("change", function () {
        state.sfxEnabled = Boolean(sfxCheck.checked);
        if (state.sfxEnabled) playSfx("brass");
      });
    }

    renderAudioDrawer();
  }

  /* ========================================================================
     5-Language Top-Bar Switcher Dropdown
     ======================================================================== */
  function closeLangMenu() {
    const dd = document.getElementById("lang-dropdown");
    const trigger = document.getElementById("lang-trigger");
    if (dd) dd.classList.remove("open");
    if (trigger) trigger.setAttribute("aria-expanded", "false");
  }

  function initLangSwitcher() {
    const dd = document.getElementById("lang-dropdown");
    const trigger = document.getElementById("lang-trigger");
    const menu = document.getElementById("lang-menu");
    if (!dd || !trigger || !menu) return;

    menu.innerHTML = "";
    I18N.LANGUAGES.forEach(function (item) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lang-option";
      btn.setAttribute("role", "menuitemradio");
      btn.setAttribute("data-set-lang", item.code);
      btn.setAttribute("aria-checked", "false");
      btn.innerHTML =
        '<span>' + item.native + '</span>' +
        '<span class="lang-option-check" aria-hidden="true">✓</span>';
      btn.addEventListener("click", function () {
        applyLanguage(item.code, true);
        playSfx("card");
        closeLangMenu();
      });
      menu.appendChild(btn);
    });

    trigger.addEventListener("click", function (ev) {
      ev.stopPropagation();
      closeAudioDrawer();
      closeAllSteamPopovers();
      const nextOpen = !dd.classList.contains("open");
      dd.classList.toggle("open", nextOpen);
      trigger.setAttribute("aria-expanded", nextOpen ? "true" : "false");
      playSfx("brass");
    });
  }

  /* ========================================================================
     Interactive Frontier Card, Pack & Relic Showcase
     ======================================================================== */
  function attachCardTilt(card) {
    if (prefersReducedMotion()) return;
    const finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!finePointer) return;

    card.addEventListener("pointermove", function (ev) {
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = (ev.clientX - rect.left) / rect.width;
      const py = (ev.clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * 7.5;
      const ry = (px - 0.5) * 8.5;
      card.style.setProperty("--rx", rx.toFixed(2) + "deg");
      card.style.setProperty("--ry", ry.toFixed(2) + "deg");
      card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
      card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
    });

    card.addEventListener("pointerleave", function () {
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    });
  }

  function renderShowcase() {
    const grid = document.getElementById("showcase-grid");
    if (!grid) return;

    const items = I18N.SHOWCASE_ITEMS[state.activeTab] || I18N.SHOWCASE_ITEMS.cards;
    grid.classList.toggle("layout-wide", state.activeTab === "world");
    grid.innerHTML = "";

    items.forEach(function (item, idx) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "artifact-card";

      const tag = item.tag[state.lang] || item.tag.en;
      const name = item.name[state.lang] || item.name.en;
      const lore = item.lore[state.lang] || item.lore.en;
      const stat = item.stat[state.lang] || item.stat.en;

      card.innerHTML =
        '<div class="artifact-media ratio-' + item.ratio + '">' +
          '<img src="' + assetUrl(item.img) + '" alt="" loading="lazy" />' +
          '<span class="artifact-tag"></span>' +
        '</div>' +
        '<div class="artifact-body">' +
          '<h3></h3>' +
          '<p></p>' +
          '<div class="artifact-foot">' +
            '<span class="artifact-stat"></span>' +
            '<span class="artifact-inspect-cue"></span>' +
          '</div>' +
        '</div>';

      card.querySelector("img").alt = name;
      card.querySelector(".artifact-tag").textContent = tag;
      card.querySelector("h3").textContent = name;
      card.querySelector("p").textContent = lore;
      card.querySelector(".artifact-stat").textContent = stat;
      card.querySelector(".artifact-inspect-cue").textContent = t("showcase.inspect") + " →";

      attachCardTilt(card);
      card.addEventListener("click", function () {
        playSfx("wax");
        openDossierModal(items, idx, card);
      });

      grid.appendChild(card);
    });

    document.querySelectorAll(".showcase-tab[data-tab]").forEach(function (tabBtn) {
      const active = tabBtn.getAttribute("data-tab") === state.activeTab;
      tabBtn.classList.toggle("active", active);
      tabBtn.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  function initShowcase() {
    const tabs = document.querySelectorAll(".showcase-tab[data-tab]");
    if (!tabs.length) return;
    tabs.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const nextTab = btn.getAttribute("data-tab");
        if (!nextTab || nextTab === state.activeTab) return;
        state.activeTab = nextTab;
        playSfx("card");
        renderShowcase();
      });
    });
    renderShowcase();
  }

  /* ========================================================================
     Steam Planned-Channel Grayed Button & Viewport-Clamped Tooltip
     ======================================================================== */
  function clampPopover(pop) {
    if (!pop) return;
    pop.style.marginLeft = "0px";
    const rect = pop.getBoundingClientRect();
    const pad = 12;
    const vw = window.innerWidth;
    if (rect.left < pad) {
      pop.style.marginLeft = Math.round(pad - rect.left) + "px";
    } else if (rect.right > vw - pad) {
      pop.style.marginLeft = Math.round(vw - pad - rect.right) + "px";
    }
  }

  function closeAllSteamPopovers(exceptWrap) {
    document.querySelectorAll(".steam-wrap.is-open").forEach(function (wrap) {
      if (wrap === exceptWrap) return;
      wrap.classList.remove("is-open");
      const btn = wrap.querySelector(".btn-channel-planned");
      if (btn) btn.setAttribute("aria-expanded", "false");
    });
  }

  function initSteamPopovers() {
    document.querySelectorAll(".steam-wrap").forEach(function (wrap) {
      const btn = wrap.querySelector(".btn-channel-planned");
      const pop = wrap.querySelector(".steam-popover");
      if (!btn || !pop) return;

      btn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        closeLangMenu();
        closeAudioDrawer();
        const willOpen = !wrap.classList.contains("is-open");
        closeAllSteamPopovers(wrap);
        wrap.classList.toggle("is-open", willOpen);
        btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
        if (willOpen) {
          clampPopover(pop);
          playSfx("brass");
        }
      });

      wrap.addEventListener("mouseenter", function () {
        clampPopover(pop);
      });

      btn.addEventListener("focus", function () {
        clampPopover(pop);
      });
    });
  }

  /* ========================================================================
     Apply Language Across Full Page
     ======================================================================== */
  function applyLanguage(code, persist) {
    const valid = VALID_CODES.indexOf(code) !== -1 ? code : "en";
    state.lang = valid;
    const meta = getLangMeta(valid);

    document.documentElement.lang = meta.htmlLang;

    const pageKey = document.body && document.body.getAttribute("data-page");
    if (pageKey) {
      const titleKey = "title." + pageKey;
      const nextTitle = t(titleKey);
      if (nextTitle) document.title = nextTitle;
    }

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      const key = el.getAttribute("data-i18n");
      const val = t(key);
      if (val) el.textContent = val;
    });

    document.querySelectorAll("[data-i18n-html]").forEach(function (el) {
      const key = el.getAttribute("data-i18n-html");
      const val = t(key);
      if (val) el.innerHTML = val;
    });

    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      const key = el.getAttribute("data-i18n-aria");
      const val = t(key);
      if (val) el.setAttribute("aria-label", val);
    });

    // Localized gallery & poster images (supports 5-locale data-src-template="{lang}" with zh/en fallback)
    function resolveLocalizedImgSrc(imgEl) {
      const tpl = imgEl.getAttribute("data-src-template");
      if (tpl) {
        return tpl.replace("{lang}", state.lang || "en");
      }
      return meta.shotLang === "zh" ? imgEl.getAttribute("data-src-zh") : imgEl.getAttribute("data-src-en");
    }

    document.querySelectorAll("img[data-src-template], img[data-src-en][data-src-zh]").forEach(function (img) {
      const nextSrc = resolveLocalizedImgSrc(img);
      if (nextSrc && img.getAttribute("src") !== nextSrc) {
        img.setAttribute("src", nextSrc);
      }
      const titleKey = img.getAttribute("data-alt-key");
      if (titleKey) {
        const altTxt = t(titleKey);
        if (altTxt) img.setAttribute("alt", altTxt);
      }
    });

    // Localized gameplay preview video (supports Multi-Perspective Switcher + zh/en auto-match)
    syncMainPreviewReel(false);
    document.querySelectorAll("video[data-src-en][data-src-zh]").forEach(function (vid) {
      if (vid.id === "gameplay-preview-video") return;
      const nextSrc = meta.shotLang === "zh" ? vid.getAttribute("data-src-zh") : vid.getAttribute("data-src-en");
      const nextPoster = meta.shotLang === "zh" ? vid.getAttribute("data-poster-zh") : vid.getAttribute("data-poster-en");
      if (nextPoster && vid.getAttribute("poster") !== nextPoster) {
        vid.setAttribute("poster", nextPoster);
      }
      if (nextSrc && vid.getAttribute("data-active-src") !== nextSrc) {
        const srcEl = vid.querySelector("source");
        if (srcEl) {
          srcEl.setAttribute("src", nextSrc);
        } else {
          vid.setAttribute("src", nextSrc);
        }
        vid.setAttribute("data-active-src", nextSrc);
        try { vid.load(); } catch (_) {}
      }
    });

    // Update top-bar language trigger and radio checkmarks
    const langCodeEl = document.getElementById("lang-current-code");
    if (langCodeEl) langCodeEl.textContent = meta.short;

    document.querySelectorAll(".lang-option[data-set-lang]").forEach(function (opt) {
      const active = opt.getAttribute("data-set-lang") === valid;
      opt.classList.toggle("active", active);
      opt.setAttribute("aria-checked", active ? "true" : "false");
    });

    renderShowcase();
    renderAudioDrawer();

    if (state.modalMode) {
      renderLightbox();
    }

    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, valid); } catch (_) {}
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("lang", valid);
        window.history.replaceState({}, "", url.toString());
      } catch (_) {}
    }

    window.dispatchEvent(new CustomEvent("studio-portfolio:lang", { detail: valid }));
  }

  /* ========================================================================
     Unified Lightbox (Real Gallery + Showcase Artifact Dossier)
     ======================================================================== */
  function renderLightbox() {
    const lbImg = document.getElementById("lightbox-img");
    const lbTitle = document.getElementById("lightbox-title");
    const lbDesc = document.getElementById("lightbox-desc");
    const lbStat = document.getElementById("lightbox-stat");
    const lbCounter = document.getElementById("lightbox-counter");
    const lbDialog = document.querySelector(".lightbox-dialog");
    const lbStage = document.querySelector(".lightbox-stage");

    if (state.modalMode === "gallery" && galleryCards.length) {
      const card = galleryCards[state.lightboxIndex];
      const imgEl = card.querySelector("img");
      const h3 = card.querySelector("h3");
      const p = card.querySelector("p");
      const meta = getLangMeta(state.lang);

      if (lbDialog) lbDialog.classList.remove("is-dossier");
      if (lbStage) lbStage.classList.remove("is-pack");
      if (lbImg && imgEl) {
        const tpl = imgEl.getAttribute("data-src-template");
        lbImg.src = tpl
          ? tpl.replace("{lang}", state.lang || "en")
          : ((meta.shotLang === "zh" ? imgEl.getAttribute("data-src-zh") : imgEl.getAttribute("data-src-en")) || imgEl.src);
        lbImg.alt = imgEl.alt || "";
      }
      if (lbTitle && h3) lbTitle.textContent = h3.textContent;
      if (lbDesc && p) lbDesc.textContent = p.textContent;
      if (lbStat) {
        lbStat.style.display = "none";
        lbStat.textContent = "";
      }
      if (lbCounter) {
        lbCounter.textContent = t("gallery.counter") + " · " + (state.lightboxIndex + 1) + " / " + galleryCards.length;
      }
    } else if (state.modalMode === "dossier" && state.dossierList.length) {
      const item = state.dossierList[state.lightboxIndex];
      const tag = item.tag[state.lang] || item.tag.en;
      const name = item.name[state.lang] || item.name.en;
      const lore = item.lore[state.lang] || item.lore.en;
      const stat = item.stat[state.lang] || item.stat.en;

      if (lbDialog) lbDialog.classList.add("is-dossier");
      if (lbStage) lbStage.classList.toggle("is-pack", item.ratio === "pack");
      if (lbImg) {
        lbImg.src = assetUrl(item.img);
        lbImg.alt = name;
      }
      if (lbTitle) lbTitle.textContent = name;
      if (lbDesc) lbDesc.textContent = lore;
      if (lbStat) {
        lbStat.style.display = "inline-block";
        lbStat.textContent = stat;
      }
      if (lbCounter) {
        lbCounter.textContent = tag + " · " + (state.lightboxIndex + 1) + " / " + state.dossierList.length;
      }
    }
  }

  function openGalleryModal(idx, trigger) {
    const lb = document.getElementById("gallery-lightbox");
    if (!lb || !galleryCards.length) return;
    state.modalMode = "gallery";
    state.lightboxIndex = (idx + galleryCards.length) % galleryCards.length;
    state.lastTrigger = trigger || null;
    renderLightbox();
    lb.classList.add("open");
    lb.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    const closeBtn = document.getElementById("lightbox-close");
    if (closeBtn) closeBtn.focus();
  }

  function openDossierModal(items, idx, trigger) {
    const lb = document.getElementById("gallery-lightbox");
    if (!lb || !items.length) return;
    state.modalMode = "dossier";
    state.dossierList = items;
    state.lightboxIndex = (idx + items.length) % items.length;
    state.lastTrigger = trigger || null;
    renderLightbox();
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
    state.modalMode = null;
    if (state.lastTrigger && typeof state.lastTrigger.focus === "function") {
      state.lastTrigger.focus();
    }
  }

  function stepLightbox(delta) {
    const total = state.modalMode === "gallery" ? galleryCards.length : state.dossierList.length;
    if (!total) return;
    state.lightboxIndex = (state.lightboxIndex + delta + total) % total;
    playSfx("card");
    renderLightbox();
  }

  function initGallery() {
    galleryCards = Array.from(document.querySelectorAll(".gallery-card"));
    galleryCards.forEach(function (card, idx) {
      card.addEventListener("click", function () {
        playSfx("wax");
        openGalleryModal(idx, card);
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
        if (Math.abs(dx) > 44) stepLightbox(dx < 0 ? 1 : -1);
      }, { passive: true });
    }
  }

  /* ========================================================================
     Ambient Kerosene Ember Canvas (Hero)
     ======================================================================== */
  function initEmbers() {
    const canvas = document.getElementById("ember-canvas");
    if (!canvas || prefersReducedMotion()) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let rafId = null;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, Math.floor(rect.width));
      h = Math.max(1, Math.floor(rect.height));
      canvas.width = w;
      canvas.height = h;
    }

    resize();
    window.addEventListener("resize", resize, { passive: true });

    const count = 22;
    const sparks = [];
    for (let i = 0; i < count; i++) {
      sparks.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.1 + Math.random() * 2.1,
        vy: 0.22 + Math.random() * 0.45,
        vx: (Math.random() - 0.5) * 0.24,
        alpha: 0.2 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2
      });
    }

    function tick() {
      if (document.hidden) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        s.phase += 0.025;
        s.y -= s.vy;
        s.x += s.vx + Math.sin(s.phase) * 0.16;
        if (s.y < -8) {
          s.y = h + 6;
          s.x = Math.random() * w;
        }
        if (s.x < -8) s.x = w + 6;
        if (s.x > w + 8) s.x = -6;

        const flicker = s.alpha * (0.65 + 0.35 * Math.sin(s.phase * 1.7));
        const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2.8);
        grad.addColorStop(0, "rgba(255, 224, 152, " + flicker.toFixed(3) + ")");
        grad.addColorStop(0.5, "rgba(229, 154, 56, " + (flicker * 0.55).toFixed(3) + ")");
        grad.addColorStop(1, "rgba(229, 154, 56, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener("pagehide", function () {
      if (rafId) window.cancelAnimationFrame(rafId);
    });
  }

  /* ========================================================================
     Scroll Reveal & Support Copy Email
     ======================================================================== */
  function initReveals() {
    const els = document.querySelectorAll(".reveal");
    if (!els.length) return;
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("is-visible"); });
      return;
    }

    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });

    els.forEach(function (el) { observer.observe(el); });
  }

  /* ========================================================================
     Multi-Perspective Gameplay Preview Theater & Audio Anti-Clash
     ======================================================================== */
  const REEL_SPECS = {
    flagship: {
      stem: "preview",
      labelKey: "preview.reel.flagship",
      chips: ["preview.c1", "preview.c2", "preview.c3"]
    },
    deepdive: {
      stem: "deepdive",
      labelKey: "preview.reel.deepdive",
      chips: ["preview.dd.c1", "preview.dd.c2", "preview.dd.c3"]
    },
    expedition: {
      stem: "expedition",
      labelKey: "preview.reel.expedition",
      chips: ["preview.ex.c1", "preview.ex.c2", "preview.ex.c3"]
    }
  };

  function syncMainPreviewReel(shouldPlay) {
    const vid = document.getElementById("gameplay-preview-video");
    if (!vid) return;
    const spec = REEL_SPECS[state.activeReel] || REEL_SPECS.flagship;
    const meta = getLangMeta(state.lang);
    const supported5 = { "zh-Hans": "zh-Hans", en: "en", ko: "ko", ja: "ja", "zh-Hant": "zh-Hant" };
    const localeKey = spec.stem === "preview"
      ? (supported5[state.lang] || "en")
      : (meta.shotLang === "zh" ? "zh" : "en");
    const nextSrc = assetUrl("assets/video/" + spec.stem + "-" + localeKey + ".mp4");
    const nextPoster = assetUrl("assets/video/" + spec.stem + "-" + localeKey + "-poster.webp");

    if (vid.getAttribute("poster") !== nextPoster) {
      vid.setAttribute("poster", nextPoster);
    }
    if (vid.getAttribute("data-active-src") !== nextSrc) {
      try { vid.pause(); } catch (_) {}
      const srcEl = vid.querySelector("source");
      if (srcEl) {
        srcEl.setAttribute("src", nextSrc);
      } else {
        vid.setAttribute("src", nextSrc);
      }
      vid.setAttribute("data-active-src", nextSrc);
      try { vid.load(); } catch (_) {}
    }

    const labelEl = document.getElementById("cinema-active-reel-label");
    if (labelEl) {
      const txt = t(spec.labelKey);
      if (txt) labelEl.textContent = txt;
    }
    for (let i = 0; i < 3; i++) {
      const chip = document.getElementById("cinema-chip-" + (i + 1));
      if (chip) {
        const ctxt = t(spec.chips[i]);
        if (ctxt) chip.textContent = ctxt;
      }
    }

    document.querySelectorAll(".cinema-reel-tab[data-reel], .cinema-reel-card[data-reel]").forEach(function (el) {
      const isActive = el.getAttribute("data-reel") === state.activeReel;
      el.classList.toggle("active", isActive);
      if (el.getAttribute("role") === "tab") {
        el.setAttribute("aria-selected", isActive ? "true" : "false");
      }
    });

    if (shouldPlay) {
      try {
        const p = vid.play();
        if (p && typeof p.catch === "function") p.catch(function () {});
      } catch (_) {}
    }
  }

  function initVideoPreview() {
    document.querySelectorAll(".cinema-reel-tab[data-reel], .cinema-reel-card[data-reel]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const nextReel = btn.getAttribute("data-reel");
        if (!nextReel || !REEL_SPECS[nextReel]) return;
        const fromCard = btn.classList.contains("cinema-reel-card");
        state.activeReel = nextReel;
        playSfx("brass");
        syncMainPreviewReel(fromCard);
        if (fromCard) {
          const stage = document.querySelector(".cinema-stage");
          if (stage && stage.scrollIntoView) {
            try { stage.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (_) {}
          }
        }
      });
    });

    const videos = Array.from(document.querySelectorAll("video"));
    if (!videos.length) return;

    videos.forEach(function (vid) {
      vid.addEventListener("play", function () {
        // Pause any sibling video on the same page
        videos.forEach(function (other) {
          if (other !== vid && !other.paused) {
            try { other.pause(); } catch (_) {}
          }
        });
        // If video starts playing with sound, pause background Frontier Gramophone
        if (!vid.muted && vid.volume > 0) {
          stopAudio();
        }
      });

      vid.addEventListener("volumechange", function () {
        // If user unmutes while video is playing, pause background Frontier Gramophone
        if (!vid.paused && !vid.muted && vid.volume > 0) {
          stopAudio();
        }
      });
    });
  }

  /* ========================================================================
     Unified Clipboard Copy & Brass Toast Feedback
     ======================================================================== */
  let toastTimer = null;

  function showToast(message) {
    if (!message) return;
    let el = document.getElementById("site-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "site-toast";
      el.className = "site-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("is-visible");
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      el.classList.remove("is-visible");
    }, 3000);
  }

  function copyToClipboard(text, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onDone).catch(function () {
        fallbackCopy(text, onDone);
      });
    } else {
      fallbackCopy(text, onDone);
    }
  }

  function fallbackCopy(text, onDone) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (_) {}
    document.body.removeChild(ta);
    if (typeof onDone === "function") onDone();
  }

  function initCopyEmail() {
    const copyBtn = document.getElementById("copy-email-btn");
    const feedback = document.getElementById("copy-feedback");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        const email = copyBtn.getAttribute("data-email") || "moyuziya@163.com";
        playSfx("brass");
        copyToClipboard(email, function () {
          const msg = t("sup.contact.copied");
          if (feedback) {
            feedback.textContent = msg;
            window.setTimeout(function () {
              feedback.textContent = "";
            }, 3200);
          }
          showToast(msg);
        });
      });
    }

    // Generic 1-click copy chips & press kit copy buttons
    document.querySelectorAll("[data-copy-text], [data-copy-target], [data-copy-bullets]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        let payload = "";
        if (btn.hasAttribute("data-copy-text")) {
          payload = btn.getAttribute("data-copy-text") || "";
        } else if (btn.hasAttribute("data-copy-target")) {
          const targetEl = document.getElementById(btn.getAttribute("data-copy-target"));
          payload = targetEl ? targetEl.textContent.trim() : "";
        } else if (btn.hasAttribute("data-copy-bullets")) {
          const listEl = document.getElementById(btn.getAttribute("data-copy-bullets"));
          if (listEl) {
            payload = Array.from(listEl.querySelectorAll("li")).map(function (li) {
              return "- " + li.textContent.trim();
            }).join("\n");
          }
        }
        if (!payload) return;

        playSfx("brass");
        const msgKey = btn.getAttribute("data-copy-msg-key");
        const feedbackId = btn.getAttribute("data-feedback-id");
        copyToClipboard(payload, function () {
          const msg = msgKey ? t(msgKey) : payload;
          btn.classList.add("is-copied");
          window.setTimeout(function () {
            btn.classList.remove("is-copied");
          }, 1800);
          if (feedbackId) {
            const fb = document.getElementById(feedbackId);
            if (fb) {
              fb.textContent = msg;
              window.setTimeout(function () { fb.textContent = ""; }, 3200);
            }
          }
          showToast(msg);
        });
      });
    });
  }

  /* ========================================================================
     Global Click-Outside & Keyboard Escape Handling
     ======================================================================== */
  function initGlobalEvents() {
    document.addEventListener("click", function (ev) {
      const langDd = document.getElementById("lang-dropdown");
      if (langDd && !langDd.contains(ev.target)) closeLangMenu();

      const audioWrap = document.getElementById("audio-control-wrap");
      if (audioWrap && !audioWrap.contains(ev.target)) closeAudioDrawer();

      if (!ev.target.closest(".steam-wrap")) {
        closeAllSteamPopovers();
      }
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        closeLangMenu();
        closeAudioDrawer();
        closeAllSteamPopovers();
        closeLightbox();
      } else if (state.modalMode) {
        if (ev.key === "ArrowLeft") stepLightbox(-1);
        else if (ev.key === "ArrowRight") stepLightbox(1);
      }
    });
  }

  window.SL_LOCALE_UTILS = {
    normalizeLang: normalizeLang,
    detectSystemLang: detectSystemLang
  };

  /* ========================================================================
     Bootstrap
     ======================================================================== */
  document.addEventListener("DOMContentLoaded", function () {
    state.assetPrefix = (document.body && document.body.getAttribute("data-asset-prefix")) || "./";

    initLangSwitcher();
    initAudioControls();
    initVideoPreview();
    initShowcase();
    initGallery();
    initSteamPopovers();
    initCopyEmail();
    initGlobalEvents();
    applyLanguage(detectInitialLang(), false);
    window.addEventListener("languagechange", function () {
      if (!hasExplicitLangOverride()) applyLanguage(detectSystemLang(), false);
    });
    initReveals();
    initEmbers();
  });
})();
