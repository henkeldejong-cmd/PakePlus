window.addEventListener("DOMContentLoaded",()=>{const t=document.createElement("script");t.src="https://www.googletagmanager.com/gtag/js?id=G-W5GKHM0893",t.async=!0,document.head.appendChild(t);const n=document.createElement("script");n.textContent="window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}gtag('js', new Date());gtag('config', 'G-W5GKHM0893');",document.body.appendChild(n)});// ==UserScript==
// @name         SofaScore Win8 Safe (Anti-Overheat + Clean Adblock + Nav + Dark)
// @version      3.2
// @match        https://*.sofascore.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  if (window.self !== window.top) return;
  if (window.__sofascoreAllInOneLoaded) return;
  window.__sofascoreAllInOneLoaded = true;

  const THEME_KEY = '__sofascore_dark_theme_v1__';

  const __PAKE_INVOKE__ =
    (typeof __TAURI__ !== 'undefined' && __TAURI__?.core?.invoke) ||
    window.__TAURI__?.core?.invoke ||
    window.__TAURI_INTERNALS__?.invoke ||
    null;

  const __PAKE_SHELL_OPEN__ =
    (typeof __TAURI__ !== 'undefined' && __TAURI__?.shell?.open) ||
    window.__TAURI__?.shell?.open ||
    null;

  const isCloudflareChallenge = () =>
    location.hostname.includes('cloudflare') ||
    document.title.includes('Just a moment') ||
    !!document.getElementById('challenge-running') ||
    !!document.getElementById('cf-wrapper');

  /* =========================================================================
     1. ARRAY / OBJECT POLYFILLS  (Win8 WebView2)
     -------------------------------------------------------------------------
     FIX: these are now defined NON-ENUMERABLE.
     `Array.prototype.toReversed = fn` creates an *enumerable* property, so any
     code doing `for (const k in someArray)` (very common inside UI libs) also
     iterates "toReversed"/"toSorted"/"at" and gets garbage keys -> the match
     list reducer throws / returns an empty array -> "No Events".
     ========================================================================= */
  function defineHidden(target, name, fn) {
    if (typeof target[name] === 'function') return;
    Object.defineProperty(target, name, {
      value: fn,
      writable: true,
      enumerable: false,   // <-- the important part
      configurable: true
    });
  }

  defineHidden(Array.prototype, 'toReversed', function () { return [...this].reverse(); });
  defineHidden(Array.prototype, 'toSorted', function (fn) { return [...this].sort(fn); });
  defineHidden(Array.prototype, 'toSpliced', function (start, del, ...items) {
    const c = [...this];
    c.splice(start, del, ...items);
    return c;
  });
  defineHidden(Array.prototype, 'with', function (i, v) {
    const c = [...this];
    const idx = i < 0 ? c.length + i : i;
    if (idx < 0 || idx >= c.length) throw new RangeError('Invalid index');
    c[idx] = v;
    return c;
  });
  defineHidden(Array.prototype, 'at', function (i) {
    i = Math.trunc(i) || 0;
    if (i < 0) i += this.length;
    return this[i];
  });
  defineHidden(String.prototype, 'at', function (i) {
    i = Math.trunc(i) || 0;
    if (i < 0) i += this.length;
    return this[i];
  });
  defineHidden(Array.prototype, 'findLast', function (fn, thisArg) {
    for (let i = this.length - 1; i >= 0; i--) {
      const v = this[i];
      if (fn.call(thisArg, v, i, this)) return v;
    }
    return undefined;
  });
  defineHidden(Array.prototype, 'findLastIndex', function (fn, thisArg) {
    for (let i = this.length - 1; i >= 0; i--) {
      if (fn.call(thisArg, this[i], i, this)) return i;
    }
    return -1;
  });
  defineHidden(Object, 'hasOwn', function (o, k) {
    return Object.prototype.hasOwnProperty.call(o, k);
  });

  /* =========================================================================
     2. NO DOM PROTOTYPE PATCHES ANYMORE
     -------------------------------------------------------------------------
     FIX: the previous insertBefore / removeChild overrides silently rerouted
     nodes (appendChild instead of insertBefore, no-op removeChild). React's
     reconciler believes the DOM matches its tree, but it doesn't. After a few
     SPA navigations (date change -> back -> Home) the fibre tree desyncs and
     the events list never re-renders -> "No Events".
     Only a truly harmless error (ResizeObserver loop) is suppressed now.
     ========================================================================= */
  window.addEventListener('error', function (event) {
    const msg = event.message || '';
    if (msg.indexOf('ResizeObserver loop') !== -1) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  /* =========================================================================
     3. CORE CSS: ANTI-OVERHEAT + SAFE ADBLOCK + DARK THEME BASE
     ========================================================================= */
  const CORE_CSS = `
    *, *::before, *::after { will-change: auto !important; }
    [class*="loading"], [class*="spinner"], [class*="pulse"], [class*="animate"] {
      animation-iteration-count: 1 !important;
    }
    .match-radar-canvas, [class*="PitchAnimation"], [class*="radar"] canvas {
      display: none !important;
    }

    ins.adsbygoogle,
    iframe[src*="doubleclick"], iframe[src*="googleads"], iframe[src*="adservice"],
    [data-ad-slot], [data-ad-unit], [data-ad-name], [data-testid*="ad-slot"],
    [aria-label="Advertisement"], [id^="div-gpt-ad"],
    .ad-container, .ad-wrapper, .ad-slot, .ad-banner, .ad-unit {
      display: none !important;
      height: 0 !important;
      min-height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      overflow: hidden !important;
    }

    /* ---- dark theme base ---- */
    html.ss-dark { color-scheme: dark; background-color: #0f1216 !important; }
    html.ss-dark ::selection { background: #2f6fed; color: #fff; }
    html.ss-dark ::-webkit-scrollbar { width: 10px; height: 10px; }
    html.ss-dark ::-webkit-scrollbar-track { background: #14171d; }
    html.ss-dark ::-webkit-scrollbar-thumb { background: #3a4150; border-radius: 6px; }
    html.ss-dark ::-webkit-scrollbar-thumb:hover { background: #4b5466; }
  `;

  function injectCoreCSS() {
    if (document.getElementById('sofascore-allinone-css')) return;
    const parent = document.head || document.documentElement;
    if (!parent) return;
    const style = document.createElement('style');
    style.id = 'sofascore-allinone-css';
    style.textContent = CORE_CSS;
    parent.appendChild(style);
  }

  /* =========================================================================
     4. VIDEO AUTOPLAY TAMER
     ========================================================================= */
  function tameVideo(video) {
    if (!video || video.dataset.tamed) return;
    video.dataset.tamed = 'true';
    video.autoplay = false;
    video.removeAttribute('autoplay');
    video.preload = 'none';
    if (!video.paused && !video.ended) video.pause();
  }

  window.addEventListener('play', (e) => {
    if (e.target && e.target.tagName === 'VIDEO' && !e.isTrusted) e.target.pause();
  }, true);

  /* =========================================================================
     5. CLEANERS (banner / ad gaps)  -- made cheap, no per-div textContent spam
     ========================================================================= */
  const SAFE_TAGS = new Set(['BODY', 'HTML', 'MAIN', 'ARTICLE', 'HEADER', 'FOOTER', 'NAV']);

  const isEmptyOrAdLabel = (el) => {
    const txt = (el.textContent || '').trim().toLowerCase();
    return txt === '' || txt === 'advertisement' || txt === 'sponsored' || txt === 'ad';
  };

  function collapseNode(el) {
    el.style.setProperty('display', 'none', 'important');
    el.style.setProperty('height', '0', 'important');
    el.style.setProperty('min-height', '0', 'important');
    el.style.setProperty('margin', '0', 'important');
    el.style.setProperty('padding', '0', 'important');
  }

  function hideDownloadBanner() {
    document.querySelectorAll('a, button, div').forEach((el) => {
      if (el.dataset.ssDlChecked) return;
      if (el.childElementCount > 2) return;           // cheap prune
      const txt = (el.textContent || '').trim().toLowerCase();
      if (!txt.startsWith('download the app')) return;
      el.dataset.ssDlChecked = '1';
      const cs = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (
        (cs.position === 'fixed' || el.closest('[style*="position: fixed"], [class*="fixed"]')) &&
        rect.width > 0 && rect.width < 420 && rect.height < 120
      ) {
        el.style.setProperty('display', 'none', 'important');
        const p = el.parentElement;
        if (p && p.children.length <= 2 && getComputedStyle(p).position === 'fixed') {
          p.style.setProperty('display', 'none', 'important');
        }
      }
    });
  }

  function sweepAds() {
    document.querySelectorAll('div, span, p').forEach((el) => {
      if (el.children.length !== 0) return;
      if ((el.textContent || '').trim().toUpperCase() !== 'ADVERTISEMENT') return;
      let cur = el;
      for (let i = 0; i < 4; i++) {
        const p = cur.parentElement;
        if (!p || SAFE_TAGS.has(p.tagName)) break;
        if (isEmptyOrAdLabel(p)) { collapseNode(p); cur = p; } else break;
      }
    });
  }

  let lastHeavySweep = 0;

  function sweepPage() {
    if (isCloudflareChallenge() || !document.body) return;

    document.querySelectorAll('video:not([data-tamed])').forEach(tameVideo);

    const now = Date.now();
    if (now - lastHeavySweep < 1500) return;   // hard throttle for the expensive part
    lastHeavySweep = now;

    const bodyText = document.body.textContent || '';
    if (/download the app/i.test(bodyText)) hideDownloadBanner();
    if (/advertisement/i.test(bodyText)) sweepAds();
  }

  /* =========================================================================
     6. DARK THEME ENGINE
     -------------------------------------------------------------------------
     Works on computed colours: light surfaces are mapped to dark ones and
     dark/grey text to light text. Coloured accents (live score red/green,
     brand blue) keep their hue. Everything is applied as inline
     `!important`, and fully reverted when the theme is switched off.
     ========================================================================= */
  let themeOn = false;
  const themedNodes = new WeakMap();

  const SKIP_TAGS = new Set([
    'IMG', 'VIDEO', 'CANVAS', 'IFRAME', 'SVG', 'PATH', 'PICTURE', 'SOURCE',
    'OBJECT', 'EMBED', 'STYLE', 'SCRIPT', 'LINK', 'META', 'BR'
  ]);

  function parseColor(str) {
    if (!str) return null;
    const m = /^rgba?\(([^)]+)\)$/.exec(str);
    if (!m) return null;
    const p = m[1].split(',').map((v) => parseFloat(v));
    if (p.length < 3 || p.some((n) => isNaN(n))) return null;
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h, s: s * 100, l: l * 100 };
  }

  function hslToCss(h, s, l) {
    s /= 100; l /= 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    const f = (v) => Math.round((v + m) * 255);
    return 'rgb(' + f(r) + ', ' + f(g) + ', ' + f(b) + ')';
  }

  function applyDark(el) {
    if (!themeOn || !el || el.nodeType !== 1 || !el.isConnected) return;
    if (SKIP_TAGS.has(el.tagName) || themedNodes.has(el)) return;
    if (el.id === '__pake-nav-fab' || el.id === '__pake-nav-menu') return;
    if (el.closest && el.closest('#__pake-nav-fab, #__pake-nav-menu')) return;

    let cs;
    try { cs = getComputedStyle(el); } catch (err) { return; }
    if (cs.display === 'none') return;

    const patch = {};

    // --- surfaces -------------------------------------------------------
    if (cs.backgroundImage === 'none') {
      const bg = parseColor(cs.backgroundColor);
      if (bg && bg.a >= 0.2) {
        const hsl = rgbToHsl(bg.r, bg.g, bg.b);
        if (hsl.l >= 55) {
          const targetL = hsl.s < 8 ? (hsl.l > 92 ? 9 : 14) : 16;
          patch['background-color'] = hslToCss(hsl.h, Math.min(hsl.s, 28), targetL);
        }
      }
    }

    // --- text -----------------------------------------------------------
    const fg = parseColor(cs.color);
    if (fg) {
      const hsl = rgbToHsl(fg.r, fg.g, fg.b);
      if (hsl.l < 50) {
        patch.color = hsl.s < 18
          ? '#e6e9ef'
          : hslToCss(hsl.h, Math.min(Math.max(hsl.s, 45), 85), 72);
      }
    }

    const keys = Object.keys(patch);
    if (!keys.length) return;

    const saved = {};
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      saved[k] = {
        v: el.style.getPropertyValue(k),
        p: el.style.getPropertyPriority(k)
      };
      el.style.setProperty(k, patch[k], 'important');
    }
    themedNodes.set(el, saved);
    el.setAttribute('data-ss-dark', '1');
  }

  function unthemeAll() {
    document.querySelectorAll('[data-ss-dark]').forEach((el) => {
      const saved = themedNodes.get(el);
      if (saved) {
        for (const k in saved) {
          const s = saved[k];
          if (s.v) el.style.setProperty(k, s.v, s.p);
          else el.style.removeProperty(k);
        }
        themedNodes.delete(el);
      }
      el.removeAttribute('data-ss-dark');
    });
  }

  /* --- lazy queue: theme is applied in 10 ms slices per frame ----------- */
  let themeQueue = [];
  let themeHead = 0;
  let themeFlushScheduled = false;

  function flushThemeQueue() {
    themeFlushScheduled = false;
    if (!themeOn) { themeQueue = []; themeHead = 0; return; }
    const t0 = performance.now();
    while (themeHead < themeQueue.length && performance.now() - t0 < 10) {
      applyDark(themeQueue[themeHead++]);
    }
    if (themeHead >= themeQueue.length) { themeQueue = []; themeHead = 0; }
    else scheduleThemeFlush();
  }

  function scheduleThemeFlush() {
    if (themeFlushScheduled || !themeOn) return;
    themeFlushScheduled = true;
    requestAnimationFrame(flushThemeQueue);
  }

  function queueThemeNode(node) {
    if (!themeOn || !node || node.nodeType !== 1) return;
    themeQueue.push(node);
    const all = node.querySelectorAll ? node.querySelectorAll('*') : null;
    if (all) for (let i = 0; i < all.length; i++) themeQueue.push(all[i]);
    scheduleThemeFlush();
  }

  function setDarkTheme(on, persist) {
    themeOn = !!on;
    document.documentElement.classList.toggle('ss-dark', themeOn);
    if (persist) {
      try { localStorage.setItem(THEME_KEY, themeOn ? '1' : '0'); } catch (err) {}
    }
    if (themeOn) {
      if (document.body) queueThemeNode(document.body);
    } else {
      themeQueue = [];
      themeHead = 0;
      unthemeAll();
    }
  }

  // restore preference before the first paint (no white flash)
  try {
    if (localStorage.getItem(THEME_KEY) === '1') {
      themeOn = true;
      document.documentElement.classList.add('ss-dark');
    }
  } catch (err) {}

  /* =========================================================================
     7. BOTTOM-RIGHT HAMBURGER NAVIGATOR (+ dark theme toggle)
     ========================================================================= */
  function mountNavButton() {
    if (document.getElementById('__pake-nav-fab') || !document.body) return;

    const fab = document.createElement('button');
    fab.id = '__pake-nav-fab';
    fab.title = 'Click: Back | Right-click: Menu';
    fab.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>';
    fab.style.cssText =
      'position:fixed;right:18px;bottom:24px;width:38px;height:38px;border-radius:10px;' +
      'background:rgba(24,24,28,0.88);color:#fff;border:1px solid rgba(255,255,255,0.18);' +
      'display:flex;align-items:center;justify-content:center;cursor:pointer;' +
      'box-shadow:0 4px 14px rgba(0,0,0,0.45);z-index:2147483646;backdrop-filter:blur(6px);';

    const menu = document.createElement('div');
    menu.id = '__pake-nav-menu';
    menu.style.cssText =
      'position:fixed;right:18px;bottom:70px;min-width:210px;background:#1c1c22;color:#f1f1f4;' +
      'border:1px solid #35353f;border-radius:10px;padding:6px;display:none;flex-direction:column;' +
      'gap:4px;box-shadow:0 8px 24px rgba(0,0,0,0.55);z-index:2147483647;font:13px sans-serif;';

    const addItem = (label, fn) => {
      const item = document.createElement('button');
      item.textContent = label;
      item.style.cssText =
        'background:transparent;color:#f1f1f4;border:none;text-align:left;padding:8px 10px;' +
        'border-radius:6px;cursor:pointer;font:13px sans-serif;';
      item.onmouseenter = () => (item.style.background = '#2d2d37');
      item.onmouseleave = () => (item.style.background = 'transparent');
      item.onclick = () => { menu.style.display = 'none'; fn(); };
      menu.appendChild(item);
      return item;
    };

    addItem('🌐 Open with Browser', () => {
      const url = location.href;
      if (__PAKE_SHELL_OPEN__) Promise.resolve(__PAKE_SHELL_OPEN__(url)).catch(() => {});
      else if (__PAKE_INVOKE__) __PAKE_INVOKE__('plugin:shell|open', { path: url }).catch(() => {});
    });
    addItem('🏠 Sofascore Home', () => (location.href = 'https://www.sofascore.com'));
    addItem('⬅️ Back', () => history.back());
    addItem('➡️ Forward', () => history.forward());
    addItem('🔄 Reload', () => location.reload());

    const themeItem = addItem('', () => {
      setDarkTheme(!themeOn, true);
      updateThemeLabel();
    });

    function updateThemeLabel() {
      themeItem.textContent = themeOn ? '☀️ Dark theme: ON' : '🌙 Dark theme: OFF';
    }
    updateThemeLabel();

    fab.addEventListener('click', () => {
      menu.style.display = 'none';
      history.back();
    });
    fab.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      updateThemeLabel();
      menu.style.display = menu.style.display === 'flex' ? 'none' : 'flex';
    });
    document.addEventListener('click', (e) => {
      if (!menu.contains(e.target) && e.target !== fab && !fab.contains(e.target)) {
        menu.style.display = 'none';
      }
    });

    document.body.appendChild(fab);
    document.body.appendChild(menu);
  }

  /* =========================================================================
     8. BOOTSTRAP
     ========================================================================= */
  injectCoreCSS();

  let sweepTimer = null;
  function scheduleSweep() {
    if (sweepTimer) return;
    sweepTimer = setTimeout(() => {
      sweepTimer = null;
      sweepPage();
    }, 400);
  }

  function init() {
    if (isCloudflareChallenge()) {
      setTimeout(init, 1000);
      return;
    }
    injectCoreCSS();
    sweepPage();
    mountNavButton();

    if (themeOn && document.body) queueThemeNode(document.body);

    if (!window.__sofascoreCombinedObserver && document.body) {
      window.__sofascoreCombinedObserver = new MutationObserver((mutations) => {
        if (themeOn) {
          for (let i = 0; i < mutations.length; i++) {
            const m = mutations[i];
            if (m.type !== 'childList') continue;
            for (let j = 0; j < m.addedNodes.length; j++) {
              const n = m.addedNodes[j];
              if (n.nodeType === 1) queueThemeNode(n);
            }
          }
        }
        scheduleSweep();
      });
      window.__sofascoreCombinedObserver.observe(document.body, {
        childList: true,
        subtree: true
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();