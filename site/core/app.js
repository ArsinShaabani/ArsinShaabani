/**
 * Modular Portal Application Shell & Hash Router.
 * Automatically mounts pages registered in ../pages/registry.js.
 */

import { PAGES, DEFAULT_PAGE_ID } from "../pages/registry.js";
import { SITE_CONFIG } from "../config/site.config.js";
import { applyDocumentDirection, getLang, pick, setLang } from "./i18n.js";
import { loadArcadeState, loadGitHubLive } from "./github.js";

const appEl = document.getElementById("app");
const mainNavEl = document.getElementById("main-nav");
const mobileNavEl = document.getElementById("mobile-nav");
const langBtn = document.getElementById("lang-toggle");
const mobileMenuBtn = document.getElementById("mobile-menu-btn");
const footerTitleEl = document.getElementById("footer-title");
const footerSubEl = document.getElementById("footer-sub");

let currentLang = getLang();
let currentPage = null;
let currentUnmount = null;

const liveData = {
  github: null,
  arcade: null,
};

function parseRoute() {
  const hash = (window.location.hash || "").replace(/^#\/?/, "");
  const [pathPart, queryPart] = hash.split("?");
  const id = (pathPart || "").trim().toLowerCase();
  const params = new URLSearchParams(queryPart || "");
  return {
    id: id && PAGES.some((p) => p.id === id) ? id : DEFAULT_PAGE_ID,
    params,
  };
}

function renderNav(activeId) {
  const buildLink = (p) => {
    const label = pick(p.label, currentLang);
    const badge = p.badge ? `<span class="nav-badge">${pick(p.badge, currentLang)}</span>` : "";
    const activeCls = p.id === activeId ? " active" : "";
    return `<a href="#/${p.id}" class="nav-item${activeCls}" data-page="${p.id}"><span>${p.icon}</span><span>${label}</span>${badge}</a>`;
  };

  const html = PAGES.map(buildLink).join("");
  mainNavEl.innerHTML = html;
  mobileNavEl.innerHTML = html;

  langBtn.querySelector(".lang-pill").textContent = currentLang === "en" ? "فارسی" : "EN";
  footerTitleEl.textContent = pick(SITE_CONFIG.identity.name, currentLang);
  footerSubEl.textContent =
    currentLang === "fa"
      ? "هم‌بنیان‌گذار Avenerix · بنیان‌گذار ArsinSoft (از ۱۳۸۴)"
      : "Co-Founder @ Avenerix · Founder @ ArsinSoft (Est. 2005)";
}

function renderRoute() {
  const { id: routeId, params } = parseRoute();
  const page = PAGES.find((p) => p.id === routeId) || PAGES[0];

  if (typeof currentUnmount === "function") {
    try {
      currentUnmount();
    } catch {
      // Ignore cleanup errors
    }
    currentUnmount = null;
  }

  currentPage = page;
  renderNav(page.id);
  mobileNavEl.hidden = true;
  mobileMenuBtn.setAttribute("aria-expanded", "false");

  const ctx = {
    lang: currentLang,
    config: SITE_CONFIG,
    live: liveData,
    params,
    navigate: (id, query = "") => {
      window.location.hash = query ? `#/${id}?${query}` : `#/${id}`;
    },
    refresh: () => renderRoute(),
  };

  appEl.innerHTML = page.render(ctx);
  if (typeof page.mount === "function") {
    currentUnmount = page.mount(appEl, ctx) || null;
  }

  window.scrollTo({ top: 0, behavior: "instant" });
}

langBtn.addEventListener("click", () => {
  currentLang = setLang(currentLang === "en" ? "fa" : "en");
  renderRoute();
});

mobileMenuBtn.addEventListener("click", () => {
  const willOpen = mobileNavEl.hidden;
  mobileNavEl.hidden = !willOpen;
  mobileMenuBtn.setAttribute("aria-expanded", String(willOpen));
});

window.addEventListener("hashchange", renderRoute);

// Initialize immediately with fallback data, then refresh softly with live GitHub data
applyDocumentDirection(currentLang);
renderRoute();

Promise.all([loadGitHubLive(), loadArcadeState()]).then(([gh, arcade]) => {
  liveData.github = gh;
  liveData.arcade = arcade;
  // Re-render only if user isn't mid-game on arcade (arcade updates its live leaderboard widget cleanly)
  if (currentPage && currentPage.id !== "arcade") {
    renderRoute();
  } else if (currentPage && typeof currentPage.onLiveUpdate === "function") {
    currentPage.onLiveUpdate(appEl, { lang: currentLang, config: SITE_CONFIG, live: liveData });
  }
});
