# ArsinShaabani Modular GitHub Portal (`site/`)

Zero-dependency, pure ES-Module web portal deployed automatically to **GitHub Pages** (`https://arsinshaabani.github.io/ArsinShaabani/`).

## Folder Architecture

- `site/index.html` — App shell (sticky glass topbar, EN/FA language switcher, dynamic `<main id="app">`).
- `site/config/site.config.js` — Single source of truth for identity, architecture layers, ventures, public projects, poll options & tech stack.
- `site/core/app.js` — Hash router (`#/home`, `#/projects`, `#/ventures`, `#/arcade`, `#/contact`), navigation builder & lifecycle unmounter.
- `site/core/i18n.js` — Bilingual EN / FA (`LTR` ↔ `RTL`) switcher with `localStorage`.
- `site/core/github.js` — Live public GitHub API + `data/arcade_state.json` loader with session caching.
- `site/pages/registry.js` — **Plugin Registry**: controls every page & tab in the portal.
- `site/styles/` — Design tokens (`tokens.css`), app layout (`layout.css`), and arcade styles (`arcade.css`).

## How to Add a New Page Later (2 Steps)

1. Create `site/pages/my-new-page.js`:
   ```js
   export const myNewPage = {
     id: "my-new-page",
     icon: "🧪",
     label: { en: "Lab", fa: "آزمایشگاه" },
     render(ctx) {
       return `<section class="card"><h1>Hello from my new page!</h1></section>`;
     },
     mount(root, ctx) {
       // Optional interactive event listeners; return cleanup function if needed
     },
   };
   ```
2. Register it in `site/pages/registry.js`:
   ```js
   import { myNewPage } from "./my-new-page.js";
   export const PAGES = [homePage, projectsPage, venturesPage, arcadePage, myNewPage, contactPage];
   ```
That's it — desktop nav, mobile drawer, hash routing (`#/my-new-page`), and EN/FA toggle all work automatically!
