/**
 * Modular Page Registry.
 *
 * HOW TO ADD A NEW PAGE LATER:
 *   1. Create `site/pages/my-page.js` exporting `{ id, icon, label: { en, fa }, render(ctx), mount?(root, ctx) }`.
 *   2. Import it below and add it to the `PAGES` array.
 *   Navigation, mobile drawer, hash routing (`#/my-page`), and EN/FA switching update automatically!
 */

import { homePage } from "./home.js";
import { projectsPage } from "./projects.js";
import { venturesPage } from "./ventures.js";
import { arcadePage } from "./arcade.js";
import { contactPage } from "./contact.js";

export const DEFAULT_PAGE_ID = "home";

export const PAGES = [
  homePage,
  projectsPage,
  venturesPage,
  arcadePage,
  contactPage,
];
