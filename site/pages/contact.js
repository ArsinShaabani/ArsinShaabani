import { esc } from "../core/i18n.js";

export const contactPage = {
  id: "contact",
  icon: "📡",
  label: { en: "Connect", fa: "ارتباط" },

  render(ctx) {
    const { lang, config, live } = ctx;
    const isFa = lang === "fa";
    const entries = live.arcade?.guestbook?.entries?.slice(0, 5) || [
      {
        user: "ArsinShaabani",
        message: "System online! Play 2048, vote in the poll, or leave a note!",
        date: "2026-12-29",
      },
    ];

    return `
      <section class="section" style="margin-top:0;">
        <div class="section-header">
          <div>
            <h1 class="section-title">${isFa ? "ارتباط، همکاری و دفترچه یادگار" : "Connect, Collaborate & Visitor Log"}</h1>
            <p class="section-sub">${isFa ? "برای همکاری در پروژه‌های AI، سخت‌افزار هوشمند یا سیستم‌های متن‌باز در ارتباط باشید." : "Open for AI systems, connected hardware, firmware engineering, and open-source collaboration."}</p>
          </div>
        </div>

        <div class="grid-3">
          <div class="card card-rail" style="--rail-color:#38BDF8">
            <div class="stat-label">EMAIL</div>
            <h3 style="margin:8px 0 6px;">${isFa ? "ایمیل مستقیم" : "Direct Email"}</h3>
            <p class="mono" style="font-size:0.8rem;color:var(--text-secondary);word-break:break-all;">${esc(config.email)}</p>
            <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
              <a href="mailto:${esc(config.email)}" class="btn-primary btn-sm">${isFa ? "ارسال ایمیل" : "Send Email"}</a>
              <button type="button" id="copy-email-btn" class="btn-secondary btn-sm">${isFa ? "کپی آدرس" : "Copy"}</button>
            </div>
          </div>

          <div class="card card-rail" style="--rail-color:#6366F1">
            <div class="stat-label">VENTURES</div>
            <h3 style="margin:8px 0 6px;">Avenerix &amp; ArsinSoft</h3>
            <p style="font-size:0.88rem;color:var(--text-secondary);margin:0;">${isFa ? "وب‌سایت رسمی شرکت‌ها و سازمان گیت‌هاب Avenerix" : "Official company sites and the Avenerix GitHub organization."}</p>
            <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;">
              <a href="https://avenerix.com" target="_blank" rel="noopener" class="btn-secondary btn-sm">avenerix.com ↗</a>
              <a href="https://arsinsoft.ir" target="_blank" rel="noopener" class="btn-secondary btn-sm">arsinsoft.ir ↗</a>
              <a href="https://github.com/Avenerix" target="_blank" rel="noopener" class="btn-secondary btn-sm">@Avenerix ↗</a>
            </div>
          </div>

          <div class="card card-rail" style="--rail-color:#10B981">
            <div class="stat-label">DEVELOPER PROFILES</div>
            <h3 style="margin:8px 0 6px;">GitHub · PyPI · daily.dev</h3>
            <p style="font-size:0.88rem;color:var(--text-secondary);margin:0;">${isFa ? "کدها، پکیج PromptSeal روی PyPI و کارت برنامه‌نویسی daily.dev" : "Open-source repositories, PyPI releases, and daily.dev developer card."}</p>
            <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;">
              <a href="https://github.com/${config.username}" target="_blank" rel="noopener" class="btn-secondary btn-sm">GitHub ↗</a>
              <a href="https://pypi.org/project/promptseal/" target="_blank" rel="noopener" class="btn-secondary btn-sm">PyPI ↗</a>
              <a href="${config.dailyDevUrl}" target="_blank" rel="noopener" class="btn-secondary btn-sm">daily.dev ↗</a>
            </div>
          </div>
        </div>
      </section>

      <section class="section card">
        <div class="section-header" style="margin-bottom:14px;">
          <div>
            <h2 class="section-title">📟 ${isFa ? "دفترچه یادگار زنده ترمینالی" : "Live Visitor Terminal Guestbook"}</h2>
            <p class="section-sub">${isFa ? "همگام‌سازی زنده با پروفایل گیت‌هاب شما — پیام خود را ثبت کنید تا هم اینجا و هم در صفحه اول گیت‌هاب نمایش داده شود!" : "Synced live with the GitHub profile README — sign once to appear in both places!"}</p>
          </div>
          <a href="https://github.com/${config.repo}/issues/new?title=guestbook%7CHello+MohammadReza!+Awesome+portal&body=Replace+the+message+after+%22guestbook%7C%22+in+the+title+(up+to+66+characters)+and+click+Submit+new+issue!" target="_blank" rel="noopener" class="btn-primary btn-sm">
            ✍️ ${isFa ? "ثبت پیام در دفترچه یادگار" : "Sign Guestbook"}
          </a>
        </div>

        <div class="guestbook-terminal">
          <div><span class="term-user">arsin@silicon-cloud</span>:<span class="term-path">~</span>$ tail -n 5 /var/log/visitors.log</div>
          ${entries
            .map(
              (e) =>
                `<div class="gb-line"><span class="gb-date">[${esc(e.date)}]</span> <span class="gb-user">@${esc(e.user)}</span> <span style="color:#818cf8">›</span> ${esc(e.message)}</div>`
            )
            .join("")}
          <div><span class="term-user">arsin@silicon-cloud</span>:<span class="term-path">~</span>$ <span class="term-cursor"></span></div>
        </div>
      </section>

      <section class="section card" style="text-align:center;">
        <h2 class="section-title" style="margin-bottom:14px;">daily.dev DevCard</h2>
        <a href="${config.dailyDevUrl}" target="_blank" rel="noopener">
          <img src="${config.dailyDevCard}" alt="MohammadReza Shabani daily.dev card" style="max-width:100%;width:640px;border-radius:14px;" loading="lazy" />
        </a>
      </section>
    `;
  },

  mount(root, ctx) {
    const btn = root.querySelector("#copy-email-btn");
    if (!btn) return;
    const onClick = async () => {
      try {
        await navigator.clipboard.writeText(ctx.config.email);
        btn.textContent = ctx.lang === "fa" ? "کپی شد ✓" : "Copied ✓";
        setTimeout(() => {
          btn.textContent = ctx.lang === "fa" ? "کپی آدرس" : "Copy";
        }, 1800);
      } catch {
        // Fallback ignored
      }
    };
    btn.addEventListener("click", onClick);
    return () => btn.removeEventListener("click", onClick);
  },
};
