// HAVIKO Studio (studio.haviko.de): HAVIKO ID, Konto, Store und Pakete an einem Ort.
// Dieselbe Datei läuft auf login.haviko.de/id/ als Anmeldeseite (nur Anmelden, danach zurück).
// id.haviko.de und account.haviko.de leiten dauerhaft auf studio.haviko.de weiter.
// Die Seite passt sich an, je nachdem woher man kommt (?from=...).
import { PRODUCTS, PACKAGES, GASTRO, CATEGORIES, STATUS_TEXT, THUMBS, ICONS as PRODUCT_ICONS, productByKey } from "./products.js?v=10";

const SUPABASE_URL = "https://dlapwemckfhxklytbqkk.supabase.co";
const SUPABASE_KEY = "sb_publishable_VeeQLARNn-sULZ4snvp3HA_Hd78H5RN";
const STORAGE_KEY = "haviko-id-session";
const COOKIE = "haviko_id_session";
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const DEMO = LOCAL && new URLSearchParams(location.search).has("demo");
const STUDIO_URL = "https://studio.haviko.de/";
// "HAVIKO ID verwalten" (Konto) hat eine eigene Adresse. /konto statt / , weil id.haviko.de/ bis 07.12. dauerhaft
// (301) aufs Studio weitergeleitet hat und Browser das gespeichert haben können.
const ID_URL = "https://id.haviko.de/konto";
const ID_LOGIN_URL = "https://login.haviko.de/id/";
// Anmeldeseite auf login.haviko.de/id/: zeigt nur Anmelden und Registrieren, danach geht es zurück.
const LOGIN_HOST = location.hostname === "login.haviko.de" || (LOCAL && new URLSearchParams(location.search).has("loginhost"));
// Studio im Netz: ohne Anmeldung geht es zur Anmeldeseite auf login.haviko.de.
const STUDIO_HOST = ["studio.haviko.de", "id.haviko.de"].includes(location.hostname);
// Konto-Bereich (id.haviko.de/konto); lokal zum Testen mit ?idhost
const ID_HOST = location.hostname === "id.haviko.de" || (LOCAL && new URLSearchParams(location.search).has("idhost"));

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- Herkunft ---------- */
const CONTEXTS = {
  builder: {
    product: "Website Builder", eyebrow: "HAVIKO Websites",
    title: "Deine Website, in Minuten online",
    text: "Melde dich mit deiner HAVIKO ID an, um Websites zu erstellen und zu verwalten.",
    next: "https://builder.haviko.de/", register: "personal", app: "builder"
  },
  websites: {
    product: "HAVIKO", eyebrow: "HAVIKO",
    title: "Ein Konto für alles",
    text: "Mit deiner HAVIKO ID nutzt du Websites, Domains und alle Haviko-Apps.",
    next: "https://haviko.de/", register: "personal", app: "websites"
  },
  business: {
    product: "Haviko Business", eyebrow: "Gastronomie",
    title: "Dein Restaurant. In einer App.",
    text: "Melde dich mit deiner HAVIKO ID an. Danach öffnest du Haviko Business, deine Website und alle weiteren Apps ohne neue Anmeldung.",
    next: "https://login.haviko.de/", register: "personal", app: "business", kennung: true
  },
  gastportal: {
    product: "Haviko Gastportal", eyebrow: "Für Gäste",
    title: "Bestellen, reservieren, Punkte sammeln",
    text: "Mit deiner HAVIKO ID bestellst und reservierst du bei allen Haviko-Restaurants.",
    next: "https://gastportal.haviko.de/", register: "personal", app: "gastportal"
  },
  domains: {
    product: "HAVIKO Domains", eyebrow: "HAVIKO Domains",
    title: "Deine eigene Adresse im Netz",
    text: "Melde dich an, um Domains zu verbinden und zu verwalten.",
    next: "https://builder.haviko.de/", register: "personal", app: "domains"
  },
  team: {
    product: "Haviko Team", eyebrow: "HAVIKO for Business",
    title: "Dein Arbeitsplatz. In einer App.",
    text: "Melde dich mit deiner HAVIKO ID an. Danach öffnet sich Haviko Team mit deinem Restaurant.",
    next: null, register: "personal", app: "team"
  },
  kurier: {
    product: "Haviko Kurier", eyebrow: "HAVIKO for Business",
    title: "Deine Touren. In einer App.",
    text: "Melde dich mit deiner HAVIKO ID an. Danach öffnet sich Haviko Kurier mit deinem Restaurant.",
    next: null, register: "personal", app: "kurier"
  },
  account: {
    product: "HAVIKO ID", eyebrow: "HAVIKO ID",
    title: "Ein Konto. Alle Apps.",
    text: "Verwalte deine HAVIKO ID, deine Apps und deine Sicherheit an einem Ort.",
    next: null, register: "personal", app: "account"
  },
  studio: {
    product: "HAVIKO Studio", eyebrow: "HAVIKO Studio",
    title: "Alle Apps. Ein Konto.",
    text: "Melde dich mit deiner HAVIKO ID an. In HAVIKO Studio findest du alle Apps, Pakete und dein Konto.",
    next: STUDIO_URL, register: "personal", app: "account"
  }
};
const ALLOWED_NEXT = ["studio.haviko.de", "builder.haviko.de", "haviko.de", "www.haviko.de", "id.haviko.de", "account.haviko.de", "gastportal.haviko.de", "business.haviko.de", "dashboard.haviko.de", "login.haviko.de"];
const LOGIN_URL = "https://login.haviko.de/";
const params = new URLSearchParams(location.search);
/* Anmeldefenster der Apps (Business, Team, Kurier, Studio): ?app=..&handoff=<PKCE-challenge>&state=..
   Nach der Anmeldung gibt es einen Einmal-Code (create_haviko_app_handoff) und es geht zurück in die App:
   haviko://haviko-id?code=..&state=.. Ohne den geheimen verifier der App ist der Code wertlos. */
const HANDOFF_KEY = "haviko-id-handoff";
const HANDOFF_APPS = { business: "Haviko Business", team: "Haviko Team", kurier: "Haviko Kurier", studio: "HAVIKO Studio" };
const handoff = (() => {
  const app = params.get("app"), challenge = params.get("handoff"), st = params.get("state");
  if (app && challenge && st) {
    if (!HANDOFF_APPS[app] || !/^[A-Za-z0-9_-]{43}$/.test(challenge) || !/^[A-Za-z0-9_-]{16,64}$/.test(st)) return null;
    const h = { app, challenge, state: st, t: Date.now() };
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(h));
    return h;
  }
  // Gemerkt nur für die Rückkehr von Google oder einem anderen Dienst (dort fehlen die Parameter in der Adresse)
  const returning = /(^#|&)(id_token|error)=/.test(location.hash) || params.has("code") || params.has("error");
  try {
    const h = JSON.parse(sessionStorage.getItem(HANDOFF_KEY) || "null");
    if (returning && h && HANDOFF_APPS[h.app] && Date.now() - h.t < 20 * 60 * 1000) return h;
  } catch {}
  sessionStorage.removeItem(HANDOFF_KEY);
  return null;
})();
// Im Anmeldefenster der App: kompakter Kopf, damit das Formular sofort sichtbar ist
if (handoff) document.documentElement.classList.add("in-app");
// team und kurier gibt es nur im Anmeldefenster der Apps; sie werden nicht für spätere Aufrufe gemerkt
const okFrom = (k) => !!CONTEXTS[k] && k !== "team" && k !== "kurier";
const storedFrom = sessionStorage.getItem("haviko-id-from");
const ctxKey = handoff ? handoff.app : okFrom(params.get("from")) ? params.get("from") : okFrom(storedFrom) ? storedFrom : "account";
if (!handoff) sessionStorage.setItem("haviko-id-from", ctxKey);
const ctx = CONTEXTS[ctxKey];
function nextURL() {
  const raw = params.get("next") || sessionStorage.getItem("haviko-id-next");
  if (raw) {
    try {
      const u = new URL(raw);
      if (u.protocol === "https:" && (ALLOWED_NEXT.includes(u.hostname) || PRODUCTS.some((p) => p.host === u.hostname) || PACKAGES.some((pk) => pk.host === u.hostname))) { sessionStorage.setItem("haviko-id-next", u.href); return u.href; }
    } catch {}
  }
  if (ctxKey === "business" && params.get("mode") === "register") return `${LOGIN_URL}?mode=register`;
  return ctx.next;
}

/* ---------- Sitzung ---------- */
function readCookie(name) {
  const hit = document.cookie.split(";").map((v) => v.trim()).find((v) => v.startsWith(name + "="));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : null;
}
function cookieDomain() { return location.hostname.endsWith("haviko.de") ? "; Domain=.haviko.de" : ""; }
function saveSession(s) {
  const slim = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, token_type: "bearer" };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
  document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(slim))}; Max-Age=2592000; Path=/${cookieDomain()}; Secure; SameSite=Lax`;
  state.session = slim;
}
function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
  document.cookie = `${COOKIE}=; Max-Age=0; Path=/${cookieDomain()}; Secure; SameSite=Lax`;
  state.session = null;
}
function storedSession() {
  try {
    if (LOGIN_HOST || STUDIO_HOST) {
      // Das Cookie auf .haviko.de gilt für alle Seiten. Fehlt es, ist man abgemeldet, auch wenn hier noch etwas gespeichert ist.
      const shared = JSON.parse(readCookie(COOKIE) || "null");
      if (!shared) localStorage.removeItem(STORAGE_KEY);
      return shared;
    }
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || JSON.parse(readCookie(COOKIE) || "null");
  } catch { return null; }
}
// Studio meldet nicht selbst an: Anmeldung immer auf login.haviko.de (Wunsch von Allen).
function goToLoginHost(extra = "") {
  const q = new URLSearchParams(location.search);
  if (!q.get("from")) q.set("from", "studio");
  if (!q.get("next")) q.set("next", (STUDIO_HOST ? location.origin + location.pathname : STUDIO_URL) + location.hash);
  location.replace(`${ID_LOGIN_URL}?${q.toString()}${extra}`);
}
async function auth(path, body) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, { method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const text = await r.text();
  let v = null; try { v = text ? JSON.parse(text) : null; } catch {}
  if (!r.ok) throw new Error(v?.msg || v?.error_description || v?.message || `Fehler ${r.status}`);
  return v;
}
async function ensureSession() {
  if (DEMO) return true;
  let s = state.session || storedSession();
  // Auch die Apps (docs.haviko.de usw.) erneuern die Sitzung im gemeinsamen Cookie: dann gilt das neuere Cookie.
  const fromCookie = () => { try { const c = JSON.parse(readCookie(COOKIE) || "null"); return c?.refresh_token ? c : null; } catch { return null; } };
  const c0 = fromCookie();
  if (c0 && (!s || (c0.expires_at || 0) > (s.expires_at || 0))) { s = c0; state.session = c0; }
  if (!s?.refresh_token) return false;
  if (!s.expires_at || s.expires_at * 1000 - Date.now() < 60000) {
    try {
      const fresh = await auth("token?grant_type=refresh_token", { refresh_token: s.refresh_token });
      fresh.expires_at = Math.floor(Date.now() / 1000) + Number(fresh.expires_in || 3600);
      saveSession(fresh); s = state.session;
    } catch {
      // Eine andere Seite hat inzwischen erneuert? Dann nicht abmelden.
      const c1 = fromCookie();
      if (c1 && c1.refresh_token !== s.refresh_token && c1.expires_at * 1000 - Date.now() > 60000) { state.session = c1; localStorage.setItem(STORAGE_KEY, JSON.stringify(c1)); return true; }
      clearSession(); return false;
    }
  }
  state.session = s;
  return true;
}
async function rpc(name, body = {}) {
  if (DEMO) return demoRpc(name, body);
  if (!(await ensureSession())) throw new Error("not_authenticated");
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${state.session.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const text = await r.text();
  let v = null; try { v = text ? JSON.parse(text) : null; } catch { v = text; }
  if (!r.ok) throw new Error(v?.message || `Fehler ${r.status}`);
  return v;
}
const demoProfile = { haviko_id: "HV-7K3M-Q9TD", email: "demo@haviko.de", display_name: "Alex Beispiel", avatar_url: null, created_at: "2026-11-02T10:00:00Z",
  apps: [{ app: "builder", last_used_at: new Date().toISOString() }, { app: "gastportal", last_used_at: "2026-12-04T18:00:00Z" }, { app: "account", last_used_at: "2026-12-01T09:00:00Z" }],
  workspaces: [{ id: "w1", kind: "personal", name: "Alex Beispiel" }] };
const demoFiles = [
  { app: "docs", local_id: "demo-doc-0001", title: "Bewerbung Marketing", size: 18400, updated: new Date(Date.now() - 36e5).toISOString() },
  { app: "sheets", local_id: "demo-sheet-001", title: "Haushaltsbuch 2027", size: 9200, updated: new Date(Date.now() - 864e5).toISOString() },
  { app: "slides", local_id: "demo-slide-001", title: "Projektvorstellung", size: 241000, updated: new Date(Date.now() - 3 * 864e5).toISOString() },
  { app: "notes", local_id: "demo-note-0001", title: "Einkaufsliste", size: 1200, updated: new Date(Date.now() - 6e5).toISOString() }
];
async function demoRpc(name, body) {
  if (name === "my_haviko_id") return demoProfile;
  if (name === "my_account_overview") return { workspaces: [{ id: "w0", kind: "gastro", name: "Pizzeria Bella", plan: "plus", sites: 1, published: 1, domains: [] }, { id: "w1", kind: "personal", name: "Alex Beispiel", plan: "website_free", sites: 1, published: 1, domains: [{ hostname: "www.beispiel.de", status: "pending", routing_ok: false, site: "alex" }] }], invoices: [] };
  if (name === "my_linked_restaurants") return { linked: [{ restaurant_id: "r1", name: "Pizzeria Bella", code: "SERV-7Q2K", username: "allen", role: "restaurant_manager", owner: true, plan: "plus", haviko_id: "HV-2M8P-K4TA", password_needed: false }], suggestions: [{ restaurant_id: "r2", name: "Café Lindenhof", code: "SERV-9X1B" }] };
  if (name === "link_restaurant_by_verified_email" || name === "unlink_restaurant_from_haviko_id") return null;
  if (name === "my_haviko_files") return demoFiles;
  if (name === "my_haviko_files_usage") return { used: demoFiles.reduce((a, f) => a + f.size, 0), files: demoFiles.length, quota: 26214400, max_files: 500, max_file: 5242880 };
  if (name === "delete_my_haviko_file") { const i = demoFiles.findIndex((f) => f.app === body.p_app && f.local_id === body.p_local_id); if (i >= 0) demoFiles.splice(i, 1); return i >= 0; }
  if (name === "update_my_haviko_profile") { demoProfile.display_name = body.p_display_name; demoProfile.avatar_url = body.p_avatar_url; return true; }
  return null;
}

/* ---------- Icons ---------- */
const P = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/>',
  fork: '<path d="M3 2v7c0 1.1.9 2 2 2h2a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
  at: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  team: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  bike: '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6h3l3 11.5M5.5 17.5 9 10h6l3.5 7.5M12 10 10 6H7"/>',
  tablet: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M11 18h2"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  apps: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  compass: '<circle cx="12" cy="12" r="10"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3z"/>',
  shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16v5M16.5 18.5h5"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  cloud: '<path d="M17.5 19H8a5 5 0 1 1 .9-9.9A6 6 0 0 1 20.5 11a4 4 0 0 1-3 8z"/><path d="m9.5 13.5 2 2 4-4"/>',
  chevR: '<path d="m9 18 6-6-6-6"/>'
};
for (const [k, v] of Object.entries(PRODUCT_ICONS)) if (!P[k]) P[k] = v;
const icon = (n, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
const APPS = {
  business: ["Haviko Business", "fork", "https://login.haviko.de/"],
  team: ["Haviko Team", "team", "https://team.haviko.de/"],
  kurier: ["Haviko Kurier", "bike", "https://kurier.haviko.de/"],
  kiosk: ["Haviko Kiosk", "tablet", null],
  gastportal: ["Haviko Gastportal", "bag", "https://gastportal.haviko.de/"],
  direkt: ["Haviko Direkt", "monitor", "https://direkt.haviko.de/"],
  builder: ["Website Builder", "layout", "https://builder.haviko.de/"],
  websites: ["HAVIKO Websites", "globe", "https://websites.haviko.de/"],
  domains: ["HAVIKO Domains", "at", "https://domains.haviko.de/"],
  account: ["HAVIKO Studio", "user", null]
};
// Echte App-Icons der Gastro-Apps (aus den iOS-Apps). Pfad relativ zu dieser Datei, damit studio.haviko.de
// und login.haviko.de/id/ dieselben Bilder laden.
const APP_IMG = new Set(["business", "gastportal", "team", "kurier", "direkt", "kiosk"]);
const appImgUrl = (k) => new URL(`./img/apps/${k}.png?v=1`, import.meta.url).href;
const appGlyph = (k, ic, size) => APP_IMG.has(k) ? `<img src="${appImgUrl(k)}" alt="" width="${size}" height="${size}" decoding="async">` : icon(ic, size);
const imgCls = (k) => APP_IMG.has(k) ? " has-img" : "";

/* ---------- Zustand ---------- */
const state = { session: null, email: "", name: "", mode: "login", profile: null, cooldown: 0, ov: null, rest: null, oauthError: "" };
const app = () => $("app");
function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2600); }
const friendly = (e) => {
  const m = String(e?.message || e);
  if (/rate|seconds|security purposes/i.test(m)) return "Bitte warte kurz, bevor du einen neuen Code anforderst.";
  if (/expired|invalid|otp/i.test(m)) return "Der Code ist falsch oder abgelaufen.";
  if (/signups not allowed|not found|user not/i.test(m)) return "Zu dieser E-Mail gibt es noch keine HAVIKO ID. Erstelle ein Konto.";
  if (/email/i.test(m) && /valid/i.test(m)) return "Bitte gib eine gültige E-Mail-Adresse ein.";
  return m;
};

/* ---------- Anmelden mit Google, Apple und weiteren Diensten (OAuth mit PKCE) ---------- */
// Reihenfolge = Anzeige. Gezeigt werden nur Dienste, die in Supabase (Authentication > Providers) eingeschaltet
// sind; lokal mit ?demo alle. Ablauf mit PKCE: Zurück kommt nur ein einmaliger Code (?code=), nie ein Token in
// der Adresse. Der Code wird sofort gegen die Sitzung getauscht und aus der Adresse entfernt.
const OAUTH = [
  { key: "google", name: "Google", main: true, svg: '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>' },
  { key: "apple", name: "Apple", main: true, svg: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M16.37 1.43c0 1.14-.49 2.27-1.18 3.08-.74.9-1.99 1.57-2.99 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.57-2.27 1.21-2.98.8-.94 2.14-1.64 3.25-1.68.03.13.05.28.05.43zm4.56 15.71c-.03.07-.46 1.58-1.52 3.12-.94 1.34-1.94 2.71-3.43 2.71-1.52 0-1.9-.88-3.63-.88-1.7 0-2.3.91-3.67.91-1.38 0-2.33-1.26-3.43-2.8-1.29-1.82-2.32-4.63-2.32-7.28 0-4.28 2.8-6.55 5.55-6.55 1.45 0 2.68.95 3.6.95.87 0 2.22-1.01 3.9-1.01.61 0 2.89.06 4.37 2.19-.13.09-2.38 1.37-2.38 4.19 0 3.26 2.85 4.42 2.96 4.45z"/></svg>' },
  { key: "facebook", name: "Facebook", svg: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#0866FF" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.09 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.03 1.79-4.7 4.53-4.7 1.31 0 2.69.24 2.69.24v2.97h-1.52c-1.49 0-1.95.93-1.95 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.09 24 18.1 24 12.07z"/></svg>' },
  { key: "azure", name: "Microsoft", svg: '<svg viewBox="0 0 23 23" width="20" height="20" aria-hidden="true"><path fill="#F25022" d="M1 1h10v10H1z"/><path fill="#7FBA00" d="M12 1h10v10H12z"/><path fill="#00A4EF" d="M1 12h10v10H1z"/><path fill="#FFB900" d="M12 12h10v10H12z"/></svg>' },
  { key: "linkedin_oidc", name: "LinkedIn", svg: '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path fill="#0A66C2" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>' },
  { key: "github", name: "GitHub", svg: '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path fill="#181717" d="M12 .3a12 12 0 0 0-3.8 23.38c.6.11.82-.26.82-.58v-2.03c-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.49 1 .11-.78.42-1.3.76-1.6-2.66-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.61-2.8 5.62-5.48 5.92.43.37.82 1.1.82 2.22v3.29c0 .32.21.7.82.58A12 12 0 0 0 12 .3"/></svg>' }
];
const OAUTH_KEY = "haviko-id-oauth";
// Verbundene Anmeldedienste stehen im Zugangs-Token (app_metadata.providers); gelesen wird nur lokal, ohne Anfrage.
function linkedProviders() {
  let keys = DEMO ? ["email", "google"] : [];
  if (!DEMO) {
    try {
      const part = (state.session?.access_token || "").split(".")[1] || "";
      const claims = JSON.parse(decodeURIComponent(Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/")), (c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join("")));
      if (Array.isArray(claims?.app_metadata?.providers)) keys = claims.app_metadata.providers;
    } catch {}
  }
  return OAUTH.filter((o) => keys.includes(o.key));
}
// Lokal zum Ansehen aller Knöpfe: ?oauthdemo
const OAUTH_PREVIEW = LOCAL && new URLSearchParams(location.search).has("oauthdemo");
let oauthProviders = null;
function loadProviders() {
  if (!oauthProviders) {
    oauthProviders = DEMO || OAUTH_PREVIEW ? Promise.resolve(OAUTH) : fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } })
      .then((r) => (r.ok ? r.json() : { external: {} }))
      .then((v) => OAUTH.filter((o) => v?.external?.[o.key] === true))
      .catch(() => []);
  }
  return oauthProviders;
}
function oauthHtml(list) {
  if (!list.length) return "";
  const main = list.filter((o) => o.main), more = list.filter((o) => !o.main);
  // Ein einzelner weiterer Dienst bekommt einen breiten Knopf mit Namen, ab zwei eine Symbolreihe
  const wide = more.length === 1 ? more : [], icons = more.length > 1 ? more : [];
  return `<div class="oauth">
      ${[...main, ...wide].map((o) => `<button class="obtn o-${o.key}" type="button" data-oauth="${o.key}">${o.svg}<span>Weiter mit ${esc(o.name)}</span></button>`).join("")}
      ${icons.length ? `<div class="oauth-more" data-n="${icons.length}">${icons.map((o) => `<button class="obtn ic" type="button" data-oauth="${o.key}" title="Weiter mit ${esc(o.name)}" aria-label="Weiter mit ${esc(o.name)}">${o.svg}</button>`).join("")}</div>` : ""}
      ${state.mode === "login" ? `<p class="oauth-note">Bei neuen Konten gelten die <a href="https://haviko.de/nutzungsbedingungen/" target="_blank" rel="noopener">Nutzungsbedingungen</a> und die <a href="https://haviko.de/datenschutz/" target="_blank" rel="noopener">Datenschutzerklärung</a>.</p>` : ""}
    </div>
    <div class="divider"><span>oder mit E-Mail</span></div>`;
}
function mountOAuth() {
  const slot = $("oauth"); if (!slot) return;
  loadProviders().then((list) => {
    if (!slot.isConnected) return;
    slot.innerHTML = oauthHtml(list);
    slot.querySelectorAll("[data-oauth]").forEach((b) => { b.onclick = () => startOAuth(b.dataset.oauth, b); });
  });
}
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function startOAuth(provider, btn) {
  if (DEMO || OAUTH_PREVIEW) { toast("Im Demo-Modus nicht verfügbar"); return; }
  if (state.mode === "register" && $("terms") && !$("terms").checked) {
    const err = $("err"); if (err) err.textContent = "Bitte akzeptiere zuerst die Nutzungsbedingungen."; return;
  }
  btn.disabled = true;
  if (provider === "google" && googleDirect) return startGoogle();
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  nextURL(); // merkt sich das Ziel in sessionStorage, damit es nach der Rückkehr noch da ist
  sessionStorage.setItem(OAUTH_KEY, JSON.stringify({ verifier, provider, mode: state.mode, t: Date.now() }));
  const q = new URLSearchParams({ provider, redirect_to: location.origin + location.pathname, code_challenge: challenge, code_challenge_method: "s256" });
  if (provider === "azure") q.set("scopes", "email");
  location.assign(`${SUPABASE_URL}/auth/v1/authorize?${q.toString()}`);
}
// Rückkehr vom Anbieter: ?code=... (Erfolg) oder ?error=... (abgebrochen/abgelehnt)
async function finishOAuth() {
  const code = params.get("code"), error = params.get("error");
  if (!code && !error) return null;
  let saved = null; try { saved = JSON.parse(sessionStorage.getItem(OAUTH_KEY) || "null"); } catch {}
  sessionStorage.removeItem(OAUTH_KEY);
  // Code und Fehler sofort aus der Adresse entfernen
  const clean = new URLSearchParams(location.search);
  ["code", "error", "error_code", "error_description", "state"].forEach((k) => clean.delete(k));
  history.replaceState(null, "", location.pathname + (clean.toString() ? `?${clean}` : "") + location.hash);
  if (saved) state.mode = saved.mode === "register" ? "register" : "login";
  if (error) return { error: /access_denied|cancel/i.test(error) ? "Die Anmeldung wurde abgebrochen." : "Die Anmeldung über den Anbieter hat nicht geklappt. Bitte versuche es noch einmal oder nutze deine E-Mail." };
  if (!saved?.verifier || Date.now() - saved.t > 15 * 60 * 1000) return { error: "Die Anmeldung ist abgelaufen. Bitte versuche es noch einmal." };
  try {
    await completeProviderLogin(await auth("token?grant_type=pkce", { auth_code: code, code_verifier: saved.verifier }));
    return { ok: true };
  } catch (e) {
    return { error: "Die Anmeldung über den Anbieter hat nicht geklappt. Bitte versuche es noch einmal oder nutze deine E-Mail." };
  }
}
// Gemeinsamer Abschluss für alle Anmeldedienste: Sitzung speichern, Namen übernehmen, App merken, Hinweis-Mail.
async function completeProviderLogin(s) {
  s.expires_at = Math.floor(Date.now() / 1000) + Number(s.expires_in || 3600);
  saveSession(s);
  // Name vom Anbieter übernehmen, solange noch der Standardname (Teil vor dem @) eingetragen ist
  const meta = s.user?.user_metadata || {};
  const name = String(meta.full_name || meta.name || "").trim().slice(0, 80);
  if (name) {
    const prof = await rpc("my_haviko_id").catch(() => null);
    const mailPart = String(prof?.email || s.user?.email || "").split("@")[0];
    if (prof && (!prof.display_name || prof.display_name === mailPart)) await rpc("update_my_haviko_profile", { p_display_name: name, p_avatar_url: prof.avatar_url || null }).catch(() => {});
  }
  await rpc("touch_haviko_app", { p_app: ctx.app }).catch(() => {});
  fetch(`${SUPABASE_URL}/functions/v1/haviko-id-notify`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ event: "new_sign_in", app: ctx.app, client: "web" })
  }).catch(() => {});
}

/* ---------- Google direkt (OpenID Connect), ohne Umweg über die Supabase-Adresse ----------
   Google zeigt dann "login.haviko.de" statt der Supabase-Adresse. Unser eigener Knopf bleibt, kein Skript von Google.
   Google schickt ein ID-Token im Adress-Fragment (#) zurück: das geht nie an einen Server und wird sofort entfernt.
   Supabase prüft das Token samt Einmalwert (nonce); state schützt vor untergeschobenen Antworten. */
const GOOGLE_CLIENT_ID = "238145096091-n12u5oeos8brd8iimpusdktf3gvj48nn.apps.googleusercontent.com";
const GOOGLE_REDIRECT = "https://login.haviko.de/id/";
// GOOGLE_REDIRECT ist seit 07.12.2026 im Google-Client "HAVIKO Anmeldung" als Weiterleitungs-URI eingetragen.
const GOOGLE_DIRECT_READY = true;
const googleDirect = GOOGLE_DIRECT_READY && !LOCAL && !DEMO && !OAUTH_PREVIEW && location.origin + "/id/" === GOOGLE_REDIRECT;
const sha256hex = async (v) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v))), (b) => b.toString(16).padStart(2, "0")).join("");
async function startGoogle() {
  const nonce = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const st = b64url(crypto.getRandomValues(new Uint8Array(24)));
  nextURL(); // merkt sich das Ziel in sessionStorage, damit es nach der Rückkehr noch da ist
  sessionStorage.setItem(OAUTH_KEY, JSON.stringify({ provider: "google", nonce, state: st, mode: state.mode, t: Date.now() }));
  // Google bekommt nur den SHA-256-Hash des Einmalwerts, Supabase später den Rohwert (so prüft Supabase ihn).
  const q = new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: GOOGLE_REDIRECT, response_type: "id_token", scope: "openid email profile", nonce: await sha256hex(nonce), state: st, prompt: "select_account" });
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${q.toString()}`);
}
// Zurück-Taste aus Google oder einem anderen Dienst: Seite kommt aus dem Cache, Knöpfe wieder freigeben
addEventListener("pageshow", (e) => { if (e.persisted) document.querySelectorAll("[data-oauth]").forEach((b) => { b.disabled = false; }); });
// Rückkehr von Google: #id_token=...&state=... oder #error=...&state=...
async function finishGoogle() {
  const h = new URLSearchParams(location.hash.slice(1));
  const token = h.get("id_token"), error = h.get("error"), st = h.get("state");
  if (!st || (!token && !error)) return null;
  history.replaceState(null, "", location.pathname + location.search); // Token sofort aus der Adresse entfernen
  let saved = null; try { saved = JSON.parse(sessionStorage.getItem(OAUTH_KEY) || "null"); } catch {}
  sessionStorage.removeItem(OAUTH_KEY);
  if (saved?.provider !== "google" || saved.state !== st) return { error: "Die Anmeldung mit Google hat nicht geklappt. Bitte versuche es noch einmal oder nutze deine E-Mail." };
  state.mode = saved.mode === "register" ? "register" : "login";
  if (error) return { error: /access_denied|cancel/i.test(error) ? "Die Anmeldung wurde abgebrochen." : "Die Anmeldung mit Google hat nicht geklappt. Bitte versuche es noch einmal oder nutze deine E-Mail." };
  if (Date.now() - saved.t > 15 * 60 * 1000) return { error: "Die Anmeldung ist abgelaufen. Bitte versuche es noch einmal." };
  try {
    await completeProviderLogin(await auth("token?grant_type=id_token", { provider: "google", id_token: token, nonce: saved.nonce }));
    return { ok: true };
  } catch (e) {
    return { error: "Die Anmeldung mit Google hat nicht geklappt. Bitte versuche es noch einmal oder nutze deine E-Mail." };
  }
}

/* ---------- Anmelden / Konto erstellen ---------- */
function shell(panel) {
  document.title = state.mode === "register" ? "Konto erstellen · HAVIKO" : "Anmelden · HAVIKO";
  app().innerHTML = `<main class="auth">
    <section class="brand">
      <a class="logo" href="https://haviko.de/" aria-label="haviko"><img class="wm" src="./haviko-wordmark-white.svg?v=1" alt="haviko" width="111" height="28"><span><span class="capsule">${esc(ctx.product === "HAVIKO" ? "ID" : ctx.product.replace(/^Haviko |^HAVIKO /, ""))}</span></span></a>
      <div><p class="eyebrow">${esc(ctx.eyebrow)}</p><h1>${esc(ctx.title)}</h1><p class="lead">${esc(ctx.text)}</p></div>
      <ul class="points"><li>${icon("shield", 16)}Anmelden ohne Passwort</li><li>${icon("user", 16)}Eine HAVIKO ID für alle Apps</li></ul>
    </section>
    <section class="panel"><div class="card">${panel}</div></section>
  </main>`;
}
function renderLogin() {
  if (STUDIO_HOST && !DEMO) { goToLoginHost(); return; }
  state.mode = "login";
  shell(`
    <p class="eyebrow dark">${esc(ctx.product)}</p>
    <h2>Mit HAVIKO ID anmelden</h2>
    <div id="oauth" class="oauth-slot"></div>
    <form id="f" novalidate>
      <label class="field">E-Mail-Adresse<input id="email" type="email" autocomplete="email" inputmode="email" required value="${esc(state.email)}"></label>
      <button class="primary" id="go" type="submit">Weiter</button>
      <p class="err" id="err" role="alert"></p>
    </form>
    ${ctx.kennung && !handoff ? `<div class="divider"><span>oder</span></div><a class="secondary block" href="${LOGIN_URL}?kennung=1">${icon("key", 18)}Als Mitarbeiter mit Restaurantkennung anmelden</a>` : ""}
    <div class="switch">Noch keine HAVIKO ID? <button class="link" id="toRegister" type="button">Konto erstellen</button></div>`);
  $("f").onsubmit = (e) => { e.preventDefault(); requestCode(false); };
  $("toRegister").onclick = renderRegister;
  mountOAuth();
  if (state.oauthError) { $("err").textContent = state.oauthError; state.oauthError = ""; }
  $("email").focus();
}
function renderRegister() {
  if (STUDIO_HOST && !DEMO) { goToLoginHost("&mode=register"); return; }
  state.mode = "register";
  shell(`
    <button class="back" id="back" type="button">${icon("back", 18)}Zurück</button>
    <p class="eyebrow dark">${esc(ctx.product)}</p>
    <h2>HAVIKO ID erstellen</h2>
    <p class="muted">${ctxKey === "business" ? "Zuerst dein persönliches Konto, danach legst du dein Restaurant an. Mit einer Anmeldung nutzt du dann Haviko Business, Websites und alle weiteren Apps." : "Ein persönliches Konto für Websites, Domains, das Gastportal und alle weiteren Haviko-Dienste. Kostenlos."}</p>
    <label class="check"><input id="terms" type="checkbox" required><span>Ich akzeptiere die <a href="https://haviko.de/nutzungsbedingungen/" target="_blank" rel="noopener">Nutzungsbedingungen</a> und habe die <a href="https://haviko.de/datenschutz/" target="_blank" rel="noopener">Datenschutzerklärung</a> gelesen.</span></label>
    <div id="oauth" class="oauth-slot"></div>
    <form id="f" novalidate>
      <label class="field">Dein Name<input id="name" autocomplete="name" maxlength="80" required value="${esc(state.name)}"></label>
      <label class="field">E-Mail-Adresse<input id="email" type="email" autocomplete="email" inputmode="email" required value="${esc(state.email)}"></label>
      <button class="primary" id="go" type="submit">Konto erstellen</button>
      <p class="err" id="err" role="alert"></p>
    </form>
    <div class="switch">Schon eine HAVIKO ID? <button class="link" id="toLogin" type="button">Anmelden</button></div>`);
  $("back").onclick = renderLogin;
  $("toLogin").onclick = renderLogin;
  $("f").onsubmit = (e) => { e.preventDefault(); requestCode(true); };
  mountOAuth();
  if (state.oauthError) { $("err").textContent = state.oauthError; state.oauthError = ""; }
  $("name").focus();
}
async function requestCode(register) {
  const email = $("email").value.trim().toLowerCase();
  const err = $("err"); err.textContent = "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = "Bitte gib eine gültige E-Mail-Adresse ein."; return; }
  if (register) {
    state.name = $("name").value.trim();
    if (!state.name) { err.textContent = "Bitte gib deinen Namen ein."; return; }
    if (!$("terms").checked) { err.textContent = "Bitte akzeptiere die Nutzungsbedingungen."; return; }
  }
  state.email = email;
  const btn = $("go"); btn.disabled = true; btn.textContent = "Sende Code ...";
  try {
    if (!DEMO) await auth("otp", { email, create_user: register, data: register ? { display_name: state.name, source: ctxKey } : undefined });
    renderCode();
  } catch (e) { err.textContent = friendly(e); btn.disabled = false; btn.textContent = register ? "Konto erstellen" : "Weiter"; }
}
function renderCode() {
  shell(`
    <button class="back" id="back" type="button">${icon("back", 18)}Andere E-Mail</button>
    <p class="eyebrow dark">${esc(ctx.product)}</p>
    <h2>Code eingeben</h2>
    <p class="muted">Wir haben einen Code an <b>${esc(state.email)}</b> geschickt. Er ist eine Stunde gültig.</p>
    <form id="f" novalidate>
      <label class="field">Code<input id="code" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required placeholder="000000"></label>
      <button class="primary" id="go" type="submit">${state.mode === "register" ? "Konto bestätigen" : "Anmelden"}</button>
      <p class="err" id="err" role="alert"></p>
    </form>
    <div class="switch"><button class="link" id="resend" type="button">Neuen Code senden</button></div>`);
  $("back").onclick = () => (state.mode === "register" ? renderRegister() : renderLogin());
  $("resend").onclick = async () => {
    try { if (!DEMO) await auth("otp", { email: state.email, create_user: state.mode === "register" }); toast("Neuer Code gesendet"); } catch (e) { $("err").textContent = friendly(e); }
  };
  $("f").onsubmit = async (e) => {
    e.preventDefault();
    const code = $("code").value.replace(/\s/g, "");
    const err = $("err"); err.textContent = "";
    if (!/^\d{6,10}$/.test(code)) { err.textContent = "Bitte gib den Code aus der E-Mail ein."; return; }
    const btn = $("go"); btn.disabled = true; btn.textContent = "Prüfe ...";
    try {
      if (!DEMO) {
        const s = await auth("verify", { type: "email", email: state.email, token: code });
        s.expires_at = Math.floor(Date.now() / 1000) + Number(s.expires_in || 3600);
        saveSession(s);
        if (state.mode === "register" && state.name) await rpc("update_my_haviko_profile", { p_display_name: state.name, p_avatar_url: null }).catch(() => {});
        await rpc("touch_haviko_app", { p_app: ctx.app }).catch(() => {});
        fetch(`${SUPABASE_URL}/functions/v1/haviko-id-notify`, {
          method: "POST",
          headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ event: "new_sign_in", app: ctx.app, client: "web" })
        }).catch(() => {});
      }
      afterLogin(true);
    } catch (e2) { err.textContent = friendly(e2); btn.disabled = false; btn.textContent = "Anmelden"; }
  };
  $("code").focus();
}
function afterLogin(fresh = false) {
  // Im Anmeldefenster einer App: frisch angemeldet direkt zurück, sonst erst bestätigen (welches Konto, welche App)
  if (handoff && !DEMO) return fresh ? completeHandoff() : renderHandoffConfirm();
  const next = nextURL();
  sessionStorage.removeItem("haviko-id-next");
  sessionStorage.removeItem("haviko-id-from");
  if (next && !DEMO) { location.replace(next); return; }
  if (LOGIN_HOST && !DEMO) { location.replace(STUDIO_URL); return; }
  renderOverview();
}

/* ---------- Zurück in die App (Anmeldefenster) ---------- */
const handoffApp = () => HANDOFF_APPS[handoff?.app] || "die App";
async function renderHandoffConfirm() {
  const prof = await rpc("my_haviko_id").catch(() => null);
  shell(`
    <p class="eyebrow dark">${esc(ctx.product)}</p>
    <h2>Weiter zu ${esc(handoffApp())}</h2>
    <p class="muted">Du bist mit deiner HAVIKO ID angemeldet${prof?.email ? ` als <b>${esc(prof.display_name || prof.email)}</b>${prof.display_name ? ` (${esc(prof.email)})` : ""}` : ""}.</p>
    <button class="primary" id="go" type="button">Weiter</button>
    <p class="err" id="err" role="alert"></p>
    <div class="switch">Nicht du? <button class="link" id="other" type="button">Anderes Konto verwenden</button></div>`);
  $("go").onclick = () => completeHandoff();
  $("other").onclick = () => { clearSession(); renderLogin(); };
}
async function completeHandoff() {
  shell(`
    <p class="eyebrow dark">${esc(ctx.product)}</p>
    <h2>Angemeldet</h2>
    <p class="muted" id="hmsg">Du wirst zurück zu ${esc(handoffApp())} geleitet.</p>
    <div class="handoff-wait" id="hwait"><span class="spin" aria-hidden="true"></span></div>
    <p class="err" id="err" role="alert"></p>
    <div id="hmore"></div>`);
  try {
    const code = await rpc("create_haviko_app_handoff", { p_app: handoff.app, p_challenge: handoff.challenge });
    if (typeof code !== "string" || !/^[0-9a-f]{64}$/.test(code)) throw new Error("handoff");
    const url = `haviko://haviko-id?code=${code}&state=${encodeURIComponent(handoff.state)}`;
    sessionStorage.removeItem(HANDOFF_KEY);
    sessionStorage.removeItem("haviko-id-next");
    sessionStorage.removeItem("haviko-id-from");
    location.replace(url);
    // Falls die Seite nicht im Anmeldefenster der App läuft: Knopf zum Öffnen der App
    setTimeout(() => {
      const more = $("hmore"); if (!more) return;
      $("hwait")?.remove();
      more.innerHTML = `<a class="primary block" href="${esc(url)}">Zurück zu ${esc(handoffApp())}</a>`;
    }, 2500);
  } catch (e) {
    $("hwait")?.remove();
    $("hmsg").textContent = "";
    $("err").textContent = /rate_limited/.test(String(e?.message)) ? "Zu viele Versuche. Bitte warte ein paar Minuten." : "Die Anmeldung konnte nicht an die App übergeben werden. Bitte versuche es noch einmal.";
    $("hmore").innerHTML = `<button class="primary" id="retry" type="button">Noch einmal versuchen</button>`;
    $("retry").onclick = () => completeHandoff();
  }
}

/* ---------- HAVIKO Studio: Leiste oben, Startseite mit Apps, Konto als eigener Bereich ---------- */
const initials = (name, email) => (String(name || email || "?").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2) || "?").toUpperCase();
const dateText = (iso) => iso ? new Date(iso).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" }) : "";
function relative(iso) {
  if (!iso) return "";
  const d = (Date.now() - new Date(iso).getTime()) / 86400000;
  if (d < 1) return "heute";
  if (d < 2) return "gestern";
  if (d < 30) return `vor ${Math.floor(d)} Tagen`;
  return dateText(iso);
}
const PLAN_LABEL = { standard: "Gastro Standard", plus: "Gastro Plus", pro: "Gastro Pro", website_free: "Website Free · kostenlos", website_plus: "Website Plus" };
const KIND_TEXT = { personal: "Persönlich", business: "Geschäftlich", gastro: "Gastronomie" };
const ROLE = { owner: "Inhaber", restaurant_manager: "Leitung", management: "Management", service: "Service", kitchen: "Küche", bar: "Bar", delivery: "Lieferung" };
const APP_INFO = {
  business: "Restaurant, Bestellungen, Team und Statistiken",
  builder: "Websites gestalten und veröffentlichen",
  gastportal: "Bestellen, reservieren, Punkte sammeln",
  domains: "Eigene Adresse für deine Website",
  team: "Dienstplan, Zeiten und Aufgaben",
  kurier: "Lieferungen und Touren",
  direkt: "Bestellungen am Tresen",
  kiosk: "Selbstbedienung am Tablet im Restaurant",
  websites: "Websites ohne Programmieren",
  account: "Dein Konto für alle Haviko-Apps"
};
// Farbton je App und Kategorie (Verlauf in account.css, Klassen t-*)
const APP_TONE = { business: "forest", builder: "web", websites: "web", domains: "office", gastportal: "learn", team: "tools", kurier: "creative", direkt: "ai", kiosk: "tools", store: "forest" };
const CAT_ICON = { web: "web", office: "office", learn: "education", creative: "creative", tools: "essentials", ai: "ai" };
const MAIN_NAV = [["start", "Entdecken", "compass"], ["store", "Apps", "studio"], ["pakete", "Pakete", "box"], ["bibliothek", "Meine Dateien", "folder"], ["apps", "Meine Apps", "apps"]];
const ACCOUNT_NAV = [["daten", "Persönliche Daten", "user"], ["sicherheit", "Anmeldung und Sicherheit", "shield"], ["business", "Restaurants", "fork"], ["websites", "Websites und Domains", "globe"], ["abos", "Tarife und Rechnungen", "card"], ["datenschutz", "Datenschutz und Daten", "lock"]];
const ACCOUNT_VIEWS = new Set(ACCOUNT_NAV.map(([k]) => k));
const TITLES = { start: "Entdecken", store: "Alle Apps", pakete: "Pakete", bibliothek: "Meine Dateien", apps: "Meine Apps", ...Object.fromEntries(ACCOUNT_NAV.map(([k, t]) => [k, t])) };
const LAUNCH = [["business", "Business"], ["builder", "Builder"], ["gastportal", "Gastportal"], ["domains", "Domains"], ["team", "Team"], ["kurier", "Kurier"], ["direkt", "Direkt"], ["websites", "Websites"]];
const currentView = () => (TITLES[location.hash.slice(1)] ? location.hash.slice(1) : ID_HOST ? "daten" : "start");
// Konto-Ansichten leben auf id.haviko.de/konto, alle anderen auf studio.haviko.de
const onRightHost = (k) => ACCOUNT_VIEWS.has(k) === ID_HOST;
function viewHref(k) {
  if (onRightHost(k)) return `#${k}`;
  if (LOCAL) {
    const q = new URLSearchParams(location.search);
    if (ACCOUNT_VIEWS.has(k)) q.set("idhost", ""); else q.delete("idhost");
    const qs = q.toString().replace(/=(?=&|$)/g, "");
    return `${location.pathname}${qs ? `?${qs}` : ""}#${k}`;
  }
  return ACCOUNT_VIEWS.has(k) ? `${ID_URL}#${k}` : `${STUDIO_URL}#${k}`;
}
function fixLinks(root) {
  root.querySelectorAll('a[href^="#"]').forEach((a) => {
    const k = a.getAttribute("href").slice(1);
    if (TITLES[k] && !onRightHost(k)) a.setAttribute("href", viewHref(k));
  });
}
const avatarHtml = (p) => (p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="">` : esc(initials(p.display_name, p.email)));
const usedApps = () => (state.profile?.apps || []).filter((a) => APPS[a.app] && a.app !== "account").sort((a, b) => String(b.last_used_at).localeCompare(String(a.last_used_at)));
const lastUse = (key) => (state.profile?.apps || []).find((a) => a.app === key)?.last_used_at;
const skeleton = (n = 2) => `<div class="rows">${Array.from({ length: n }, () => `<div class="row skel"><span class="ri"></span><span class="rt"><b></b><em></em></span></div>`).join("")}</div>`;
const catLabel = (key) => CATEGORIES.find(([k]) => k === key)?.[1] || "";
const productLink = (p) => (p.status !== "soon" && p.url ? p.url : `https://${p.host}/`);
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
const shortName = (t) => t.replace(/^Haviko |^HAVIKO /, "");
function shuffle(list) {
  const r = [...list];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
function deviceText() {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Mac OS X/.test(ua) ? "Mac" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : "Computer";
  return `${browser} auf ${os}`;
}
function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Hallo" : h < 11 ? "Guten Morgen" : h < 18 ? "Guten Tag" : "Guten Abend";
}

// Zufällige Vorstellung: bei jedem Öffnen andere Apps (eine nutzbare ist immer dabei)
const picks = { spot: null, disco: null };
function pickSpot() {
  const ready = PRODUCTS.filter((p) => p.status !== "soon");
  const first = ready[Math.floor(Math.random() * ready.length)];
  return shuffle([first, ...shuffle(PRODUCTS.filter((p) => p !== first)).slice(0, 4)]);
}
function pickDisco() {
  const skip = new Set((picks.spot || []).map((p) => p.key));
  return shuffle(PRODUCTS.filter((p) => !skip.has(p.key))).slice(0, 6);
}
const storeState = { filter: "alle", q: "", focus: false };
let spotTimer = null;

async function renderOverview() {
  if (!onRightHost(currentView())) { location.replace(viewHref(currentView())); return; }
  try {
    state.profile = await rpc("my_haviko_id");
    if (!state.profile) { clearSession(); return renderLogin(); }
    rpc("touch_haviko_app", { p_app: "account" }).catch(() => {});
  } catch (e) {
    if (/not_authenticated|JWT/i.test(String(e.message))) { clearSession(); return renderLogin(); }
    app().innerHTML = `<div class="center"><div class="card"><h2>Nicht erreichbar</h2><p class="muted">${esc(friendly(e))}</p><button class="primary" id="retry">Erneut versuchen</button></div></div>`;
    $("retry").onclick = renderOverview; return;
  }
  renderShell();
  renderView();
  loadExtras();
}

function renderShell() {
  const p = state.profile;
  app().innerHTML = `<div class="studio">
    <header class="bar"><div class="bar-in">
      <a class="slogo" href="#start" aria-label="HAVIKO Studio, Startseite"><img class="wm" src="./haviko-wordmark-forest.svg?v=1" alt="haviko" width="95" height="24"><span class="capsule soft">${ID_HOST ? "ID" : "Studio"}</span></a>
      <nav class="tabs" aria-label="Studio">${MAIN_NAV.map(([k, t]) => `<a href="#${k}" data-v="${k}">${esc(t)}</a>`).join("")}</nav>
      <div class="bar-r">
        <a class="ibtn" href="#store" id="searchBtn" aria-label="Apps suchen" title="Apps suchen">${icon("search", 20)}</a>
        <button class="ibtn" id="gridBtn" type="button" aria-haspopup="menu" aria-label="Apps schnell öffnen" title="Apps schnell öffnen">${icon("grid", 19)}</button>
        <button class="me" id="avBtn" type="button" aria-haspopup="menu" aria-label="Profil und Konto" title="${esc(p.display_name || "HAVIKO ID")}"><span class="av">${avatarHtml(p)}</span></button>
      </div>
    </div></header>
    <main class="page" id="view" tabindex="-1"></main>
    <footer class="sfoot"><div class="sfoot-in">
      <span class="sfoot-brand"><img class="wm" src="./haviko-wordmark-forest.svg?v=1" alt="haviko" width="63" height="16">Eine HAVIKO ID für alle Apps</span>
      <nav aria-label="Rechtliches"><a href="https://haviko.de/support/">Hilfe</a><a href="https://haviko.de/datenschutz/">Datenschutz</a><a href="https://haviko.de/nutzungsbedingungen/">Nutzungsbedingungen</a><a href="https://haviko.de/impressum/">Impressum</a></nav>
    </div></footer>
    <nav class="tabbar" aria-label="Studio">${[...MAIN_NAV.filter(([k]) => k !== "pakete"), ["daten", "Konto", "user"]].map(([k, t, ic]) => `<a href="#${k}" data-v="${k}">${icon(ic, 22)}<span>${esc(t)}</span></a>`).join("")}</nav>
  </div>`;
  fixLinks(app());
  $("gridBtn").onclick = (e) => { e.stopPropagation(); toggleLauncher(); };
  $("avBtn").onclick = (e) => { e.stopPropagation(); toggleMenu(); };
  $("searchBtn").onclick = (e) => {
    storeState.focus = true;
    if (currentView() === "store") { e.preventDefault(); const q = $("storeQ"); q?.focus(); storeState.focus = false; }
  };
}
function copyId() { navigator.clipboard?.writeText(state.profile.haviko_id).then(() => toast("HAVIKO ID kopiert")); }
function closePops() { document.querySelectorAll(".pop").forEach((m) => m.remove()); }
function openPop(id, html, bind) {
  const open = document.querySelector(`.pop[data-pop="${id}"]`);
  closePops();
  if (open) return;
  const m = document.createElement("div");
  m.className = `pop pop-${id}`; m.dataset.pop = id; m.setAttribute("role", "menu"); m.innerHTML = html;
  fixLinks(m);
  document.body.appendChild(m);
  bind?.(m);
  m.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => m.remove()));
  const close = (ev) => {
    if (ev.type === "keydown" ? ev.key !== "Escape" : m.contains(ev.target)) return;
    m.remove(); document.removeEventListener("click", close); document.removeEventListener("keydown", close);
  };
  setTimeout(() => { document.addEventListener("click", close); document.addEventListener("keydown", close); }, 0);
}
function toggleMenu() {
  const p = state.profile;
  openPop("me", `<div class="me-head"><span class="av">${avatarHtml(p)}</span><b>${esc(p.display_name || "Deine HAVIKO ID")}</b><em>${esc(p.email)}</em>
      <button class="idpill" type="button" data-pop-copy title="HAVIKO ID kopieren">${esc(p.haviko_id)}${icon("copy", 14)}</button>
      <a class="primary" role="menuitem" href="#daten">HAVIKO ID verwalten</a></div>
    <div class="pop-list">
      <a role="menuitem" href="#apps">${icon("apps", 18)}Meine Apps</a>
      <a role="menuitem" href="#business">${icon("fork", 18)}Restaurants</a>
      <a role="menuitem" href="#websites">${icon("globe", 18)}Websites und Domains</a>
      <a role="menuitem" href="#abos">${icon("card", 18)}Tarife und Rechnungen</a>
      <a role="menuitem" href="#sicherheit">${icon("shield", 18)}Anmeldung und Sicherheit</a>
    </div>
    <div class="pop-list">
      <a role="menuitem" href="https://haviko.de/support/">${icon("help", 18)}Hilfe und Support</a>
      <button role="menuitem" type="button" data-pop-out class="danger">${icon("logout", 18)}Abmelden</button>
    </div>`, (m) => {
    m.querySelector("[data-pop-out]").onclick = () => signOut(false);
    m.querySelector("[data-pop-copy]").onclick = copyId;
  });
}
function toggleLauncher() {
  openPop("grid", `<p class="pop-title">Apps öffnen</p>
    <div class="lgrid">${LAUNCH.map(([k, t]) => `<a role="menuitem" href="${APPS[k][2]}"><span class="lic t-${APP_TONE[k]}${imgCls(k)}">${appGlyph(k, APPS[k][1], 22)}</span><span>${esc(t)}</span></a>`).join("")}
      <a role="menuitem" href="#store"><span class="lic more">${icon("studio", 22)}</span><span>Alle Apps</span></a></div>`);
}
async function signOut(everywhere) {
  try {
    if (!DEMO && state.session) await fetch(`${SUPABASE_URL}/auth/v1/logout${everywhere ? "?scope=global" : ""}`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${state.session.access_token}` } });
  } catch {}
  closePops(); clearInterval(spotTimer);
  clearSession(); history.replaceState(null, "", location.pathname + location.search);
  if (STUDIO_HOST && !DEMO) { location.replace(`${ID_LOGIN_URL}?logout=1&from=studio&next=${encodeURIComponent(STUDIO_URL)}`); return; }
  toast(everywhere ? "Auf allen Geräten abgemeldet" : "Abgemeldet"); renderLogin();
}
async function loadExtras() {
  const [ov, rest] = await Promise.all([rpc("my_account_overview").catch(() => null), rpc("my_linked_restaurants").catch(() => null)]);
  state.ov = ov || { workspaces: [], invoices: [] };
  state.rest = rest || { linked: [], suggestions: [] };
  const v = currentView();
  if (v === "start") renderHints();
  else if (v === "apps" || ACCOUNT_VIEWS.has(v)) renderView();
}
function bindCommon(root) {
  fixLinks(root);
  root.querySelectorAll("[data-copy-id]").forEach((b) => b.onclick = copyId);
  root.querySelectorAll("[data-edit]").forEach((b) => b.onclick = editName);
  root.querySelectorAll("[data-signout]").forEach((b) => b.onclick = () => signOut(false));
}
function renderView() {
  const v = currentView(), view = $("view");
  if (!view) return;
  if (!onRightHost(v)) { location.replace(viewHref(v)); return; }
  clearInterval(spotTimer); spotTimer = null;
  closePops();
  document.title = v === "start" ? "HAVIKO Studio" : `${TITLES[v]} · ${ID_HOST ? "HAVIKO ID" : "HAVIKO Studio"}`;
  const account = ACCOUNT_VIEWS.has(v);
  document.querySelectorAll(".tabs a, .tabbar a").forEach((a) => {
    const on = a.dataset.v === v || (account && a.dataset.v === "daten");
    a.classList.toggle("on", on);
    on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  });
  $("avBtn")?.classList.toggle("on", account);
  const body = VIEWS[v]();
  view.innerHTML = v === "start" ? body : account ? accountLayout(v, body) : `<header class="phead"><h1>${esc(TITLES[v])}</h1></header>${body}`;
  BIND[v]?.();
  bindCommon(view);
}
window.addEventListener("hashchange", () => {
  if (!state.profile || !$("view")) return;
  renderView();
  window.scrollTo({ top: 0 });
  if (!$("view").contains(document.activeElement)) $("view").focus({ preventScroll: true });
});

/* ---------- Bausteine ---------- */
const statusBadge = (st) => `<span class="sbadge ${st}">${icon(st === "soon" ? "clock" : "check", 13)}${esc(STATUS_TEXT[st])}</span>`;
const storeTile = (p) => `<a class="stile" href="https://${p.host}/"><span class="app-ic t-${p.category} pi-${p.key}">${icon(p.icon, 24)}</span><span class="stile-t"><b>${esc(p.name)}</b><em>${esc(p.tagline)}</em>${statusBadge(p.status)}</span></a>`;
const discoCard = (p) => `<a class="disco-card" href="https://${p.host}/"><span class="disco-top t-${p.category} pi-${p.key}${THUMBS.includes(p.key) ? " has-thumb" : ""}">${THUMBS.includes(p.key) ? `<img class="disco-img" src="./img/thumbs/${p.key}.webp" alt="" loading="lazy" decoding="async">` : ""}<span class="disco-ic">${icon(p.icon, 26)}</span>${statusBadge(p.status)}</span>
  <span class="disco-t"><b>HAVIKO ${esc(p.name)}</b><em>${esc(p.tagline)}</em><small>${esc(catLabel(p.category))}</small></span></a>`;
const packCard = (pk) => {
  const apps = pk.apps.map(productByKey).filter(Boolean);
  return `<a class="pk" href="https://${pk.host}/"><span class="pk-ic">${icon(pk.icon, 26)}</span><b>${esc(shortName(pk.name))}</b><em>${esc(pk.tagline)}</em>
    <span class="pk-apps">${apps.slice(0, 5).map((a) => `<i class="t-${a.category} pi-${a.key}" title="HAVIKO ${esc(a.name)}">${icon(a.icon, 14)}</i>`).join("")}${apps.length > 5 ? `<i class="more">+${apps.length - 5}</i>` : ""}</span></a>`;
};
function dockKeys() {
  const used = usedApps().map((a) => a.app);
  return [...new Set([...used, "business", "builder", "gastportal", "domains", "team"])].filter((k) => k !== "websites" && APPS[k]?.[2]).slice(0, 7);
}
const dockTile = (k) => {
  const [title, ic, url] = APPS[k], used = lastUse(k);
  return `<a class="dock-app" href="${url}"><span class="dock-ic t-${APP_TONE[k] || "forest"} pi-${k}${imgCls(k)}">${appGlyph(k, ic, 26)}</span><b>${esc(k === "builder" ? "Builder" : shortName(title))}</b><em>${used ? `Zuletzt ${esc(relative(used))}` : "&nbsp;"}</em></a>`;
};
function spotlight(list) {
  return `<section class="spot" aria-roledescription="Karussell" aria-label="Vorgestellte Apps">
    <div class="spot-stage">${list.map((p, i) => {
      const open = p.status !== "soon" && p.url;
      return `<article class="slide t-${p.category} pi-${p.key}${i ? "" : " on"}" aria-roledescription="Folie" aria-label="${i + 1} von ${list.length}: HAVIKO ${esc(p.name)}"${i ? " inert" : ""}>
        <div class="slide-t">
          <span class="slide-mic" aria-hidden="true">${icon(p.icon, 26)}</span>
          <p class="kicker">${icon("sparkle", 14)}Vorgestellt · ${esc(catLabel(p.category))}</p>
          <h2>HAVIKO ${esc(p.name)}</h2>
          <p class="slide-tag">${esc(p.tagline)}</p>
          <p class="slide-txt">${esc(p.text)}</p>
          <div class="slide-cta"><a class="wbtn" href="${esc(productLink(p))}">${esc(open ? (p.cta || "Öffnen") : "Mehr erfahren")}${icon("arrow", 16)}</a><span class="gpill">${icon(p.status === "soon" ? "clock" : "check", 13)}${esc(STATUS_TEXT[p.status])}</span></div>
        </div>
        ${THUMBS.includes(p.key)
          ? `<div class="slide-art has-thumb" aria-hidden="true"><img class="art-img" src="./img/thumbs/${p.key}.webp" alt="" loading="${i ? "lazy" : "eager"}" decoding="async"></div>`
          : `<div class="slide-art" aria-hidden="true"><span class="art-ring"></span><span class="art-ic">${icon(p.icon, 58)}</span>${p.features.slice(0, 3).map(([t], k) => `<span class="art-chip a${k}">${icon("check", 13)}${esc(t)}</span>`).join("")}</div>`}
      </article>`;
    }).join("")}</div>
    <div class="spot-ctl"><button class="sbtn" type="button" data-step="-1" aria-label="Vorherige App">${icon("chevL", 18)}</button>
      <div class="dots">${list.map((p, i) => `<button type="button" class="dot${i ? "" : " on"}" data-go="${i}" aria-label="HAVIKO ${esc(p.name)} zeigen"></button>`).join("")}</div>
      <button class="sbtn" type="button" data-step="1" aria-label="Nächste App">${icon("chevR", 18)}</button></div>
  </section>`;
}
function hintsHtml() {
  const p = state.profile, ready = !!(state.ov && state.rest);
  const sugg = state.rest?.suggestions || [];
  const sites = (state.ov?.workspaces || []).reduce((a, w) => a + Number(w.sites || 0), 0);
  const tips = [];
  if (sugg.length) tips.push(["fork", `${sugg[0].name} gefunden`, "Ein Restaurant mit deiner bestätigten E-Mail-Adresse. Verbinde es mit deiner HAVIKO ID.", "Verbinden", "#business"]);
  if (!p.avatar_url) tips.push(["camera", "Profilbild hinzufügen", "Dann erkennen dich alle HAVIKO Apps auf einen Blick.", "Hinzufügen", "edit"]);
  if (ready && !sites) tips.push(["layout", "Erste Website erstellen", "Aus über 20 Vorlagen, in wenigen Minuten online.", "Loslegen", APPS.builder[2]]);
  if (!tips.length) return "";
  return `<div class="hints">${tips.slice(0, 2).map(([ic, t, d, a, href]) => `<div class="hint"><span class="si">${icon(ic)}</span><div><b>${esc(t)}</b><em>${esc(d)}</em></div>${href === "edit" ? `<button class="secondary small" data-edit type="button">${esc(a)}</button>` : `<a class="secondary small" href="${href}">${esc(a)}</a>`}</div>`).join("")}</div>`;
}
function renderHints() {
  const box = $("hints");
  if (!box) return;
  box.innerHTML = hintsHtml();
  box.classList.toggle("sect", !!box.innerHTML);
  bindCommon(box);
}
function storeResults() {
  const f = storeState.filter, q = norm(storeState.q);
  const hit = (text) => !q || norm(text).includes(q);
  const match = (p) => (f === "alle" || (f === "live" ? p.status !== "soon" : f === "soon" ? p.status === "soon" : p.category === f))
    && hit([p.name, p.tagline, p.text, catLabel(p.category), ...p.features.flat()].join(" "));
  const groups = CATEGORIES.map(([key, label]) => [label, PRODUCTS.filter((p) => p.category === key && match(p))]).filter(([, list]) => list.length);
  const gastro = (f === "alle" || f === "live") ? GASTRO.filter((g) => hit(`${g.name} ${g.text} Gastronomie Restaurant`)) : [];
  const n = groups.reduce((a, [, l]) => a + l.length, 0) + gastro.length;
  if (!n) return `<div class="empty">${icon("search", 28)}<b>Nichts gefunden</b><em>Versuch es mit einem anderen Begriff oder sieh dir alle Apps an.</em><button class="secondary small" data-reset type="button">Suche zurücksetzen</button></div>`;
  return `${q ? `<p class="result-n">${n} Treffer für „${esc(storeState.q.trim())}“</p>` : ""}
    ${groups.map(([label, list]) => `<section class="group"><h3>${esc(label)}</h3><div class="sgrid">${list.map(storeTile).join("")}</div></section>`).join("")}
    ${gastro.length ? `<section class="group"><h3>Für die Gastronomie</h3><div class="sgrid">${gastro.map((g) => `<${g.url ? `a href="${g.url}"` : "div"} class="stile"><span class="app-ic t-${APP_TONE[g.key] || "forest"}${imgCls(g.key)}">${appGlyph(g.key, g.icon, 24)}</span><span class="stile-t"><b>${esc(g.name)}</b><em>${esc(g.text)}</em>${statusBadge("live")}</span></${g.url ? "a" : "div"}>`).join("")}</div>
      <p class="foot">Haviko Business ist eine eigene Plattform für Restaurants und gehört zu keinem Paket.</p></section>` : ""}`;
}
function goSearch(q) {
  storeState.q = q; storeState.filter = "alle"; storeState.focus = true;
  if (currentView() === "store") renderView(); else location.hash = "store";
}
function accountLayout(v, body) {
  const p = state.profile, ws = state.ov?.workspaces || [];
  const count = { business: (state.rest?.linked || []).length, websites: ws.reduce((a, w) => a + Number(w.sites || 0), 0) };
  const dot = (state.rest?.suggestions || []).length > 0;
  return `<div class="acc">
    <aside class="acc-side">
      <div class="acc-me"><button class="acc-av" data-edit type="button" aria-label="Name und Profilbild ändern"><span class="av">${avatarHtml(p)}</span><span class="cam">${icon("camera", 15)}</span></button>
        <b>${esc(p.display_name || "Deine HAVIKO ID")}</b><em>${esc(p.email)}</em>
        <button class="idpill" data-copy-id type="button" title="HAVIKO ID kopieren">${esc(p.haviko_id)}${icon("copy", 14)}</button></div>
      <nav class="acc-nav" aria-label="Konto">${ACCOUNT_NAV.map(([k, t, ic]) => `<a href="#${k}"${k === v ? ' class="on" aria-current="page"' : ""}>${icon(ic, 18)}<span>${esc(t)}</span>${count[k] ? `<i>${count[k]}</i>` : ""}${k === "business" && dot ? '<i class="dot"></i>' : ""}</a>`).join("")}
        <button type="button" class="acc-out" data-signout>${icon("logout", 18)}<span>Abmelden</span></button></nav>
    </aside>
    <div class="acc-main"><p class="eyebrow dark">Konto · HAVIKO ID</p><h1>${esc(TITLES[v])}</h1>${body}</div>
  </div>`;
}

/* ---------- Meine Dateien (in der HAVIKO ID gesicherte Dateien der Apps) ---------- */
const libState = { app: "alle", q: "" };
const fmtSize = (b) => (b < 1024 ? `${b} B` : b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1).replace(".", ",")} MB`);
const fileLink = (f) => `https://${f.app}.haviko.de/#${encodeURIComponent(f.local_id)}`;
const fileIc = (f, size = 20) => { const p = productByKey(f.app); return `<span class="app-ic sm t-${p?.category || "office"} pi-${esc(f.app)}">${icon(p?.icon || "docs", size)}</span>`; };
const fileMeta = (f) => `HAVIKO ${esc(productByKey(f.app)?.name || f.app)} · ${esc(relative(f.updated))}`;
const fileCard = (f) => `<a class="rfile" href="${esc(fileLink(f))}">${fileIc(f)}<span class="rfile-t"><b>${esc(f.title || "Ohne Titel")}</b><em>${fileMeta(f)}</em></span></a>`;
function recentHtml() {
  const list = (state.files || []).slice(0, 4);
  if (!list.length) return "";
  return `<div class="shead"><h2>Zuletzt gesichert</h2><a href="#bibliothek">Meine Dateien</a></div><div class="recent">${list.map(fileCard).join("")}</div>`;
}
async function loadFiles(force = false) {
  if (state.filesLoading || (state.files && !force)) return;
  state.filesLoading = true;
  const [files, usage] = await Promise.all([rpc("my_haviko_files", { p_app: null, p_limit: 500 }).catch(() => null), rpc("my_haviko_files_usage").catch(() => null)]);
  state.filesLoading = false;
  state.files = Array.isArray(files) ? files : [];
  state.usage = usage;
  const v = currentView();
  if (v === "bibliothek") renderView();
  if (v === "start" && $("recent")) { const h = recentHtml(); $("recent").innerHTML = h; $("recent").className = h ? "sect" : ""; fixLinks($("recent")); }
}
const QUICK = ["docs", "sheets", "slides", "notes"];

/* ---------- Ansichten ---------- */
const STORE_FILTERS = [["alle", "Alle"], ["live", "Verfügbar"], ["soon", "Demnächst"], ...CATEGORIES];
const VIEWS = {
  start() {
    const p = state.profile, first = String(p.display_name || "").trim().split(/\s+/)[0];
    picks.spot ||= pickSpot();
    picks.disco ||= pickDisco();
    return `<section class="welcome">
        <div><p class="hello">${esc(greeting())}${first ? `, ${esc(first)}` : ""}</p><h1>Was möchtest du heute machen?</h1></div>
        <form class="search big" role="search" id="startSearch"><span>${icon("search", 20)}</span><input id="sq" type="search" placeholder="Apps suchen, etwa Docs oder QR" autocomplete="off" aria-label="Apps suchen"></form>
      </section>
      ${spotlight(picks.spot)}
      <section class="sect"><div class="shead"><h2>Deine Apps</h2><a href="#apps">Alle anzeigen</a></div>
        <div class="dock">${dockKeys().map(dockTile).join("")}<a class="dock-app" href="#store"><span class="dock-ic more">${icon("plus", 26)}</span><b>Mehr Apps</b><em>&nbsp;</em></a></div></section>
      <div id="recent" class="${recentHtml() ? "sect" : ""}">${recentHtml()}</div>
      <div id="hints" class="${hintsHtml() ? "sect" : ""}">${hintsHtml()}</div>
      <section class="sect"><div class="shead"><h2>Entdecke etwas Neues</h2><button class="shuffle" id="shuffle" type="button">${icon("shuffle", 16)}Neu mischen</button></div>
        <div class="disco" id="disco">${picks.disco.map(discoCard).join("")}</div></section>
      <section class="sect"><div class="shead"><h2>Kategorien</h2><a href="#store">Alle Apps</a></div>
        <div class="cats">${CATEGORIES.map(([k, label]) => `<a class="cat t-${k}" href="#store" data-cat="${k}"><span class="cat-ic">${icon(CAT_ICON[k], 22)}</span><b>${esc(label)}</b><em>${((n) => `${n} ${n === 1 ? "App" : "Apps"}`)(PRODUCTS.filter((x) => x.category === k).length)}</em></a>`).join("")}</div></section>
      <section class="sect"><div class="shead"><h2>Pakete</h2><a href="#pakete">Alle Pakete</a></div>
        <div class="pks">${PACKAGES.map(packCard).join("")}</div></section>
      <section class="sect"><div class="gastro">
        <div><p class="eyebrow">Für die Gastronomie</p><h2>Haviko Business</h2><p>Restaurant, Bestellungen, Team und Statistiken. Eine eigene Plattform für Restaurants, getrennt von den Studio-Paketen.</p>
          <a class="wbtn" href="${APPS.business[2]}">Haviko Business öffnen${icon("arrow", 16)}</a></div>
        <div class="gastro-apps">${GASTRO.map((g) => g.url ? `<a class="gapp" href="${g.url}"><span class="${imgCls(g.key).trim()}">${appGlyph(g.key, g.icon, 22)}</span>${esc(shortName(g.name))}</a>` : `<div class="gapp"><span class="${imgCls(g.key).trim()}">${appGlyph(g.key, g.icon, 22)}</span>${esc(shortName(g.name))}</div>`).join("")}</div>
      </div></section>`;
  },
  store() {
    return `<p class="intro">Alle HAVIKO Apps an einem Ort. Mit deiner HAVIKO ID öffnest du jede App ohne neue Anmeldung.</p>
      <form class="search store-search" role="search" id="storeSearch"><span>${icon("search", 19)}</span><input id="storeQ" type="search" placeholder="Apps suchen" autocomplete="off" aria-label="Apps suchen" value="${esc(storeState.q)}"></form>
      <div class="filters" role="group" aria-label="Filter">${STORE_FILTERS.map(([k, t]) => `<button class="fchip${k === storeState.filter ? " on" : ""}" type="button" aria-pressed="${k === storeState.filter}" data-filter="${k}">${esc(t)}</button>`).join("")}</div>
      <div id="storeResults">${storeResults()}</div>`;
  },
  pakete() {
    return `<p class="intro">Pakete bündeln Apps für einen Zweck. Jede App gibt es nur einmal: Steckt sie in mehreren Paketen, bleibt es derselbe Zugang mit denselben Daten.</p>
      <div class="packgrid">${PACKAGES.map((pk) => {
        const apps = pk.apps.map(productByKey).filter(Boolean);
        const live = apps.filter((a) => a.status !== "soon").length;
        return `<section class="packcard">
          <div class="packcard-h"><span class="pack-ic">${icon(pk.icon, 28)}</span><div><h2>${esc(pk.name)}</h2><p>${esc(pk.tagline)}</p></div></div>
          <p class="muted">${esc(pk.text)}</p>
          <div class="packapps">${apps.map((a) => `<a class="mini" href="https://${a.host}/" title="HAVIKO ${esc(a.name)}">${icon(a.icon, 18)}<span>${esc(a.name)}</span></a>`).join("")}</div>
          <div class="packcard-f"><span class="sbadge ${live ? "beta" : "soon"}">${icon(live ? "check" : "clock", 13)}${live ? `${apps.length} Apps` : "Demnächst"}</span><a class="secondary small" href="https://${pk.host}/">Paket ansehen${icon("arrow", 15)}</a></div>
        </section>`;
      }).join("")}</div>`;
  },
  bibliothek() {
    if (!state.files) { loadFiles(); return `<p class="intro">Alles, was du in Docs, Sheets, Slides und den anderen Apps erstellst, wird hier automatisch gesichert.</p>${skeleton(4)}`; }
    const files = state.files, u = state.usage;
    const apps = [...new Set(files.map((f) => f.app))];
    if (libState.app !== "alle" && !apps.includes(libState.app)) libState.app = "alle";
    const q = norm(libState.q);
    const shown = files.filter((f) => (libState.app === "alle" || f.app === libState.app) && (!q || norm(f.title).includes(q)));
    const quick = `<div class="lib-quick">${QUICK.map(productByKey).filter(Boolean).map((p) => `<a class="lib-new" href="https://${p.host}/"><span class="app-ic sm t-${p.category} pi-${p.key}">${icon(p.icon, 20)}</span><span><b>${esc(p.name)}</b><em>Neu erstellen</em></span></a>`).join("")}</div>`;
    if (!files.length) {
      return `<p class="intro">Alles, was du in Docs, Sheets, Slides und den anderen Apps erstellst, wird hier automatisch gesichert. So hast du deine Dateien auf jedem Gerät, auf dem du mit deiner HAVIKO ID angemeldet bist.</p>
        <section class="lib-empty"><span class="lib-empty-ic">${icon("cloud", 30)}</span><h2>Noch keine Dateien</h2><p>Erstelle etwas in einer App. Es erscheint hier automatisch.</p>${quick}</section>`;
    }
    return `<p class="intro">Alles, was du in Docs, Sheets, Slides und den anderen Apps erstellst, wird hier automatisch gesichert. So hast du deine Dateien auf jedem Gerät, auf dem du mit deiner HAVIKO ID angemeldet bist.</p>
      ${u ? `<div class="lib-usage"><div class="lib-usage-t"><b>${fmtSize(Number(u.used) || 0)} von ${fmtSize(Number(u.quota) || 0)} belegt</b><em>${u.files} ${u.files === 1 ? "Datei" : "Dateien"}</em></div><div class="lib-bar" role="progressbar" aria-label="Belegter Speicher" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, Math.round((Number(u.used) / Number(u.quota)) * 100) || 0)}"><span class="lib-bar-in" id="libBar"></span></div></div>` : ""}
      <div class="lib-tools"><form class="search store-search" role="search" id="libSearch"><span>${icon("search", 19)}</span><input id="libQ" type="search" placeholder="Dateien suchen" autocomplete="off" aria-label="Dateien suchen" value="${esc(libState.q)}"></form>
        <div class="filters" role="group" aria-label="Nach App filtern">${[["alle", "Alle"], ...apps.map((a) => [a, productByKey(a)?.name || a])].map(([k, t]) => `<button class="fchip${k === libState.app ? " on" : ""}" type="button" aria-pressed="${k === libState.app}" data-lib="${esc(k)}">${esc(t)}</button>`).join("")}</div></div>
      <div class="lib-list" id="libList">${shown.length ? shown.map((f) => `<div class="lib-row"><a class="lib-open" href="${esc(fileLink(f))}">${fileIc(f)}<span class="lib-t"><b>${esc(f.title || "Ohne Titel")}</b><em>${fileMeta(f)} · ${fmtSize(Number(f.size) || 0)}</em></span></a>
          <button class="lib-del" type="button" data-del="${esc(f.app)}|${esc(f.local_id)}" aria-label="${esc(f.title || "Datei")} aus der HAVIKO ID löschen" title="Aus der HAVIKO ID löschen">${icon("trash", 18)}</button></div>`).join("")
        : `<p class="muted lib-none">Nichts gefunden.</p>`}</div>
      <section class="sect"><div class="shead"><h2>Neu erstellen</h2></div>${quick}</section>`;
  },
  apps() {
    const card = (key, team) => {
      const [title, ic, url] = APPS[key]; const used = lastUse(key);
      return `<div class="appcard"><span class="app-ic t-${APP_TONE[key] || "forest"}${imgCls(key)}">${appGlyph(key, ic, 24)}</span><div class="appcard-t"><b>${esc(title)}</b><em>${esc(APP_INFO[key])}</em>
        <span class="appstate ${used ? "on" : ""}">${used ? `${icon("check", 13)}Zuletzt ${esc(relative(used))}` : team ? "Anmeldung mit Restaurantkennung" : "Noch nicht genutzt"}</span></div>
        ${url ? `<a class="secondary small" href="${url}">Öffnen</a>` : `<span class="muted small">Im Restaurant</span>`}</div>`;
    };
    return `<p class="intro">Mit deiner HAVIKO ID meldest du dich bei diesen Apps an. Einmal angemeldet, öffnen sie sich ohne neue Anmeldung.</p>
      <section class="group"><h3>Mit HAVIKO ID</h3><div class="appgrid">${["business", "builder", "gastportal", "domains"].map((k) => card(k)).join("")}</div></section>
      <section class="group"><h3>Für Mitarbeiter</h3><div class="appgrid">${["team", "kurier", "direkt", "kiosk"].map((k) => card(k, true)).join("")}</div>
        <p class="foot">Mitarbeiter melden sich hier mit Restaurantkennung, Benutzername und Passwort an. Zugänge vergibst du in Haviko Business.</p></section>
      <section class="group"><div class="ghead"><h3>Mehr aus dem Studio</h3><a href="#store">Alle Apps</a></div><div class="sgrid">${PRODUCTS.filter((x) => x.status !== "soon").map(storeTile).join("")}</div></section>`;
  },
  daten() {
    const p = state.profile;
    return `<p class="intro">Diese Angaben sehen die Haviko-Apps, mit denen du dich anmeldest.</p>
      <section class="group"><h3>Profil</h3><div class="rows">
        <button class="row" data-edit type="button"><span class="ri">${icon("user")}</span><span class="rt"><b>Name</b><em>${esc(p.display_name || "Nicht festgelegt")}</em></span><span class="chev">${icon("arrow", 16)}</span></button>
        <button class="row" data-edit type="button"><span class="ri">${icon("camera")}</span><span class="rt"><b>Profilbild</b><em>${p.avatar_url ? "Hinterlegt, erscheint oben rechts und in allen Apps" : "Noch kein Profilbild"}</em></span><span class="chev">${icon("arrow", 16)}</span></button>
        <div class="row"><span class="ri">${icon("mail")}</span><span class="rt"><b>E-Mail-Adresse</b><em>${esc(p.email)} · für Anmeldung und Codes</em></span><span class="ok">${icon("check", 16)}</span></div>
      </div></section>
      <section class="group"><h3>HAVIKO ID</h3><div class="rows">
        <div class="row"><span class="ri">${icon("key")}</span><span class="rt"><b>HAVIKO-ID-Nummer</b><em>${esc(p.haviko_id)}</em></span><button class="quiet small" data-copy-id type="button">${icon("copy", 15)}Kopieren</button></div>
        <div class="row"><span class="ri">${icon("calendar")}</span><span class="rt"><b>Mitglied seit</b><em>${esc(dateText(p.created_at))}</em></span></div>
      </div><p class="foot">Die Nummer kannst du zum Beispiel dem Support nennen. Sie ist kein Passwort und reicht nicht zum Anmelden.</p></section>`;
  },
  sicherheit() {
    const p = state.profile;
    return `<p class="intro">So meldest du dich mit deiner HAVIKO ID an und hier beendest du Anmeldungen.</p>
      <section class="group"><h3>Anmeldung</h3><div class="rows">
        <div class="row"><span class="ri">${icon("mail")}</span><span class="rt"><b>Code per E-Mail</b><em>Bei jeder Anmeldung schicken wir einen Einmal-Code an ${esc(p.email)}. Ein Passwort gibt es nicht.</em></span><span class="badge ok">${icon("check", 14)}Aktiv</span></div>
        ${linkedProviders().map((o) => `<div class="row"><span class="ri ri-logo">${o.svg}</span><span class="rt"><b>Mit ${esc(o.name)}</b><em>Anmeldung über dein ${esc(o.name)}-Konto mit derselben E-Mail-Adresse</em></span><span class="badge ok">${icon("check", 14)}Verbunden</span></div>`).join("")}
      </div></section>
      <section class="group"><h3>Angemeldete Geräte</h3><div class="rows">
        <div class="row"><span class="ri">${icon("monitor")}</span><span class="rt"><b>${esc(deviceText())}</b><em>Dieses Gerät, gerade aktiv</em></span><span class="badge">Dieses Gerät</span></div>
        <button class="row" id="outHere" type="button"><span class="ri">${icon("logout")}</span><span class="rt"><b>Auf diesem Gerät abmelden</b><em>Andere Geräte und Apps bleiben angemeldet</em></span></button>
        <button class="row danger" id="outAll" type="button"><span class="ri">${icon("logout")}</span><span class="rt"><b>Auf allen Geräten abmelden</b><em>Beendet die Anmeldung mit deiner HAVIKO ID überall, auch in Apps und auf anderen Computern</em></span></button>
      </div></section>
      <section class="group"><h3>Restaurant-Zugänge</h3><div class="rows">
        <a class="row" href="#business"><span class="ri">${icon("fork")}</span><span class="rt"><b>Zugänge in Haviko Business</b><em>Kennung, Benutzername, Passwort, Authenticator und App-Bestätigung gehören zum Restaurant, nicht zur HAVIKO ID</em></span><span class="chev">${icon("arrow", 16)}</span></a>
      </div><p class="foot">Restaurant-Zugänge und ihre zusätzlichen Bestätigungen verwaltest du in Haviko Business unter Profil und Sicherheit.</p></section>`;
  },
  business() {
    if (!state.rest) return skeleton(3);
    const linked = state.rest.linked || [], sugg = state.rest.suggestions || [];
    return `<p class="intro">Verbundene Restaurants öffnest du direkt aus deiner HAVIKO ID, ohne Kennung und Passwort.</p>
      <section class="group"><h3>Deine Restaurants</h3>
      <div class="rows">${linked.map((r, i) => `<div class="row rest"><span class="ri">${icon("fork")}</span><span class="rt"><b>${esc(r.name)}</b><em>${esc(r.code)} · ${esc(r.owner ? ROLE.owner : (ROLE[r.role] || r.role || ""))} · ${esc(PLAN_LABEL[r.plan] || r.plan || "")}${r.haviko_id ? ` · ${esc(r.haviko_id)}` : ""}</em></span>
          <span class="acts"><button class="primary small" data-open="${i}" type="button">Öffnen</button><button class="quiet small" data-unlink="${i}" type="button" title="Verbindung zur HAVIKO ID trennen">Trennen</button></span></div>`).join("")}
        ${sugg.map((r, i) => `<div class="row rest suggest"><span class="ri">${icon("fork")}</span><span class="rt"><b>${esc(r.name)}</b><em>Gefunden über deine bestätigte E-Mail-Adresse</em></span><span class="acts"><button class="primary small" data-suggest="${i}" type="button">Verbinden</button></span></div>`).join("")}
        ${!linked.length && !sugg.length ? `<div class="row"><span class="ri">${icon("fork")}</span><span class="rt"><b>Noch kein Restaurant verbunden</b><em>Verbinde dein bestehendes Restaurant oder lege ein neues an.</em></span></div>` : ""}
      </div></section>
      <section class="group"><h3>Hinzufügen</h3><div class="rows">
        <a class="row" href="${LOGIN_URL}?link=1"><span class="ri">${icon("link")}</span><span class="rt"><b>Bestehendes Restaurant verbinden</b><em>Einmal mit Restaurantkennung, Benutzername und Passwort bestätigen</em></span><span class="chev">${icon("arrow", 16)}</span></a>
        <a class="row" href="${LOGIN_URL}?mode=register"><span class="ri">${icon("plus")}</span><span class="rt"><b>Neues Restaurant anlegen</b><em>Wird automatisch mit deiner HAVIKO ID verbunden</em></span><span class="chev">${icon("arrow", 16)}</span></a>
      </div><p class="foot">Ist für einen Zugang ein Authenticator oder die App-Bestätigung aktiv, fragt Haviko diese beim Öffnen weiterhin ab. Trennen löst nur die Verbindung, der Restaurant-Zugang bleibt bestehen.</p></section>`;
  },
  websites() {
    if (!state.ov) return skeleton(3);
    const ws = state.ov.workspaces || [];
    const domains = ws.flatMap((w) => (w.domains || []).map((d) => ({ ...d, ws: w.name })));
    return `<div class="cta-row"><p class="intro">Deine Websites liegen in Bereichen: persönlich, geschäftlich oder bei einem Restaurant.</p><a class="primary small" href="${APPS.builder[2]}">${icon("layout", 16)}Website Builder öffnen</a></div>
      <section class="group"><h3>Bereiche</h3><div class="rows">${ws.length ? ws.map((w) => `<a class="row" href="${APPS.builder[2]}"><span class="ri">${icon(w.kind === "gastro" ? "fork" : "globe")}</span><span class="rt"><b>${esc(w.name)}</b><em>${esc(KIND_TEXT[w.kind] || w.kind)} · ${w.published} von ${w.sites} Website${w.sites === 1 ? "" : "s"} online</em></span><span class="chev">${icon("arrow", 16)}</span></a>`).join("") : `<div class="row"><span class="ri">${icon("globe")}</span><span class="rt"><b>Noch kein Bereich</b><em>Er entsteht automatisch, wenn du den Website Builder öffnest.</em></span></div>`}</div></section>
      <section class="group"><h3>Domains</h3><div class="rows">${domains.length ? domains.map((d) => `<a class="row" href="${APPS.builder[2]}"><span class="ri">${icon("at")}</span><span class="rt"><b>${esc(d.hostname)}</b><em>${d.status === "verified" ? (d.routing_ok ? "Verbunden" : "Bestätigt, DNS zeigt noch nicht auf HAVIKO") : "Wartet auf Bestätigung"} · ${esc(d.site)}</em></span><span class="badge ${d.status === "verified" && d.routing_ok ? "ok" : "warn"}">${d.status === "verified" && d.routing_ok ? "Aktiv" : "Offen"}</span></a>`).join("") : `<div class="row"><span class="ri">${icon("at")}</span><span class="rt"><b>Keine eigene Domain</b><em>Eigene Domains verbindest du im Builder unter Domain.</em></span></div>`}</div></section>`;
  },
  abos() {
    if (!state.ov) return skeleton(2);
    const ws = state.ov.workspaces || [], inv = state.ov.invoices || [];
    return `<p class="intro">Jeder Bereich hat seinen eigenen Tarif. Gastro-Tarife verwaltest du in Haviko Business.</p>
      <section class="group"><h3>Tarife</h3><div class="rows">${ws.length ? ws.map((w) => `<div class="row"><span class="ri">${icon(w.kind === "gastro" ? "fork" : "globe")}</span><span class="rt"><b>${esc(w.name)}</b><em>${esc(KIND_TEXT[w.kind] || w.kind)}</em></span><span class="badge">${esc(PLAN_LABEL[w.plan] || w.plan || "Ohne Tarif")}</span></div>`).join("") : `<div class="row"><span class="rt"><em>Noch kein Bereich mit Tarif.</em></span></div>`}</div>
        <p class="foot">Website Free ist kostenlos.</p></section>
      <section class="group"><h3>Rechnungen</h3><div class="rows">${inv.length ? inv.map((i) => `<div class="row"><span class="ri">${icon("card")}</span><span class="rt"><b>${esc(i.number || "Rechnung")}</b><em>${esc(dateText(i.created_at))}</em></span></div>`).join("") : `<div class="row"><span class="ri">${icon("card")}</span><span class="rt"><b>Keine Rechnungen</b><em>Sobald du einen kostenpflichtigen Tarif nutzt, findest du die Rechnungen hier.</em></span></div>`}</div></section>`;
  },
  datenschutz() {
    return `<p class="intro">Was zu deiner HAVIKO ID gehört und wo du die rechtlichen Informationen findest.</p>
      <section class="group"><h3>Deine Daten</h3><div class="rows">
        <a class="row" href="#daten"><span class="ri">${icon("user")}</span><span class="rt"><b>Profil</b><em>Name, Profilbild, E-Mail-Adresse und HAVIKO-ID-Nummer</em></span><span class="chev">${icon("arrow", 16)}</span></a>
        <a class="row" href="#apps"><span class="ri">${icon("apps")}</span><span class="rt"><b>Genutzte Apps</b><em>Welche Haviko-App du wann zuletzt geöffnet hast</em></span><span class="chev">${icon("arrow", 16)}</span></a>
        <a class="row" href="#business"><span class="ri">${icon("link")}</span><span class="rt"><b>Verbindungen</b><em>Verbundene Restaurants, Websites und Domains</em></span><span class="chev">${icon("arrow", 16)}</span></a>
      </div><p class="foot">Bestellungen, Reservierungen und Punkte aus dem Gastportal gehören zum jeweiligen Restaurant und sind dort einsehbar.</p></section>
      <section class="group"><h3>Rechtliches</h3><div class="rows">
        <a class="row" href="https://haviko.de/datenschutz/"><span class="ri">${icon("lock")}</span><span class="rt"><b>Datenschutzerklärung</b></span><span class="chev">${icon("arrow", 16)}</span></a>
        <a class="row" href="https://haviko.de/nutzungsbedingungen/"><span class="ri">${icon("layout")}</span><span class="rt"><b>Nutzungsbedingungen</b></span><span class="chev">${icon("arrow", 16)}</span></a>
        <a class="row" href="https://haviko.de/impressum/"><span class="ri">${icon("help")}</span><span class="rt"><b>Impressum</b></span><span class="chev">${icon("arrow", 16)}</span></a>
      </div></section>
      <section class="group"><h3>Konto</h3><div class="rows">
        <a class="row danger" href="https://haviko.de/support/"><span class="ri">${icon("close")}</span><span class="rt"><b>HAVIKO ID löschen</b><em>Schreib uns über den Support, wir helfen dir beim Löschen</em></span><span class="chev">${icon("arrow", 16)}</span></a>
      </div></section>`;
  }
};

const BIND = {
  bibliothek() {
    const bar = $("libBar"), u = state.usage;
    if (bar && u) bar.style.width = `${Math.max(2, Math.min(100, (Number(u.used) / Number(u.quota)) * 100 || 0))}%`;
    const form = $("libSearch");
    if (form) {
      form.onsubmit = (e) => e.preventDefault();
      $("libQ").oninput = (e) => { libState.q = e.target.value; const pos = e.target.selectionStart; renderView(); const i = $("libQ"); if (i) { i.focus(); i.setSelectionRange(pos, pos); } };
    }
    $("view").querySelectorAll("[data-lib]").forEach((b) => b.onclick = () => { libState.app = b.dataset.lib; renderView(); });
    $("view").querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => {
      const [app, id] = b.dataset.del.split("|");
      const f = state.files.find((x) => x.app === app && x.local_id === id);
      if (!f || !confirm(`„${f.title || "Datei"}“ aus deiner HAVIKO ID löschen? Auf Geräten, auf denen die Datei schon geladen ist, bleibt sie, bis du sie dort löschst.`)) return;
      try {
        await rpc("delete_my_haviko_file", { p_app: app, p_local_id: id });
        state.files = state.files.filter((x) => x !== f);
        if (state.usage) { state.usage.used = Math.max(0, Number(state.usage.used) - Number(f.size || 0)); state.usage.files = Math.max(0, state.usage.files - 1); }
        toast("Gelöscht"); renderView();
      } catch { toast("Löschen hat nicht geklappt. Bitte versuche es erneut."); }
    });
  },
  start() {
    if (!state.files) loadFiles();
    $("startSearch").onsubmit = (e) => { e.preventDefault(); goSearch($("sq").value); };
    $("sq").oninput = (e) => { if (e.target.value.trim().length >= 2) goSearch(e.target.value); };
    $("shuffle").onclick = () => { picks.disco = pickDisco(); $("disco").innerHTML = picks.disco.map(discoCard).join(""); };
    $("view").querySelectorAll("[data-cat]").forEach((a) => a.onclick = () => { storeState.filter = a.dataset.cat; storeState.q = ""; });
    // Vorgestellte Apps: wechseln alle 7 Sekunden, Pause bei Maus oder Fokus, keine Bewegung bei reduzierter Bewegung
    const spot = $("view").querySelector(".spot");
    const slides = [...spot.querySelectorAll(".slide")], dots = [...spot.querySelectorAll(".dot")];
    let cur = 0, paused = false;
    const show = (i) => {
      cur = (i + slides.length) % slides.length;
      slides.forEach((s, k) => { s.classList.toggle("on", k === cur); s.toggleAttribute("inert", k !== cur); });
      dots.forEach((d, k) => { d.classList.toggle("on", k === cur); d.setAttribute("aria-current", k === cur ? "true" : "false"); });
    };
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const restart = () => { clearInterval(spotTimer); if (!calm) spotTimer = setInterval(() => { if (!paused && !document.hidden) show(cur + 1); }, 7000); };
    spot.querySelectorAll("[data-step]").forEach((b) => b.onclick = () => { show(cur + Number(b.dataset.step)); restart(); });
    dots.forEach((d) => d.onclick = () => { show(Number(d.dataset.go)); restart(); });
    spot.addEventListener("mouseenter", () => { paused = true; });
    spot.addEventListener("mouseleave", () => { paused = false; });
    spot.addEventListener("focusin", () => { paused = true; });
    spot.addEventListener("focusout", () => { paused = false; });
    let x0 = null;
    spot.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    spot.addEventListener("touchend", (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) { show(cur + (dx < 0 ? 1 : -1)); restart(); } });
    restart();
  },
  store() {
    const input = $("storeQ"), res = $("storeResults");
    const bindReset = () => res.querySelector("[data-reset]")?.addEventListener("click", () => { storeState.q = ""; storeState.filter = "alle"; storeState.focus = true; renderView(); });
    const update = () => { res.innerHTML = storeResults(); bindReset(); };
    bindReset();
    $("storeSearch").onsubmit = (e) => e.preventDefault();
    input.oninput = () => { storeState.q = input.value; update(); };
    $("view").querySelectorAll("[data-filter]").forEach((b) => b.onclick = () => {
      storeState.filter = b.dataset.filter;
      $("view").querySelectorAll("[data-filter]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
      update();
    });
    if (storeState.focus) { storeState.focus = false; input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
  },
  sicherheit() {
    $("outHere").onclick = () => signOut(false);
    $("outAll").onclick = () => { if (confirm("Auf allen Geräten abmelden? Du musst dich danach überall neu mit deiner HAVIKO ID anmelden.")) signOut(true); };
  },
  business() {
    const box = $("view"); if (!state.rest) return;
    const linked = state.rest.linked || [], sugg = state.rest.suggestions || [];
    box.querySelectorAll("[data-open]").forEach((b) => b.onclick = () => openRestaurant(linked[Number(b.dataset.open)].restaurant_id));
    box.querySelectorAll("[data-suggest]").forEach((b) => b.onclick = async () => {
      b.disabled = true;
      try { await rpc("link_restaurant_by_verified_email", { p_restaurant_id: sugg[Number(b.dataset.suggest)].restaurant_id }); toast("Restaurant verbunden"); await loadExtras(); renderView(); }
      catch (e) { toast(friendly(e)); b.disabled = false; }
    });
    box.querySelectorAll("[data-unlink]").forEach((b) => b.onclick = async () => {
      const r = linked[Number(b.dataset.unlink)];
      if (!confirm(`${r.name} von deiner HAVIKO ID trennen? Der Restaurant-Zugang selbst bleibt bestehen. Du kannst es jederzeit wieder verbinden.`)) return;
      try { await rpc("unlink_restaurant_from_haviko_id", { p_restaurant_id: r.restaurant_id }); toast("Verbindung getrennt"); await loadExtras(); renderView(); }
      catch (e) { toast(friendly(e)); }
    });
  }
};

/* ---------- Restaurant öffnen (über login.haviko.de) ---------- */
function openRestaurant(rid) {
  // Welches Restaurant login.haviko.de öffnen soll (keine Zugangsdaten, nur die Auswahl, 2 Minuten)
  document.cookie = `haviko_open_restaurant=${encodeURIComponent(rid)}; Max-Age=120; Path=/${cookieDomain()}; Secure; SameSite=Lax`;
  if (DEMO) { toast("Demo: Haviko Business würde sich jetzt öffnen"); return; }
  location.href = LOGIN_URL;
}

// Profilbild: wird im Browser quadratisch auf 512 px zugeschnitten und geht vor dem Speichern durch die Prüf-KI
function avatarFromFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type || "image/")) { reject(new Error("Bitte wähle ein Bild aus.")); return; }
    if (file.size > 25 * 1024 * 1024) { reject(new Error("Das Bild ist zu groß. Bitte wähle eines unter 25 MB.")); return; }
    const fr = new FileReader();
    fr.onerror = () => reject(new Error("Das Bild konnte nicht gelesen werden."));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Dieses Bildformat wird nicht unterstützt. Bitte wähle ein JPG, PNG oder WebP."));
      img.onload = () => {
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        if (side < 64) { reject(new Error("Das Bild ist zu klein. Bitte wähle eines mit mindestens 64 × 64 Pixeln.")); return; }
        const size = Math.min(512, side);
        const c = document.createElement("canvas"); c.width = size; c.height = size;
        const g = c.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, size, size);
        g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
        let q = 0.88, url = c.toDataURL("image/jpeg", q);
        while (url.length > 600 * 1024 && q > 0.5) { q -= 0.1; url = c.toDataURL("image/jpeg", q); }
        resolve(url);
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
async function avatarAction(body) {
  if (!(await ensureSession())) throw new Error("Bitte melde dich erneut an.");
  let r;
  try {
    r = await fetch(`${SUPABASE_URL}/functions/v1/haviko-files`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${state.session.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch { throw new Error("Keine Verbindung. Bitte prüfe dein Internet und versuche es noch einmal."); }
  const v = await r.json().catch(() => null);
  if (v?.ok) return v;
  const reason = v?.reason || "";
  if (r.status === 401 || reason === "auth") throw new Error("Bitte melde dich erneut an.");
  if (reason.length > 12) throw new Error(reason);
  throw new Error("Das Profilbild konnte gerade nicht gespeichert werden. Bitte versuche es noch einmal.");
}
function editName() {
  const p = state.profile;
  let pending; // undefined = unverändert, null = entfernen, string = neues Bild (data-URL)
  const d = document.createElement("dialog");
  d.className = "dlg";
  d.innerHTML = `<form method="dialog" id="nf"><h2>Name und Profilbild</h2>
    <div class="dlg-av"><span class="av big" id="nprev">${avatarHtml(p)}</span>
      <div class="dlg-av-act">
        <label class="secondary small file-btn">${icon("camera", 16)}<span>${p.avatar_url ? "Bild ändern" : "Bild auswählen"}</span><input id="nfile" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label>
        <button class="secondary small danger-soft" type="button" id="nrm"${p.avatar_url ? "" : " hidden"}>${icon("trash", 16)}<span>Entfernen</span></button>
      </div>
      <p class="dlg-hint">Jedes Profilbild wird vor dem Speichern automatisch geprüft.</p>
    </div>
    <label class="field">Name<input id="nn" maxlength="80" autocomplete="name" value="${esc(p.display_name || "")}"></label>
    <p class="err" id="nerr" role="alert"></p>
    <div class="dlg-actions"><button class="secondary" value="cancel" type="button" id="nc">Abbrechen</button><button class="primary" id="ns" type="submit">Speichern</button></div></form>`;
  document.body.appendChild(d); d.showModal();
  const prev = (url) => { $("nprev").innerHTML = url ? `<img src="${esc(url)}" alt="">` : esc(initials($("nn").value || p.display_name, p.email)); };
  $("nc").onclick = () => d.remove();
  d.addEventListener("close", () => d.remove());
  $("nfile").onchange = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    $("nerr").textContent = "";
    try { pending = await avatarFromFile(f); prev(pending); $("nrm").hidden = false; }
    catch (er) { $("nerr").textContent = er.message; }
  };
  $("nrm").onclick = () => { pending = null; prev(null); $("nrm").hidden = true; $("nerr").textContent = ""; };
  $("nf").onsubmit = async (e) => {
    e.preventDefault();
    const name = $("nn").value.trim();
    if (!name) { $("nerr").textContent = "Bitte gib deinen Namen ein."; return; }
    const btn = $("ns"); btn.disabled = true;
    let av = p.avatar_url || null;
    try {
      if (pending !== undefined && !(pending === null && !av)) {
        btn.textContent = pending ? "Bild wird geprüft …" : "Wird entfernt …";
        if (DEMO) av = pending;
        else av = (await avatarAction(pending ? { action: "set_avatar", image: pending } : { action: "remove_avatar" })).url || null;
        state.profile = { ...state.profile, avatar_url: av };
      }
      btn.textContent = "Wird gespeichert …";
      await rpc("update_my_haviko_profile", { p_display_name: name, p_avatar_url: av });
      d.remove(); toast("Gespeichert");
      state.profile = { ...state.profile, display_name: name, avatar_url: av };
      renderShell(); renderView();
    } catch (er) {
      $("nerr").textContent = friendly(er);
      btn.disabled = false; btn.textContent = "Speichern";
      if (state.profile.avatar_url !== p.avatar_url) { renderShell(); renderView(); }
    }
  };
}

/* ---------- Start ---------- */
(async function start() {
  // Rückkehr über Magic Link (#access_token=...)
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get("access_token") && hash.get("refresh_token")) {
    saveSession({ access_token: hash.get("access_token"), refresh_token: hash.get("refresh_token"), expires_at: Number(hash.get("expires_at")) || Math.floor(Date.now() / 1000) + 3600 });
    history.replaceState(null, "", location.pathname + location.search);
  }
  if (params.get("logout") === "1") { clearSession(); }
  const oauth = (await finishGoogle()) || (await finishOAuth());
  if (oauth?.ok) return afterLogin(true);
  if (oauth?.error) state.oauthError = oauth.error;
  if (await ensureSession()) {
    if (LOGIN_HOST && !DEMO) { rpc("touch_haviko_app", { p_app: ctx.app }).catch(() => {}); return afterLogin(); }
    if (params.get("from") && nextURL() && !DEMO) { rpc("touch_haviko_app", { p_app: ctx.app }).catch(() => {}); return afterLogin(); }
    return renderOverview();
  }
  if (params.get("mode") === "register" || state.mode === "register") return renderRegister();
  renderLogin();
})();
