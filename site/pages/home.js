import { esc, pick } from "../core/i18n.js";

export const homePage = {
  id: "home",
  icon: "⚡",
  label: { en: "Overview", fa: "خانه" },

  render(ctx) {
    const { lang, config, live } = ctx;
    const isFa = lang === "fa";
    const gh = live.github || {
      publicRepos: 18,
      followers: 1,
      totalStars: 3,
      languages: [
        { name: "Python", pct: 14.3, color: "#3572A5" },
        { name: "Go", pct: 13.9, color: "#00ADD8" },
        { name: "TypeScript", pct: 12.1, color: "#3178C6" },
        { name: "C", pct: 12.0, color: "#94A3B8" },
        { name: "C#", pct: 11.5, color: "#8B5CF6" },
        { name: "JavaScript", pct: 9.9, color: "#F1E05A" },
        { name: "C++", pct: 8.2, color: "#F34B7D" },
        { name: "Other", pct: 18.1, color: "#64748B" },
      ],
    };

    const layersHtml = config.architectureLayers
      .map(
        (layer, i) => `
      <button type="button" class="arch-layer${i === 0 ? " active" : ""}" data-layer="${layer.id}" style="--layer-color:${layer.color}">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <span class="arch-tier">${layer.tier}</span>
          <strong>${esc(pick(layer.title, lang))}</strong>
        </div>
        <div class="tag-list" style="margin-top:0;">
          ${layer.chips.map((c) => `<span class="tag-pill">${esc(c)}</span>`).join("")}
        </div>
      </button>`
      )
      .join("");

    const firstLayer = config.architectureLayers[0];
    const featured4 = config.projects.filter((p) => p.featured).slice(0, 4);

    return `
      <section class="hero-card">
        <div class="hero-top-meta">
          <span class="status-pill"><span class="brand-dot"></span> ${esc(pick(config.identity.status, lang))}</span>
          <span class="status-pill" style="color:var(--accent-cyan);">SILICON → OS → CLOUD → AI</span>
        </div>

        <h1 class="hero-name">${esc(pick(config.identity.name, lang))}</h1>
        <p class="hero-role"><strong>${config.identity.handle}</strong> · ${esc(pick(config.identity.role, lang))}</p>
        <p class="hero-bio">${esc(pick(config.identity.bio, lang))}</p>

        <div class="hero-cta">
          <a href="#/arcade" class="btn-primary">🕹️ ${isFa ? "بازی آنی 2048 و آرکید" : "Play Instant 60fps 2048"}</a>
          <a href="#/projects" class="btn-secondary">💎 ${isFa ? `مشاهده پروژه‌ها (${config.projects.length})` : `Explore Projects (${config.projects.length})`}</a>
          <a href="#/ventures" class="btn-secondary">🚀 ${isFa ? "شرکت‌ها و محصولات" : "Ventures & Products"}</a>
        </div>

        <div class="hero-terminal">
          <span class="term-user">arsin@deck</span><span>:</span><span class="term-path">~</span><span>$</span>
          <span>${esc(config.identity.terminalCmd)}</span>
          <span class="term-cursor" aria-hidden="true"></span>
        </div>
      </section>

      <section class="section">
        <div class="grid-4">
          <div class="stat-tile" style="--stat-color:#38BDF8">
            <div class="stat-label">${isFa ? "مخازن عمومی" : "PUBLIC REPOS"}</div>
            <div class="stat-value">${gh.publicRepos}</div>
          </div>
          <div class="stat-tile" style="--stat-color:#10B981">
            <div class="stat-label">${isFa ? "مشارکت سال اخیر" : "CONTRIBUTIONS (1Y)"}</div>
            <div class="stat-value">188+</div>
          </div>
          <div class="stat-tile" style="--stat-color:#A855F7">
            <div class="stat-label">${isFa ? "زبان‌های برنامه‌نویسی" : "LANGUAGES"}</div>
            <div class="stat-value">20</div>
          </div>
          <div class="stat-tile" style="--stat-color:#F59E0B">
            <div class="stat-label">${isFa ? "سابقه مهندسی" : "SHIPPING SINCE"}</div>
            <div class="stat-value">2005</div>
          </div>
        </div>
      </section>

      <section class="section card card-rail">
        <div class="section-header" style="margin-bottom:14px;">
          <div>
            <h2 class="section-title">${isFa ? "معماری تعاملی Silicon-to-Cloud" : "Interactive Silicon-to-Cloud Architecture"}</h2>
            <p class="section-sub">${isFa ? "روی هر لایه کلیک کنید تا پروژه‌ها و جزئیات آن را ببینید." : "Click any layer to inspect the systems, firmware, and AI tools built across the stack."}</p>
          </div>
        </div>

        <div class="arch-layers" id="arch-layers">${layersHtml}</div>
        <div class="arch-detail" id="arch-detail">
          ${renderLayerDetail(firstLayer, lang, config.username)}
        </div>
      </section>

      <section class="section">
        <div class="section-header">
          <div>
            <h2 class="section-title">${isFa ? "پروژه‌های شاخص اخیر" : "Featured Flagship Builds"}</h2>
            <p class="section-sub">${isFa ? "گزیده‌ای از پروژه‌های متن‌باز در حوزه‌های Firmware، AI، سیستم‌عامل و شبکه" : "Highlights across OpenWrt Linux 6.18, Cross-Platform Apps, Bare-Metal OS & Local AI"}</p>
          </div>
          <a href="#/projects" class="btn-secondary btn-sm">${isFa ? "همه پروژه‌ها ←" : "All Projects →"}</a>
        </div>

        <div class="grid-2">
          ${featured4
            .map(
              (p) => `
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
                <span>GitHub ↗</span>
              </div>
            </a>`
            )
            .join("")}
        </div>
      </section>

      <section class="section card">
        <div class="section-header" style="margin-bottom:8px;">
          <div>
            <h2 class="section-title">${isFa ? "توزیع زبان‌های کدنویسی عمومی" : "Public Language DNA"}</h2>
            <p class="section-sub">${isFa ? "محاسبه‌شده از روی مخازن عمومی غیراز Fork" : "Aggregated by source bytes across public non-fork repositories"}</p>
          </div>
        </div>
        <div class="lang-bar">
          ${gh.languages.map((l) => `<div style="width:${l.pct}%;background:${l.color}" title="${l.name} ${l.pct}%"></div>`).join("")}
        </div>
        <div class="lang-legend">
          ${gh.languages
            .map(
              (l) =>
                `<span><span class="lang-dot" style="background:${l.color}"></span><strong>${esc(l.name)}</strong> <span style="color:var(--text-muted)">${l.pct}%</span></span>`
            )
            .join("")}
        </div>
      </section>
    `;
  },

  mount(root, ctx) {
    const layersWrap = root.querySelector("#arch-layers");
    const detailEl = root.querySelector("#arch-detail");
    if (!layersWrap || !detailEl) return;

    const onClick = (e) => {
      const btn = e.target.closest(".arch-layer");
      if (!btn) return;
      const id = btn.dataset.layer;
      const layer = ctx.config.architectureLayers.find((l) => l.id === id);
      if (!layer) return;

      layersWrap.querySelectorAll(".arch-layer").forEach((el) => el.classList.remove("active"));
      btn.classList.add("active");
      detailEl.innerHTML = renderLayerDetail(layer, ctx.lang, ctx.config.username);
    };

    layersWrap.addEventListener("click", onClick);
    return () => layersWrap.removeEventListener("click", onClick);
  },
};

function renderLayerDetail(layer, lang, username) {
  const isFa = lang === "fa";
  return `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
      <strong style="color:${layer.color};font-size:1rem;">${layer.tier} · ${esc(pick(layer.title, lang))}</strong>
      <span class="mono" style="font-size:0.75rem;color:var(--text-muted);">${isFa ? "مخازن مرتبط:" : "Related Repositories:"}</span>
    </div>
    <p style="margin:8px 0 12px;color:var(--text-secondary);font-size:0.92rem;">${esc(pick(layer.summary, lang))}</p>
    <div class="tag-list">
      ${layer.repos
        .map(
          (r) =>
            `<a href="https://github.com/${username}/${r}" target="_blank" rel="noopener" class="btn-ghost btn-sm mono">${esc(r)} ↗</a>`
        )
        .join("")}
    </div>
  `;
}
