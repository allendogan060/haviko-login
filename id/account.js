// HAVIKO Studio (studio.haviko.de): HAVIKO ID, Konto, Store und Pakete an einem Ort.
// Dieselbe Datei läuft auf login.haviko.de/id/ als Anmeldeseite (nur Anmelden, danach zurück).
// id.haviko.de und account.haviko.de leiten dauerhaft auf studio.haviko.de weiter.
// Die Seite passt sich an, je nachdem woher man kommt (?from=...).
import { PRODUCTS, PACKAGES, GASTRO, CATEGORIES, STATUS_TEXT, ICONS as PRODUCT_ICONS, productByKey } from "./products.js?v=1";

const SUPABASE_URL = "https://dlapwemckfhxklytbqkk.supabase.co";
const SUPABASE_KEY = "sb_publishable_VeeQLARNn-sULZ4snvp3HA_Hd78H5RN";
const STORAGE_KEY = "haviko-id-session";
const COOKIE = "haviko_id_session";
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const DEMO = LOCAL && new URLSearchParams(location.search).has("demo");
const STUDIO_URL = "https://studio.haviko.de/";
const ID_LOGIN_URL = "https://login.haviko.de/id/";
// Anmeldeseite auf login.haviko.de/id/: zeigt nur Anmelden und Registrieren, danach geht es zurück.
const LOGIN_HOST = location.hostname === "login.haviko.de" || (LOCAL && new URLSearchParams(location.search).has("loginhost"));
// Studio im Netz: ohne Anmeldung geht es zur Anmeldeseite auf login.haviko.de.
const STUDIO_HOST = location.hostname === "studio.haviko.de";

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
const ctxKey = CONTEXTS[params.get("from")] ? params.get("from") : (sessionStorage.getItem("haviko-id-from") || "account");
sessionStorage.setItem("haviko-id-from", ctxKey);
const ctx = CONTEXTS[ctxKey];
function nextURL() {
  const raw = params.get("next") || sessionStorage.getItem("haviko-id-next");
  if (raw) {
    try {
      const u = new URL(raw);
      if (u.protocol === "https:" && ALLOWED_NEXT.includes(u.hostname)) { sessionStorage.setItem("haviko-id-next", u.href); return u.href; }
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
  if (!q.get("next")) q.set("next", STUDIO_URL + location.hash);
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
  if (!s?.refresh_token) return false;
  if (!s.expires_at || s.expires_at * 1000 - Date.now() < 60000) {
    try {
      const fresh = await auth("token?grant_type=refresh_token", { refresh_token: s.refresh_token });
      fresh.expires_at = Math.floor(Date.now() / 1000) + Number(fresh.expires_in || 3600);
      saveSession(fresh); s = state.session;
    } catch { clearSession(); return false; }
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
async function demoRpc(name, body) {
  if (name === "my_haviko_id") return demoProfile;
  if (name === "my_account_overview") return { workspaces: [{ id: "w0", kind: "gastro", name: "Pizzeria Bella", plan: "plus", sites: 1, published: 1, domains: [] }, { id: "w1", kind: "personal", name: "Alex Beispiel", plan: "website_free", sites: 1, published: 1, domains: [{ hostname: "www.beispiel.de", status: "pending", routing_ok: false, site: "alex" }] }], invoices: [] };
  if (name === "my_linked_restaurants") return { linked: [{ restaurant_id: "r1", name: "Pizzeria Bella", code: "SERV-7Q2K", username: "allen", role: "restaurant_manager", owner: true, plan: "plus", haviko_id: "HV-2M8P-K4TA", password_needed: false }], suggestions: [{ restaurant_id: "r2", name: "Café Lindenhof", code: "SERV-9X1B" }] };
  if (name === "link_restaurant_by_verified_email" || name === "unlink_restaurant_from_haviko_id") return null;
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
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'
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

/* ---------- Zustand ---------- */
const state = { session: null, email: "", name: "", mode: "login", profile: null, cooldown: 0, ov: null, rest: null };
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

/* ---------- Anmelden / Konto erstellen ---------- */
function shell(panel) {
  document.title = state.mode === "register" ? "Konto erstellen · HAVIKO" : "Anmelden · HAVIKO";
  app().innerHTML = `<main class="auth">
    <section class="brand">
      <a class="logo" href="https://haviko.de/"><img src="./haviko-app-icon.png" alt="" width="40" height="40"><span>Haviko<span class="capsule">${esc(ctx.product === "HAVIKO" ? "ID" : ctx.product.replace(/^Haviko |^HAVIKO /, ""))}</span></span></a>
      <div><p class="eyebrow">${esc(ctx.eyebrow)}</p><h1>${esc(ctx.title)}</h1><p class="lead">${esc(ctx.text)}</p></div>
      <ul class="points"><li>${icon("shield", 16)}Anmeldung mit Code per E-Mail</li><li>${icon("user", 16)}Eine HAVIKO ID für alle Apps</li></ul>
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
    <form id="f" novalidate>
      <label class="field">E-Mail-Adresse<input id="email" type="email" autocomplete="email" inputmode="email" required value="${esc(state.email)}"></label>
      <button class="primary" id="go" type="submit">Weiter</button>
      <p class="err" id="err" role="alert"></p>
    </form>
    ${ctx.kennung ? `<div class="divider"><span>oder</span></div><a class="secondary block" href="${LOGIN_URL}?kennung=1">${icon("key", 18)}Als Mitarbeiter mit Restaurantkennung anmelden</a>` : ""}
    <div class="switch">Noch keine HAVIKO ID? <button class="link" id="toRegister" type="button">Konto erstellen</button></div>`);
  $("f").onsubmit = (e) => { e.preventDefault(); requestCode(false); };
  $("toRegister").onclick = renderRegister;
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
    <form id="f" novalidate>
      <label class="field">Dein Name<input id="name" autocomplete="name" maxlength="80" required value="${esc(state.name)}"></label>
      <label class="field">E-Mail-Adresse<input id="email" type="email" autocomplete="email" inputmode="email" required value="${esc(state.email)}"></label>
      <label class="check"><input id="terms" type="checkbox" required><span>Ich akzeptiere die <a href="https://haviko.de/nutzungsbedingungen/" target="_blank" rel="noopener">Nutzungsbedingungen</a> und habe die <a href="https://haviko.de/datenschutz/" target="_blank" rel="noopener">Datenschutzerklärung</a> gelesen.</span></label>
      <button class="primary" id="go" type="submit">Konto erstellen</button>
      <p class="err" id="err" role="alert"></p>
    </form>
    <div class="switch">Schon eine HAVIKO ID? <button class="link" id="toLogin" type="button">Anmelden</button></div>`);
  $("back").onclick = renderLogin;
  $("toLogin").onclick = renderLogin;
  $("f").onsubmit = (e) => { e.preventDefault(); requestCode(true); };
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
      afterLogin();
    } catch (e2) { err.textContent = friendly(e2); btn.disabled = false; btn.textContent = "Anmelden"; }
  };
  $("code").focus();
}
function afterLogin() {
  const next = nextURL();
  sessionStorage.removeItem("haviko-id-next");
  sessionStorage.removeItem("haviko-id-from");
  if (next && !DEMO) { location.replace(next); return; }
  if (LOGIN_HOST && !DEMO) { location.replace(STUDIO_URL); return; }
  renderOverview();
}

/* ---------- Konto mit Seitenleiste (Aufbau wie business.haviko.de) ---------- */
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
const NAV = [
  ["Studio", [["start", "Übersicht", "grid"], ["store", "Alle Apps", "studio"], ["pakete", "Pakete", "web"]]],
  ["Meine Dienste", [["apps", "Meine Apps", "apps"], ["business", "Haviko Business", "fork"], ["websites", "Websites und Domains", "globe"], ["abos", "Tarife und Rechnungen", "card"]]],
  ["Konto · HAVIKO ID", [["daten", "Persönliche Daten", "user"], ["sicherheit", "Sicherheit", "shield"], ["datenschutz", "Datenschutz und Daten", "lock"]]]
];
const TITLES = { ...Object.fromEntries(NAV.flatMap(([, items]) => items.map(([k, t]) => [k, t]))), sicherheit: "Anmeldung und Sicherheit" };
const currentView = () => (TITLES[location.hash.slice(1)] ? location.hash.slice(1) : "start");
const avatarHtml = (p) => (p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="">` : esc(initials(p.display_name, p.email)));
const usedApps = () => (state.profile?.apps || []).filter((a) => APPS[a.app] && a.app !== "account").sort((a, b) => String(b.last_used_at).localeCompare(String(a.last_used_at)));
const lastUse = (key) => (state.profile?.apps || []).find((a) => a.app === key)?.last_used_at;
const skeleton = (n = 2) => `<div class="rows">${Array.from({ length: n }, () => `<div class="row skel"><span class="ri"></span><span class="rt"><b></b><em></em></span></div>`).join("")}</div>`;
function deviceText() {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Mac OS X/.test(ua) ? "Mac" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : "Computer";
  return `${browser} auf ${os}`;
}

async function renderOverview() {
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
  app().innerHTML = `<div class="shell">
    <aside class="side" id="side" aria-label="HAVIKO Studio">
      <a class="side-brand" href="https://haviko.de/"><img src="./haviko-app-icon.png" alt="" width="34" height="34"><span><strong>Haviko</strong><small>Studio</small></span></a>
      <a class="side-me" href="#daten"><span class="av sm" id="sideAv">${avatarHtml(p)}</span><span class="side-me-t"><b id="sideName">${esc(p.display_name || "Deine HAVIKO ID")}</b><em>${esc(p.haviko_id)}</em></span></a>
      ${NAV.map(([label, items]) => `<p class="side-label">${esc(label)}</p><nav>${items.map(([k, t, ic]) => `<a class="nav-item" href="#${k}" data-v="${k}">${icon(ic, 18)}<span>${esc(t)}</span><i class="nav-count" id="count-${k}"></i></a>`).join("")}</nav>`).join("")}
      <div class="side-foot">
        <a class="nav-item" href="https://haviko.de/support/">${icon("help", 18)}<span>Hilfe und Support</span></a>
        <button class="nav-item" id="logoutSide" type="button">${icon("logout", 18)}<span>Abmelden</span></button>
        <div class="side-links"><a href="https://haviko.de/datenschutz/">Datenschutz</a><a href="https://haviko.de/impressum/">Impressum</a></div>
      </div>
    </aside>
    <div class="scrim" id="scrim"></div>
    <div class="main">
      <header class="mhead">
        <button class="menu-btn" id="menuBtn" type="button" aria-label="Menü öffnen">${icon("menu", 22)}</button>
        <div class="mtitle"><p class="eyebrow dark">HAVIKO Studio</p><h1 id="title">Übersicht</h1></div>
        <div class="mhead-r"><button class="top-id" id="topId" type="button" title="HAVIKO ID kopieren">${esc(p.haviko_id)}</button>
          <button class="avbtn" id="avBtn" type="button" aria-haspopup="menu" aria-label="Profilmenü"><span class="av xs">${avatarHtml(p)}</span></button></div>
      </header>
      <section class="view" id="view" tabindex="-1"></section>
    </div>
  </div>`;
  const out = () => signOut(false);
  $("logoutSide").onclick = out;
  $("topId").onclick = copyId;
  $("menuBtn").onclick = () => document.body.classList.add("drawer");
  $("scrim").onclick = closeDrawer;
  $("avBtn").onclick = (e) => { e.stopPropagation(); toggleMenu(); };
}
const closeDrawer = () => document.body.classList.remove("drawer");
function copyId() { navigator.clipboard?.writeText(state.profile.haviko_id).then(() => toast("HAVIKO ID kopiert")); }
function toggleMenu() {
  const old = document.querySelector(".pop"); if (old) { old.remove(); return; }
  const p = state.profile, m = document.createElement("div");
  m.className = "pop"; m.setAttribute("role", "menu");
  m.innerHTML = `<div class="pop-head"><span class="av sm">${avatarHtml(p)}</span><span><b>${esc(p.display_name || "HAVIKO ID")}</b><em>${esc(p.email)}</em></span></div>
    <a role="menuitem" href="#daten">${icon("user", 17)}Persönliche Daten</a><a role="menuitem" href="#apps">${icon("apps", 17)}Apps</a><a role="menuitem" href="#sicherheit">${icon("shield", 17)}Sicherheit</a>
    <button role="menuitem" type="button" id="popOut" class="danger">${icon("logout", 17)}Abmelden</button>`;
  document.body.appendChild(m);
  $("popOut").onclick = () => signOut(false);
  setTimeout(() => document.addEventListener("click", function close(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener("click", close); } }), 0);
  m.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => m.remove()));
}
async function signOut(everywhere) {
  try {
    if (!DEMO && state.session) await fetch(`${SUPABASE_URL}/auth/v1/logout${everywhere ? "?scope=global" : ""}`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${state.session.access_token}` } });
  } catch {}
  document.querySelector(".pop")?.remove();
  clearSession(); history.replaceState(null, "", location.pathname + location.search);
  if (STUDIO_HOST && !DEMO) { location.replace(`${ID_LOGIN_URL}?logout=1&from=studio&next=${encodeURIComponent(STUDIO_URL)}`); return; }
  toast(everywhere ? "Auf allen Geräten abgemeldet" : "Abgemeldet"); renderLogin();
}
async function loadExtras() {
  const [ov, rest] = await Promise.all([rpc("my_account_overview").catch(() => null), rpc("my_linked_restaurants").catch(() => null)]);
  state.ov = ov || { workspaces: [], invoices: [] };
  state.rest = rest || { linked: [], suggestions: [] };
  updateCounts();
  if (["start", "business", "websites", "abos", "apps"].includes(currentView())) renderView();
}
function updateCounts() {
  const set = (k, v, dot) => { const el = $(`count-${k}`); if (el) { el.textContent = v || ""; el.classList.toggle("dot", !!dot); } };
  const ws = state.ov?.workspaces || [];
  set("business", (state.rest?.linked || []).length || "", (state.rest?.suggestions || []).length > 0);
  set("websites", ws.reduce((a, w) => a + Number(w.sites || 0), 0) || "");
  set("apps", usedApps().length || "");
}
function renderView() {
  const v = currentView();
  if (!$("view")) return;
  $("title").textContent = TITLES[v];
  document.title = `${TITLES[v]} · HAVIKO Studio`;
  document.querySelectorAll(".nav-item[data-v]").forEach((b) => { const on = b.dataset.v === v; b.classList.toggle("on", on); on ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); });
  $("view").innerHTML = VIEWS[v]();
  BIND[v]?.();
  $("view").querySelectorAll("[data-copy-id]").forEach((b) => b.onclick = copyId);
  $("view").querySelectorAll("[data-edit]").forEach((b) => b.onclick = editName);
}
window.addEventListener("hashchange", () => { if (!state.profile || !$("view")) return; closeDrawer(); renderView(); window.scrollTo({ top: 0 }); $("view").focus({ preventScroll: true }); });

const appTile = (key, sub) => { const [title, ic, url] = APPS[key]; return `<a class="app-tile" href="${url}"><span class="app-ic">${icon(ic, 26)}</span><b>${esc(title)}</b><em>${esc(sub || APP_INFO[key])}</em></a>`; };
const STORE_FILTERS = [["alle", "Alle"], ["live", "Verfügbar"], ["soon", "Kommt bald"], ...CATEGORIES];
const storeState = { filter: "alle" };
const statusBadge = (st) => `<span class="sbadge ${st}">${icon(st === "soon" ? "clock" : "check", 13)}${esc(STATUS_TEXT[st])}</span>`;
const storeTile = (p) => `<a class="stile" href="https://${p.host}/"><span class="app-ic">${icon(p.icon, 24)}</span><span class="stile-t"><b>${esc(p.name)}</b><em>${esc(p.tagline)}</em>${statusBadge(p.status)}</span></a>`;
const packChip = (pk) => `<a class="packchip" href="https://${pk.host}/"><span class="app-ic">${icon(pk.icon, 22)}</span><span><b>${esc(pk.name.replace(/^Haviko /, ""))}</b><em>${pk.apps.length} Apps</em></span></a>`;
const VIEWS = {
  store() {
    const f = storeState.filter;
    const match = (p) => f === "alle" || (f === "live" ? p.status !== "soon" : f === "soon" ? p.status === "soon" : p.category === f);
    const groups = CATEGORIES.map(([key, label]) => [label, PRODUCTS.filter((p) => p.category === key && match(p))]).filter(([, list]) => list.length);
    const live = PRODUCTS.filter((p) => p.status !== "soon").length;
    return `<p class="intro">Alle HAVIKO Apps mit einer HAVIKO ID. ${live} sind schon nutzbar, die übrigen sind in Vorbereitung. Jede App hat ihre eigene Adresse, zum Beispiel docs.haviko.de.</p>
      <div class="filters" role="tablist" aria-label="Filter">${STORE_FILTERS.map(([k, t]) => `<button class="fchip${k === f ? " on" : ""}" type="button" role="tab" aria-selected="${k === f}" data-filter="${k}">${esc(t)}</button>`).join("")}</div>
      ${groups.map(([label, list]) => `<section class="group"><h3>${esc(label)}</h3><div class="sgrid">${list.map(storeTile).join("")}</div></section>`).join("") || `<p class="muted">Keine Apps in dieser Auswahl.</p>`}
      ${f === "alle" ? `<section class="group"><h3>Für die Gastronomie</h3><div class="sgrid">${GASTRO.map((g) => `<${g.url ? `a href="${g.url}"` : "div"} class="stile"><span class="app-ic">${icon(g.icon, 24)}</span><span class="stile-t"><b>${esc(g.name)}</b><em>${esc(g.text)}</em>${statusBadge("live")}</span></${g.url ? "a" : "div"}>`).join("")}</div>
        <p class="foot">Haviko Business ist eine eigene Plattform für Restaurants und gehört zu keinem Paket.</p></section>` : ""}`;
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
          <div class="packcard-f"><span class="sbadge ${live ? "beta" : "soon"}">${icon(live ? "check" : "clock", 13)}${live ? `${live} von ${apps.length} verfügbar` : "In Vorbereitung"}</span><a class="secondary small" href="https://${pk.host}/">Paket ansehen${icon("arrow", 15)}</a></div>
        </section>`;
      }).join("")}</div>`;
  },
  start() {
    const p = state.profile, first = String(p.display_name || "").trim().split(/\s+/)[0];
    const ready = !!(state.ov && state.rest);
    const ws = state.ov?.workspaces || [];
    const sites = ws.reduce((a, w) => a + Number(w.sites || 0), 0), published = ws.reduce((a, w) => a + Number(w.published || 0), 0);
    const domains = ws.flatMap((w) => w.domains || []).length;
    const linked = state.rest?.linked || [], sugg = state.rest?.suggestions || [];
    const tips = [];
    if (sugg.length) tips.push(["fork", `${sugg[0].name} gefunden`, "Wir haben ein Restaurant mit deiner bestätigten E-Mail-Adresse gefunden.", "Verbinden", "#business"]);
    else if (ready && !linked.length) tips.push(["fork", "Restaurant verbinden", "Öffne Haviko Business künftig direkt mit deiner HAVIKO ID.", "Ansehen", "#business"]);
    if (ready && !sites) tips.push(["layout", "Erste Website erstellen", "Aus über 20 Vorlagen, in wenigen Minuten online.", "Builder öffnen", APPS.builder[2]]);
    if (!p.avatar_url) tips.push(["camera", "Profilbild hinzufügen", "So erkennen dich deine Apps auf einen Blick.", "Hinzufügen", "edit"]);
    const recent = usedApps().slice(0, 4);
    return `<section class="hero-card">
        <div class="avatar">${avatarHtml(p)}</div>
        <div class="who"><p class="hello">${first ? `Hallo, ${esc(first)}` : "Willkommen"}</p><h2>${esc(p.display_name || "Deine HAVIKO ID")}</h2><p>${esc(p.email)}</p>
          <button class="idpill" data-copy-id type="button" title="HAVIKO ID kopieren">${esc(p.haviko_id)} ${icon("copy", 14)}</button></div>
        <div class="hero-note">${icon("check", 16)}<span>Eine Anmeldung für alle Haviko-Apps</span></div>
      </section>
      <div class="stats">
        <a class="stat" href="#apps"><span class="si">${icon("apps")}</span><span><b>${usedApps().length}</b><em>Apps genutzt</em></span></a>
        <a class="stat" href="#business"><span class="si">${icon("fork")}</span><span><b>${ready ? linked.length : "–"}</b><em>${linked.length === 1 ? "Restaurant" : "Restaurants"}</em></span></a>
        <a class="stat" href="#websites"><span class="si">${icon("layout")}</span><span><b>${ready ? sites : "–"}</b><em>${ready ? `Websites, ${published} online` : "Websites"}</em></span></a>
        <a class="stat" href="#websites"><span class="si">${icon("at")}</span><span><b>${ready ? domains : "–"}</b><em>Domains</em></span></a>
      </div>
      ${tips.length ? `<section class="group"><h3>Für dich</h3><div class="tips">${tips.slice(0, 3).map(([ic, t, d, a, href]) => `<div class="tip"><span class="si">${icon(ic)}</span><b>${esc(t)}</b><em>${esc(d)}</em>${href === "edit" ? `<button class="secondary small" data-edit type="button">${esc(a)}</button>` : `<a class="secondary small" href="${href}">${esc(a)}</a>`}</div>`).join("")}</div></section>` : ""}
      <section class="group"><h3>Apps öffnen</h3><div class="launch">
        ${appTile("business", linked.length === 1 ? linked[0].name : linked.length ? `${linked.length} Restaurants` : "Restaurant verwalten")}
        ${appTile("builder", sites ? `${sites} Website${sites === 1 ? "" : "s"}` : "Websites erstellen")}
        ${appTile("domains")}
        ${appTile("gastportal")}
      </div></section>
      <section class="group"><div class="ghead"><h3>Pakete</h3><a href="#pakete">Alle Pakete</a></div><div class="packrow">${PACKAGES.map(packChip).join("")}</div></section>
      <section class="group"><div class="ghead"><h3>Zuletzt genutzt</h3><a href="#apps">Alle Apps</a></div>
        <div class="rows">${recent.length ? recent.map((a) => { const [title, ic, url] = APPS[a.app]; const inner = `<span class="ri">${icon(ic)}</span><span class="rt"><b>${esc(title)}</b><em>Zuletzt ${esc(relative(a.last_used_at))}</em></span>${url ? `<span class="chev">${icon("arrow", 16)}</span>` : ""}`; return url ? `<a class="row" href="${url}">${inner}</a>` : `<div class="row">${inner}</div>`; }).join("") : `<div class="row"><span class="rt"><em>Noch keine Apps genutzt.</em></span></div>`}</div></section>`;
  },
  daten() {
    const p = state.profile;
    return `<p class="intro">Diese Angaben sehen die Haviko-Apps, mit denen du dich anmeldest.</p>
      <section class="profile-card"><div class="avatar big">${avatarHtml(p)}</div><div><h2>${esc(p.display_name || "Kein Name hinterlegt")}</h2><p class="muted">${esc(p.email)}</p><button class="secondary small" data-edit type="button">${icon("camera", 16)}Name und Profilbild ändern</button></div></section>
      <section class="group"><h3>Profil</h3><div class="rows">
        <button class="row" data-edit type="button"><span class="ri">${icon("user")}</span><span class="rt"><b>Name</b><em>${esc(p.display_name || "Nicht festgelegt")}</em></span><span class="chev">${icon("arrow", 16)}</span></button>
        <button class="row" data-edit type="button"><span class="ri">${icon("camera")}</span><span class="rt"><b>Profilbild</b><em>${p.avatar_url ? "Hinterlegt" : "Noch kein Profilbild"}</em></span><span class="chev">${icon("arrow", 16)}</span></button>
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
  apps() {
    const card = (key, team) => {
      const [title, ic, url] = APPS[key]; const used = lastUse(key);
      return `<div class="appcard"><span class="app-ic">${icon(ic, 24)}</span><div class="appcard-t"><b>${esc(title)}</b><em>${esc(APP_INFO[key])}</em>
        <span class="appstate ${used ? "on" : ""}">${used ? `${icon("check", 13)}Zuletzt ${esc(relative(used))}` : team ? "Anmeldung mit Restaurantkennung" : "Noch nicht genutzt"}</span></div>
        ${url ? `<a class="secondary small" href="${url}">Öffnen</a>` : `<span class="muted small">Im Restaurant</span>`}</div>`;
    };
    return `<p class="intro">Mit deiner HAVIKO ID meldest du dich bei diesen Apps an. Einmal angemeldet, öffnen sie sich ohne neue Anmeldung.</p>
      <section class="group"><h3>Mit HAVIKO ID</h3><div class="appgrid">${["business", "builder", "gastportal", "domains"].map((k) => card(k)).join("")}</div></section>
      <section class="group"><h3>Für Mitarbeiter</h3><div class="appgrid">${["team", "kurier", "direkt", "kiosk"].map((k) => card(k, true)).join("")}</div>
        <p class="foot">Mitarbeiter melden sich hier mit Restaurantkennung, Benutzername und Passwort an. Zugänge vergibst du in Haviko Business.</p></section>`;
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
        <p class="foot">Kostenpflichtige Website-Tarife folgen. Bis dahin ist Website Free kostenlos.</p></section>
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
  store() {
    $("view").querySelectorAll("[data-filter]").forEach((b) => b.onclick = () => { storeState.filter = b.dataset.filter; renderView(); });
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

function editName() {
  const p = state.profile;
  const d = document.createElement("dialog");
  d.className = "dlg";
  d.innerHTML = `<form method="dialog" id="nf"><h2>Name und Profilbild</h2>
    <div class="dlg-av"><span class="av big" id="nprev">${avatarHtml(p)}</span></div>
    <label class="field">Name<input id="nn" maxlength="80" autocomplete="name" value="${esc(p.display_name || "")}"></label>
    <label class="field">Profilbild (https-Adresse, optional)<input id="na" type="url" maxlength="500" value="${esc(p.avatar_url || "")}" placeholder="https://"></label>
    <p class="err" id="nerr"></p>
    <div class="dlg-actions"><button class="secondary" value="cancel" type="button" id="nc">Abbrechen</button><button class="primary" id="ns" type="submit">Speichern</button></div></form>`;
  document.body.appendChild(d); d.showModal();
  $("nc").onclick = () => d.remove();
  d.addEventListener("close", () => d.remove());
  $("nf").onsubmit = async (e) => {
    e.preventDefault();
    const name = $("nn").value.trim(), av = $("na").value.trim();
    if (!name) { $("nerr").textContent = "Bitte gib deinen Namen ein."; return; }
    if (av && !/^https:\/\//.test(av)) { $("nerr").textContent = "Das Profilbild braucht eine https-Adresse."; return; }
    try {
      await rpc("update_my_haviko_profile", { p_display_name: name, p_avatar_url: av || null });
      d.remove(); toast("Gespeichert");
      state.profile = { ...state.profile, display_name: name, avatar_url: av || null };
      const v = location.hash; renderShell(); updateCounts(); if (location.hash !== v) location.hash = v; renderView();
    } catch (er) { $("nerr").textContent = friendly(er); }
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
  if (await ensureSession()) {
    if (LOGIN_HOST && !DEMO) { rpc("touch_haviko_app", { p_app: ctx.app }).catch(() => {}); return afterLogin(); }
    if (params.get("from") && nextURL() && !DEMO) { rpc("touch_haviko_app", { p_app: ctx.app }).catch(() => {}); return afterLogin(); }
    return renderOverview();
  }
  if (params.get("mode") === "register") return renderRegister();
  renderLogin();
})();
