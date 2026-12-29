import { esc, pick } from "../core/i18n.js";

export const venturesPage = {
  id: "ventures",
  icon: "🚀",
  label: { en: "Ventures", fa: "شرکت‌ها" },

  render(ctx) {
    const { lang, config } = ctx;
    const isFa = lang === "fa";

    return `
      <section class="section" style="margin-top:0;">
        <div class="section-header">
          <div>
            <h1 class="section-title">${isFa ? "شرکت‌ها، محصولات و فلسفه مهندسی" : "Ventures, Flagship Products & Stack"}</h1>
            <p class="section-sub">${isFa ? "بیش از ۲۰ سال تجربه واقعی ساخت محصول در دنیای سخت‌افزار و نرم‌افزار" : "Over two decades shipping real-world products across AI, cloud infrastructure, and hardware"}</p>
          </div>
        </div>

        <div class="grid-2">
          ${config.ventures
            .map(
              (v) => `
            <article class="card card-rail" style="--rail-color:${v.accent};display:flex;flex-direction:column;justify-content:space-between;gap:16px;">
              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                  <span class="mono" style="color:${v.accent};font-size:0.78rem;font-weight:800;">${esc(pick(v.role, lang))}</span>
                  <span class="tag-pill">${esc(pick(v.period, lang))}</span>
                </div>
                <h2 style="margin:10px 0 8px;font-size:1.5rem;">${esc(v.name)}</h2>
                <p style="margin:0;color:var(--text-secondary);font-size:0.94rem;">${esc(pick(v.description, lang))}</p>
                <ul style="margin:14px 0 0;padding-inline-start:20px;color:#cbd5e1;font-size:0.9rem;display:flex;flex-direction:column;gap:6px;">
                  ${pick(v.highlights, lang).map((h) => `<li>${esc(h)}</li>`).join("")}
                </ul>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <a href="${v.url}" target="_blank" rel="noopener" class="btn-primary btn-sm">${esc(v.name)} ↗</a>
                ${v.github ? `<a href="${v.github}" target="_blank" rel="noopener" class="btn-secondary btn-sm">GitHub ↗</a>` : ""}
              </div>
            </article>`
            )
            .join("")}
        </div>
      </section>

      <section class="section card">
        <h2 class="section-title">${isFa ? "فلسفه ساخت محصول" : "Engineering Philosophy"}</h2>
        <blockquote style="margin:12px 0 0;padding:14px 18px;border-inline-start:3px solid var(--accent-cyan);background:rgba(56,189,248,0.06);border-radius:10px;color:#e2e8f0;">
          ${
            isFa
              ? "اکثر مهندسان فقط در نرم‌افزار، فقط در سخت‌افزار یا فقط در هوش مصنوعی تخصص دارند. هدف من ساخت محصولات کامل و یکپارچه است؛ جایی که عیب‌یابی سطح برد، سیستم‌عامل اختصاصی، شبکه، کلود و هوش مصنوعی به شکل یک تجربه واحد کار می‌کنند."
              : "Most engineers specialize in software, hardware, or AI. My goal is building complete products where board-level diagnostics, custom operating systems, cloud infrastructure, and artificial intelligence converge into one cohesive experience."
          }
        </blockquote>
      </section>

      <section class="section card">
        <h2 class="section-title">${isFa ? "جعبه‌ابزار و فناوری‌ها" : "Technology Matrix"}</h2>
        <p class="section-sub">${isFa ? "فناوری‌هایی که به‌صورت روزمره در پروژه‌های تولیدی و تحقیقاتی استفاده می‌شوند" : "Core languages, kernels, frameworks, and hardware platforms across production work"}</p>
        <div class="tag-list" style="margin-top:16px;">
          ${config.techStack.map((t) => `<span class="tag-pill">${esc(t)}</span>`).join("")}
        </div>
      </section>
    `;
  },
};
