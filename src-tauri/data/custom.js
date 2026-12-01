window.addEventListener("DOMContentLoaded",()=>{const t=document.createElement("script");t.src="https://www.googletagmanager.com/gtag/js?id=G-W5GKHM0893",t.async=!0,document.head.appendChild(t);const n=document.createElement("script");n.textContent="window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}gtag('js', new Date());gtag('config', 'G-W5GKHM0893');",document.body.appendChild(n)});// ==UserScript==
// @name         SofaScore Win8 All-in-One (Anti-Overheat + Dark + Widescreen + Adblock)
// @version      3.0
// @match        https://*.sofascore.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // Skip iframes (prevents Cloudflare Turnstile & widget duplication)
  if (window.self !== window.top) return;
  if (window.__sofascoreAllInOneLoaded) return;
  window.__sofascoreAllInOneLoaded = true;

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
     1. MODERN JS ARRAY METHOD POLYFILLS (Fixes Win8/WebView2 crashes)
     ========================================================================= */
  if (!Array.prototype.toReversed) {
    Array.prototype.toReversed = function () { return [...this].reverse(); };
  }
  if (!Array.prototype.toSorted) {
    Array.prototype.toSorted = function (fn) { return [...this].sort(fn); };
  }
  if (!Array.prototype.toSpliced) {
    Array.prototype.toSpliced = function (start, deleteCount, ...items) {
      const list = [...this];
      list.splice(start, deleteCount, ...items);
      return list;
    };
  }
  if (!Array.prototype.at) {
    Array.prototype.at = function (i) {
      i = Math.trunc(i) || 0;
      if (i < 0) i += this.length;
      return this[i];
    };
  }

  /* =========================================================================
     2. SAFE DOM PATCHES & REACT ERROR SUPPRESSION
     ========================================================================= */
  const origInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function (newNode, refNode) {
    try {
      if (refNode && refNode.parentNode !== this) {
        return this.appendChild(newNode);
      }
      return origInsertBefore.call(this, newNode, refNode);
    } catch (err) {
      return newNode;
    }
  };

  const origRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function (child) {
    try {
      if (child && child.parentNode !== this) {
        return child;
      }
      return origRemoveChild.call(this, child);
    } catch (err) {
      return child;
    }
  };

  window.addEventListener(
    'error',
    function (event) {
      if (
        event.message &&
        (event.message.includes('React error') ||
          event.message.includes('hydration') ||
          event.message.includes('toReversed') ||
          event.message.includes('insertBefore') ||
          event.message.includes('removeChild'))
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true
  );

  /* =========================================================================
     3. CORE CSS: ANTI-OVERHEAT + WIDESCREEN EXPANSION + ADBLOCK + DARK THEME
     ========================================================================= */
  const CORE_CSS = `
    /* --- Anti-Compositor & CPU Overheat Tamer --- */
    *, *::before, *::after {
      will-change: auto !important;
    }
    [class*="loading"], [class*="spinner"], [class*="pulse"], [class*="animate"] {
      animation-iteration-count: 1 !important;
    }
    .match-radar-canvas, [class*="PitchAnimation"], [class*="radar"] canvas {
      display: none !important;
    }

    /* --- Hide Right Ad Sidebar & Expand Main/Match Columns --- */
    div[class*="w_[312px]"],
    div[class*="w_[300px]"],
    [id^="ad-"], [class^="ad-"], [id*="google_ads"], ins.adsbygoogle,
    iframe[src*="doubleclick"], iframe[src*="googleads"], iframe[src*="adservice"],
    [data-ad-slot], [data-ad-unit], [data-ad-name], [data-testid*="ad-slot"],
    [aria-label="Advertisement"], [id^="div-gpt-ad"],
    .ad-container, .ad-wrapper, .ad-slot, .ad-banner, .ad-unit {
      display: none !important;
      height: 0 !important;
      min-height: 0 !important;
      max-height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      border: none !important;
      visibility: hidden !important;
      pointer-events: none !important;
      overflow: hidden !important;
    }

    main div[class*="max-w_[1440px]"],
    main div[class*="max-w_[1200px]"],
    main > div {
      max-width: 100% !important;
    }

    /* Properly escaped PandaCSS classes + expanded match card overrides */
    .widget.pb_\\[112px\\],
    div[class*="card-component"],
    div[class*="match-detail"],
    .ss-expanded-panel,
    .ss-expanded-panel > div {
      max-width: 100% !important;
      width: 100% !important;
      flex: 1 1 auto !important;
    }

    /* --- Zero-CPU Selective Dark Mode (when html.ss-auto-dark is active) --- */
    html.ss-auto-dark {
      filter: invert(0.92) hue-rotate(180deg) !important;
      background-color: #121214 !important;
    }
    html.ss-auto-dark img,
    html.ss-auto-dark video,
    html.ss-auto-dark picture,
    html.ss-auto-dark canvas,
    html.ss-auto-dark [style*="background-image"],
    html.ss-auto-dark #__pake-nav-fab,
    html.ss-auto-dark #__pake-nav-menu {
      filter: invert(1) hue-rotate(180deg) !important;
    }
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
     4. DARK THEME LOGIC (Zero-CPU, Respects Manual Toggle)
     ========================================================================= */
  const DARK_KEY = '__sofascore_dark_enabled';
  const isDarkDesired = () => {
    try { return localStorage.getItem(DARK_KEY) !== '0'; } catch (e) { return true; }
  };

  function isPageAlreadyDark() {
    const bg = getComputedStyle(document.body || document.documentElement).backgroundColor;
    const m = bg.match(/\d+/g);
    if (!m || m.length < 3) return false;
    const lum = (0.299 * +m[0] + 0.587 * +m[1] + 0.114 * +m[2]) / 255;
    return lum < 0.4;
  }

  function applyDarkTheme() {
    if (isCloudflareChallenge()) return;
    if (isDarkDesired() && !isPageAlreadyDark()) {
      document.documentElement.classList.add('ss-auto-dark');
    } else {
      document.documentElement.classList.remove('ss-auto-dark');
    }
  }

  function toggleDarkTheme() {
    const next = !isDarkDesired();
    try { localStorage.setItem(DARK_KEY, next ? '1' : '0'); } catch (e) {}
    if (next && !isPageAlreadyDark()) {
      document.documentElement.classList.add('ss-auto-dark');
    } else {
      document.documentElement.classList.remove('ss-auto-dark');
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      toggleDarkTheme();
    }
  });

  /* =========================================================================
     5. VIDEO AUTOPLAY TAMER (Prevents CPU Spike / Overheating)
     ========================================================================= */
  function tameVideo(video) {
    if (!video || video.dataset.tamed) return;
    video.dataset.tamed = 'true';
    video.autoplay = false;
    video.removeAttribute('autoplay');
    video.preload = 'none';
    if (!video.paused && !video.ended) {
      video.pause();
    }
  }

  window.addEventListener(
    'play',
    (e) => {
      if (e.target && e.target.tagName === 'VIDEO' && !e.isTrusted) {
        e.target.pause();
      }
    },
    true
  );

  /* =========================================================================
     6. CLEANERS: "DOWNLOAD THE APP", AD GAPS, & RIGHT-SIDE PANEL EXPANDER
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
    // Hide Sofascore's floating bottom-left "Download the app" pill
    document.querySelectorAll('a, button, div').forEach((el) => {
      if (el.dataset.ssDlChecked) return;
      const txt = (el.textContent || '').trim().toLowerCase();
      if (txt === 'download the app' || txt.startsWith('download the app')) {
        const cs = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        if (
          (cs.position === 'fixed' || el.closest('[style*="position: fixed"], [class*="fixed"]')) &&
          rect.width > 0 &&
          rect.width < 420 &&
          rect.height < 120
        ) {
          el.style.setProperty('display', 'none', 'important');
          if (el.parentElement && el.parentElement.children.length <= 2 && getComputedStyle(el.parentElement).position === 'fixed') {
            el.parentElement.style.setProperty('display', 'none', 'important');
          }
        }
      }
      el.dataset.ssDlChecked = '1';
    });
  }

  function expandMatchDetailsPanel() {
    // Locate the Match Details column via the "FULL PAGE VIEW" button/link
    const fullPageBtn = Array.from(document.querySelectorAll('a, button')).find(
      (el) => (el.textContent || '').trim().toUpperCase() === 'FULL PAGE VIEW'
    );
    if (!fullPageBtn) return;

    // Walk up to find the Match Details column inside the main multi-column flex/grid row
    let col = fullPageBtn;
    for (let i = 0; i < 10; i++) {
      if (!col.parentElement || SAFE_TAGS.has(col.parentElement.tagName)) break;
      const pStyle = getComputedStyle(col.parentElement);
      const isRow =
        (pStyle.display === 'flex' && pStyle.flexDirection === 'row') ||
        (pStyle.display === 'grid' && col.parentElement.children.length >= 2);
      if (isRow && col.parentElement.getBoundingClientRect().width > 800) {
        // Expand this column to fill the empty right-side ad space
        col.classList.add('ss-expanded-panel');
        col.style.setProperty('flex', '1 1 auto', 'important');
        col.style.setProperty('max-width', '100%', 'important');
        col.style.setProperty('width', 'auto', 'important');

        // Hide any empty/ad sibling column to the right of the match panel
        const siblings = Array.from(col.parentElement.children);
        const myIdx = siblings.indexOf(col);
        for (let s = myIdx + 1; s < siblings.length; s++) {
          const sib = siblings[s];
          const sibRect = sib.getBoundingClientRect();
          if (sibRect.width > 0 && sibRect.width <= 360) {
            sib.style.setProperty('display', 'none', 'important');
          }
        }
        break;
      }
      col = col.parentElement;
    }
  }

  function sweepPage() {
    if (isCloudflareChallenge() || !document.body) return;

    document.querySelectorAll('video:not([data-tamed])').forEach(tameVideo);
    hideDownloadBanner();
    expandMatchDetailsPanel();

    // Collapse "Advertisement" labels and empty ad containers
    document.querySelectorAll('div, span, p').forEach((el) => {
      if (el.children.length === 0 && (el.textContent || '').trim().toUpperCase() === 'ADVERTISEMENT') {
        let cur = el;
        for (let i = 0; i < 4; i++) {
          const p = cur.parentElement;
          if (!p || SAFE_TAGS.has(p.tagName)) break;
          if (isEmptyOrAdLabel(p)) {
            collapseNode(p);
            cur = p;
          } else break;
        }
      }
    });
  }

  /* =========================================================================
     7. LIGHTWEIGHT BOTTOM-RIGHT HAMBURGER NAVIGATOR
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
      'position:fixed;right:18px;bottom:70px;min-width:190px;background:#1c1c22;color:#f1f1f4;' +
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
    };

    addItem('🌙 Toggle Dark Mode', toggleDarkTheme);
    addItem('🌐 Open with Browser', () => {
      const url = location.href;
      if (__PAKE_SHELL_OPEN__) Promise.resolve(__PAKE_SHELL_OPEN__(url)).catch(() => {});
      else if (__PAKE_INVOKE__) __PAKE_INVOKE__('plugin:shell|open', { path: url }).catch(() => {});
    });
    addItem('🏠 Sofascore Home', () => (location.href = 'https://www.sofascore.com'));
    addItem('⬅️ Back', () => history.back());
    addItem('➡️ Forward', () => history.forward());
    addItem('🔄 Reload', () => location.reload());

    fab.addEventListener('click', () => {
      menu.style.display = 'none';
      history.back();
    });
    fab.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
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
     8. BOOTSTRAP (Debounced, Low-CPU)
     ========================================================================= */
  injectCoreCSS();

  let sweepTimer = null;
  function init() {
    if (isCloudflareChallenge()) {
      setTimeout(init, 1000);
      return;
    }
    injectCoreCSS();
    applyDarkTheme();
    sweepPage();
    mountNavButton();

    if (!window.__sofascoreCombinedObserver && document.body) {
      window.__sofascoreCombinedObserver = new MutationObserver(() => {
        if (sweepTimer) return;
        sweepTimer = setTimeout(() => {
          sweepTimer = null;
          sweepPage();
        }, 250);
      });
      window.__sofascoreCombinedObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();