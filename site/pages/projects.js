import { esc, pick } from "../core/i18n.js";

const CATEGORIES = [
  { id: "all", label: { en: "All Projects", fa: "همه پروژه‌ها" } },
  { id: "ai", label: { en: "AI & LLMs", fa: "هوش مصنوعی و LLM" } },
  { id: "os", label: { en: "OS, Firmware & Net", fa: "سیستم‌عامل، رام و شبکه" } },
  { id: "hardware", label: { en: "Hardware & IoT", fa: "سخت‌افزار و IoT" } },
  { id: "apps", label: { en: "Apps, UI & VR", fa: "اپلیکیشن و VR" } },
];

export const projectsPage = {
  id: "projects",
  icon: "💎",
  label: { en: "Projects", fa: "پروژه‌ها" },

  render(ctx) {
    const { lang, config } = ctx;
    const isFa = lang === "fa";

    return `
      <section class="section" style="margin-top:0;">
        <div class="section-header">
          <div>
            <h1 class="section-title">${isFa ? "فهرست کامل پروژه‌های متن‌باز" : "Open-Source Projects Explorer"}</h1>
            <p class="section-sub">${isFa ? "فیلتر بر اساس حوزه تخصصی یا جستجوی سریع در میان تمام مخازن عمومی گیت‌هاب" : "Filter by domain or search live across all public GitHub repositories"}</p>
          </div>
          <span class="status-pill mono" id="proj-count">${config.projects.length} ${isFa ? "پروژه عمومی" : "PUBLIC PROJECTS"}</span>
        </div>

        <div class="filter-bar">
          <div class="chip-group" id="cat-filters">
            ${CATEGORIES.map(
              (c, idx) =>
                `<button type="button" class="filter-chip${idx === 0 ? " active" : ""}" data-cat="${c.id}">${esc(pick(c.label, lang))}</button>`
            ).join("")}
          </div>
          <input id="proj-search" class="search-input" type="search" placeholder="${isFa ? "جستجو (مثلاً OpenWrt، AI، Surface...)" : "Search (e.g. OpenWrt, AI, Surface...)"}" aria-label="Search projects" />
        </div>

        <div class="grid-2" id="proj-grid"></div>
      </section>
    `;
  },

  mount(root, ctx) {
    const { lang, config, live } = ctx;
    const isFa = lang === "fa";
    const grid = root.querySelector("#proj-grid");
    const countEl = root.querySelector("#proj-count");
    const filters = root.querySelector("#cat-filters");
    const search = root.querySelector("#proj-search");
    const repoMap = live.github?.repoMap || {};

    let activeCat = "all";
    let query = "";

    const fmtDate = (iso) => {
      if (!iso) return "";
      try {
        return new Date(iso).toLocaleDateString(isFa ? "fa-IR" : "en-US", {
          year: "numeric",
          month: "short",
        });
      } catch {
        return "";
      }
    };

    const draw = () => {
      const q = query.trim().toLowerCase();
      const matched = config.projects.filter((p) => {
        if (activeCat !== "all" && p.category !== activeCat) return false;
        if (!q) return true;
        const hay = `${p.repo} ${p.display} ${p.catLabel} ${p.lang} ${p.desc.en} ${p.desc.fa}`.toLowerCase();
        return hay.includes(q);
      });

      countEl.textContent = `${matched.length} ${isFa ? "پروژه" : "PROJECTS"}`;

      if (!matched.length) {
        grid.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;color:var(--text-secondary);">${isFa ? "هیچ پروژه‌ای با این فیلتر پیدا نشد." : "No repositories match your search filter."}</div>`;
        return;
      }

      grid.innerHTML = matched
        .map((p) => {
          const meta = repoMap[p.repo];
          const stars = meta?.stargazers_count || 0;
          const updated = fmtDate(meta?.pushed_at);
          return `
            <a class="project-card" href="https://github.com/${config.username}/${p.repo}" target="_blank" rel="noopener" style="--proj-accent:${p.accent};text-decoration:none;">
              <div>
                <div class="project-top">
                  <span class="project-cat">${esc(p.catLabel)}</span>
                  <span class="project-badge">${esc(p.badge)}</span>
                </div>
                <h3 class="project-name">${esc(p.display)}</h3>
                <p class="project-desc">${esc(pick(p.desc, lang))}</p>
              </div>
              <div class="project-foot">
                <span><span class="lang-dot" style="background:${p.langColor}"></span>${esc(p.lang)}</span>
                <span>${stars > 0 ? `★ ${stars} · ` : ""}${updated ? `${esc(updated)} · ` : ""}GitHub ↗</span>
              </div>
            </a>
          `;
        })
        .join("");
    };

    const onFilter = (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      activeCat = btn.dataset.cat;
      filters.querySelectorAll(".filter-chip").forEach((el) => el.classList.remove("active"));
      btn.classList.add("active");
      draw();
    };

    const onSearch = (e) => {
      query = e.target.value;
      draw();
    };

    filters.addEventListener("click", onFilter);
    search.addEventListener("input", onSearch);
    draw();

    return () => {
      filters.removeEventListener("click", onFilter);
      search.removeEventListener("input", onSearch);
    };
  },
};
