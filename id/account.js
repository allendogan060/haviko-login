// HAVIKO Studio (studio.haviko.de): HAVIKO ID, Konto, Store und Pakete an einem Ort.
// Dieselbe Datei läuft auf login.haviko.de/id/ als Anmeldeseite (nur Anmelden, danach zurück).
// id.haviko.de und account.haviko.de leiten dauerhaft auf studio.haviko.de weiter.
// Die Seite passt sich an, je nachdem woher man kommt (?from=...).
import { PRODUCTS, PACKAGES, GASTRO, CATEGORIES, STATUS_TEXT, THUMBS, ICONS as PRODUCT_ICONS, productByKey, SUITES } from "./products.js?v=11";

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
    product: "Website Builder", eyebrow: "haviko. Websites",
    title: "Deine Website, in Minuten online",
    text: "Melde dich mit deiner haviko. ID an, um Websites zu erstellen und zu verwalten.",
    next: "https://builder.haviko.de/", register: "personal", app: "builder"
  },
  websites: {
    product: "haviko.", eyebrow: "haviko.",
    title: "Ein Konto für alles",
    text: "Mit deiner haviko. ID nutzt du Websites, Domains und alle haviko.-Apps.",
    next: "https://haviko.de/", register: "personal", app: "websites"
  },
  business: {
    product: "haviko. Business", eyebrow: "Gastronomie",
    title: "Dein Restaurant. In einer App.",
    text: "Melde dich mit deiner haviko. ID an. Danach öffnest du haviko. Business, deine Website und alle weiteren Apps ohne neue Anmeldung.",
    next: "https://login.haviko.de/", register: "personal", app: "business", kennung: true
  },
  gastportal: {
    product: "haviko. Gastportal", eyebrow: "Für Gäste",
    title: "Bestellen, reservieren, Punkte sammeln",
    text: "Mit deiner haviko. ID bestellst und reservierst du bei allen haviko.-Restaurants.",
    next: "https://gastportal.haviko.de/", register: "personal", app: "gastportal"
  },
  haviki: {
    product: "haviko. Haviki", eyebrow: "haviko. Haviki",
    title: "Dein KI-Assistent",
    text: "Melde dich mit deiner haviko. ID an. Deine Chats, Ideen und Ziele sind dann in allen haviko.-Apps für dich da.",
    next: "https://ai.haviko.de/", register: "personal", app: "account"
  },
  domains: {
    product: "haviko. Domains", eyebrow: "haviko. Domains",
    title: "Deine eigene Adresse im Netz",
    text: "Melde dich an, um Domains zu verbinden und zu verwalten.",
    next: "https://builder.haviko.de/", register: "personal", app: "domains"
  },
  team: {
    product: "haviko. Team", eyebrow: "haviko. Business",
    title: "Dein Arbeitsplatz. In einer App.",
    text: "Melde dich mit deiner haviko. ID an. Danach öffnet sich haviko. Team mit deinem Restaurant.",
    next: null, register: "personal", app: "team"
  },
  kurier: {
    product: "haviko. Kurier", eyebrow: "haviko. Business",
    title: "Deine Touren. In einer App.",
    text: "Melde dich mit deiner haviko. ID an. Danach öffnet sich haviko. Kurier mit deinem Restaurant.",
    next: null, register: "personal", app: "kurier"
  },
  account: {
    product: "haviko. ID", eyebrow: "haviko. ID",
    title: "Ein Konto. Alle Apps.",
    text: "Verwalte deine haviko. ID, deine Apps und deine Sicherheit an einem Ort.",
    next: null, register: "personal", app: "account"
  },
  studio: {
    product: "haviko. Studio", eyebrow: "haviko. Studio",
    title: "Alle Apps. Ein Konto.",
    text: "Melde dich mit deiner haviko. ID an. In haviko. Studio findest du alle Apps, Pakete und dein Konto.",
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
const HANDOFF_APPS = { business: "haviko. Business", team: "haviko. Team", kurier: "haviko. Kurier", studio: "haviko. Studio", gastportal: "haviko. Gastportal", haviki: "haviko. Haviki" };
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
      if (u.protocol === "https:" && (ALLOWED_NEXT.includes(u.hostname) || PRODUCTS.some((p) => p.host === u.hostname) || PACKAGES.some((pk) => pk.host === u.hostname) || SUITES.some((st) => st.host && st.host === u.hostname))) { sessionStorage.setItem("haviko-id-next", u.href); return u.href; }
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
// Sitzungsdienst auf id.haviko.de (08.12.2026): erneuert serverseitig und hält den Refresh-Token in einem Cookie, das
// Skripte nicht lesen können (HttpOnly). Einfache Anfrage (text/plain, keine eigenen Köpfe), also ohne CORS-Vorabfrage.
// null = gerade nicht erreichbar; dann gilt der bisherige Weg.
const SESSION_API = "https://id.haviko.de/session/";
const SESSION_API_ON = !DEMO && location.protocol === "https:" && location.hostname.endsWith(".haviko.de");
async function sessionApi(action, body = {}, keepalive = false) {
  if (!SESSION_API_ON) return null;
  try {
    const r = await fetch(SESSION_API + action, { method: "POST", credentials: "include", keepalive, headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ kind: "id", ...body }) });
    const v = await r.json().catch(() => null);
    return v ? { status: r.status, v } : null;
  } catch { return null; }
}
function saveSession(s) {
  const slim = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, token_type: "bearer" };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
  document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(slim))}; Max-Age=2592000; Path=/${cookieDomain()}; Secure; SameSite=Lax`;
  state.session = slim;
  // Refresh-Token zusätzlich ins HttpOnly-Cookie (sonst übernimmt der Dienst ihn beim nächsten Erneuern)
  sessionApi("set", { access_token: slim.access_token, refresh_token: slim.refresh_token, expires_at: slim.expires_at }, true);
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
// Anfrage an Supabase Auth; Fehler tragen den Fehlercode (code) und den HTTP-Status (status). Passwörter und
// Tokens stehen nur im Inhalt der Anfrage, nie in der Adresse.
async function authReq(method, path, body, token) {
  const headers = { apikey: SUPABASE_KEY, "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let v = null; try { v = text ? JSON.parse(text) : null; } catch {}
  if (!r.ok) {
    const e = new Error(v?.msg || v?.error_description || v?.message || `Fehler ${r.status}`);
    e.code = v?.error_code || (typeof v?.code === "string" ? v.code : "") || v?.error || "";
    e.status = r.status;
    e.reasons = v?.weak_password?.reasons || null;
    throw e;
  }
  return v;
}
async function auth(path, body) { return authReq("POST", path, body); }
async function ensureSession() {
  if (DEMO) return true;
  let s = state.session || storedSession();
  // Auch die Apps (docs.haviko.de usw.) erneuern die Sitzung im gemeinsamen Cookie: dann gilt das neuere Cookie.
  const fromCookie = () => { try { const c = JSON.parse(readCookie(COOKIE) || "null"); return c?.access_token || c?.refresh_token ? c : null; } catch { return null; } };
  const c0 = fromCookie();
  if (c0 && (!s || (c0.expires_at || 0) > (s.expires_at || 0))) { s = c0; state.session = c0; }
  if (!s?.access_token && !s?.refresh_token) return false;
  if (!s.expires_at || s.expires_at * 1000 - Date.now() < 60000) {
    // Erst der Sitzungsdienst (setzt beide Cookies neu), sonst wie bisher selbst erneuern
    const api = await sessionApi("token");
    if (api?.status === 401) { clearSession(); return false; }
    if (api?.status === 200 && api.v?.access_token) {
      const c = fromCookie();
      s = c && c.access_token === api.v.access_token ? c : { ...s, access_token: api.v.access_token, expires_at: api.v.expires_at };
      state.session = s;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
      return true;
    }
    if (!s.refresh_token) return false;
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
  return rpcWith(state.session.access_token, name, body);
}
// Aufruf mit einer bestimmten Sitzung (auch einer, die noch nicht gespeichert ist: zweiter Schritt)
async function rpcWith(token, name, body = {}) {
  if (DEMO) return demoRpc(name, body);
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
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
  // Zweiter Schritt (lokal: ?demo&sf=none für Konten ohne zweiten Schritt, ?demo&approve bestätigt nach 6 Sekunden)
  if (name === "haviko_id_second_step") return params.get("sf") === "none" ? { ok: true, configured: false } : { ok: false, configured: true, totp: params.get("sf") !== "approval", backup: params.get("sf") !== "approval", approval: params.get("sf") !== "totp", approvers: 2, native_only: false };
  if (name === "create_my_haviko_login_request") { demoReqAt = Date.now(); return { id: "00000000-0000-4000-8000-00000000d001", number: 47, expires_at: new Date(Date.now() + 180000).toISOString(), approvers: 2, ok: false }; }
  if (name === "my_haviko_login_request_status") return params.has("approve") && Date.now() - demoReqAt > 6000 ? { status: "approved", ok: true } : { status: "pending", ok: false };
  if (name === "verify_my_haviko_second_factor") return /^(123456|ABCDE-?FGHJK)$/i.test(body.p_code) ? { ok: true, method: /-/.test(body.p_code) ? "backup_code" : "totp", remaining: 29 } : { ok: false, reason: "invalid" };
  // Ausweichwege (lokal: ?demo&fb=none ohne weitere Möglichkeit, ?demo&fb=pw nur Passwort)
  if (name === "haviko_id_second_step_fallback") return params.get("fb") === "none" ? { ok: false, email_code: false, password: false } : { ok: false, email_code: params.get("fb") !== "pw", password: params.get("fb") !== "mail", email_hint: "a•••@beispiel.de" };
  if (name === "verify_my_haviko_fallback") return (body.p_method === "email_code" ? body.p_secret === "123456" : body.p_secret === "Passwort-1234") ? { ok: true, method: body.p_method } : { ok: false, reason: "invalid" };
  return null;
}
let demoReqAt = 0;
const demoSession = () => ({ access_token: "demo", refresh_token: "demo", expires_in: 3600, user: { email: state.email || demoProfile.email } });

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
  chevR: '<path d="m9 18 6-6-6-6"/>',
  sfEye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  sfEyeOff: '<path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-2.4 3.4M6.6 6.6A17.4 17.4 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2M2 2l20 20"/>',
  sfPhone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  sfTicket: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M9 6v12" stroke-dasharray="2 2"/>',
  sfClock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  sfMail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/><circle cx="19" cy="6" r="3" fill="currentColor" stroke="none"/>'
};
for (const [k, v] of Object.entries(PRODUCT_ICONS)) if (!P[k]) P[k] = v;
const icon = (n, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
const APPS = {
  business: ["haviko. Business", "fork", "https://login.haviko.de/"],
  team: ["haviko. Team", "team", "https://team.haviko.de/"],
  kurier: ["haviko. Kurier", "bike", "https://kurier.haviko.de/"],
  kiosk: ["haviko. Kiosk", "tablet", null],
  gastportal: ["haviko. Gastportal", "bag", "https://gastportal.haviko.de/"],
  direkt: ["haviko. Direkt", "monitor", "https://direkt.haviko.de/"],
  builder: ["Website Builder", "layout", "https://builder.haviko.de/"],
  websites: ["haviko. Websites", "globe", "https://websites.haviko.de/"],
  domains: ["haviko. Domains", "at", "https://domains.haviko.de/"],
  account: ["haviko. Studio", "user", null]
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
// Gesperrte HAVIKO ID (Supabase Auth: user_banned), Sperre aus admin.haviko.de
const BANNED_TEXT = "Dieses Konto ist gesperrt. Fragen beantworten wir unter support@haviko.de.";
const isBanned = (e) => /user_banned|banned/i.test(`${e?.code || ""} ${e?.message || e || ""}`);
const friendly = (e) => {
  if (isBanned(e)) return BANNED_TEXT;
  const m = String(e?.message || e);
  if (/rate|seconds|security purposes/i.test(m)) return "Bitte warte kurz, bevor du einen neuen Code anforderst.";
  if (/expired|invalid|otp/i.test(m)) return "Der Code ist falsch oder abgelaufen.";
  if (/signups not allowed|not found|user not/i.test(m)) return "Zu dieser E-Mail gibt es noch keine haviko. ID. Erstelle ein Konto.";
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
  // Weiteren Anmeldedienst mit der eigenen HAVIKO ID verbinden (aus Konto > Verknüpfte Konten)
  if (saved?.mode === "link") {
    const name = providerName(saved.provider);
    if (error) return { link: saved.provider, error: /access_denied|cancel/i.test(error) ? "Das Verbinden wurde abgebrochen." : `${name} konnte nicht verbunden werden. Bitte versuche es noch einmal.` };
    if (!saved.verifier || Date.now() - saved.t > 15 * 60 * 1000) return { link: saved.provider, error: "Das Verbinden ist abgelaufen. Bitte versuche es noch einmal." };
    try {
      const extra = await auth("token?grant_type=pkce", { auth_code: code, code_verifier: saved.verifier });
      // Supabase legt dabei eine zusätzliche Sitzung an: sofort wieder beenden, die bisherige bleibt
      if (extra?.access_token) authReq("POST", "logout?scope=local", undefined, extra.access_token).catch(() => {});
      return { link: saved.provider, ok: true };
    } catch (e) {
      return { link: saved.provider, error: linkErrorText(e, name) };
    }
  }
  if (saved) state.mode = saved.mode === "register" ? "register" : "login";
  if (error && /banned/i.test(`${error} ${params.get("error_code") || ""} ${params.get("error_description") || ""}`)) return { error: BANNED_TEXT };
  if (error) return { error: /access_denied|cancel/i.test(error) ? "Die Anmeldung wurde abgebrochen." : "Die Anmeldung über den Anbieter hat nicht geklappt. Bitte versuche es noch einmal oder nutze deine E-Mail." };
  if (!saved?.verifier || Date.now() - saved.t > 15 * 60 * 1000) return { error: "Die Anmeldung ist abgelaufen oder wurde in einem anderen Browser begonnen. Bitte versuche es noch einmal." };
  try {
    return { session: await auth("token?grant_type=pkce", { auth_code: code, code_verifier: saved.verifier }), factor: "oauth", extra: { provider: true } };
  } catch (e) {
    return { error: isBanned(e) ? BANNED_TEXT : "Die Anmeldung über den Anbieter hat nicht geklappt. Bitte versuche es noch einmal oder nutze deine E-Mail." };
  }
}
const providerName = (key) => OAUTH.find((o) => o.key === key)?.name || "Der Dienst";
// Name vom Anbieter übernehmen, solange noch der Standardname (Teil vor dem @) eingetragen ist
async function adoptProviderName(s) {
  const meta = s.user?.user_metadata || {};
  const name = String(meta.full_name || meta.name || "").trim().slice(0, 80);
  if (!name) return;
  const prof = await rpc("my_haviko_id").catch(() => null);
  const mailPart = String(prof?.email || s.user?.email || "").split("@")[0];
  if (prof && (!prof.display_name || prof.display_name === mailPart)) await rpc("update_my_haviko_profile", { p_display_name: name, p_avatar_url: prof.avatar_url || null }).catch(() => {});
}
function notifySignIn(token) {
  if (DEMO) return;
  fetch(`${SUPABASE_URL}/functions/v1/haviko-id-notify`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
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
  if (saved.mode === "link") {
    if (error) return { link: "google", error: /access_denied|cancel/i.test(error) ? "Das Verbinden wurde abgebrochen." : "Google konnte nicht verbunden werden. Bitte versuche es noch einmal." };
    if (Date.now() - saved.t > 15 * 60 * 1000) return { link: "google", error: "Das Verbinden ist abgelaufen. Bitte versuche es noch einmal." };
    if (!(await ensureSession())) return { link: "google", error: "Bitte melde dich zuerst mit deiner haviko. ID an." };
    try {
      // Direkt mit der bestehenden Sitzung verbinden (geht ohne "Manual linking"); die dabei neu angelegte Sitzung endet sofort
      const extra = await authReq("POST", "token?grant_type=id_token", { provider: "google", id_token: token, nonce: saved.nonce, link_identity: true }, state.session.access_token);
      if (extra?.access_token && extra.access_token !== state.session.access_token) authReq("POST", "logout?scope=local", undefined, extra.access_token).catch(() => {});
      return { link: "google", ok: true };
    } catch (e) {
      return { link: "google", error: linkErrorText(e, "Google") };
    }
  }
  state.mode = saved.mode === "register" ? "register" : "login";
  if (error) return { error: /access_denied|cancel/i.test(error) ? "Die Anmeldung wurde abgebrochen." : "Die Anmeldung mit Google hat nicht geklappt. Bitte versuche es noch einmal oder nutze deine E-Mail." };
  if (Date.now() - saved.t > 15 * 60 * 1000) return { error: "Die Anmeldung ist abgelaufen. Bitte versuche es noch einmal." };
  try {
    return { session: await auth("token?grant_type=id_token", { provider: "google", id_token: token, nonce: saved.nonce }), factor: "google", extra: { provider: true } };
  } catch (e) {
    return { error: isBanned(e) ? BANNED_TEXT : "Die Anmeldung mit Google hat nicht geklappt. Bitte versuche es noch einmal oder nutze deine E-Mail." };
  }
}

/* ---------- Anmelden / Konto erstellen ---------- */
function shell(panel) {
  document.title = state.mode === "register" ? "Konto erstellen · haviko." : "Anmelden · haviko.";
  app().innerHTML = `<main class="auth">
    <section class="brand">
      <a class="logo" href="https://haviko.de/" aria-label="haviko."><img class="wm" src="./haviko-wordmark-white.svg?v=3" alt="haviko." width="120" height="28"><span><span class="capsule">${esc(ctx.product === "haviko." ? "ID" : ctx.product.replace(/^(?:haviko\.|Haviko|HAVIKO) /, ""))}</span></span></a>
      <div><p class="eyebrow">${esc(ctx.eyebrow)}</p><h1>${esc(ctx.title)}</h1><p class="lead">${esc(ctx.text)}</p></div>
      <ul class="points"><li>${icon("shield", 16)}Anmelden mit Code oder Passwort</li><li>${icon("user", 16)}Eine haviko. ID für alle Apps</li></ul>
    </section>
    <section class="panel"><div class="card">${panel}</div></section>
  </main>`;
}
function renderLogin() {
  if (STUDIO_HOST && !DEMO) { goToLoginHost(); return; }
  state.mode = "login";
  shell(`
    <p class="eyebrow dark">${esc(ctx.product)}</p>
    <h2>Mit haviko. ID anmelden</h2>
    <div id="oauth" class="oauth-slot"></div>
    <form id="f" novalidate>
      <label class="field">E-Mail-Adresse<input id="email" type="email" autocomplete="email" inputmode="email" required value="${esc(state.email)}"></label>
      <button class="primary" id="go" type="submit">Weiter</button>
      <p class="err" id="err" role="alert"></p>
    </form>
    <button class="secondary block pw-alt" id="toPassword" type="button">${icon("lock", 18)}Mit Passwort anmelden</button>
    ${ctx.kennung && !handoff ? `<div class="divider"><span>oder</span></div><a class="secondary block" href="${LOGIN_URL}?kennung=1">${icon("key", 18)}Als Mitarbeiter mit Restaurantkennung anmelden</a>` : ""}
    <div class="switch">Noch keine haviko. ID? <button class="link" id="toRegister" type="button">Konto erstellen</button></div>`);
  $("f").onsubmit = (e) => { e.preventDefault(); requestCode(false); };
  $("toRegister").onclick = renderRegister;
  $("toPassword").onclick = () => { state.email = $("email").value.trim().toLowerCase(); renderPassword(); };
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
    <h2>haviko. ID erstellen</h2>
    <p class="muted">${ctxKey === "business" ? "Zuerst dein persönliches Konto, danach legst du dein Restaurant an. Mit einer Anmeldung nutzt du dann haviko. Business, Websites und alle weiteren Apps." : "Ein persönliches Konto für Websites, Domains, das Gastportal und alle weiteren haviko.-Dienste. Kostenlos."}</p>
    <label class="check"><input id="terms" type="checkbox" required><span>Ich akzeptiere die <a href="https://haviko.de/nutzungsbedingungen/" target="_blank" rel="noopener">Nutzungsbedingungen</a> und habe die <a href="https://haviko.de/datenschutz/" target="_blank" rel="noopener">Datenschutzerklärung</a> gelesen.</span></label>
    <div id="oauth" class="oauth-slot"></div>
    <form id="f" novalidate>
      <label class="field">Dein Name<input id="name" autocomplete="name" maxlength="80" required value="${esc(state.name)}"></label>
      <label class="field">E-Mail-Adresse<input id="email" type="email" autocomplete="email" inputmode="email" required value="${esc(state.email)}"></label>
      <button class="primary" id="go" type="submit">Konto erstellen</button>
      <p class="err" id="err" role="alert"></p>
    </form>
    <div class="switch">Schon eine haviko. ID? <button class="link" id="toLogin" type="button">Anmelden</button></div>`);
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
      const s = DEMO ? demoSession() : await auth("verify", { type: "email", email: state.email, token: code });
      await afterFirstFactor(s, "otp", { name: state.mode === "register" ? state.name : "" });
    } catch (e2) { err.textContent = friendly(e2); btn.disabled = false; btn.textContent = state.mode === "register" ? "Konto bestätigen" : "Anmelden"; }
  };
  $("code").focus();
}
function afterLogin(fresh = false) {
  // Im Anmeldefenster einer App: frisch angemeldet direkt zurück, sonst erst bestätigen (welches Konto, welche App)
  if (handoff && !DEMO) return fresh ? completeHandoff() : renderHandoffConfirm();
  // Kam die Person zum Verbinden eines Anmeldedienstes und musste sich erst anmelden: jetzt verbinden
  if (LINK && LOGIN_HOST && !DEMO) return startLink(LINK);
  const next = nextURL();
  sessionStorage.removeItem("haviko-id-next");
  sessionStorage.removeItem("haviko-id-from");
  if (next && !DEMO) { location.replace(next); return; }
  if (LOGIN_HOST && !DEMO) { location.replace(STUDIO_URL); return; }
  renderOverview();
}

/* ---------- Nach dem ersten Schritt ----------
   Code, Passwort, Google oder ein anderer Dienst sind der erste Schritt. Hat die HAVIKO ID eine Authenticator-App oder
   "Anmeldungen auf meinen Geräten bestätigen", folgt der zweite Schritt. Bis dahin bleibt die neue Sitzung nur im
   Speicher dieser Seite: kein Cookie, nichts gespeichert. Konten ohne zweiten Schritt merken davon nichts. */
async function afterFirstFactor(s, factor, extra = {}) {
  s.expires_at = Math.floor(Date.now() / 1000) + Number(s.expires_in || 3600);
  if (s.user?.email) state.email = s.user.email;
  let info = null;
  try { info = await rpcWith(s.access_token, "haviko_id_second_step"); } catch { info = null; }
  if (info && info.ok === false && sfMethods(info, extra).length) return renderSecondStep(s, factor, info, extra);
  return finishSignIn(s, factor, extra);
}
async function finishSignIn(s, factor, extra = {}) {
  sfStop();
  if (!DEMO) saveSession(s);
  if (extra.saved) return extra.then ? extra.then() : afterLogin();
  if (!DEMO) {
    if (extra.name) await rpc("update_my_haviko_profile", { p_display_name: extra.name, p_avatar_url: null }).catch(() => {});
    if (extra.provider) await adoptProviderName(s);
    await rpc("touch_haviko_app", { p_app: ctx.app }).catch(() => {});
    notifySignIn(s.access_token);
  }
  if (extra.recovery) return renderNewPassword();
  afterLogin(true);
}

/* ---------- Anmeldung bestätigen (zweiter Schritt) ---------- */
const sf = { s: null, factor: "", info: null, extra: {}, method: "", req: null, poll: 0, tick: 0, fb: null, fbP: null, codeAt: 0 };
const SF_LABEL = { approval: ["Auf einem anderen Gerät bestätigen", "sfPhone"], totp: ["Code aus der Authenticator-App", "key"], backup: ["Backup-Code verwenden", "sfTicket"],
  email_code: ["Code per E-Mail", "mail"], password: ["Mit deinem Passwort", "lock"] };
const sfTarget = () => (handoff ? handoff.app : ctxKey === "studio" ? "studio" : ctx.app || "account");
function sfMethods(info, extra = {}) {
  const i = info || {}, list = [];
  // Neues Passwort nach "Passwort vergessen": bei Konten mit Authenticator verlangt Supabase dafür den Code aus der App
  const pwReset = !!extra.recovery && !!i.totp;
  if (i.approval && Number(i.approvers) > 0 && !pwReset) list.push("approval");
  if (i.totp) list.push("totp");
  if (i.backup && !pwReset) list.push("backup");
  return list;
}
function sfStop() { clearTimeout(sf.poll); clearInterval(sf.tick); sf.poll = 0; sf.tick = 0; }
function renderSecondStep(s, factor, info, extra = {}) {
  Object.assign(sf, { s, factor, info, extra, req: null, fb: null, fbP: null, codeAt: 0 });
  sfLoadFallback();
  const list = sfMethods(info, extra);
  sfShow(list[0]);
}
/* Ausweichwege: die jeweils andere Anmeldeart. Welche erlaubt ist, entscheidet der Server anhand der Sitzung
   (nach Passwort: Code per E-Mail, nach Code per E-Mail: Passwort, nie dieselbe Art zweimal). */
function sfLoadFallback() {
  if (!sf.s) return Promise.resolve();
  const s = sf.s;
  sf.fbP = rpcWith(s.access_token, "haviko_id_second_step_fallback").then((r) => { if (sf.s === s) sf.fb = r || {}; }).catch(() => { if (sf.s === s) sf.fb = {}; });
  return sf.fbP;
}
function sfFallbacks() {
  const f = sf.fb || {}, list = [];
  // "Passwort vergessen" bei Konten mit Authenticator: Supabase verlangt den Code aus der App
  if (sf.extra.recovery && sf.info?.totp) return list;
  if (f.email_code) list.push("email_code");
  if (f.password && !sf.extra.recovery) list.push("password");
  return list;
}
function sfSub(m) {
  if (m === "approval") return "Mit haviko. Studio auf einem deiner Geräte";
  if (m === "totp") return "6-stelliger Code aus deiner App";
  if (m === "backup") return "Einer deiner gespeicherten Codes";
  if (m === "email_code") return `Wir schicken dir einen Code an ${sf.fb?.email_hint || "deine E-Mail-Adresse"}`;
  return "Das Passwort deiner haviko. ID";
}
async function sfChooser() {
  sfStop();
  shell(`
    <button class="back" id="sfback" type="button">${icon("back", 18)}Zurück</button>
    <p class="eyebrow dark">${esc(ctx.product)}</p>
    <h2>Andere Möglichkeit wählen</h2>
    <p class="muted" id="sflead">Wähle, wie du diese Anmeldung bestätigen möchtest.</p>
    <div id="sfopts" class="sf-alts"><div class="sf-wait"><span class="spin" aria-hidden="true"></span></div></div>
    <div class="switch"><button class="link" id="sfcancel" type="button">Abbrechen</button></div>`);
  $("sfback").onclick = () => sfShow(sf.method);
  $("sfcancel").onclick = sfCancel;
  if (!sf.fb) await (sf.fbP || sfLoadFallback());
  const box = $("sfopts"); if (!box) return;
  const list = [...sfMethods(sf.info, sf.extra), ...sfFallbacks()].filter((m) => m !== sf.method);
  if (!list.length) {
    $("sflead")?.remove();
    box.className = "sf-none";
    box.innerHTML = `<div class="sf-none-ic">${icon("help", 22)}</div>
      <p class="sf-none-t">Keine weitere Möglichkeit eingerichtet</p>
      <p class="muted">Unser Support hilft dir gern weiter: <a class="link" href="mailto:support@haviko.de?subject=${encodeURIComponent("Anmeldung bei meiner haviko. ID")}">support@haviko.de</a></p>
      <p class="muted small">Tipp für später: Richte unter Anmeldung und Sicherheit eine Authenticator-App ein und bewahre deine Backup-Codes an einem sicheren Ort auf. Dann kommst du auch ohne dein anderes Gerät jederzeit an dein Konto.</p>`;
    return;
  }
  box.innerHTML = list.map((m) => `<button class="sf-alt" type="button" data-m="${m}">${icon(SF_LABEL[m][1], 18)}<span><b>${SF_LABEL[m][0]}</b><small>${esc(sfSub(m))}</small></span>${icon("chevR", 16)}</button>`).join("");
  box.querySelectorAll("[data-m]").forEach((b) => { b.onclick = () => sfShow(b.dataset.m); });
}
function sfShow(method) {
  sfStop();
  if (sf.req && sf.s && method !== "approval") { rpcWith(sf.s.access_token, "cancel_my_haviko_login_request", { p_id: sf.req.id }).catch(() => {}); sf.req = null; }
  sf.method = method;
  const lead = sf.extra.recovery ? "Bevor du ein neues Passwort festlegst, bestätige bitte, dass du es bist." : "Deine haviko. ID ist zusätzlich geschützt. Bestätige diese Anmeldung.";
  shell(`
    <p class="eyebrow dark">${esc(ctx.product)}</p>
    <h2>Anmeldung bestätigen</h2>
    <p class="muted">${lead}</p>
    <div id="sfbody" class="sf-body"></div>
    <button class="sf-more" id="sfmore" type="button">${icon("help", 18)}<span>Keinen Zugriff? <b>Andere Möglichkeit wählen</b></span>${icon("chevR", 16)}</button>
    ${sf.extra.recovery && sf.info?.totp ? `<p class="muted small sf-hint">Kein Zugriff auf deine Authenticator-App? Melde dich mit einem Code per E-Mail und einem Backup-Code an und entferne die App danach unter Anmeldung und Sicherheit.</p>` : ""}
    <div class="switch"><button class="link" id="sfcancel" type="button">Abbrechen</button></div>`);
  $("sfmore").onclick = sfChooser;
  $("sfcancel").onclick = sfCancel;
  if (method === "approval") sfApproval(); else if (method === "email_code") sfEmailCode(); else if (method === "password") sfPassword(); else sfCode(method);
}
async function sfApproval() {
  const box = $("sfbody");
  box.innerHTML = `<div class="sf-wait"><span class="spin" aria-hidden="true"></span></div>`;
  try {
    // Zurück aus "Andere Möglichkeit wählen": die offene Anfrage gilt weiter
    const reuse = sf.req && Date.parse(sf.req.expires_at) - Date.now() > 15000;
    const r = reuse ? sf.req : await rpcWith(sf.s.access_token, "create_my_haviko_login_request", { p_target: sfTarget(), p_first_factor: sf.factor });
    if (sf.method !== "approval" || !$("sfbody")) return;
    sf.req = r;
    // Mitteilung an die anderen Geräte (Browser mit erlaubten Mitteilungen, App HAVIKO Studio)
    if (!DEMO && !reuse) fetch(`${SUPABASE_URL}/functions/v1/haviko-id-login-push`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${sf.s.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify({ request_id: r.id }) }).catch(() => {});
    const many = Number(r.approvers) > 1;
    box.innerHTML = `
      <div class="sf-number" role="img" aria-label="Zahl ${esc(r.number)}">${esc(r.number)}</div>
      <p class="sf-text">Öffne haviko. Studio auf ${many ? "einem deiner anderen Geräte" : "deinem anderen Gerät"} und tippe dort auf diese Zahl.</p>
      <p class="sf-status"><span class="sf-dot" aria-hidden="true"></span><span>Warte auf Bestätigung</span><span class="sf-time" id="sftime"></span></p>
      <p class="err" id="err" role="alert"></p>`;
    sfCountdown();
    sf.poll = setTimeout(sfPoll, 2000);
  } catch (e) {
    const m = String(e?.message || "");
    if (/no_approver|approvals_off/.test(m)) {
      // Kein anderes Gerät mehr: dann reicht der erste Schritt (niemand sperrt sich aus)
      const info = await rpcWith(sf.s.access_token, "haviko_id_second_step").catch(() => null);
      if (info?.ok) return sfDone();
      sf.info = { ...(info || sf.info), approval: false };
      const list = sfMethods(sf.info, sf.extra);
      if (list.length) return sfShow(list[0]);
    }
    box.innerHTML = `<p class="err" role="alert">${/rate_limited/.test(m) ? "Zu viele Anfragen. Bitte warte ein paar Minuten oder nutze eine andere Möglichkeit." : "Die Anfrage konnte nicht gesendet werden. Bitte versuche es noch einmal."}</p>
      <button class="secondary block sf-again" id="sfagain" type="button">Noch einmal senden</button>`;
    $("sfagain").onclick = sfApproval;
  }
}
function sfCountdown() {
  const until = Date.parse(sf.req?.expires_at) || Date.now() + 180000;
  const draw = () => {
    const left = Math.max(0, Math.round((until - Date.now()) / 1000));
    const t = $("sftime"); if (t) t.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    if (!left) sfEnded("expired");
  };
  draw();
  sf.tick = setInterval(draw, 1000);
}
async function sfPoll() {
  if (!sf.req || sf.method !== "approval") return;
  try {
    const r = await rpcWith(sf.s.access_token, "my_haviko_login_request_status", { p_id: sf.req.id });
    if (r?.ok) return sfDone();
    if (r && r.status && r.status !== "pending") return sfEnded(r.status, r.reason);
  } catch {}
  if (sf.req && sf.method === "approval") sf.poll = setTimeout(sfPoll, document.hidden ? 4000 : 2000);
}
function sfEnded(status, reason) {
  sfStop();
  sf.req = null;
  if (status === "reported") {
    // Auf einem anderen Gerät mit "Das war ich nicht" abgelehnt: diese Sitzung ist beendet
    if (sf.extra.saved) clearSession();
    sf.s = null;
    shell(`
      <div class="sf-ended-ic bad">${icon("close", 26)}</div>
      <h2>Anmeldung abgelehnt</h2>
      <p class="muted">Die Anmeldung wurde auf einem deiner Geräte abgelehnt. Wenn du das warst, melde dich einfach noch einmal an.</p>
      <button class="primary" id="again" type="button">Zur Anmeldung</button>`);
    $("again").onclick = renderLogin;
    return;
  }
  const box = $("sfbody"); if (!box) return;
  const text = status === "denied"
    ? (reason === "wrong_number" ? "Auf deinem anderen Gerät wurde eine andere Zahl gewählt. Sende eine neue Anfrage und tippe dort auf die Zahl, die hier steht." : "Die Anmeldung wurde auf deinem anderen Gerät abgelehnt.")
    : status === "expired" ? "Die Anfrage ist abgelaufen." : "Die Anfrage wurde beendet.";
  box.innerHTML = `<div class="sf-ended">${icon(status === "expired" ? "sfClock" : "close", 20)}<p>${esc(text)}</p></div>
    <button class="primary" id="sfagain" type="button">Neue Anfrage senden</button>`;
  $("sfagain").onclick = sfApproval;
}
function sfCode(method) {
  const totp = method === "totp";
  $("sfbody").innerHTML = `
    <form id="sff" novalidate>
      <label class="field">${totp ? "Code aus der Authenticator-App" : "Backup-Code"}
        <input id="sfcode" class="code${totp ? "" : " backup"}" ${totp ? 'inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code"' : 'maxlength="11" placeholder="XXXXX-XXXXX" autocapitalize="characters" autocomplete="off" spellcheck="false"'} required></label>
      <button class="primary" id="sfgo" type="submit">Bestätigen</button>
      <p class="err" id="err" role="alert"></p>
    </form>
    ${totp ? "" : `<p class="muted small sf-note">Jeder Backup-Code gilt nur einmal.</p>`}`;
  const inp = $("sfcode");
  inp.oninput = totp
    ? () => { inp.value = inp.value.replace(/\D/g, "").slice(0, 6); if (inp.value.length === 6) $("sff").requestSubmit(); }
    : () => { const raw = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10); inp.value = raw.length > 5 ? `${raw.slice(0, 5)}-${raw.slice(5)}` : raw; };
  $("sff").onsubmit = async (e) => {
    e.preventDefault();
    const code = inp.value.trim().toUpperCase(), err = $("err"), btn = $("sfgo");
    err.textContent = "";
    if (totp ? !/^\d{6}$/.test(code) : !/^[A-Z0-9]{5}-?[A-Z0-9]{5}$/.test(code)) { err.textContent = totp ? "Bitte gib den 6-stelligen Code aus der App ein." : "Bitte gib einen Backup-Code ein, zum Beispiel ABCDE-FGHJK."; return; }
    if (btn.disabled) return;
    btn.disabled = true; btn.textContent = "Wird geprüft …";
    try {
      // Supabase-MFA nur, wenn nötig: bei "Passwort vergessen" (Supabase verlangt dann aal2) oder verschlüsseltem Geheimnis
      if (totp && (sf.info?.native_only || sf.extra.recovery)) { sf.s = await nativeVerify(sf.s, code); return sfDone(); }
      const r = await rpcWith(sf.s.access_token, "verify_my_haviko_second_factor", { p_code: code });
      if (r?.ok) return sfDone();
      if (r?.reason === "native" && totp) { sf.info = { ...sf.info, native_only: true }; sf.s = await nativeVerify(sf.s, code); return sfDone(); }
      err.textContent = r?.reason === "rate_limited" ? "Zu viele Versuche. Bitte warte 15 Minuten oder nutze eine andere Möglichkeit."
        : totp ? "Der Code stimmt nicht. Nimm den aktuellen Code aus der App." : "Dieser Backup-Code stimmt nicht oder wurde schon verwendet.";
    } catch (e2) {
      err.textContent = /invalid|verification|code/i.test(`${e2?.code} ${e2?.message}`) ? "Der Code stimmt nicht. Nimm den aktuellen Code aus der App." : "Das hat nicht geklappt. Bitte versuche es noch einmal.";
    }
    btn.disabled = false; btn.textContent = "Bestätigen"; inp.select();
  };
  inp.focus();
}
// Ausweichweg prüfen (Server: richtige Art, Bremse, Freigabe-Anfrage wird abgebrochen, Sicherheits-Mail)
async function sfFallbackVerify(method, secret, err, btn) {
  btn.disabled = true; btn.textContent = "Wird geprüft …";
  try {
    const r = await rpcWith(sf.s.access_token, "verify_my_haviko_fallback", { p_method: method, p_secret: secret });
    if (r?.ok) return sfDone();
    err.textContent = r?.reason === "rate_limited" ? "Zu viele Versuche. Bitte warte 15 Minuten oder nutze eine andere Möglichkeit."
      : r?.reason === "expired" ? "Der Code ist abgelaufen oder wurde zu oft falsch eingegeben. Fordere einen neuen an."
      : r?.reason === "not_allowed" ? "Diese Möglichkeit passt nicht zu deiner Anmeldung. Bitte wähle eine andere."
      : method === "password" ? "Das Passwort stimmt nicht." : "Der Code stimmt nicht. Nimm den Code aus der neuesten E-Mail.";
  } catch {
    err.textContent = "Das hat nicht geklappt. Bitte versuche es noch einmal.";
  }
  btn.disabled = false; btn.textContent = "Bestätigen";
}
async function sfSendCode() {
  const info = $("sfinfo"), err = $("err"), again = $("sfresend");
  if (!info) return;
  err.textContent = ""; if (again) again.disabled = true;
  info.textContent = "Code wird gesendet …";
  let r = { sent: true };
  if (!DEMO) {
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/haviko-id-notify`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${sf.s.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify({ event: "fallback_code" }) });
      r = await res.json().catch(() => ({ sent: false }));
    } catch { r = { sent: false }; }
  }
  if (sf.method !== "email_code" || !$("sfinfo")) return;
  if (again) again.disabled = false;
  if (r?.sent) {
    sf.codeAt = Date.now();
    info.innerHTML = `Wir haben dir einen Code an <b>${esc(sf.fb?.email_hint || "deine E-Mail-Adresse")}</b> geschickt. Er ist 10 Minuten gültig.`;
    $("sfcode")?.focus();
    return;
  }
  if (r?.reason === "already") return sfDone();
  info.textContent = "";
  err.textContent = r?.reason === "rate_limited" ? "Zu viele Codes angefordert. Bitte warte ein paar Minuten oder nutze eine andere Möglichkeit."
    : r?.reason === "not_allowed" ? "Diese Möglichkeit passt nicht zu deiner Anmeldung. Bitte wähle eine andere."
    : "Der Code konnte nicht gesendet werden. Bitte versuche es noch einmal.";
}
function sfEmailCode() {
  $("sfbody").innerHTML = `
    <p class="sf-info" id="sfinfo"></p>
    <form id="sff" novalidate>
      <label class="field">Code aus der E-Mail<input id="sfcode" class="code" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code" required></label>
      <button class="primary" id="sfgo" type="submit">Bestätigen</button>
      <p class="err" id="err" role="alert"></p>
    </form>
    <p class="sf-note"><button class="link" id="sfresend" type="button">Neuen Code senden</button></p>`;
  const inp = $("sfcode");
  inp.oninput = () => { inp.value = inp.value.replace(/\D/g, "").slice(0, 6); if (inp.value.length === 6) $("sff").requestSubmit(); };
  $("sfresend").onclick = sfSendCode;
  $("sff").onsubmit = (e) => {
    e.preventDefault();
    const err = $("err"), btn = $("sfgo"); err.textContent = "";
    if (!/^\d{6}$/.test(inp.value)) { err.textContent = "Bitte gib den 6-stelligen Code aus der E-Mail ein."; return; }
    if (!btn.disabled) sfFallbackVerify("email_code", inp.value, err, btn).then(() => { if ($("sfcode")) inp.select(); });
  };
  // Code nur neu senden, wenn noch keiner unterwegs ist (sonst gilt der letzte weiter)
  if (sf.codeAt && Date.now() - sf.codeAt < 9 * 60000) {
    $("sfinfo").innerHTML = `Wir haben dir einen Code an <b>${esc(sf.fb?.email_hint || "deine E-Mail-Adresse")}</b> geschickt. Er ist 10 Minuten gültig.`;
    inp.focus();
  } else sfSendCode();
}
function sfPassword() {
  $("sfbody").innerHTML = `
    <form id="sff" novalidate>
      <input type="email" autocomplete="username" value="${esc(state.email || sf.s?.user?.email || "")}" hidden>
      <label class="field">Passwort deiner haviko. ID<span class="pw"><input id="sfpw" type="password" autocomplete="current-password" maxlength="${PW_MAX}" required>${eyeBtn("sfeye")}</span></label>
      <button class="primary" id="sfgo" type="submit">Bestätigen</button>
      <p class="err" id="err" role="alert"></p>
    </form>`;
  bindEye("sfeye", ["sfpw"]);
  const pw = $("sfpw");
  $("sff").onsubmit = (e) => {
    e.preventDefault();
    const err = $("err"), btn = $("sfgo"); err.textContent = "";
    if (!pw.value) { err.textContent = "Bitte gib dein Passwort ein."; pw.focus(); return; }
    if (!btn.disabled) sfFallbackVerify("password", pw.value, err, btn).then(() => { if ($("sfpw")) pw.select(); });
  };
  pw.focus();
}
// Code über Supabase-MFA prüfen (ergibt eine Sitzung mit aal2)
async function nativeVerify(s, code) {
  if (DEMO) return s;
  const u = await authReq("GET", "user", undefined, s.access_token);
  const f = (u?.factors || []).find((x) => x.factor_type === "totp" && x.status === "verified");
  if (!f) throw new Error("no_factor");
  const ch = await authReq("POST", `factors/${f.id}/challenge`, {}, s.access_token);
  const v = await authReq("POST", `factors/${f.id}/verify`, { challenge_id: ch.id, code }, s.access_token);
  v.expires_at = Math.floor(Date.now() / 1000) + Number(v.expires_in || 3600);
  return v;
}
function sfDone() {
  sfStop();
  sf.req = null;
  const { s, factor, extra } = sf;
  finishSignIn(s, factor, extra);
}
function sfCancel() {
  sfStop();
  const s = sf.s;
  if (s && sf.req) rpcWith(s.access_token, "cancel_my_haviko_login_request", { p_id: sf.req.id }).catch(() => {});
  if (s && !DEMO) authReq("POST", "logout?scope=local", undefined, s.access_token).catch(() => {});
  if (sf.extra.saved) clearSession();
  Object.assign(sf, { s: null, req: null, extra: {}, fb: null, fbP: null, codeAt: 0 });
  renderLogin();
}

/* ---------- Mit Passwort anmelden ---------- */
const PW_MIN = 10, PW_MAX = 72;
const eyeBtn = (id) => `<button class="pw-eye" id="${id}" type="button" aria-label="Passwort anzeigen" aria-pressed="false">${icon("sfEye", 18)}</button>`;
function bindEye(btnId, inputIds) {
  const b = $(btnId); if (!b) return;
  b.onclick = () => {
    const show = $(inputIds[0]).type === "password";
    inputIds.forEach((id) => { const el = $(id); if (el) el.type = show ? "text" : "password"; });
    b.innerHTML = icon(show ? "sfEyeOff" : "sfEye", 18);
    b.setAttribute("aria-pressed", String(show));
    b.setAttribute("aria-label", show ? "Passwort verbergen" : "Passwort anzeigen");
  };
}
function passwordLoginError(e) {
  const m = `${e?.code || ""} ${e?.message || ""}`;
  if (e?.status === 429 || /rate|too many/i.test(m)) return "Zu viele Versuche. Bitte warte ein paar Minuten.";
  if (/invalid_credentials|invalid login credentials/i.test(m)) return "E-Mail-Adresse oder Passwort stimmt nicht. Noch kein Passwort festgelegt? Melde dich mit einem Code an.";
  if (/email_not_confirmed|not confirmed/i.test(m)) return "Bitte bestätige zuerst deine E-Mail-Adresse. Melde dich dazu einmal mit einem Code an.";
  if (isBanned(e)) return BANNED_TEXT;
  return "Die Anmeldung hat nicht geklappt. Bitte versuche es noch einmal.";
}
function renderPassword() {
  if (STUDIO_HOST && !DEMO) { goToLoginHost("&mode=password"); return; }
  state.mode = "password";
  shell(`
    <button class="back" id="back" type="button">${icon("back", 18)}Zurück</button>
    <p class="eyebrow dark">${esc(ctx.product)}</p>
    <h2>Mit Passwort anmelden</h2>
    <form id="f" novalidate>
      <label class="field">E-Mail-Adresse<input id="email" type="email" autocomplete="username" inputmode="email" required value="${esc(state.email)}"></label>
      <label class="field">Passwort<span class="pw"><input id="pw" type="password" autocomplete="current-password" maxlength="${PW_MAX}" required>${eyeBtn("eye")}</span></label>
      <button class="primary" id="go" type="submit">Anmelden</button>
      <p class="err" id="err" role="alert"></p>
    </form>
    <div class="pw-links"><button class="link" id="forgot" type="button">Passwort vergessen?</button><button class="link" id="toCode" type="button">Code per E-Mail</button></div>
    <div class="switch">Noch keine haviko. ID? <button class="link" id="toRegister" type="button">Konto erstellen</button></div>`);
  bindEye("eye", ["pw"]);
  $("back").onclick = renderLogin;
  $("toCode").onclick = () => { state.email = $("email").value.trim().toLowerCase(); renderLogin(); };
  $("forgot").onclick = () => { state.email = $("email").value.trim().toLowerCase(); renderForgot(); };
  $("toRegister").onclick = renderRegister;
  $("f").onsubmit = async (e) => {
    e.preventDefault();
    const email = $("email").value.trim().toLowerCase(), pw = $("pw"), err = $("err"), btn = $("go");
    err.textContent = "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = "Bitte gib eine gültige E-Mail-Adresse ein."; return; }
    if (!pw.value) { err.textContent = "Bitte gib dein Passwort ein."; pw.focus(); return; }
    state.email = email;
    btn.disabled = true; btn.textContent = "Anmelden …";
    try {
      const s = DEMO ? demoSession() : await auth("token?grant_type=password", { email, password: pw.value });
      pw.value = "";
      await afterFirstFactor(s, "password");
    } catch (e2) {
      err.textContent = passwordLoginError(e2);
      btn.disabled = false; btn.textContent = "Anmelden";
      pw.focus(); pw.select();
    }
  };
  (state.email ? $("pw") : $("email")).focus();
}

/* ---------- Passwort vergessen ----------
   Supabase schickt einen Link (PKCE). Er führt zurück auf login.haviko.de/id/?code=..; der geheime verifier liegt nur in
   diesem Browser. Danach: zweiter Schritt (falls eingerichtet) und neues Passwort. */
const RECOVERY_KEY = "haviko-id-recovery";
function renderForgot(msg = "") {
  if (STUDIO_HOST && !DEMO) { goToLoginHost("&mode=forgot"); return; }
  state.mode = "forgot";
  shell(`
    <button class="back" id="back" type="button">${icon("back", 18)}Zurück</button>
    <p class="eyebrow dark">${esc(ctx.product)}</p>
    <h2>Passwort zurücksetzen</h2>
    <p class="muted">Gib die E-Mail-Adresse deiner haviko. ID ein. Wir schicken dir einen Link, mit dem du ein neues Passwort festlegst.</p>
    <form id="f" novalidate>
      <label class="field">E-Mail-Adresse<input id="email" type="email" autocomplete="email" inputmode="email" required value="${esc(state.email)}"></label>
      <button class="primary" id="go" type="submit">Link senden</button>
      <p class="err" id="err" role="alert">${esc(msg)}</p>
    </form>
    <div class="switch">Wieder eingefallen? <button class="link" id="toPw" type="button">Mit Passwort anmelden</button></div>`);
  $("back").onclick = renderPassword;
  $("toPw").onclick = renderPassword;
  $("f").onsubmit = async (e) => {
    e.preventDefault();
    const email = $("email").value.trim().toLowerCase(), err = $("err"), btn = $("go");
    err.textContent = "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = "Bitte gib eine gültige E-Mail-Adresse ein."; return; }
    state.email = email;
    btn.disabled = true; btn.textContent = "Wird gesendet …";
    try {
      if (!DEMO) {
        const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
        const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
        await authReq("POST", `recover?redirect_to=${encodeURIComponent(ID_LOGIN_URL)}`, { email, code_challenge: challenge, code_challenge_method: "s256" });
        localStorage.setItem(RECOVERY_KEY, JSON.stringify({ verifier, t: Date.now() }));
      }
      renderForgotSent();
    } catch (e2) {
      err.textContent = e2?.status === 429 || /rate|seconds|security purposes/i.test(String(e2?.message)) ? "Bitte warte kurz, bevor du einen neuen Link anforderst." : "Der Link konnte nicht gesendet werden. Bitte versuche es noch einmal.";
      btn.disabled = false; btn.textContent = "Link senden";
    }
  };
  $("email").focus();
}
function renderForgotSent() {
  shell(`
    <div class="sent-ic">${icon("sfMail", 26)}</div>
    <h2>Schau in dein Postfach</h2>
    <p class="muted">Wenn es zu <b>${esc(state.email)}</b> eine haviko. ID gibt, bekommst du gleich eine E-Mail mit einem Link. Öffne ihn auf diesem Gerät in diesem Browser.</p>
    <p class="muted small">Keine E-Mail da? Schau auch im Spam-Ordner nach.</p>
    <div class="switch"><button class="link" id="again" type="button">Neuen Link senden</button></div>`);
  $("again").onclick = () => renderForgot();
}
async function finishRecovery() {
  let saved = null; try { saved = JSON.parse(localStorage.getItem(RECOVERY_KEY) || "null"); } catch {}
  const code = params.get("code"), error = params.get("error");
  if (!saved || (!code && !error) || sessionStorage.getItem(OAUTH_KEY)) return null;
  localStorage.removeItem(RECOVERY_KEY);
  const clean = new URLSearchParams(location.search);
  ["code", "error", "error_code", "error_description", "state"].forEach((k) => clean.delete(k));
  history.replaceState(null, "", location.pathname + (clean.toString() ? `?${clean}` : "") + location.hash);
  const expired = "Der Link ist abgelaufen oder wurde schon benutzt. Fordere hier einen neuen an.";
  if (error || !code || Date.now() - saved.t > 24 * 3600 * 1000) return { error: expired, forgot: true };
  try {
    return { session: await auth("token?grant_type=pkce", { auth_code: code, code_verifier: saved.verifier }), factor: "recovery", extra: { recovery: true } };
  } catch {
    return { error: expired, forgot: true };
  }
}

/* ---------- Neues Passwort ---------- */
function pwProblem(p1, p2) {
  if (p1.length < PW_MIN) return `Das Passwort muss mindestens ${PW_MIN} Zeichen lang sein.`;
  if (p1.length > PW_MAX) return `Das Passwort darf höchstens ${PW_MAX} Zeichen lang sein.`;
  if (/^(.)\1+$/.test(p1)) return "Bitte wähle ein Passwort, das nicht nur aus einem Zeichen besteht.";
  if (p2 !== undefined && p1 !== p2) return "Die beiden Passwörter stimmen nicht überein.";
  return "";
}
function pwScore(p) {
  let n = 0;
  if (p.length >= PW_MIN) n++;
  if (p.length >= 14) n++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) n++;
  if (/\d/.test(p)) n++;
  if (/[^A-Za-z0-9]/.test(p)) n++;
  return p.length < PW_MIN ? Math.min(n, 1) : n;
}
function bindMeter(inputId, meterId) {
  const inp = $(inputId), m = $(meterId); if (!inp || !m) return;
  const draw = () => {
    const v = inp.value, sc = pwScore(v);
    const lvl = !v ? "" : v.length < PW_MIN ? "low" : sc >= 4 ? "high" : sc >= 3 ? "mid" : "low";
    m.dataset.l = lvl;
    m.querySelector("span").textContent = !v ? `Mindestens ${PW_MIN} Zeichen` : v.length < PW_MIN ? `Noch ${PW_MIN - v.length} Zeichen` : lvl === "high" ? "Stark" : lvl === "mid" ? "Gut" : "Schwach: länger oder mit Zahlen und Zeichen ist besser";
  };
  inp.addEventListener("input", draw); draw();
}
const meterHtml = (id) => `<div class="pw-meter" id="${id}"><i><b></b></i><span></span></div>`;
function passwordUpdateError(e) {
  const m = `${e?.code || ""} ${e?.message || ""}`;
  if (/same_password|different from the old/i.test(m)) return "Das ist dein bisheriges Passwort. Bitte wähle ein neues.";
  if (/weak_password|pwned|known|weak/i.test(m)) return "Dieses Passwort ist zu leicht zu erraten. Wähle ein längeres mit Buchstaben, Zahlen und Zeichen.";
  if (/should be at least|too short/i.test(m)) return "Das Passwort ist zu kurz.";
  if (/insufficient_aal|aal2/i.test(m)) return "Bitte bestätige zuerst mit dem Code aus deiner Authenticator-App.";
  if (/current_password_mismatch/i.test(m)) return "Das aktuelle Passwort stimmt nicht.";
  if (/reauthentication_not_valid|nonce/i.test(m)) return "Der Bestätigungscode ist falsch oder abgelaufen.";
  if (e?.status === 429 || /rate|too many/i.test(m)) return "Zu viele Versuche. Bitte warte ein paar Minuten.";
  return "Das Passwort konnte nicht gespeichert werden. Bitte versuche es noch einmal.";
}
function renderNewPassword() {
  shell(`
    <p class="eyebrow dark">haviko. ID</p>
    <h2>Neues Passwort festlegen</h2>
    <p class="muted">Mindestens ${PW_MIN} Zeichen. Nach dem Speichern wirst du auf deinen anderen Geräten abgemeldet.</p>
    <form id="f" novalidate>
      <input type="email" autocomplete="username" value="${esc(state.email)}" hidden>
      <label class="field">Neues Passwort<span class="pw"><input id="pw1" type="password" autocomplete="new-password" maxlength="${PW_MAX}" required>${eyeBtn("eye")}</span></label>
      ${meterHtml("meter")}
      <label class="field">Passwort wiederholen<input id="pw2" type="password" autocomplete="new-password" maxlength="${PW_MAX}" required></label>
      <div id="nonce"></div>
      <button class="primary" id="go" type="submit">Passwort speichern</button>
      <p class="err" id="err" role="alert"></p>
    </form>
    <div class="switch"><button class="link" id="later" type="button">Später festlegen</button></div>`);
  bindEye("eye", ["pw1", "pw2"]);
  bindMeter("pw1", "meter");
  $("later").onclick = () => afterLogin(true);
  $("f").onsubmit = async (e) => {
    e.preventDefault();
    const p1 = $("pw1").value, p2 = $("pw2").value, err = $("err"), btn = $("go");
    err.textContent = "";
    const bad = pwProblem(p1, p2); if (bad) { err.textContent = bad; return; }
    const nonce = $("nonceIn")?.value.trim();
    btn.disabled = true; btn.textContent = "Wird gespeichert …";
    try {
      if (!DEMO) {
        await ensureSession();
        await authReq("PUT", "user", nonce ? { password: p1, nonce } : { password: p1 }, state.session.access_token);
        rpc("note_my_haviko_account_change", { p_kind: "password_changed", p_provider: null }).catch(() => {});
      }
      $("pw1").value = ""; $("pw2").value = "";
      toast("Passwort gespeichert");
      setTimeout(() => afterLogin(true), 700);
    } catch (e2) {
      if (/reauthentication_needed/.test(`${e2?.code} ${e2?.message}`) && !nonce) {
        // Supabase verlangt eine zusätzliche Bestätigung per E-Mail-Code
        await authReq("GET", "reauthenticate", undefined, state.session.access_token).catch(() => {});
        $("nonce").innerHTML = `<label class="field">Bestätigungscode aus der E-Mail<input id="nonceIn" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="000000"></label>`;
        err.textContent = "Wir haben dir einen Bestätigungscode geschickt. Gib ihn ein und speichere noch einmal.";
        $("nonceIn").focus();
      } else err.textContent = passwordUpdateError(e2);
      btn.disabled = false; btn.textContent = "Passwort speichern";
    }
  };
  $("pw1").focus();
}

/* ---------- Anmeldedienst verbinden (aus Konto > Verknüpfte Konten) ----------
   ?link=<dienst>&next=<zurück>. Google direkt (ID-Token mit link_identity, keine zusätzliche Einstellung nötig),
   andere Dienste über Supabase (verlangt "Manual linking" in Supabase). */
const LINK = LOGIN_HOST || DEMO ? params.get("link") : null;
function linkErrorText(e, name) {
  const m = `${e?.code || ""} ${e?.message || ""}`;
  if (/manual_linking_disabled|manual linking/i.test(m)) return `${name} kann gerade nicht verbunden werden. Bitte versuche es später noch einmal.`;
  if (/another user/i.test(m)) return `Dieses ${name}-Konto gehört schon zu einer anderen haviko. ID.`;
  if (/identity_already_exists|already linked/i.test(m)) return `Dieses ${name}-Konto ist bereits mit deiner haviko. ID verbunden.`;
  if (/email_exists|already registered/i.test(m)) return `Die E-Mail-Adresse dieses ${name}-Kontos gehört schon zu einer anderen haviko. ID.`;
  if (/not enabled|unsupported provider|provider_disabled/i.test(m)) return `${name} ist für die Anmeldung noch nicht verfügbar.`;
  return `${name} konnte nicht verbunden werden. Bitte versuche es noch einmal.`;
}
async function startLink(provider) {
  if (!OAUTH.some((o) => o.key === provider)) return afterLogin();
  const name = providerName(provider);
  nextURL(); // Ziel merken (zurück zu Verknüpfte Konten)
  shell(`
    <p class="eyebrow dark">haviko. ID</p>
    <h2>${esc(name)} verbinden</h2>
    <p class="muted">Du wirst zu ${esc(name)} weitergeleitet. Danach kannst du dich auch mit ${esc(name)} bei deiner haviko. ID anmelden.</p>
    <div class="handoff-wait"><span class="spin" aria-hidden="true"></span></div>`);
  if (DEMO) return;
  if (provider === "google" && googleDirect) { state.mode = "link"; return startGoogle(); }
  try {
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
    const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
    sessionStorage.setItem(OAUTH_KEY, JSON.stringify({ verifier, provider, mode: "link", t: Date.now() }));
    const q = new URLSearchParams({ provider, redirect_to: location.origin + location.pathname, code_challenge: challenge, code_challenge_method: "s256", skip_http_redirect: "true" });
    if (provider === "azure") q.set("scopes", "email");
    const v = await authReq("GET", `user/identities/authorize?${q}`, undefined, state.session.access_token);
    if (!v?.url) throw new Error("no_url");
    location.assign(v.url);
  } catch (e) {
    sessionStorage.removeItem(OAUTH_KEY);
    renderLinkResult(provider, linkErrorText(e, name));
  }
}
function renderLinkResult(provider, errorText = "") {
  const name = providerName(provider);
  const back = nextURL() || `${ID_URL}#verknuepft`;
  sessionStorage.removeItem("haviko-id-next");
  sessionStorage.removeItem("haviko-id-from");
  shell(`
    <div class="sf-ended-ic ${errorText ? "bad" : "ok"}">${icon(errorText ? "close" : "check", 26)}</div>
    <h2>${errorText ? `${esc(name)} nicht verbunden` : `${esc(name)} ist verbunden`}</h2>
    <p class="muted">${errorText ? esc(errorText) : `Du kannst dich jetzt auch mit ${esc(name)} bei deiner haviko. ID anmelden.`}</p>
    <a class="primary block" href="${esc(back)}">Zurück zu deinem Konto</a>`);
  if (!errorText && !DEMO) setTimeout(() => location.replace(back), 1600);
}

/* ---------- Zurück in die App (Anmeldefenster) ---------- */
const handoffApp = () => HANDOFF_APPS[handoff?.app] || "die App";
async function renderHandoffConfirm() {
  const prof = await rpc("my_haviko_id").catch(() => null);
  shell(`
    <p class="eyebrow dark">${esc(ctx.product)}</p>
    <h2>Weiter zu ${esc(handoffApp())}</h2>
    <p class="muted">Du bist mit deiner haviko. ID angemeldet${prof?.email ? ` als <b>${esc(prof.display_name || prof.email)}</b>${prof.display_name ? ` (${esc(prof.email)})` : ""}` : ""}.</p>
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
    if (/second_factor_required/.test(String(e?.message))) {
      const info = await rpc("haviko_id_second_step").catch(() => null);
      if (info && info.ok === false) return renderSecondStep(state.session, "session", info, { saved: true, then: completeHandoff });
    }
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
  account: "Dein Konto für alle haviko.-Apps"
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
const shortName = (t) => t.replace(/^(?:haviko\.|Haviko|HAVIKO) /, "");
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
      <a class="slogo" href="#start" aria-label="haviko. Studio, Startseite"><img class="wm" src="./haviko-wordmark-forest.svg?v=3" alt="haviko." width="102" height="24"><span class="capsule soft">${ID_HOST ? "ID" : "Studio"}</span></a>
      <nav class="tabs" aria-label="Studio">${MAIN_NAV.map(([k, t]) => `<a href="#${k}" data-v="${k}">${esc(t)}</a>`).join("")}</nav>
      <div class="bar-r">
        <a class="ibtn" href="#store" id="searchBtn" aria-label="Apps suchen" title="Apps suchen">${icon("search", 20)}</a>
        <button class="ibtn" id="gridBtn" type="button" aria-haspopup="menu" aria-label="Apps schnell öffnen" title="Apps schnell öffnen">${icon("grid", 19)}</button>
        <button class="me" id="avBtn" type="button" aria-haspopup="menu" aria-label="Profil und Konto" title="${esc(p.display_name || "haviko. ID")}"><span class="av">${avatarHtml(p)}</span></button>
      </div>
    </div></header>
    <main class="page" id="view" tabindex="-1"></main>
    <footer class="sfoot"><div class="sfoot-in">
      <span class="sfoot-brand"><img class="wm" src="./haviko-wordmark-forest.svg?v=3" alt="haviko." width="68" height="16">Eine haviko. ID für alle Apps</span>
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
function copyId() { navigator.clipboard?.writeText(state.profile.haviko_id).then(() => toast("haviko. ID kopiert")); }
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
  openPop("me", `<div class="me-head"><span class="av">${avatarHtml(p)}</span><b>${esc(p.display_name || "Deine haviko. ID")}</b><em>${esc(p.email)}</em>
      <button class="idpill" type="button" data-pop-copy title="haviko. ID kopieren">${esc(p.haviko_id)}${icon("copy", 14)}</button>
      <a class="primary" role="menuitem" href="#daten">haviko. ID verwalten</a></div>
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
    if (!DEMO && state.session) {
      if (everywhere) await fetch(`${SUPABASE_URL}/auth/v1/logout?scope=global`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${state.session.access_token}` } });
      // Sitzungsdienst: beendet diese Sitzung und löscht auch das HttpOnly-Cookie. Nicht erreichbar: wie bisher direkt.
      const api = await sessionApi("logout");
      if (!api && !everywhere) await fetch(`${SUPABASE_URL}/auth/v1/logout`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${state.session.access_token}` } });
    }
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
  document.title = v === "start" ? "haviko. Studio" : `${TITLES[v]} · ${ID_HOST ? "haviko. ID" : "haviko. Studio"}`;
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
  <span class="disco-t"><b>haviko. ${esc(p.name)}</b><em>${esc(p.tagline)}</em><small>${esc(catLabel(p.category))}</small></span></a>`;
const packCard = (pk) => {
  const apps = pk.apps.map(productByKey).filter(Boolean);
  return `<a class="pk" href="https://${pk.host}/"><span class="pk-ic">${icon(pk.icon, 26)}</span><b>${esc(shortName(pk.name))}</b><em>${esc(pk.tagline)}</em>
    <span class="pk-apps">${apps.slice(0, 5).map((a) => `<i class="t-${a.category} pi-${a.key}" title="haviko. ${esc(a.name)}">${icon(a.icon, 14)}</i>`).join("")}${apps.length > 5 ? `<i class="more">+${apps.length - 5}</i>` : ""}</span></a>`;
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
      return `<article class="slide t-${p.category} pi-${p.key}${i ? "" : " on"}" aria-roledescription="Folie" aria-label="${i + 1} von ${list.length}: haviko. ${esc(p.name)}"${i ? " inert" : ""}>
        <div class="slide-t">
          <span class="slide-mic" aria-hidden="true">${icon(p.icon, 26)}</span>
          <p class="kicker">${icon("sparkle", 14)}Vorgestellt · ${esc(catLabel(p.category))}</p>
          <h2>haviko. ${esc(p.name)}</h2>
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
      <div class="dots">${list.map((p, i) => `<button type="button" class="dot${i ? "" : " on"}" data-go="${i}" aria-label="haviko. ${esc(p.name)} zeigen"></button>`).join("")}</div>
      <button class="sbtn" type="button" data-step="1" aria-label="Nächste App">${icon("chevR", 18)}</button></div>
  </section>`;
}
function hintsHtml() {
  const p = state.profile, ready = !!(state.ov && state.rest);
  const sugg = state.rest?.suggestions || [];
  const sites = (state.ov?.workspaces || []).reduce((a, w) => a + Number(w.sites || 0), 0);
  const tips = [];
  if (sugg.length) tips.push(["fork", `${sugg[0].name} gefunden`, "Ein Restaurant mit deiner bestätigten E-Mail-Adresse. Verbinde es mit deiner haviko. ID.", "Verbinden", "#business"]);
  if (!p.avatar_url) tips.push(["camera", "Profilbild hinzufügen", "Dann erkennen dich alle haviko.-Apps auf einen Blick.", "Hinzufügen", "edit"]);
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
      <p class="foot">haviko. Business ist eine eigene Plattform für Restaurants und gehört zu keinem Paket.</p></section>` : ""}`;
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
        <b>${esc(p.display_name || "Deine haviko. ID")}</b><em>${esc(p.email)}</em>
        <button class="idpill" data-copy-id type="button" title="haviko. ID kopieren">${esc(p.haviko_id)}${icon("copy", 14)}</button></div>
      <nav class="acc-nav" aria-label="Konto">${ACCOUNT_NAV.map(([k, t, ic]) => `<a href="#${k}"${k === v ? ' class="on" aria-current="page"' : ""}>${icon(ic, 18)}<span>${esc(t)}</span>${count[k] ? `<i>${count[k]}</i>` : ""}${k === "business" && dot ? '<i class="dot"></i>' : ""}</a>`).join("")}
        <button type="button" class="acc-out" data-signout>${icon("logout", 18)}<span>Abmelden</span></button></nav>
    </aside>
    <div class="acc-main"><p class="eyebrow dark">Konto · haviko. ID</p><h1>${esc(TITLES[v])}</h1>${body}</div>
  </div>`;
}

/* ---------- Meine Dateien (in der HAVIKO ID gesicherte Dateien der Apps) ---------- */
const libState = { app: "alle", q: "" };
const fmtSize = (b) => (b < 1024 ? `${b} B` : b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1).replace(".", ",")} MB`);
const fileLink = (f) => `https://${f.app}.haviko.de/#${encodeURIComponent(f.local_id)}`;
const fileIc = (f, size = 20) => { const p = productByKey(f.app); return `<span class="app-ic sm t-${p?.category || "office"} pi-${esc(f.app)}">${icon(p?.icon || "docs", size)}</span>`; };
const fileMeta = (f) => `haviko. ${esc(productByKey(f.app)?.name || f.app)} · ${esc(relative(f.updated))}`;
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
        <div><p class="eyebrow">Für die Gastronomie</p><h2>haviko. Business</h2><p>Restaurant, Bestellungen, Team und Statistiken. Eine eigene Plattform für Restaurants, getrennt von den Studio-Paketen.</p>
          <a class="wbtn" href="${APPS.business[2]}">haviko. Business öffnen${icon("arrow", 16)}</a></div>
        <div class="gastro-apps">${GASTRO.map((g) => g.url ? `<a class="gapp" href="${g.url}"><span class="${imgCls(g.key).trim()}">${appGlyph(g.key, g.icon, 22)}</span>${esc(shortName(g.name))}</a>` : `<div class="gapp"><span class="${imgCls(g.key).trim()}">${appGlyph(g.key, g.icon, 22)}</span>${esc(shortName(g.name))}</div>`).join("")}</div>
      </div></section>`;
  },
  store() {
    return `<p class="intro">Alle haviko.-Apps an einem Ort. Mit deiner haviko. ID öffnest du jede App ohne neue Anmeldung.</p>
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
          <div class="packapps">${apps.map((a) => `<a class="mini" href="https://${a.host}/" title="haviko. ${esc(a.name)}">${icon(a.icon, 18)}<span>${esc(a.name)}</span></a>`).join("")}</div>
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
      return `<p class="intro">Alles, was du in Docs, Sheets, Slides und den anderen Apps erstellst, wird hier automatisch gesichert. So hast du deine Dateien auf jedem Gerät, auf dem du mit deiner haviko. ID angemeldet bist.</p>
        <section class="lib-empty"><span class="lib-empty-ic">${icon("cloud", 30)}</span><h2>Noch keine Dateien</h2><p>Erstelle etwas in einer App. Es erscheint hier automatisch.</p>${quick}</section>`;
    }
    return `<p class="intro">Alles, was du in Docs, Sheets, Slides und den anderen Apps erstellst, wird hier automatisch gesichert. So hast du deine Dateien auf jedem Gerät, auf dem du mit deiner haviko. ID angemeldet bist.</p>
      ${u ? `<div class="lib-usage"><div class="lib-usage-t"><b>${fmtSize(Number(u.used) || 0)} von ${fmtSize(Number(u.quota) || 0)} belegt</b><em>${u.files} ${u.files === 1 ? "Datei" : "Dateien"}</em></div><div class="lib-bar" role="progressbar" aria-label="Belegter Speicher" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, Math.round((Number(u.used) / Number(u.quota)) * 100) || 0)}"><span class="lib-bar-in" id="libBar"></span></div></div>` : ""}
      <div class="lib-tools"><form class="search store-search" role="search" id="libSearch"><span>${icon("search", 19)}</span><input id="libQ" type="search" placeholder="Dateien suchen" autocomplete="off" aria-label="Dateien suchen" value="${esc(libState.q)}"></form>
        <div class="filters" role="group" aria-label="Nach App filtern">${[["alle", "Alle"], ...apps.map((a) => [a, productByKey(a)?.name || a])].map(([k, t]) => `<button class="fchip${k === libState.app ? " on" : ""}" type="button" aria-pressed="${k === libState.app}" data-lib="${esc(k)}">${esc(t)}</button>`).join("")}</div></div>
      <div class="lib-list" id="libList">${shown.length ? shown.map((f) => `<div class="lib-row"><a class="lib-open" href="${esc(fileLink(f))}">${fileIc(f)}<span class="lib-t"><b>${esc(f.title || "Ohne Titel")}</b><em>${fileMeta(f)} · ${fmtSize(Number(f.size) || 0)}</em></span></a>
          <button class="lib-del" type="button" data-del="${esc(f.app)}|${esc(f.local_id)}" aria-label="${esc(f.title || "Datei")} aus der haviko. ID löschen" title="Aus der haviko. ID löschen">${icon("trash", 18)}</button></div>`).join("")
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
    return `<p class="intro">Mit deiner haviko. ID meldest du dich bei diesen Apps an. Einmal angemeldet, öffnen sie sich ohne neue Anmeldung.</p>
      <section class="group"><h3>Mit haviko. ID</h3><div class="appgrid">${["business", "builder", "gastportal", "domains"].map((k) => card(k)).join("")}</div></section>
      <section class="group"><h3>Für Mitarbeiter</h3><div class="appgrid">${["team", "kurier", "direkt", "kiosk"].map((k) => card(k, true)).join("")}</div>
        <p class="foot">Mitarbeiter melden sich hier mit Restaurantkennung, Benutzername und Passwort an. Zugänge vergibst du in haviko. Business.</p></section>
      <section class="group"><div class="ghead"><h3>Mehr aus dem Studio</h3><a href="#store">Alle Apps</a></div><div class="sgrid">${PRODUCTS.filter((x) => x.status !== "soon").map(storeTile).join("")}</div></section>`;
  },
  daten() {
    const p = state.profile;
    return `<p class="intro">Diese Angaben sehen die haviko.-Apps, mit denen du dich anmeldest.</p>
      <section class="group"><h3>Profil</h3><div class="rows">
        <button class="row" data-edit type="button"><span class="ri">${icon("user")}</span><span class="rt"><b>Name</b><em>${esc(p.display_name || "Nicht festgelegt")}</em></span><span class="chev">${icon("arrow", 16)}</span></button>
        <button class="row" data-edit type="button"><span class="ri">${icon("camera")}</span><span class="rt"><b>Profilbild</b><em>${p.avatar_url ? "Hinterlegt, erscheint oben rechts und in allen Apps" : "Noch kein Profilbild"}</em></span><span class="chev">${icon("arrow", 16)}</span></button>
        <div class="row"><span class="ri">${icon("mail")}</span><span class="rt"><b>E-Mail-Adresse</b><em>${esc(p.email)} · für Anmeldung und Codes</em></span><span class="ok">${icon("check", 16)}</span></div>
      </div></section>
      <section class="group"><h3>haviko. ID</h3><div class="rows">
        <div class="row"><span class="ri">${icon("key")}</span><span class="rt"><b>haviko.-ID-Nummer</b><em>${esc(p.haviko_id)}</em></span><button class="quiet small" data-copy-id type="button">${icon("copy", 15)}Kopieren</button></div>
        <div class="row"><span class="ri">${icon("calendar")}</span><span class="rt"><b>Mitglied seit</b><em>${esc(dateText(p.created_at))}</em></span></div>
      </div><p class="foot">Die Nummer kannst du zum Beispiel dem Support nennen. Sie ist kein Passwort und reicht nicht zum Anmelden.</p></section>`;
  },
  sicherheit() {
    const p = state.profile;
    return `<p class="intro">So meldest du dich mit deiner haviko. ID an und hier beendest du Anmeldungen.</p>
      <section class="group"><h3>Anmeldung</h3><div class="rows">
        <div class="row"><span class="ri">${icon("mail")}</span><span class="rt"><b>Code per E-Mail</b><em>Bei jeder Anmeldung schicken wir einen Einmal-Code an ${esc(p.email)}. Ein Passwort gibt es nicht.</em></span><span class="badge ok">${icon("check", 14)}Aktiv</span></div>
        ${linkedProviders().map((o) => `<div class="row"><span class="ri ri-logo">${o.svg}</span><span class="rt"><b>Mit ${esc(o.name)}</b><em>Anmeldung über dein ${esc(o.name)}-Konto mit derselben E-Mail-Adresse</em></span><span class="badge ok">${icon("check", 14)}Verbunden</span></div>`).join("")}
      </div></section>
      <section class="group"><h3>Angemeldete Geräte</h3><div class="rows">
        <div class="row"><span class="ri">${icon("monitor")}</span><span class="rt"><b>${esc(deviceText())}</b><em>Dieses Gerät, gerade aktiv</em></span><span class="badge">Dieses Gerät</span></div>
        <button class="row" id="outHere" type="button"><span class="ri">${icon("logout")}</span><span class="rt"><b>Auf diesem Gerät abmelden</b><em>Andere Geräte und Apps bleiben angemeldet</em></span></button>
        <button class="row danger" id="outAll" type="button"><span class="ri">${icon("logout")}</span><span class="rt"><b>Auf allen Geräten abmelden</b><em>Beendet die Anmeldung mit deiner haviko. ID überall, auch in Apps und auf anderen Computern</em></span></button>
      </div></section>
      <section class="group"><h3>Restaurant-Zugänge</h3><div class="rows">
        <a class="row" href="#business"><span class="ri">${icon("fork")}</span><span class="rt"><b>Zugänge in haviko. Business</b><em>Kennung, Benutzername, Passwort, Authenticator und App-Bestätigung gehören zum Restaurant, nicht zur haviko. ID</em></span><span class="chev">${icon("arrow", 16)}</span></a>
      </div><p class="foot">Restaurant-Zugänge und ihre zusätzlichen Bestätigungen verwaltest du in haviko. Business unter Profil und Sicherheit.</p></section>`;
  },
  business() {
    if (!state.rest) return skeleton(3);
    const linked = state.rest.linked || [], sugg = state.rest.suggestions || [];
    return `<p class="intro">Verbundene Restaurants öffnest du direkt aus deiner haviko. ID, ohne Kennung und Passwort.</p>
      <section class="group"><h3>Deine Restaurants</h3>
      <div class="rows">${linked.map((r, i) => `<div class="row rest"><span class="ri">${icon("fork")}</span><span class="rt"><b>${esc(r.name)}</b><em>${esc(r.code)} · ${esc(r.owner ? ROLE.owner : (ROLE[r.role] || r.role || ""))} · ${esc(PLAN_LABEL[r.plan] || r.plan || "")}${r.haviko_id ? ` · ${esc(r.haviko_id)}` : ""}</em></span>
          <span class="acts"><button class="primary small" data-open="${i}" type="button">Öffnen</button><button class="quiet small" data-unlink="${i}" type="button" title="Verbindung zur haviko. ID trennen">Trennen</button></span></div>`).join("")}
        ${sugg.map((r, i) => `<div class="row rest suggest"><span class="ri">${icon("fork")}</span><span class="rt"><b>${esc(r.name)}</b><em>Gefunden über deine bestätigte E-Mail-Adresse</em></span><span class="acts"><button class="primary small" data-suggest="${i}" type="button">Verbinden</button></span></div>`).join("")}
        ${!linked.length && !sugg.length ? `<div class="row"><span class="ri">${icon("fork")}</span><span class="rt"><b>Noch kein Restaurant verbunden</b><em>Verbinde dein bestehendes Restaurant oder lege ein neues an.</em></span></div>` : ""}
      </div></section>
      <section class="group"><h3>Hinzufügen</h3><div class="rows">
        <a class="row" href="${LOGIN_URL}?link=1"><span class="ri">${icon("link")}</span><span class="rt"><b>Bestehendes Restaurant verbinden</b><em>Einmal mit Restaurantkennung, Benutzername und Passwort bestätigen</em></span><span class="chev">${icon("arrow", 16)}</span></a>
        <a class="row" href="${LOGIN_URL}?mode=register"><span class="ri">${icon("plus")}</span><span class="rt"><b>Neues Restaurant anlegen</b><em>Wird automatisch mit deiner haviko. ID verbunden</em></span><span class="chev">${icon("arrow", 16)}</span></a>
      </div><p class="foot">Ist für einen Zugang ein Authenticator oder die App-Bestätigung aktiv, fragt haviko. diese beim Öffnen weiterhin ab. Trennen löst nur die Verbindung, der Restaurant-Zugang bleibt bestehen.</p></section>`;
  },
  websites() {
    if (!state.ov) return skeleton(3);
    const ws = state.ov.workspaces || [];
    const domains = ws.flatMap((w) => (w.domains || []).map((d) => ({ ...d, ws: w.name })));
    return `<div class="cta-row"><p class="intro">Deine Websites liegen in Bereichen: persönlich, geschäftlich oder bei einem Restaurant.</p><a class="primary small" href="${APPS.builder[2]}">${icon("layout", 16)}Website Builder öffnen</a></div>
      <section class="group"><h3>Bereiche</h3><div class="rows">${ws.length ? ws.map((w) => `<a class="row" href="${APPS.builder[2]}"><span class="ri">${icon(w.kind === "gastro" ? "fork" : "globe")}</span><span class="rt"><b>${esc(w.name)}</b><em>${esc(KIND_TEXT[w.kind] || w.kind)} · ${w.published} von ${w.sites} Website${w.sites === 1 ? "" : "s"} online</em></span><span class="chev">${icon("arrow", 16)}</span></a>`).join("") : `<div class="row"><span class="ri">${icon("globe")}</span><span class="rt"><b>Noch kein Bereich</b><em>Er entsteht automatisch, wenn du den Website Builder öffnest.</em></span></div>`}</div></section>
      <section class="group"><h3>Domains</h3><div class="rows">${domains.length ? domains.map((d) => `<a class="row" href="${APPS.builder[2]}"><span class="ri">${icon("at")}</span><span class="rt"><b>${esc(d.hostname)}</b><em>${d.status === "verified" ? (d.routing_ok ? "Verbunden" : "Bestätigt, DNS zeigt noch nicht auf haviko.") : "Wartet auf Bestätigung"} · ${esc(d.site)}</em></span><span class="badge ${d.status === "verified" && d.routing_ok ? "ok" : "warn"}">${d.status === "verified" && d.routing_ok ? "Aktiv" : "Offen"}</span></a>`).join("") : `<div class="row"><span class="ri">${icon("at")}</span><span class="rt"><b>Keine eigene Domain</b><em>Eigene Domains verbindest du im Builder unter Domain.</em></span></div>`}</div></section>`;
  },
  abos() {
    if (!state.ov) return skeleton(2);
    const ws = state.ov.workspaces || [], inv = state.ov.invoices || [];
    return `<p class="intro">Jeder Bereich hat seinen eigenen Tarif. Gastro-Tarife verwaltest du in haviko. Business.</p>
      <section class="group"><h3>Tarife</h3><div class="rows">${ws.length ? ws.map((w) => `<div class="row"><span class="ri">${icon(w.kind === "gastro" ? "fork" : "globe")}</span><span class="rt"><b>${esc(w.name)}</b><em>${esc(KIND_TEXT[w.kind] || w.kind)}</em></span><span class="badge">${esc(PLAN_LABEL[w.plan] || w.plan || "Ohne Tarif")}</span></div>`).join("") : `<div class="row"><span class="rt"><em>Noch kein Bereich mit Tarif.</em></span></div>`}</div>
        <p class="foot">Website Free ist kostenlos.</p></section>
      <section class="group"><h3>Rechnungen</h3><div class="rows">${inv.length ? inv.map((i) => `<div class="row"><span class="ri">${icon("card")}</span><span class="rt"><b>${esc(i.number || "Rechnung")}</b><em>${esc(dateText(i.created_at))}</em></span></div>`).join("") : `<div class="row"><span class="ri">${icon("card")}</span><span class="rt"><b>Keine Rechnungen</b><em>Sobald du einen kostenpflichtigen Tarif nutzt, findest du die Rechnungen hier.</em></span></div>`}</div></section>`;
  },
  datenschutz() {
    return `<p class="intro">Was zu deiner haviko. ID gehört und wo du die rechtlichen Informationen findest.</p>
      <section class="group"><h3>Deine Daten</h3><div class="rows">
        <a class="row" href="#daten"><span class="ri">${icon("user")}</span><span class="rt"><b>Profil</b><em>Name, Profilbild, E-Mail-Adresse und haviko.-ID-Nummer</em></span><span class="chev">${icon("arrow", 16)}</span></a>
        <a class="row" href="#apps"><span class="ri">${icon("apps")}</span><span class="rt"><b>Genutzte Apps</b><em>Welche haviko.-App du wann zuletzt geöffnet hast</em></span><span class="chev">${icon("arrow", 16)}</span></a>
        <a class="row" href="#business"><span class="ri">${icon("link")}</span><span class="rt"><b>Verbindungen</b><em>Verbundene Restaurants, Websites und Domains</em></span><span class="chev">${icon("arrow", 16)}</span></a>
      </div><p class="foot">Bestellungen, Reservierungen und Punkte aus dem Gastportal gehören zum jeweiligen Restaurant und sind dort einsehbar.</p></section>
      <section class="group"><h3>Rechtliches</h3><div class="rows">
        <a class="row" href="https://haviko.de/datenschutz/"><span class="ri">${icon("lock")}</span><span class="rt"><b>Datenschutzerklärung</b></span><span class="chev">${icon("arrow", 16)}</span></a>
        <a class="row" href="https://haviko.de/nutzungsbedingungen/"><span class="ri">${icon("layout")}</span><span class="rt"><b>Nutzungsbedingungen</b></span><span class="chev">${icon("arrow", 16)}</span></a>
        <a class="row" href="https://haviko.de/impressum/"><span class="ri">${icon("help")}</span><span class="rt"><b>Impressum</b></span><span class="chev">${icon("arrow", 16)}</span></a>
      </div></section>
      <section class="group"><h3>Konto</h3><div class="rows">
        <a class="row danger" href="https://haviko.de/support/"><span class="ri">${icon("close")}</span><span class="rt"><b>haviko. ID löschen</b><em>Schreib uns über den Support, wir helfen dir beim Löschen</em></span><span class="chev">${icon("arrow", 16)}</span></a>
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
      if (!f || !confirm(`„${f.title || "Datei"}“ aus deiner haviko. ID löschen? Auf Geräten, auf denen die Datei schon geladen ist, bleibt sie, bis du sie dort löschst.`)) return;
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
    $("outAll").onclick = () => { if (confirm("Auf allen Geräten abmelden? Du musst dich danach überall neu mit deiner haviko. ID anmelden.")) signOut(true); };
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
      if (!confirm(`${r.name} von deiner haviko. ID trennen? Der Restaurant-Zugang selbst bleibt bestehen. Du kannst es jederzeit wieder verbinden.`)) return;
      try { await rpc("unlink_restaurant_from_haviko_id", { p_restaurant_id: r.restaurant_id }); toast("Verbindung getrennt"); await loadExtras(); renderView(); }
      catch (e) { toast(friendly(e)); }
    });
  }
};

/* ---------- Restaurant öffnen (über login.haviko.de) ---------- */
function openRestaurant(rid) {
  // Welches Restaurant login.haviko.de öffnen soll (keine Zugangsdaten, nur die Auswahl, 2 Minuten)
  document.cookie = `haviko_open_restaurant=${encodeURIComponent(rid)}; Max-Age=120; Path=/${cookieDomain()}; Secure; SameSite=Lax`;
  if (DEMO) { toast("Demo: haviko. Business würde sich jetzt öffnen"); return; }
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
  // Lokale Ansichten zum Prüfen (nur localhost mit ?demo): ?view=password|forgot|sent|sf|newpw|link
  if (DEMO && params.get("view")) {
    const v = params.get("view");
    state.email = "alex@beispiel.de";
    if (v === "password") return renderPassword();
    if (v === "forgot") return renderForgot();
    if (v === "sent") return renderForgotSent();
    if (v === "newpw") return renderNewPassword();
    if (v === "sf") { await afterFirstFactor(demoSession(), "password", params.has("recovery") ? { recovery: true } : {}); if (SF_LABEL[params.get("m")]) sfShow(params.get("m")); return; }
    if (v === "link") return renderLinkResult(LINK || "google", params.has("fail") ? linkErrorText({ code: "identity_already_exists", message: "Identity is already linked to another user" }, providerName(LINK || "google")) : "");
    if (v === "login") return renderLogin();
  }
  const oauth = (await finishGoogle()) || (await finishRecovery()) || (await finishOAuth());
  if (oauth?.link) return renderLinkResult(oauth.link, oauth.ok ? "" : oauth.error);
  if (oauth?.session) return afterFirstFactor(oauth.session, oauth.factor, oauth.extra || {});
  if (oauth?.error) {
    if (oauth.forgot) return renderForgot(oauth.error);
    state.oauthError = oauth.error;
  }
  if (await ensureSession()) {
    if (LOGIN_HOST && !DEMO) {
      rpc("touch_haviko_app", { p_app: ctx.app }).catch(() => {});
      // Bestehende Sitzung (Cookie): zweiter Schritt, falls er für diese Sitzung noch fehlt
      const info = await rpc("haviko_id_second_step").catch(() => null);
      const go = LINK ? () => startLink(LINK) : () => afterLogin();
      if (info && info.ok === false && sfMethods(info).length) return renderSecondStep(state.session, "session", info, { saved: true, then: go });
      return go();
    }
    if (params.get("from") && nextURL() && !DEMO) { rpc("touch_haviko_app", { p_app: ctx.app }).catch(() => {}); return afterLogin(); }
    return renderOverview();
  }
  if (params.get("mode") === "register" || state.mode === "register") return renderRegister();
  if (params.get("mode") === "password") return renderPassword();
  if (params.get("mode") === "forgot") return renderForgot();
  renderLogin();
})();
