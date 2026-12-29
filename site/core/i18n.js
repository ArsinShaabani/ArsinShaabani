/**
 * Lightweight Bilingual (EN / FA) + LTR/RTL Helper.
 */

const STORAGE_KEY = "arsin_portal_lang";

export function getLang() {
  const params = new URLSearchParams(window.location.search);
  const qLang = params.get("lang");
  if (qLang === "fa" || qLang === "en") {
    localStorage.setItem(STORAGE_KEY, qLang);
    return qLang;
  }
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === "fa" ? "fa" : "en";
}

export function setLang(lang) {
  const clean = lang === "fa" ? "fa" : "en";
  localStorage.setItem(STORAGE_KEY, clean);
  applyDocumentDirection(clean);
  return clean;
}

export function applyDocumentDirection(lang) {
  document.documentElement.lang = lang === "fa" ? "fa" : "en";
  document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
}

/** Pick localized text from { en, fa } object or pass through plain strings. */
export function pick(val, lang) {
  if (val && typeof val === "object" && ("en" in val || "fa" in val)) {
    return val[lang] ?? val.en ?? "";
  }
  return val ?? "";
}

export function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
