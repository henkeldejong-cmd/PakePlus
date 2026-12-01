window.addEventListener("DOMContentLoaded",()=>{const t=document.createElement("script");t.src="https://www.googletagmanager.com/gtag/js?id=G-W5GKHM0893",t.async=!0,document.head.appendChild(t);const n=document.createElement("script");n.textContent="window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}gtag('js', new Date());gtag('config', 'G-W5GKHM0893');",document.body.appendChild(n)});// ==UserScript==
// @name         SofaScore Win8 Fix + Widescreen + Adblock + Nav (PakePlus)
// @version      2.5
// @description  Fixes React/ES2023 crashes on Chromium 109 (Win8), blocks ads/gaps, expands match cards, and adds nav menu.
// ==/UserScript==

(() => {
  "use strict";

  /* =========================================================================
     1. ES2023 ARRAY POLYFILLS (Fixes Chromium 109 crashes / CPU overheat loop)
     ========================================================================= */
  const defArrayMethod = (name, fn) => {
    if (!Array.prototype[name]) {
      Object.defineProperty(Array.prototype, name, {
        value: fn,
        writable: true,
        configurable: true,
        enumerable: false,
      });
    }
  };

  defArrayMethod("toReversed", function () {
    return [...this].reverse();
  });
  defArrayMethod("toSorted", function (fn) {
    return [...this].sort(fn);
  });
  defArrayMethod("toSpliced", function (start, deleteCount, ...items) {
    const list = [...this];
    list.splice(start, deleteCount, ...items);
    return list;
  });
  defArrayMethod("with", function (index, value) {
    const list = [...this];
    const i = index < 0 ? list.length + Math.trunc(index) : Math.trunc(index);
    if (i < 0 || i >= list.length) throw new RangeError("Invalid index");
    list[i] = value;
    return list;
  });
  defArrayMethod("at", function (i) {
    let idx = Math.trunc(i) || 0;
    if (idx < 0) idx += this.length;
    return this[idx];
  });

  // Never run DOM patches, adblock, or UI inside iframes (keeps Cloudflare Turnstile untouched)
  if (window.self !== window.top) return;
  if (window.__sofascoreCombinedLoaded) return;
  window.__sofascoreCombinedLoaded = true;

  const isCloudflareChallenge = () =>
    location.hostname.includes("cloudflare") ||
    document.title.includes("Just a moment") ||
    !!document.getElementById("challenge-running") ||
    !!document.getElementById("cf-wrapper");

  /* =========================================================================
     2. SAFE DOM PATCHES & ERROR SUPPRESSION (Prevents React crash loops)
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
    "error",
    function (event) {
      if (
        event.message &&
        (event.message.includes("React error") ||
          event.message.includes("hydration") ||
          event.message.includes("toReversed") ||
          event.message.includes("toSorted") ||
          event.message.includes("insertBefore") ||
          event.message.includes("removeChild"))
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true
  );

  /* =========================================================================
     3. WIDESCREEN MATCH CARD + ADBLOCK CSS (Properly Escaped Selectors)
     ========================================================================= */
  const COMBINED_CSS = `
    /* Hide empty right-side ad sidebar column */
    .w_\\[312px\\].show_lg,
    div[class*="w_[312px]"] {
      display: none !important;
    }

    /* Expand main page containers */
    main .w_100\\%,
    main div[class*="max-w_[1440px]"],
    div:has(> div > .w_\\[312px\\]),
    div:has(> div > div[class*="w_[312px]"]) {
      max-width: 100% !important;
      width: 100% !important;
    }

    /* Expand match card containers */
    .widget.pb_\\[112px\\],
    .ov_hidden.br_lg.h_\\[calc\\(100vh_-_64px_-_48px_-_24px_-_24px\\)\\],
    div[class*="ov_hidden"][class*="br_lg"][class*="100vh"],
    div[class*="card-component"],
    div[class*="match-detail"] {
      max-width: 100% !important;
      width: 100% !important;
    }

    /* Hide common ad slots & banners */
    [id^="ad-"], [class^="ad-"], [id*="google_ads"], ins.adsbygoogle,
    iframe[src*="doubleclick"], iframe[src*="googleads"], iframe[src*="adservice"],
    [data-ad-slot], [data-ad-unit], [data-ad-name],
    [data-testid*="ad-slot"], [aria-label="Advertisement"], [id^="div-gpt-ad"],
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
  `;

  function injectCSS() {
    if (document.getElementById("sofascore-combined-css")) return;
    const parent = document.head || document.documentElement;
    if (!parent) return;
    const style = document.createElement("style");
    style.id = "sofascore-combined-css";
    style.textContent = COMBINED_CSS;
    parent.appendChild(style);
  }

  /* =========================================================================
     4. AD GAP COLLAPSER + LIGHTWEIGHT NAVIGATOR
     ========================================================================= */
  const __PAKE_INVOKE__ =
    (typeof __TAURI__ !== "undefined" && __TAURI__?.core?.invoke) ||
    window.__TAURI__?.core?.invoke ||
    window.__TAURI_INTERNALS__?.invoke ||
    null;

  const __PAKE_SHELL_OPEN__ =
    (typeof __TAURI__ !== "undefined" && __TAURI__?.shell?.open) ||
    window.__TAURI__?.shell?.open ||
    null;

  const AD_SELECTORS =
    'ins.adsbygoogle, iframe[src*="doubleclick"], iframe[src*="googleads"], ' +
    '[id^="div-gpt-ad"], [class*="ad-container"], [class*="ad-wrapper"], ' +
    '[class*="ad-slot"], [class*="adsbygoogle"], [data-ad-slot], [data-ad-unit], ' +
    '[data-testid*="ad-slot"], [aria-label="Advertisement"], div[class*="w_[312px]"]';

  const SAFE_TAGS = new Set(["BODY", "HTML", "MAIN", "ARTICLE", "HEADER", "FOOTER", "NAV"]);
  const isEmptyOrAdLabel = (el) => {
    const txt = (el.textContent || "").trim().toLowerCase();
    return txt === "" || txt === "advertisement" || txt === "sponsored" || txt === "ad";
  };

  function collapseNode(el) {
    el.style.setProperty("display", "none", "important");
    el.style.setProperty("height", "0", "important");
    el.style.setProperty("min-height", "0", "important");
    el.style.setProperty("margin", "0", "important");
    el.style.setProperty("padding", "0", "important");
  }

  function sweepAds() {
    if (isCloudflareChallenge()) return;

    document.querySelectorAll(AD_SELECTORS).forEach((ad) => {
      collapseNode(ad);
      let cur = ad;
      for (let i = 0; i < 4; i++) {
        const p = cur.parentElement;
        if (!p || SAFE_TAGS.has(p.tagName)) break;
        if (isEmptyOrAdLabel(p)) {
          collapseNode(p);
          cur = p;
        } else break;
      }
    });

    document.querySelectorAll("div, span, p").forEach((el) => {
      if (el.children.length === 0 && (el.textContent || "").trim().toUpperCase() === "ADVERTISEMENT") {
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

  function mountNavButton() {
    if (document.getElementById("__pake-nav-fab") || !document.body) return;

    const fab = document.createElement("button");
    fab.id = "__pake-nav-fab";
    fab.title = "Click: Back | Right-click: Menu";
    fab.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>';
    fab.style.cssText =
      "position:fixed;right:18px;bottom:68px;width:38px;height:38px;border-radius:10px;" +
      "background:rgba(24,24,28,0.88);color:#fff;border:1px solid rgba(255,255,255,0.18);" +
      "display:flex;align-items:center;justify-content:center;cursor:pointer;" +
      "box-shadow:0 4px 14px rgba(0,0,0,0.45);z-index:2147483646;backdrop-filter:blur(6px);";

    const menu = document.createElement("div");
    menu.id = "__pake-nav-menu";
    menu.style.cssText =
      "position:fixed;right:18px;bottom:112px;min-width:185px;background:#1c1c22;color:#f1f1f4;" +
      "border:1px solid #35353f;border-radius:10px;padding:6px;display:none;flex-direction:column;" +
      "gap:4px;box-shadow:0 8px 24px rgba(0,0,0,0.55);z-index:2147483647;font:13px sans-serif;";

    const addItem = (label, fn) => {
      const item = document.createElement("button");
      item.textContent = label;
      item.style.cssText =
        "background:transparent;color:#f1f1f4;border:none;text-align:left;padding:8px 10px;" +
        "border-radius:6px;cursor:pointer;font:13px sans-serif;";
      item.onmouseenter = () => (item.style.background = "#2d2d37");
      item.onmouseleave = () => (item.style.background = "transparent");
      item.onclick = () => { menu.style.display = "none"; fn(); };
      menu.appendChild(item);
    };

    addItem("🌐 Open with Browser", () => {
      const url = location.href;
      if (__PAKE_SHELL_OPEN__) Promise.resolve(__PAKE_SHELL_OPEN__(url)).catch(() => {});
      else if (__PAKE_INVOKE__) __PAKE_INVOKE__("plugin:shell|open", { path: url }).catch(() => {});
    });
    addItem("🏠 Sofascore Home", () => (location.href = "https://www.sofascore.com"));
    addItem("⬅️ Back", () => history.back());
    addItem("➡️ Forward", () => history.forward());
    addItem("🔄 Reload", () => location.reload());

    fab.addEventListener("click", () => {
      menu.style.display = "none";
      history.back();
    });
    fab.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      e.stopPropagation();
      menu.style.display = menu.style.display === "flex" ? "none" : "flex";
    });
    document.addEventListener("click", (e) => {
      if (!menu.contains(e.target) && e.target !== fab && !fab.contains(e.target)) {
        menu.style.display = "none";
      }
    });

    document.body.appendChild(fab);
    document.body.appendChild(menu);
  }

  let sweepTimer = null;
  function startAppFeatures() {
    if (isCloudflareChallenge()) {
      setTimeout(startAppFeatures, 1000);
      return;
    }
    injectCSS();
    if (!document.body) return;
    sweepAds();
    mountNavButton();

    if (!window.__sofascoreAdObserver) {
      window.__sofascoreAdObserver = new MutationObserver(() => {
        clearTimeout(sweepTimer);
        sweepTimer = setTimeout(sweepAds, 150);
      });
      window.__sofascoreAdObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.head || document.documentElement) injectCSS();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startAppFeatures, { once: true });
  } else {
    startAppFeatures();
  }
})();