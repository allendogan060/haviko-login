const SUPABASE_URL = "https://dlapwemckfhxklytbqkk.supabase.co";
const SUPABASE_KEY = "sb_publishable_VeeQLARNn-sULZ4snvp3HA_Hd78H5RN";
const DEVELOPMENT_MODE = false;
const DEVELOPMENT_PIN_HASH =
  "763f0a51a8e57db6ca611f045f3c5acc85075b79cedebf010f0d2277fb966c3e";
const AUTH_STORAGE_KEY = "servora-web-session";
const LAST_RESTAURANT_KEY = "servora-web-restaurant";
const SHARED_SESSION_COOKIE = "haviko_web_session";
const SHARED_RESTAURANT_COOKIE = "haviko_web_restaurant";
const LOGIN_URL = "https://login.haviko.de/";
const DASHBOARD_URL = "https://business.haviko.de/";
const IS_LOGIN_HOST = window.location.hostname === "login.haviko.de";
const IS_DASHBOARD_HOST = ["business.haviko.de", "dashboard.haviko.de"].includes(window.location.hostname);
const SWIFT_REFERENCE_SECONDS = 978307200;
const INITIAL_AUTH_MODE =
  new URLSearchParams(window.location.search).get("mode") === "register"
    ? "register"
    : "login";

// Prefill data when arriving via a "Restaurant beanspruchen" link from the
// Gastportal map. The user still has to click through each registration
// step themselves - this only fills the fields, it never skips ahead.
const CLAIM_PARAMS = (() => {
  const params = new URLSearchParams(window.location.search);
  const placeId = params.get("claimPlaceId");
  if (!placeId) return null;
  return {
    placeId,
    name: params.get("claimName") || "",
    address: params.get("claimAddress") || "",
    phone: params.get("claimPhone") || ""
  };
})();

function prefillClaimFields() {
  if (!CLAIM_PARAMS) return;
  if (CLAIM_PARAMS.name && $("register-name") && !$("register-name").value) {
    $("register-name").value = CLAIM_PARAMS.name;
  }
  if (CLAIM_PARAMS.phone && $("register-phone") && !$("register-phone").value) {
    $("register-phone").value = CLAIM_PARAMS.phone;
  }
  if (CLAIM_PARAMS.address) {
    // Best-effort split of a single address string (e.g. from Apple Maps)
    // into the separate fields. Not perfect, but the user reviews and can
    // correct it - they still have to click through every step regardless.
    const match = CLAIM_PARAMS.address.match(/^(.*?)\s*,\s*(\d{4,6})?\s*(.*)$/);
    if (match) {
      const [, streetPart, postalCode, cityPart] = match;
      const streetMatch = streetPart.match(/^(.*?)\s+(\d+\s*[a-zA-Z]?)$/);
      if ($("register-street") && !$("register-street").value) {
        $("register-street").value = streetMatch ? streetMatch[1] : streetPart;
      }
      if (streetMatch && $("register-house-number") && !$("register-house-number").value) {
        $("register-house-number").value = streetMatch[2];
      }
      if (postalCode && $("register-postal-code") && !$("register-postal-code").value) {
        $("register-postal-code").value = postalCode;
      }
      if (cityPart && $("register-city") && !$("register-city").value) {
        $("register-city").value = cityPart;
      }
    }
  }
}

const $ = (id) => document.getElementById(id);
const app = {
  session: null,
  workspace: null,
  data: null,
  updatedAt: null,
  route: "overview",
  reservationDate: localDateInput(new Date()),
  tableArea: "",
  tableViewMode: "grid",
  orderCart: [],
  orderTableID: null,
  reviews: [],
  loading: false,
  isLoggingOut: false,
  pendingVerification: null,
  legalBundle: null,
  fiscalStatus: null
};

const roleTitles = {
  restaurant_manager: "Restaurantleitung",
  management: "Management",
  service: "Service",
  kitchen: "Küche",
  bar: "Bar"
};

const stateRoleToDatabaseRole = {
  Restaurantleitung: "restaurant_manager",
  Management: "management",
  Service: "service",
  Küche: "kitchen",
  Bar: "bar"
};

const teamPermissions = [
  ["closeOwnShift", "Eigene Schicht schließen", "Die eigene laufende Schicht beenden."],
  ["editOwnProfile", "Eigenes Profil bearbeiten", "Name und Telefonnummer des eigenen Profils ändern."],
  ["manageCashDay", "Tagesbetrieb verwalten", "Tage öffnen und Tagesabschlüsse durchführen."],
  ["viewStatistics", "Statistiken ansehen", "Umsatz- und Betriebsstatistiken öffnen."],
  ["manageProducts", "Produkte verwalten", "Produkte, Kategorien und Preise bearbeiten."],
  ["manageReservations", "Reservierungen verwalten", "Reservierungen anlegen und bearbeiten."],
  ["manageGuests", "Gästeregister verwalten", "Gastprofile ansehen und bearbeiten."],
  ["manageTables", "Tische und Bereiche verwalten", "Tischplan und Bereiche bearbeiten."],
  ["manageTeam", "Team und Schichtplan verwalten", "Zugänge und geplante Schichten bearbeiten."],
  ["manageStations", "Stationen und Drucker verwalten", "Ausgabewege und Geräte konfigurieren."],
  ["managePayments", "Zahlungen und Stornos bearbeiten", "Zahlungen korrigieren oder stornieren."],
  ["viewReports", "Berichte ansehen", "Abschlüsse und exportierbare Berichte öffnen."]
];

function defaultPermissions(role) {
  if (role === "Restaurantleitung") return teamPermissions.map(([id]) => id);
  if (role === "Service") {
    return ["closeOwnShift", "manageReservations", "manageGuests", "manageTables"];
  }
  return ["closeOwnShift"];
}

const routes = [
  { id: "overview", title: "Start", roles: ["restaurant_manager", "management", "service", "kitchen", "bar"] },
  { id: "tables", title: "Tische", roles: ["restaurant_manager", "management", "service"] },
  { id: "orders", title: "Bestellungen", roles: ["restaurant_manager", "management", "service", "kitchen", "bar"] },
  { id: "reservations", title: "Reservierungen", roles: ["restaurant_manager", "management", "service"] },
  { id: "guests", title: "Gästeregister", roles: ["restaurant_manager", "management", "service"] },
  { id: "products", title: "Produkte", roles: ["restaurant_manager"] },
  { id: "team", title: "Team", roles: ["restaurant_manager"] },
  { id: "shifts", title: "Schicht", roles: ["restaurant_manager", "management", "service", "kitchen", "bar"] },
  { id: "analytics", title: "Statistik", roles: ["restaurant_manager", "management"] },
  { id: "reviews", title: "Bewertungen", roles: ["restaurant_manager", "management"] },
  { id: "stations", title: "Stationen", roles: ["restaurant_manager"] },
  { id: "settings", title: "Einstellungen", roles: ["restaurant_manager"] }
];

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function uuid() {
  return crypto.randomUUID();
}

function swiftDate(date = new Date()) {
  return date.getTime() / 1000 - SWIFT_REFERENCE_SECONDS;
}

function dateFromSwift(value) {
  if (value == null) return null;
  if (typeof value === "number") {
    return new Date((value + SWIFT_REFERENCE_SECONDS) * 1000);
  }
  return new Date(value);
}

function localDateInput(date) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function dateTimeFromInputs(date, time) {
  return new Date(`${date}T${time}:00`);
}

function formatDate(value, options = { dateStyle: "medium", timeStyle: "short" }) {
  const date = dateFromSwift(value);
  if (!date || Number.isNaN(date.getTime())) return "–";
  return new Intl.DateTimeFormat("de-DE", options).format(date);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR"
  }).format(Number(value || 0));
}

function inferKitchenOperatingMode(stations) {
  const modes = new Set(stations.map((station) => station.defaultMode));
  if (modes.has("print") && modes.has("digital")) return "hybrid";
  if (modes.size === 1 && modes.has("print")) return "printedKitchen";
  return "digitalKitchen";
}

function kitchenOperatingModeTitle(mode) {
  if (mode === "printedKitchen") return "Nur Bondruck";
  if (mode === "hybrid") return "Kombiniert";
  return "Nur digitale Stationen";
}

function operatingModeSupports(mode, stationMode) {
  return mode === "hybrid" ||
    (mode === "printedKitchen" && stationMode === "print") ||
    (mode === "digitalKitchen" && stationMode === "digital");
}

function productRoutingIssue(product) {
  const station = app.data?.stations?.find(
    (item) => String(item.name).localeCompare(String(product.station), "de", { sensitivity: "base" }) === 0
  );
  if (!station) return "Keine Station zugewiesen";
  if (station.isActive === false) return `Station „${station.name}“ ist deaktiviert`;
  if (!operatingModeSupports(app.data.kitchenOperatingMode, station.defaultMode)) {
    return "Station passt nicht zur Ausgabeart";
  }
  if (station.defaultMode === "print") {
    const printer = app.data.printers.find((item) => item.id === station.printerID);
    if (!printer) return "Kein Drucker zugewiesen";
    if (printer.isActive === false) return `Drucker „${printer.name}“ ist deaktiviert`;
  }
  return "";
}

function sameDay(value, dateInput = localDateInput(new Date())) {
  const date = dateFromSwift(value);
  return date && localDateInput(date) === dateInput;
}

function activeCashDay() {
  return (app.data?.cashDaySessions || []).find((session) => session.status === "open") || null;
}

function currentMember() {
  return (app.data?.team || []).find(
    (member) =>
      String(member.username || "").toLowerCase() ===
      String(app.workspace?.username || "").toLowerCase()
  );
}

function canManage() {
  return app.workspace?.role === "restaurant_manager";
}

function routeAllowed(routeID) {
  const route = routes.find((item) => item.id === routeID);
  return Boolean(route?.roles.includes(app.workspace?.role));
}

function roleRouteList() {
  return routes.filter((route) => route.roles.includes(app.workspace?.role));
}

const CORE_NAV_ROUTES = ["overview", "tables", "orders", "reservations", "shifts"];

function authHeaders(includeJSON = true) {
  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${app.session?.access_token || SUPABASE_KEY}`
  };
  if (includeJSON) headers["Content-Type"] = "application/json";
  return headers;
}

async function parseResponse(response) {
  const text = await response.text();
  let value = null;
  if (text) {
    try {
      value = JSON.parse(text);
    } catch {
      value = text;
    }
  }
  if (!response.ok) {
    const message =
      value?.message ||
      value?.msg ||
      value?.error_description ||
      value?.hint ||
      `Anfrage fehlgeschlagen (${response.status})`;
    const failure = new Error(message);
    // A-31: DETAIL unterscheidet zweiten Faktor ("second_factor") und Gerätewechsel ("device_switch")
    failure.details = typeof value?.details === "string" ? value.details : "";
    throw failure;
  }
  return value;
}

// Öffentliche Abfragen (auch ohne Anmeldung freigegeben, z. B. Wartungsstatus beim Laden der Seite, Schritt 1 der
// Anmeldung, Dublettenprüfung): legen nie ein anonymes Konto an. Eine vorhandene Anmeldung wird mitgeschickt.
const PUBLIC_RPCS = new Set([
  "get_system_status", "get_current_legal_bundle", "get_team_member_login_requirement",
  "get_team_member_login_methods", "find_matching_active_restaurant", "is_email_available"
]);

async function rpc(name, parameters = {}) {
  if (!PUBLIC_RPCS.has(name)) await ensureSession();
  else if (app.session || readStoredSession()) await ensureSession({ anonymous: false }).catch(() => null);
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(parameters)
  });
  return parseResponse(response);
}

// Sitzungsdienst auf id.haviko.de (08.12.2026): erneuert serverseitig und hält den Refresh-Token in einem Cookie, das
// Skripte nicht lesen können (HttpOnly). Einfache Anfrage (text/plain), also ohne CORS-Vorabfrage. kind: "web" = diese
// Restaurant-Sitzung, "id" = haviko. ID. null = nicht erreichbar oder lokal; dann gilt der bisherige Weg.
const SESSION_API = "https://id.haviko.de/session/";
const SESSION_API_ON = window.location.protocol === "https:" && window.location.hostname.endsWith(".haviko.de");
async function sessionApi(action, kind, body = {}, keepalive = false) {
  if (!SESSION_API_ON) return null;
  try {
    const r = await fetch(SESSION_API + action, { method: "POST", credentials: "include", keepalive, headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ kind, ...body }) });
    const v = await r.json().catch(() => null);
    return v ? { status: r.status, v } : null;
  } catch { return null; }
}
// Token vom Sitzungsdienst übernehmen: das Cookie hat er schon gesetzt, daraus den Rest (im Übergang auch den Refresh-Token)
function sessionFromApi(v, cookieName, previous) {
  let c = null;
  try { c = JSON.parse(readCookie(cookieName) || "null"); } catch { c = null; }
  return c && c.access_token === v.access_token ? c : { ...(previous || {}), access_token: v.access_token, expires_at: v.expires_at, token_type: "bearer" };
}

function saveSession(session) {
  app.session = session;
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  const sharedSession = {
    access_token: session?.access_token,
    refresh_token: session?.refresh_token,
    expires_at: session?.expires_at,
    expires_in: session?.expires_in,
    token_type: session?.token_type
  };
  document.cookie =
    `${SHARED_SESSION_COOKIE}=${encodeURIComponent(JSON.stringify(sharedSession))}; ` +
    "Max-Age=2592000; Path=/; Domain=.haviko.de; Secure; SameSite=Lax";
  if (sharedSession.access_token && sharedSession.refresh_token) {
    sessionApi("set", "web", { access_token: sharedSession.access_token, refresh_token: sharedSession.refresh_token, expires_at: sharedSession.expires_at }, true);
  }
}

function readCookie(name) {
  const prefix = `${name}=`;
  const item = document.cookie
    .split(";")
    .map((value) => value.trim())
    .find((value) => value.startsWith(prefix));
  return item ? decodeURIComponent(item.slice(prefix.length)) : null;
}

function readStoredSession() {
  try {
    const local = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || "null");
    if (local?.access_token || local?.refresh_token) return local;
    return JSON.parse(readCookie(SHARED_SESSION_COOKIE) || "null");
  } catch {
    return null;
  }
}

function saveLastRestaurant(restaurantID) {
  localStorage.setItem(LAST_RESTAURANT_KEY, restaurantID);
  document.cookie =
    `${SHARED_RESTAURANT_COOKIE}=${encodeURIComponent(restaurantID)}; ` +
    "Max-Age=2592000; Path=/; Domain=.haviko.de; Secure; SameSite=Lax";
}

function readLastRestaurant() {
  return localStorage.getItem(LAST_RESTAURANT_KEY) || readCookie(SHARED_RESTAURANT_COOKIE);
}

function clearSession() {
  app.session = null;
  app.workspace = null;
  app.data = null;
  localStorage.removeItem(AUTH_STORAGE_KEY);
  localStorage.removeItem(LAST_RESTAURANT_KEY);
  document.cookie =
    `${SHARED_SESSION_COOKIE}=; Max-Age=0; Path=/; Domain=.haviko.de; Secure; SameSite=Lax`;
  document.cookie =
    `${SHARED_RESTAURANT_COOKIE}=; Max-Age=0; Path=/; Domain=.haviko.de; Secure; SameSite=Lax`;
}

async function createAnonymousSession() {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ data: { client: "servora-web" } })
  });
  const session = await parseResponse(response);
  session.expires_at = Math.floor(Date.now() / 1000) + Number(session.expires_in || 3600);
  saveSession(session);
  return session;
}

async function refreshSession(refreshToken) {
  const response = await fetch(
    `${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`,
    {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ refresh_token: refreshToken })
    }
  );
  const session = await parseResponse(response);
  session.expires_at = Math.floor(Date.now() / 1000) + Number(session.expires_in || 3600);
  saveSession(session);
  return session;
}

async function ensureSession({ anonymous = !IS_DASHBOARD_HOST } = {}) {
  if (!app.session) {
    app.session = readStoredSession();
  }
  if (
    app.session?.access_token &&
    Number(app.session.expires_at || 0) > Math.floor(Date.now() / 1000) + 60
  ) {
    return app.session;
  }
  // Erst der Sitzungsdienst (nimmt immer den neuesten Stand aus den Cookies), sonst wie bisher selbst erneuern
  const api = await sessionApi("token", "web");
  if (api?.status === 200 && api.v?.access_token) {
    app.session = sessionFromApi(api.v, SHARED_SESSION_COOKIE, app.session);
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(app.session));
    return app.session;
  }
  if (app.session?.refresh_token) {
    try {
      return await refreshSession(app.session.refresh_token);
    } catch {
      clearSession();
    }
  }
  // Anonymes Konto nur, wo es gebraucht wird (Anmeldung, Registrierung, Freigabe, Passwort zurücksetzen),
  // nie beim Laden der Seite und nie im Dashboard.
  if (!anonymous) throw new Error("Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.");
  return createAnonymousSession();
}

async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function defaultState(session) {
  const ownerID = uuid();
  return {
    restaurantName: session.restaurant_name,
    restaurantCode: session.restaurant_code,
    tables: [],
    areas: [],
    hiddenAreas: [],
    products: [],
    categories: ["Speisen"],
    categoryColors: { Speisen: "blue" },
    categoryParents: {},
    kitchenOperatingMode: "digitalKitchen",
    stations: [
      {
        id: uuid(),
        name: "Küche",
        icon: "flame",
        defaultMode: "digital",
        accessUsername: null,
        colorName: "orange",
        isActive: true,
        warningMinutes: 12,
        printerID: null
      }
    ],
    team: [
      {
        id: ownerID,
        name: session.display_name,
        role: "Restaurantleitung",
        phone: "",
        username: session.username
      }
    ],
    devices: [],
    currentMemberID: ownerID,
    tickets: [],
    reservations: [],
    guestReviews: [],
    tableOrders: {},
    tableSaleItems: {},
    tableRevenue: {},
    activeShiftStart: null,
    activeBreakStart: null,
    accumulatedBreak: 0,
    shiftRecords: [],
    scheduledShifts: [],
    shiftRequests: [],
    absenceRequests: [],
    paymentMethods: [
      { id: uuid(), name: "Barzahlung", kind: "Bar", isEnabled: true, isBuiltIn: true },
      { id: uuid(), name: "Kartenzahlung", kind: "Karte", isEnabled: true, isBuiltIn: true },
      { id: uuid(), name: "Gutschein", kind: "Gutschein", isEnabled: true, isBuiltIn: true }
    ],
    paymentRecords: [],
    counterSales: [],
    vouchers: [],
    voucherConfiguration: {
      style: "Buchstaben + Zahlen",
      prefix: "GUT",
      length: 6,
      usesSeparator: true
    },
    printers: [],
    printJobs: [],
    onlineBookingConfiguration: defaultOnlineBookingConfiguration(session),
    servoraPlusEntitlement: {
      restaurantID: session.restaurant_id,
      plan: "free",
      accessSource: "free",
      isActive: false,
      validUntil: null,
      grantedAt: null,
      grantedBy: null
    },
    fiscalConfiguration: {
      receiptPrefix: "SV",
      nextReceiptSequence: 1,
      isTestMode: true,
      fiscalizationState: "notConfigured",
      cashRegisterSerialNumber: null,
      tseSerialNumber: null,
      tseCertificateID: null,
      dsfinvKVersion: "2.4"
    },
    fiscalReceipts: [],
    cashDaySessions: [],
    fiscalAuditEvents: []
  };
}

function defaultOnlineBookingConfiguration(session = {}) {
  const publicID = session.restaurant_id || session.restaurantId || uuid();
  const restaurantName =
    session.restaurant_name || session.restaurantName || "Restaurant";
  return {
    publicID,
    restaurant: {
      id: uuid(),
      slug: String(restaurantName)
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
      name: restaurantName,
      description: "",
      restaurantType: "Restaurant",
      address: "",
      phone: "",
      email: "",
      website: "",
      directions: "",
      openingHoursText: "",
      languageCode: "de",
      logoData: null,
      titleImageData: null,
      settings: {
        bookingEnabled: false,
        automaticConfirmation: true,
        standardDurationMinutes: 90,
        minimumLeadMinutes: 120,
        maximumAdvanceDays: 90,
        maximumPartySize: 10,
        allowsSameDay: true,
        bufferMinutes: 15,
        slotIntervalMinutes: 15,
        dayAvailability: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
          id: weekday,
          isOpen: weekday !== 2,
          windows: [{
            id: uuid(),
            startMinutes: 18 * 60,
            endMinutes: 21 * 60
          }]
        })),
        allowedAreas: [],
        allowsAreaPreference: true,
        allowsConcreteTable: false,
        cancellationHours: 24,
        latestArrivalMinutes: 15,
        waitlistEnabled: true,
        maximumWaitlistEntriesPerSlot: 20,
        blockedPeriods: [],
        clockInRequiresLocation: false,
        clockInLatitude: null,
        clockInLongitude: null,
        clockInRadiusMeters: 150,
        allowsManagerLocationOverride: true,
        fieldVisibility: {
          Vorname: "Pflichtfeld",
          Nachname: "Pflichtfeld",
          "E-Mail-Adresse": "Pflichtfeld",
          Telefonnummer: "Optional",
          Adresse: "Optional",
          Hinweise: "Optional",
          "Freiwillige Allergiehinweise": "Optional"
        }
      }
    }
  };
}

function pairsToObject(value) {
  if (Array.isArray(value)) {
    const result = {};
    for (let i = 0; i < value.length - 1; i += 2) {
      result[value[i]] = value[i + 1];
    }
    return result;
  }
  if (value && typeof value === "object") return value;
  return {};
}

function objectToPairs(value) {
  if (Array.isArray(value)) return value;
  return Object.entries(value || {}).flatMap(([key, val]) => [key, val]);
}

function normalizeState(state = {}) {
  return {
    restaurantName: state.restaurantName || app.workspace?.restaurantName || "Restaurant",
    restaurantCode: state.restaurantCode || app.workspace?.restaurantCode || "",
    tables: state.tables || [],
    areas: state.areas || [],
    hiddenAreas: state.hiddenAreas || [],
    products: state.products || [],
    categories: state.categories?.length ? state.categories : ["Speisen"],
    categoryColors: state.categoryColors || { Speisen: "blue" },
    categoryParents: state.categoryParents || {},
    kitchenOperatingMode:
      state.kitchenOperatingMode ||
      inferKitchenOperatingMode(state.stations || []),
    stations: state.stations || [],
    team: state.team || [],
    devices: state.devices || [],
    currentMemberID: state.currentMemberID || null,
    tickets: state.tickets || [],
    reservations: state.reservations || [],
    guestReviews: state.guestReviews || [],
    tableOrders: pairsToObject(state.tableOrders),
    tableSaleItems: pairsToObject(state.tableSaleItems),
    tableRevenue: pairsToObject(state.tableRevenue),
    activeShiftStart: state.activeShiftStart ?? null,
    activeBreakStart: state.activeBreakStart ?? null,
    accumulatedBreak: state.accumulatedBreak || 0,
    shiftRecords: state.shiftRecords || [],
    scheduledShifts: state.scheduledShifts || [],
    shiftRequests: state.shiftRequests || [],
    absenceRequests: state.absenceRequests || [],
    paymentMethods: state.paymentMethods || [],
    paymentRecords: state.paymentRecords || [],
    counterSales: state.counterSales || [],
    vouchers: state.vouchers || [],
    voucherConfiguration: state.voucherConfiguration || {
      style: "Buchstaben + Zahlen",
      prefix: "GUT",
      length: 6,
      usesSeparator: true
    },
    printers: state.printers || [],
    printJobs: state.printJobs || [],
    onlineBookingConfiguration:
      state.onlineBookingConfiguration ||
      defaultOnlineBookingConfiguration(app.workspace || {}),
    servoraPlusEntitlement: state.servoraPlusEntitlement || null,
    fiscalConfiguration: state.fiscalConfiguration || {
      receiptPrefix: "SV",
      nextReceiptSequence: 1,
      isTestMode: true,
      fiscalizationState: "notConfigured"
    },
    fiscalReceipts: state.fiscalReceipts || [],
    cashDaySessions: state.cashDaySessions || [],
    fiscalAuditEvents: state.fiscalAuditEvents || [],
    loyaltyConfiguration: state.loyaltyConfiguration || {
      enabled: false,
      visitsRequired: 5,
      rewardKind: "freeProduct",
      voucherValue: 10,
      discountPercentage: 10,
      freeProductName: "Gratis Dessert"
    },
    digitalReceiptConfiguration: state.digitalReceiptConfiguration || {
      enabled: false,
      tipLinkURL: ""
    }
  };
}

async function initializeRestaurantState(session, setup = {}) {
  const initial = applyRegistrationSetup(defaultState(session), setup);
  const result = await rpc("web_initialize_restaurant_state", {
    p_restaurant_id: session.restaurant_id,
    p_state: initial
  });
  return result;
}

function composeRegisterAddress() {
  const street = $("register-street").value.trim();
  const houseNumber = $("register-house-number").value.trim();
  const postalCode = $("register-postal-code").value.trim();
  const city = $("register-city").value.trim();
  const line1 = [street, houseNumber].filter(Boolean).join(" ");
  const line2 = [postalCode, city].filter(Boolean).join(" ");
  return [line1, line2].filter(Boolean).join(", ");
}

function registrationSetup() {
  const areas = $("register-areas").value
    .split(",")
    .map((area) => area.trim())
    .filter(Boolean);
  const routing = $("register-routing").value;
  const reservationDuration = Number($("register-reservation-duration").value || 90);
  return {
    email: $("register-email").value.trim().toLowerCase(),
    phone: $("register-phone").value.trim(),
    website: $("register-website").value.trim(),
    address: composeRegisterAddress(),
    areas: areas.length ? areas : ["Innenbereich"],
    routing,
    reservationDuration
  };
}

function applyRegistrationSetup(state, setup) {
  const areas = setup.areas || ["Innenbereich"];
  const booking = state.onlineBookingConfiguration || defaultOnlineBookingConfiguration();
  booking.restaurant.restaurantType = $("register-type").value;
  booking.restaurant.address = setup.address || "";
  booking.restaurant.phone = setup.phone || "";
  booking.restaurant.email = setup.email || "";
  booking.restaurant.website = setup.website || "";
  booking.restaurant.settings.allowedAreas = areas;
  booking.restaurant.settings.standardDurationMinutes = setup.reservationDuration || 90;
  return {
    ...state,
    areas,
    kitchenOperatingMode: setup.routing || "digitalKitchen",
    stations: [
      {
        id: uuid(),
        name: "Küche",
        icon: "flame",
        defaultMode: setup.routing === "printedKitchen" ? "print" : "digital",
        accessUsername: null,
        colorName: "orange",
        isActive: true,
        warningMinutes: 12,
        printerID: null
      }
    ],
    onlineBookingConfiguration: booking
  };
}

async function fetchLegalBundle() {
  try {
    return await rpc("get_current_legal_bundle");
  } catch {
    return { terms_version: 1, privacy_version: 1 };
  }
}

async function requestOwnerEmailVerification(email, restaurantID) {
  const response = await fetch(
    `${SUPABASE_URL}/functions/v1/registration-email-verification`,
    {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ email, restaurantId: restaurantID })
    }
  );
  return parseResponse(response);
}

async function verifyRegistrationEmailCode(restaurantID, code) {
  const rows = await rpc("verify_registration_email_code", {
    p_restaurant_id: restaurantID,
    p_code: code
  });
  return Array.isArray(rows) ? rows[0] : rows;
}

async function handleEmailConfirmationRedirect() {
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const type = hashParams.get("type");
  const accessToken = hashParams.get("access_token");
  if (!accessToken || (type !== "email_change" && type !== "signup")) return false;
  const restaurantID = new URLSearchParams(window.location.search).get("verify_restaurant");
  const session = {
    access_token: accessToken,
    refresh_token: hashParams.get("refresh_token"),
    token_type: hashParams.get("token_type") || "bearer",
    expires_in: Number(hashParams.get("expires_in") || 3600)
  };
  session.expires_at = Math.floor(Date.now() / 1000) + session.expires_in;
  saveSession(session);
  history.replaceState({}, "", window.location.pathname);
  $("boot-shell")?.classList.add("hidden");
  document.body.classList.remove("is-booting");
  $("confirmed-shell").classList.remove("hidden");
  const continueButton = $("confirmed-continue-button");
  if (restaurantID) {
    try {
      await rpc("sync_primary_owner_auth_email", { p_restaurant_id: restaurantID });
    } catch {
      /* confirmation still succeeded even if the sync retry fails; user can retry from the dashboard */
    }
    continueButton.addEventListener("click", () => window.location.assign(DASHBOARD_URL), { once: true });
  } else {
    continueButton.textContent = "Schließen";
    continueButton.addEventListener("click", () => window.close(), { once: true });
  }
  return true;
}

async function requestPasswordReset(restaurantCode) {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/owner-password-reset`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ restaurantCode })
  });
  return parseResponse(response);
}

async function requestLogin2FACode(restaurantCode, username) {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/team-member-login-2fa`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ restaurantCode, username })
  });
  return parseResponse(response);
}

function showLogin2FAShell() {
  $("login-2fa-error").classList.add("hidden");
  $("login-2fa-code").value = "";
  $("login-2fa-message").textContent = "Wir haben einen 6-stelligen Anmeldecode per E-Mail gesendet. Gib ihn unten ein, um dich anzumelden.";
  $("login-2fa-shell").classList.remove("hidden");
  $("login-2fa-code").focus();
}

function hideLogin2FAShell() {
  $("login-2fa-shell").classList.add("hidden");
}

function startLogin2FACooldown(seconds = 30) {
  const button = $("login-2fa-resend-button");
  if (app.login2FACooldownTimer) clearInterval(app.login2FACooldownTimer);
  let remaining = seconds;
  const update = () => {
    if (remaining > 0) {
      button.disabled = true;
      button.classList.add("is-cooling-down");
      button.textContent = `Code erneut senden (${remaining}s)`;
    } else {
      button.disabled = false;
      button.classList.remove("is-cooling-down");
      button.textContent = "Code erneut senden";
      clearInterval(app.login2FACooldownTimer);
      app.login2FACooldownTimer = null;
    }
    remaining -= 1;
  };
  update();
  app.login2FACooldownTimer = setInterval(update, 1000);
}

async function resendLogin2FACode() {
  const pending = app.pendingLogin2FA;
  if (!pending) return;
  const button = $("login-2fa-resend-button");
  const error = $("login-2fa-error");
  error.classList.add("hidden");
  button.disabled = true;
  button.textContent = "Wird gesendet …";
  try {
    await requestLogin2FACode(pending.restaurantCode, pending.username);
    $("login-2fa-code").value = "";
    $("login-2fa-message").textContent = "Wir haben dir einen neuen Anmeldecode gesendet.";
    startLogin2FACooldown();
  } catch (caught) {
    error.textContent = friendlyError(caught);
    error.classList.remove("hidden");
    button.disabled = false;
    button.textContent = "Code erneut senden";
  }
}

function cancelLogin2FA() {
  app.pendingLogin2FA = null;
  if (app.login2FACooldownTimer) {
    clearInterval(app.login2FACooldownTimer);
    app.login2FACooldownTimer = null;
  }
  hideLogin2FAShell();
}

async function confirmLogin2FA() {
  const pending = app.pendingLogin2FA;
  if (!pending) return;
  const button = $("login-2fa-confirm-button");
  const error = $("login-2fa-error");
  const code = $("login-2fa-code").value.trim();
  error.classList.add("hidden");
  const cleanCode = code.replace(/[\s-]/g, "").toUpperCase();
  const validCode = pending.codeMode === "totp" ? (/^\d{6}$/.test(cleanCode) || /^[A-Z0-9]{20}$/.test(cleanCode)) : /^\d{6}$/.test(code);
  if (!validCode) {
    error.textContent = pending.codeMode === "totp" ? "Bitte gib den 6-stelligen Code oder einen 20-stelligen Backup-Code ein." : "Bitte gib den 6-stelligen Code ein.";
    error.classList.remove("hidden");
    return;
  }
  button.disabled = true;
  button.textContent = "Wird geprüft …";
  try {
    if (pending.deviceSwitch) {
      const okSwitch = await rpc(pending.codeMode === "totp" ? "approve_login_with_authenticator" : "approve_device_switch_with_code", {
        p_restaurant_code: pending.restaurantCode,
        p_username: pending.username,
        p_password: pending.password,
        p_code: pending.codeMode === "totp" ? cleanCode : code
      });
      if (!okSwitch) throw new Error("Der Code ist ungültig oder abgelaufen.");
      if (app.login2FACooldownTimer) { clearInterval(app.login2FACooldownTimer); app.login2FACooldownTimer = null; }
      hideLogin2FAShell();
      if (!(await finishDeviceSwitch(pending))) return;
      await completeVerifiedLogin(pending.session);
      app.pendingLogin2FA = null;
      return;
    }
    const ok = await rpc("check_team_member_login_2fa_code", {
      p_restaurant_code: pending.restaurantCode,
      p_username: pending.username,
      p_code: code
    });
    if (!ok) {
      throw new Error("Der Code ist ungültig oder abgelaufen.");
    }
    if (app.login2FACooldownTimer) {
      clearInterval(app.login2FACooldownTimer);
      app.login2FACooldownTimer = null;
    }
    hideLogin2FAShell();
    await loadWorkspace(pending.session.restaurant_id);
    redirectToDashboardIfOnLoginHost();
    const isDeviceAccess = app.data.devices.some(
      (device) =>
        String(device.loginName || device.name).localeCompare(
          pending.session.username,
          "de",
          { sensitivity: "base" }
        ) === 0
    );
    if (isDeviceAccess) {
      await logout();
      throw new Error("Gerätezugänge können sich nur in der haviko.-App anmelden.");
    }
    app.pendingLogin2FA = null;
  } catch (caught) {
    error.textContent = friendlyError(caught);
    error.classList.remove("hidden");
  } finally {
    button.disabled = false;
    button.textContent = "Bestätigen – anmelden";
  }
}

// MARK: HAVIKO ID - Anmeldung bestaetigen (App oder E-Mail-Code)

function showTotpCodeShell() {
  const pending = app.pendingLogin2FA;
  if (!pending) return;
  pending.codeMode = "totp";
  hideLoginMethodShell();
  stopAppApproval();
  $("login-approval-shell").classList.add("hidden");
  $("login-2fa-error").classList.add("hidden");
  $("login-2fa-code").value = "";
  $("login-2fa-message").textContent = "Gib den 6-stelligen Code aus deiner Authenticator-App ein. Hast du keinen Zugriff darauf, funktioniert auch einer deiner 20-stelligen Backup-Codes.";
  $("login-2fa-resend-button").classList.add("hidden");
  $("login-2fa-shell").classList.remove("hidden");
  $("login-2fa-code").focus();
}

async function startEmailLoginCode() {
  const pending = app.pendingLogin2FA;
  if (!pending) return;
  hideLoginMethodShell();
  stopAppApproval();
  $("login-approval-shell").classList.add("hidden");
  pending.codeMode = "email";
  $("login-2fa-resend-button").classList.remove("hidden");
  await requestLogin2FACode(pending.restaurantCode, pending.username);
  showLogin2FAShell();
  startLogin2FACooldown();
}

function showLoginMethodShell() {
  $("login-method-error").classList.add("hidden");
  $("login-method-shell").classList.remove("hidden");
}

function hideLoginMethodShell() {
  $("login-method-shell").classList.add("hidden");
}

function describeThisBrowser() {
  const ua = navigator.userAgent.toLowerCase();
  const browser = ua.includes("edg/") ? "Edge"
    : ua.includes("chrome/") ? "Chrome"
    : ua.includes("firefox/") ? "Firefox"
    : ua.includes("safari/") ? "Safari"
    : "Browser";
  const system = ua.includes("iphone") ? "iPhone"
    : ua.includes("ipad") ? "iPad"
    : ua.includes("android") ? "Android"
    : ua.includes("mac os") ? "Mac"
    : ua.includes("windows") ? "Windows"
    : ua.includes("linux") ? "Linux"
    : "";
  return system ? `${browser} · ${system}` : browser;
}

function setApprovalState(state, title, message) {
  const visual = document.querySelector("#login-approval-shell .approval-visual");
  visual.classList.toggle("is-done", state === "done");
  visual.classList.toggle("is-stopped", state === "stopped");
  $("login-approval-title").textContent = title;
  $("login-approval-message").textContent = message;
  const waiting = state === "waiting";
  $("login-approval-retry").classList.toggle("hidden", waiting || state === "done");
  $("login-approval-email").classList.toggle("hidden", !app.pendingLogin2FA?.useEmail || state === "done");
  $("login-approval-totp").classList.toggle("hidden", !app.pendingLogin2FA?.useTotp || state === "done");
  $("login-approval-timer").classList.toggle("hidden", !waiting);
}

function stopAppApproval() {
  if (app.approvalPollTimer) clearInterval(app.approvalPollTimer);
  if (app.approvalCountdownTimer) clearInterval(app.approvalCountdownTimer);
  app.approvalPollTimer = null;
  app.approvalCountdownTimer = null;
  app.approvalID = null;
}

async function startAppApproval() {
  const pending = app.pendingLogin2FA;
  if (!pending) return;
  hideLoginMethodShell();
  stopAppApproval();
  const error = $("login-approval-error");
  error.classList.add("hidden");
  $("login-approval-device").textContent = describeThisBrowser();
  setApprovalState(
    "waiting",
    "Bestätige in der App",
    "Wir haben eine Mitteilung an deine haviko.-App gesendet. Öffne sie und tippe auf „Anmeldung erlauben“."
  );
  $("login-approval-shell").classList.remove("hidden");

  try {
    await ensureSession({ anonymous: true });
    const response = await fetch(`${SUPABASE_URL}/functions/v1/login-approval-request`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(pending.deviceSwitch ? {
        restaurantCode: pending.restaurantCode,
        username: pending.username,
        password: pending.password,
        appLabel: "haviko. Business",
        deviceLabel: describeThisBrowser(),
        deviceKind: "web"
      } : {
        restaurantId: pending.session.restaurant_id,
        appLabel: "haviko. Business",
        deviceLabel: describeThisBrowser()
      })
    });
    const result = await parseResponse(response);
    if (!result?.id) throw new Error("Die Bestätigung konnte nicht angefragt werden.");
    app.approvalID = result.id;
    if (!result.pushSent) {
      $("login-approval-message").textContent =
        "Öffne die haviko.-App auf deinem Handy. Die Anfrage erscheint dort automatisch, sobald die App offen ist.";
    }
  } catch (caught) {
    setApprovalState("stopped", "Nicht gesendet", "Die Anfrage konnte nicht an deine App geschickt werden.");
    error.textContent = friendlyError(caught);
    error.classList.remove("hidden");
    return;
  }

  const expiresAt = Date.now() + 180 * 1000;
  const updateCountdown = () => {
    const remaining = Math.max(0, Math.round((expiresAt - Date.now()) / 1000));
    $("login-approval-timer").textContent =
      `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
  };
  updateCountdown();
  app.approvalCountdownTimer = setInterval(updateCountdown, 1000);
  app.approvalPollTimer = setInterval(pollAppApproval, 2000);
}

async function finishDeviceSwitch(pending) {
  let claimed = null;
  try {
    const rows = await rpc("claim_restaurant_access", {
      p_restaurant_code: pending.restaurantCode,
      p_member_username: pending.username,
      p_member_password: pending.password
    });
    claimed = Array.isArray(rows) ? rows[0] : rows;
  } catch { claimed = null; }
  if (!claimed?.restaurant_id) {
    $("login-2fa-shell").classList.add("hidden");
    $("login-approval-shell").classList.remove("hidden");
    setApprovalState("stopped", "Anmeldung fehlgeschlagen", pending.secondFactor ? "Die Anmeldung konnte nicht abgeschlossen werden. Bitte melde dich erneut an." : "Der Gerätewechsel konnte nicht abgeschlossen werden. Bitte melde dich erneut an.");
    app.pendingLogin2FA = null;
    return false;
  }
  pending.session = claimed;
  pending.password = "";
  if (window.playDeviceTransfer) await window.playDeviceTransfer({ me: "new", newKind: "laptop" });
  return true;
}

async function pollAppApproval() {
  const approvalID = app.approvalID;
  const pending = app.pendingLogin2FA;
  if (!approvalID || !pending || app.approvalPolling) return;
  app.approvalPolling = true;
  try {
    const status = await rpc("get_login_approval_status", { p_id: approvalID });
    if (approvalID !== app.approvalID) return;
    if (status === "approved") {
      stopAppApproval();
      setApprovalState("done", "Anmeldung erlaubt", "Du wirst jetzt angemeldet …");
      if (pending.deviceSwitch && !(await finishDeviceSwitch(pending))) return;
      await completeVerifiedLogin(pending.session);
      $("login-approval-shell").classList.add("hidden");
      app.pendingLogin2FA = null;
    } else if (status === "denied") {
      stopAppApproval();
      setApprovalState("stopped", "Anmeldung abgelehnt", "Die Anmeldung wurde in der haviko.-App abgelehnt. Warst du das nicht, ändere bitte dein Passwort.");
      app.pendingLogin2FA = { ...pending, denied: true };
      await dropPendingSession();
    } else if (status === "expired" || status === "missing") {
      stopAppApproval();
      setApprovalState("stopped", "Zeit abgelaufen", "Die Anfrage wurde nicht rechtzeitig bestätigt. Du kannst eine neue Mitteilung senden.");
    }
  } catch {
    /* kurzzeitige Netzwerkfehler: beim naechsten Intervall erneut versuchen */
  } finally {
    app.approvalPolling = false;
  }
}

async function dropPendingSession() {
  try {
    if (app.session?.access_token) {
      await fetch(`${SUPABASE_URL}/auth/v1/logout`, { method: "POST", headers: authHeaders(false) });
    }
  } catch {
    /* Sitzung wird lokal trotzdem verworfen */
  }
  clearSession();
}

async function cancelAppApproval() {
  stopAppApproval();
  const wasPending = Boolean(app.pendingLogin2FA);
  app.pendingLogin2FA = null;
  $("login-approval-shell").classList.add("hidden");
  hideLoginMethodShell();
  if (wasPending) await dropPendingSession();
}

async function retryAppApproval() {
  const pending = app.pendingLogin2FA;
  if (!pending) return;
  if (pending.denied) {
    // Nach einer Ablehnung neu mit Passwort anmelden.
    app.pendingLogin2FA = null;
    $("login-approval-shell").classList.add("hidden");
    $("login-password").value = "";
    $("login-password").focus();
    return;
  }
  await startAppApproval();
}

async function completeVerifiedLogin(session) {
  await loadWorkspace(session.restaurant_id);
  redirectToDashboardIfOnLoginHost();
  const isDeviceAccess = app.data.devices.some(
    (device) =>
      String(device.loginName || device.name).localeCompare(
        session.username,
        "de",
        { sensitivity: "base" }
      ) === 0
  );
  if (isDeviceAccess) {
    await logout();
    throw new Error("Gerätezugänge können sich nur in der haviko.-App anmelden.");
  }
}

function showForgotPasswordShell() {
  $("forgot-password-error").classList.add("hidden");
  $("forgot-password-success").classList.add("hidden");
  $("forgot-password-code").value = $("login-code").value.trim();
  $("forgot-password-form").classList.remove("hidden");
  $("forgot-password-shell").classList.remove("hidden");
}

function hideForgotPasswordShell() {
  $("forgot-password-shell").classList.add("hidden");
}

async function submitForgotPassword(event) {
  event.preventDefault();
  const button = $("forgot-password-submit");
  const error = $("forgot-password-error");
  error.classList.add("hidden");
  const restaurantCode = $("forgot-password-code").value.trim();
  if (!restaurantCode) return;
  button.disabled = true;
  button.textContent = "Wird gesendet …";
  try {
    await requestPasswordReset(restaurantCode);
    $("forgot-password-form").classList.add("hidden");
    $("forgot-password-success").classList.remove("hidden");
  } catch (caught) {
    error.textContent = friendlyError(caught);
    error.classList.remove("hidden");
  } finally {
    button.disabled = false;
    button.textContent = "Link anfordern";
  }
}

async function requestKennungReminder(email) {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/owner-kennung-reminder`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ email })
  });
  return parseResponse(response);
}

function showForgotCodeShell() {
  $("forgot-code-error").classList.add("hidden");
  $("forgot-code-success").classList.add("hidden");
  $("forgot-code-email").value = "";
  $("forgot-code-form").classList.remove("hidden");
  $("forgot-code-shell").classList.remove("hidden");
  $("forgot-code-email").focus();
}

function hideForgotCodeShell() {
  $("forgot-code-shell").classList.add("hidden");
}

async function submitForgotCode(event) {
  event.preventDefault();
  const button = $("forgot-code-submit");
  const error = $("forgot-code-error");
  error.classList.add("hidden");
  const email = $("forgot-code-email").value.trim();
  if (!email || !$("forgot-code-email").checkValidity()) {
    error.textContent = "Bitte gib eine gültige E-Mail-Adresse ein.";
    error.classList.remove("hidden");
    return;
  }
  button.disabled = true;
  button.textContent = "Wird gesendet …";
  try {
    await requestKennungReminder(email);
    $("forgot-code-form").classList.add("hidden");
    $("forgot-code-success").classList.remove("hidden");
  } catch (caught) {
    error.textContent = friendlyError(caught);
    error.classList.remove("hidden");
  } finally {
    button.disabled = false;
    button.textContent = "Kennung anfordern";
  }
}

async function handlePasswordResetRedirect() {
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const type = hashParams.get("type");
  const accessToken = hashParams.get("access_token");
  if (!accessToken || type !== "recovery") return false;
  const session = {
    access_token: accessToken,
    refresh_token: hashParams.get("refresh_token"),
    token_type: hashParams.get("token_type") || "bearer",
    expires_in: Number(hashParams.get("expires_in") || 3600)
  };
  session.expires_at = Math.floor(Date.now() / 1000) + session.expires_in;
  saveSession(session);
  history.replaceState({}, "", window.location.pathname);
  $("boot-shell")?.classList.add("hidden");
  document.body.classList.remove("is-booting");
  $("reset-shell").classList.remove("hidden");
  return true;
}

async function submitPasswordReset(event) {
  event.preventDefault();
  const button = $("reset-password-submit");
  const error = $("reset-password-error");
  error.classList.add("hidden");
  const newPassword = $("reset-password-new").value;
  const confirmPassword = $("reset-password-confirm").value;
  if (newPassword.length < 10) {
    error.textContent = "Das neue Passwort muss mindestens 10 Zeichen haben.";
    error.classList.remove("hidden");
    return;
  }
  if (newPassword !== confirmPassword) {
    error.textContent = "Die Passwörter stimmen nicht überein.";
    error.classList.remove("hidden");
    return;
  }
  button.disabled = true;
  button.textContent = "Wird gespeichert …";
  try {
    const userResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: authHeaders(false)
    });
    const user = await parseResponse(userResponse);
    const resetToken = user?.user_metadata?.servora_password_reset_token;
    if (!resetToken) throw new Error("Invalid or expired reset token");
    await rpc("complete_owner_password_reset", {
      p_reset_token: resetToken,
      p_new_password: newPassword
    });
    $("reset-password-form").innerHTML = `
      <div class="empty-state">
        <h2>Passwort gespeichert</h2>
        <p>Du kannst dich jetzt mit deinem neuen Passwort anmelden.</p>
        <button class="primary full" type="button" id="reset-password-done">Zur Anmeldung</button>
      </div>`;
    $("reset-password-done").addEventListener("click", () => window.location.assign(LOGIN_URL));
  } catch (caught) {
    error.textContent = friendlyError(caught);
    error.classList.remove("hidden");
    button.disabled = false;
    button.textContent = "Passwort speichern";
  }
}

function showRegistrationSuccess(session) {
  saveLastRestaurant(session.restaurant_id);
  document.title = "Einrichtung abgeschlossen | haviko.";
  $("auth-title").textContent = "Einrichtung abgeschlossen";
  $("auth-subtitle").textContent = "Speichere deine Restaurantkennung.";
  $("register-done-name").textContent = session.restaurant_name;
  $("register-done-code").textContent = session.restaurant_code;
  goToRegisterStep("done");
}

function showEmailVerificationGate({ restaurantID, email, sendFailed = false }) {
  app.pendingVerification = { restaurantID, email };
  $("verify-email").textContent = email || "–";
  $("verify-error").classList.add("hidden");
  $("verify-code").value = "";
  $("verify-message").textContent = sendFailed
    ? "Der Bestätigungscode konnte gerade nicht gesendet werden. Bitte versuche es erneut."
    : `Wir haben einen 6-stelligen Bestätigungscode an ${email || "deine Recovery-E-Mail"} gesendet. Gib ihn unten ein, um fortzufahren.`;
  $("verify-shell").classList.remove("hidden");
  if (!sendFailed) {
    $("verify-code").focus();
    startResendCooldown();
  }
}

function hideEmailVerificationGate() {
  $("verify-shell").classList.add("hidden");
}

async function checkEmailVerification() {
  const pending = app.pendingVerification;
  if (!pending?.restaurantID) return;
  const button = $("verify-refresh-button");
  const error = $("verify-error");
  const code = $("verify-code").value.trim();
  error.classList.add("hidden");
  if (!/^\d{6}$/.test(code)) {
    error.textContent = "Bitte gib den 6-stelligen Code aus der E-Mail ein.";
    error.classList.remove("hidden");
    return;
  }
  button.disabled = true;
  button.textContent = "Wird geprüft …";
  try {
    const row = await verifyRegistrationEmailCode(pending.restaurantID, code);
    if (row?.is_verified) {
      hideEmailVerificationGate();
      app.pendingVerification = null;
      // Mit HAVIKO ID in diesem Browser verbindet offerHavikoIdLink das Restaurant. Sonst legt der Server die
      // HAVIKO ID zur gerade bestätigten Adresse an oder verbindet die vorhandene (einmalige Freigabe dieser Sitzung).
      if (!(await ensureIdSession().catch(() => null))) {
        try {
          await fetch(`${SUPABASE_URL}/functions/v1/haviko-id-provision`, {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify({ session: false })
          });
        } catch {
          // Die Registrierung ist bestätigt; die HAVIKO ID lässt sich später mit derselben E-Mail verbinden.
        }
      }
      try {
        await rpc("mark_restaurant_pending_review", { p_restaurant_id: pending.restaurantID });
      } catch {
        // Verification itself already succeeded either way.
      }
      $("boot-shell")?.classList.add("hidden");
      document.body.classList.remove("is-booting");
      $("pending-review-shell").classList.remove("hidden");
    } else {
      error.textContent = "Der Code ist ungültig oder abgelaufen. Bitte fordere einen neuen an.";
      error.classList.remove("hidden");
    }
  } catch (caught) {
    error.textContent = friendlyError(caught);
    error.classList.remove("hidden");
  } finally {
    button.disabled = false;
    button.textContent = "Bestätigen – weiter";
  }
}

function startResendCooldown(seconds = 30) {
  const button = $("verify-resend-button");
  if (app.resendCooldownTimer) clearInterval(app.resendCooldownTimer);
  let remaining = seconds;
  const update = () => {
    if (remaining > 0) {
      button.disabled = true;
      button.classList.add("is-cooling-down");
      button.textContent = `Code erneut senden (${remaining}s)`;
    } else {
      button.disabled = false;
      button.classList.remove("is-cooling-down");
      button.textContent = "Code erneut senden";
      clearInterval(app.resendCooldownTimer);
      app.resendCooldownTimer = null;
    }
    remaining -= 1;
  };
  update();
  app.resendCooldownTimer = setInterval(update, 1000);
}

async function resendEmailVerification() {
  const pending = app.pendingVerification;
  if (!pending?.restaurantID) return;
  const button = $("verify-resend-button");
  const error = $("verify-error");
  error.classList.add("hidden");
  button.disabled = true;
  button.textContent = "Wird gesendet …";
  try {
    const sendResult = await requestOwnerEmailVerification(pending.email || null, pending.restaurantID);
    const recipientEmail = sendResult?.recipientEmail || pending.email;
    app.pendingVerification = { ...pending, email: recipientEmail };
    $("verify-email").textContent = recipientEmail || "–";
    $("verify-code").value = "";
    $("verify-message").textContent = `Wir haben einen neuen Code an ${recipientEmail || "deine Recovery-E-Mail"} gesendet.`;
    startResendCooldown();
  } catch (caught) {
    error.textContent = friendlyError(caught);
    error.classList.remove("hidden");
    button.disabled = false;
    button.textContent = "Code erneut senden";
  }
}

async function loadWorkspace(restaurantID = null) {
  if (app.isLoggingOut) return;
  setSyncState("saving", "Wird geladen");
  const result = await rpc("web_get_restaurant_workspace", {
    p_restaurant_id: restaurantID
  });
  if (app.isLoggingOut) return;
  if (!result?.restaurantId) throw new Error("Kein Restaurantzugang gefunden.");
  app.workspace = result;
  app.data = normalizeState(result.state);
  app.updatedAt = result.updatedAt;
  saveLastRestaurant(result.restaurantId);
  showWorkspace();
  setSyncState("ready", "Aktuell");
}

// Rueckkehrziel nach der Anmeldung (z. B. Website Builder). Nur feste, eigene
// HAVIKO-Adressen sind erlaubt, nie beliebige Ziele.
const ALLOWED_NEXT_HOSTS = ["builder.haviko.de", "business.haviko.de", "dashboard.haviko.de"];
function safeNextURL() {
  try {
    const raw = new URLSearchParams(window.location.search).get("next") || sessionStorage.getItem("haviko-login-next");
    if (!raw) return null;
    const url = new URL(raw);
    if (url.protocol !== "https:" || !ALLOWED_NEXT_HOSTS.includes(url.hostname)) return null;
    return url.origin + "/";
  } catch { return null; }
}
(function rememberNext() {
  const next = new URLSearchParams(window.location.search).get("next");
  if (next && safeNextURL()) sessionStorage.setItem("haviko-login-next", next);
  if (safeNextURL()?.includes("builder.haviko.de")) document.documentElement.dataset.next = "builder";
})();

async function redirectToDashboardIfOnLoginHost() {
  if (!IS_LOGIN_HOST) return;
  try {
    if (await offerHavikoIdLink()) return;
  } catch { /* Verknüpfung ist optional, Anmeldung geht immer weiter */ }
  finishLoginRedirect();
}
function finishLoginRedirect() {
  const next = safeNextURL();
  const toAccount = sessionStorage.getItem("haviko-link-return") === "1";
  sessionStorage.removeItem("haviko-login-next");
  sessionStorage.removeItem("haviko-link-return");
  sessionStorage.removeItem("haviko-link-mode");
  sessionStorage.removeItem("haviko-link-auto");
  window.location.replace(toAccount ? ACCOUNT_URL : (next || DASHBOARD_URL));
}

/* ---------- HAVIKO ID: zentrale Anmeldung für alle Apps ----------
   Ohne Restaurant-Sitzung startet login.haviko.de mit der HAVIKO ID (id.haviko.de).
   Ist das Restaurant mit der HAVIKO ID verknüpft, öffnet sich Haviko Business direkt.
   Kennung, Benutzername und Passwort bleiben für Mitarbeiter (?kennung=1) und zum Verknüpfen. */
// HAVIKO Studio ist die Zentrale fürs Konto; die HAVIKO-ID-Anmeldung liegt hier auf login.haviko.de/id/.
const ACCOUNT_URL = "https://studio.haviko.de/";
const ID_LOGIN_URL = "https://login.haviko.de/id/";
const ID_COOKIE = "haviko_id_session";
const ID_STORAGE_KEY = "haviko-id-session";
const LOGIN_PARAMS = new URLSearchParams(window.location.search);
const STAFF_MODE = LOGIN_PARAMS.has("kennung");
if (LOGIN_PARAMS.has("link")) { sessionStorage.setItem("haviko-link-mode", "1"); sessionStorage.setItem("haviko-link-return", "1"); }
const idState = { session: null };

function readIdSession() {
  try { return JSON.parse(readCookie(ID_COOKIE) || "null") || JSON.parse(localStorage.getItem(ID_STORAGE_KEY) || "null"); } catch { return null; }
}
function writeIdSession(s) {
  const slim = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, token_type: "bearer" };
  localStorage.setItem(ID_STORAGE_KEY, JSON.stringify(slim));
  document.cookie = `${ID_COOKIE}=${encodeURIComponent(JSON.stringify(slim))}; Max-Age=2592000; Path=/; Domain=.haviko.de; Secure; SameSite=Lax`;
  idState.session = slim;
  sessionApi("set", "id", { access_token: slim.access_token, refresh_token: slim.refresh_token, expires_at: slim.expires_at }, true);
}
function dropIdSession() {
  localStorage.removeItem(ID_STORAGE_KEY);
  document.cookie = `${ID_COOKIE}=; Max-Age=0; Path=/; Domain=.haviko.de; Secure; SameSite=Lax`;
  idState.session = null;
}
async function ensureIdSession() {
  let s = idState.session || readIdSession();
  if (!s?.refresh_token && !s?.access_token) return null;
  if (!s.expires_at || s.expires_at * 1000 - Date.now() < 60000) {
    const api = await sessionApi("token", "id");
    if (api?.status === 200 && api.v?.access_token) {
      idState.session = sessionFromApi(api.v, ID_COOKIE, s);
      localStorage.setItem(ID_STORAGE_KEY, JSON.stringify(idState.session));
      return idState.session;
    }
  }
  if (s.refresh_token && (!s.expires_at || s.expires_at * 1000 - Date.now() < 60000)) {
    try {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: s.refresh_token }) });
      if (!r.ok) { dropIdSession(); return null; }
      const fresh = await r.json();
      fresh.expires_at = Math.floor(Date.now() / 1000) + Number(fresh.expires_in || 3600);
      writeIdSession(fresh); s = idState.session;
    } catch { return null; }
  }
  idState.session = s;
  return s;
}
async function idRpc(name, params = {}) {
  const s = await ensureIdSession();
  if (!s) throw new Error("haviko_id_required");
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify(params) });
  const text = await r.text();
  let v = null; try { v = text ? JSON.parse(text) : null; } catch { v = text; }
  if (!r.ok) { const e = new Error(v?.message || `Fehler ${r.status}`); e.code = v?.code; throw e; }
  return v;
}
const ICON = (d, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const HID_ICONS = {
  store: '<path d="M3 9l1.5-5h15L21 9M3 9h18v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9 21v-6h6v6"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>'
};
function hidOverlay(html) {
  let o = $("hid-overlay");
  if (!o) { o = document.createElement("div"); o.id = "hid-overlay"; o.className = "hid-overlay"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); document.body.append(o); }
  document.body.classList.remove("is-booting");
  $("boot-shell")?.classList.add("hidden");
  o.innerHTML = `<div class="hid-card"><div class="hid-brand"><img src="./assets/haviko-app-icon.png" alt="" width="36" height="36"><span>haviko<span class="hv-dot">.</span><span class="hv-capsule">ID</span></span></div>${html}</div>`;
  o.classList.remove("hidden");
  return o;
}
function closeHidOverlay() { $("hid-overlay")?.classList.add("hidden"); }
function hidBanner(text, kind = "info") {
  let b = $("hid-banner");
  if (!b) { b = document.createElement("div"); b.id = "hid-banner"; document.querySelector("#auth-shell .auth-heading")?.after(b); }
  b.className = `hid-banner ${kind}`;
  b.innerHTML = text;
}
function staffHint() {
  hidBanner(`${ICON(HID_ICONS.key, 18)}<span>Anmeldung mit Restaurant-Zugang, zum Beispiel für Mitarbeiter. Inhaber nutzen am besten die <a href="${ID_LOGIN_URL}?from=business&next=${encodeURIComponent(LOGIN_URL)}">haviko. ID</a>.</span>`);
}
function prefillLogin(code, username) {
  if (code) $("login-code").value = code;
  if (username) $("login-username").value = username;
  switchAuth("login");
  showAuth();
  if (code && username) continueLoginStep1();
}
function friendlyHid(e) {
  const m = String(e?.message || e);
  if (/password_required/.test(m)) return "Für diesen Zugang ist ein zusätzlicher Schutz aktiv. Bitte bestätige einmal mit deinem Passwort.";
  if (/ticket_invalid/.test(m)) return "Die Anmeldung ist abgelaufen. Bitte versuche es noch einmal.";
  if (/access_disabled/.test(m)) return "Dieser Zugang ist im Restaurant deaktiviert.";
  if (/rate_limited/.test(m)) return "Zu viele Versuche. Bitte warte ein paar Minuten.";
  if (/not_linked|not_authorized/.test(m)) return "Dieses Restaurant ist nicht mit deiner haviko. ID verbunden.";
  return "Das hat nicht geklappt. Bitte versuche es erneut.";
}
// Einstieg ohne Restaurant-Sitzung. true = die HAVIKO-ID-Ansicht hat übernommen.
async function havikoIdEntry() {
  if (!IS_LOGIN_HOST) return false;
  if (STAFF_MODE || CLAIM_PARAMS) { if (STAFF_MODE) staffHint(); return false; }
  const id = await ensureIdSession();
  if (!id) {
    const back = INITIAL_AUTH_MODE === "register" ? `${LOGIN_URL}?mode=register` : LOGIN_URL;
    window.location.replace(`${ID_LOGIN_URL}?from=business${INITIAL_AUTH_MODE === "register" ? "&mode=register" : ""}&next=${encodeURIComponent(back)}`);
    return true;
  }
  if (INITIAL_AUTH_MODE === "register") {
    sessionStorage.setItem("haviko-link-auto", "1");
    try { const p = await idRpc("my_haviko_id"); if (p?.email && $("register-email") && !$("register-email").value) $("register-email").value = p.email; } catch {}
    hidBanner(`${ICON(HID_ICONS.link, 18)}<span>Dein neues Restaurant wird automatisch mit deiner haviko. ID verbunden.</span>`, "ok");
    return false;
  }
  let data;
  try { data = await idRpc("my_linked_restaurants"); }
  catch (e) {
    if (/haviko_id_required|JWT/i.test(String(e.message))) { dropIdSession(); window.location.replace(`${ID_LOGIN_URL}?from=business&next=${encodeURIComponent(LOGIN_URL)}`); return true; }
    return false; // Server ohne HAVIKO-ID-Verknüpfung: bisherige Anmeldung
  }
  const linked = data?.linked || [];
  if (sessionStorage.getItem("haviko-link-mode") === "1") {
    hidBanner(`${ICON(HID_ICONS.link, 18)}<span>Melde dich einmal mit dem Restaurant-Zugang an. Danach ist dein Restaurant mit deiner haviko. ID verbunden.</span>`);
    return false;
  }
  const wanted = readCookie("haviko_open_restaurant");
  if (wanted) document.cookie = "haviko_open_restaurant=; Max-Age=0; Path=/; Domain=.haviko.de; Secure; SameSite=Lax";
  const chosen = linked.find((r) => r.restaurant_id === wanted);
  if (chosen) return openLinkedRestaurant(chosen);
  if (linked.length === 1) return openLinkedRestaurant(linked[0]);
  showRestaurantPicker(linked, data?.suggestions || []);
  return true;
}
function showRestaurantPicker(linked, suggestions) {
  const rows = linked.map((r, i) => `<button class="hid-row" data-open="${i}"><span class="hid-ri">${ICON(HID_ICONS.store)}</span><span class="hid-rt"><b>${escapeHTML(r.name)}</b><em>${escapeHTML(r.code)} · ${escapeHTML(r.username)}</em></span>${ICON(HID_ICONS.arrow, 18)}</button>`).join("");
  const sugg = suggestions.map((r, i) => `<div class="hid-row static"><span class="hid-ri">${ICON(HID_ICONS.store)}</span><span class="hid-rt"><b>${escapeHTML(r.name)}</b><em>Gleiche E-Mail-Adresse wie deine haviko. ID</em></span><button class="primary" data-suggest="${i}">Verbinden</button></div>`).join("");
  hidOverlay(`<h2>${linked.length ? "Welches Restaurant?" : "Restaurant verbinden"}</h2>
    <p class="hid-muted">${linked.length ? "Wähle aus, welches Restaurant du in haviko. Business öffnen möchtest." : "Deine haviko. ID ist noch mit keinem Restaurant verbunden. Verbinde es einmal, danach öffnest du haviko. Business direkt."}</p>
    ${rows ? `<div class="hid-list">${rows}</div>` : ""}
    ${sugg ? `<p class="hid-sub">Gefunden</p><div class="hid-list">${sugg}</div>` : ""}
    <div class="hid-list">
      <button class="hid-row" id="hid-link"><span class="hid-ri">${ICON(HID_ICONS.link)}</span><span class="hid-rt"><b>Bestehendes Restaurant verbinden</b><em>Einmal mit Kennung, Benutzername und Passwort bestätigen</em></span>${ICON(HID_ICONS.arrow, 18)}</button>
      <button class="hid-row" id="hid-new"><span class="hid-ri">${ICON(HID_ICONS.plus)}</span><span class="hid-rt"><b>Neues Restaurant anlegen</b><em>Kostenlos starten</em></span>${ICON(HID_ICONS.arrow, 18)}</button>
    </div>
    <p class="hid-error hidden" id="hid-err" role="alert"></p>
    <div class="hid-foot"><a href="${ACCOUNT_URL}">Zu haviko. Studio</a><a href="${LOGIN_URL}?kennung=1">Als Mitarbeiter anmelden</a></div>`);
  document.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => openLinkedRestaurant(linked[Number(b.dataset.open)])));
  document.querySelectorAll("[data-suggest]").forEach((b) => b.addEventListener("click", async () => {
    b.disabled = true;
    try {
      const r = suggestions[Number(b.dataset.suggest)];
      await idRpc("link_restaurant_by_verified_email", { p_restaurant_id: r.restaurant_id });
      const fresh = await idRpc("my_linked_restaurants");
      const hit = (fresh?.linked || []).find((x) => x.restaurant_id === r.restaurant_id);
      if (hit) openLinkedRestaurant(hit); else showRestaurantPicker(fresh?.linked || [], fresh?.suggestions || []);
    } catch (e) { $("hid-err").textContent = friendlyHid(e); $("hid-err").classList.remove("hidden"); b.disabled = false; }
  }));
  $("hid-link").addEventListener("click", () => {
    sessionStorage.setItem("haviko-link-mode", "1");
    closeHidOverlay(); switchAuth("login"); showAuth();
    hidBanner(`${ICON(HID_ICONS.link, 18)}<span>Melde dich einmal mit dem Restaurant-Zugang an. Danach ist dein Restaurant mit deiner haviko. ID verbunden.</span>`);
  });
  $("hid-new").addEventListener("click", () => { window.location.href = `${LOGIN_URL}?mode=register`; });
}
async function openLinkedRestaurant(r) {
  hidOverlay(`<div class="hid-wait"><span class="hid-spin"></span><h2>${escapeHTML(r.name)}</h2><p class="hid-muted">haviko. Business wird geöffnet …</p></div>`);
  if (r.password_needed) { closeHidOverlay(); prefillLogin(r.code, r.username); hidBanner(`${ICON(HID_ICONS.key, 18)}<span>${friendlyHid("password_required")}</span>`); return true; }
  try {
    const ticket = await idRpc("create_business_handoff", { p_restaurant_id: r.restaurant_id });
    clearSession();
    await createAnonymousSession();
    const rows = await rpc("claim_restaurant_access_via_haviko_id", { p_ticket: ticket });
    const session = Array.isArray(rows) ? rows[0] : rows;
    if (!session?.restaurant_id) throw new Error("ticket_invalid");
    if (!Object.keys(roleTitles).includes(session.role)) throw new Error("Gerätezugänge können sich nicht im Web-Dashboard anmelden.");
    await loadWorkspace(session.restaurant_id);
    finishLoginRedirect();
  } catch (e) {
    closeHidOverlay();
    prefillLogin(r.code, r.username);
    hidBanner(`${ICON(HID_ICONS.key, 18)}<span>${escapeHTML(friendlyHid(e))}</span>`, /password_required/.test(String(e?.message)) ? "info" : "warn");
  }
  return true;
}
// Nach einer Anmeldung mit Kennung: Restaurant mit der HAVIKO ID dieses Browsers verbinden?
async function offerHavikoIdLink() {
  const rid = app.workspace?.restaurantId || readLastRestaurant();
  if (!rid || !(await ensureIdSession())) return false;
  const linkMode = sessionStorage.getItem("haviko-link-mode") === "1";
  const auto = sessionStorage.getItem("haviko-link-auto") === "1";
  if (!linkMode && !auto && localStorage.getItem(`haviko-link-dismissed:${rid}`)) return false;
  let data, profile = null;
  try { data = await idRpc("my_linked_restaurants"); } catch { return false; }
  if ((data?.linked || []).some((r) => r.restaurant_id === rid)) return false;
  try { profile = await idRpc("my_haviko_id"); } catch {}
  const name = app.data?.restaurantName || app.workspace?.restaurantName || "Dein Restaurant";
  const connect = async () => {
    const ticket = await rpc("create_haviko_id_link_ticket", { p_restaurant_id: rid });
    await idRpc("redeem_haviko_id_link_ticket", { p_ticket: ticket });
  };
  if (auto) {
    try { await connect(); } catch { /* bleibt manuell verbindbar */ }
    finishLoginRedirect();
    return true;
  }
  hidOverlay(`<span class="hid-badge">${ICON(HID_ICONS.link, 26)}</span><h2>Mit deiner haviko. ID verbinden?</h2>
    <p class="hid-muted"><b>${escapeHTML(name)}</b> wird mit der haviko. ID <b>${escapeHTML(profile?.display_name || profile?.email || "")}</b>${profile?.display_name && profile?.email ? ` (${escapeHTML(profile.email)})` : ""} verbunden. Danach öffnest du haviko. Business, Website Builder und alle anderen Apps mit einer Anmeldung.</p>
    <ul class="hid-points"><li>${ICON(HID_ICONS.check, 16)}Kennung, Benutzername und Passwort bleiben gültig</li><li>${ICON(HID_ICONS.check, 16)}Authenticator und App-Bestätigung bleiben aktiv</li><li>${ICON(HID_ICONS.check, 16)}Jederzeit in der haviko. ID wieder trennbar</li></ul>
    <p class="hid-error hidden" id="hid-err" role="alert"></p>
    <button class="primary full" id="hid-yes">Verbinden</button><button class="quiet full" id="hid-no">Nicht jetzt</button>`);
  $("hid-yes").addEventListener("click", async () => {
    $("hid-yes").disabled = true; $("hid-yes").textContent = "Verbinde …";
    try { await connect(); toast("Verbunden", `${name} ist jetzt mit deiner haviko. ID verbunden.`); setTimeout(finishLoginRedirect, 700); }
    catch (e) { $("hid-err").textContent = friendlyHid(e); $("hid-err").classList.remove("hidden"); $("hid-yes").disabled = false; $("hid-yes").textContent = "Verbinden"; }
  });
  $("hid-no").addEventListener("click", () => { localStorage.setItem(`haviko-link-dismissed:${rid}`, "1"); finishLoginRedirect(); });
  return true;
}

async function checkSessionStillValid() {
  if (!app.workspace?.restaurantId || app.isLoggingOut) return;
  try {
    const result = await rpc("web_get_restaurant_workspace", {
      p_restaurant_id: app.workspace.restaurantId
    });
    if (!result?.restaurantId) {
      toast(
        "Abgemeldet",
        "Du hast dich an einem anderen Gerät angemeldet. Diese Sitzung wurde beendet.",
        "error"
      );
      clearSession();
      if (IS_DASHBOARD_HOST) {
        window.location.replace(LOGIN_URL);
      } else {
        showAuth();
      }
    }
  } catch {
    /* transient network errors shouldn't force a logout */
  }
}

async function savePatch(patch, message = "Gespeichert") {
  if (!navigator.onLine) {
    toast("Offline", "Änderungen sind erst wieder online möglich.", "error");
    return false;
  }
  setSyncState("saving", "Synchronisiert");
  try {
    const outgoingPatch = { ...patch };
    for (const key of ["tableOrders", "tableSaleItems", "tableRevenue"]) {
      if (key in outgoingPatch) outgoingPatch[key] = objectToPairs(outgoingPatch[key]);
    }
    const result = await rpc("web_patch_restaurant_state", {
      p_restaurant_id: app.workspace.restaurantId,
      p_patch: outgoingPatch,
      p_expected_updated_at: app.updatedAt
    });
    app.data = normalizeState(result.state);
    app.updatedAt = result.updatedAt;
    setSyncState("ready", "Aktuell");
    toast("Erledigt", message, "success");
    render();
    return true;
  } catch (error) {
    if (error.message.includes("STATE_CONFLICT")) {
      await loadWorkspace(app.workspace.restaurantId);
      toast(
        "Daten wurden aktualisiert",
        "Eine andere haviko.-Instanz war schneller. Der aktuelle Stand wurde neu geladen.",
        "error"
      );
    } else {
      setSyncState("error", "Fehler");
      toast("Nicht gespeichert", friendlyError(error), "error");
    }
    return false;
  }
}

function friendlyError(error) {
  const message = String(error?.message || "Unbekannter Fehler");
  if (message.includes("approval_required")) {
    if (String(error?.details || "").includes("second_factor")) {
      return "Für dieses Konto ist eine zusätzliche Bestätigung aktiv. Melde dich auf login.haviko.de an und bestätige dort mit Code, Authenticator oder in der haviko.-App.";
    }
    return "Dieses Konto ist auf einem anderen Gerät angemeldet. Melde dich auf login.haviko.de an und bestätige den Wechsel in der haviko.-App.";
  }
  if (message.includes("Invalid restaurant credentials")) {
    return "Restaurantkennung, Name oder Passwort stimmen nicht.";
  }
  if (message.includes("Anonymous sign-ins are disabled")) {
    return "Anonyme Supabase-Anmeldung ist noch nicht aktiviert.";
  }
  if (message.includes("Failed to fetch")) {
    return "haviko. konnte den Server nicht erreichen.";
  }
  if (message.includes("Access denied")) {
    return "Deine Rolle darf diese Aktion nicht ausführen.";
  }
  if (message.includes("Invalid restaurant data")) {
    return "Bitte prüfe Restaurantname, Benutzername (mind. 2 Zeichen) und Passwort (mind. 6 Zeichen).";
  }
  if (message.includes("Current legal consent required")) {
    return "Die Nutzungsbedingungen wurden zwischenzeitlich aktualisiert. Bitte lade die Seite neu und versuche es erneut.";
  }
  if (message.toLowerCase().includes("invalid input syntax")) {
    return "Bitte prüfe deine Eingaben auf ungültige Zeichen.";
  }
  if (message.includes("PGRST202") || message.toLowerCase().includes("could not find the function")) {
    return "Ein technisches Problem ist aufgetreten. Bitte versuche es in ein paar Minuten erneut oder wende dich an den Support.";
  }
  // Anything else (including raw JS/TypeErrors like "null is not an object")
  // is a bug, not something a user should see verbatim - log it for
  // debugging and show a generic, friendly message instead.
  const looksLikeRawTechnicalError =
    /is not an object|undefined is not a function|cannot read propert|failed to execute|unexpected token/i.test(message);
  if (looksLikeRawTechnicalError) {
    console.error("Unerwarteter Fehler:", error);
    return "Etwas ist schiefgelaufen. Bitte lade die Seite neu und versuche es erneut. Falls es weiterhin nicht klappt, wende dich an den haviko.-Support.";
  }
  return message;
}

function setSyncState(kind, text) {
  const element = $("sync-state");
  if (!element) return;
  element.classList.toggle("saving", kind === "saving");
  element.classList.toggle("error", kind === "error");
  element.querySelector("span").textContent = text;
}

function blockOperationalAction() {
  toast(
    "Nur in der App",
    "Bestellen, Platzieren, Bezahlen und Abschließen sind ausschließlich in der haviko.-App möglich. Das Web-Dashboard ist zur Ansicht und Verwaltung gedacht.",
    "error"
  );
  return true;
}

function toast(title, message, type = "success") {
  const item = document.createElement("div");
  item.className = "toast no-icon";
  item.innerHTML = `
    <div><strong>${escapeHTML(title)}</strong><span>${escapeHTML(message)}</span></div>
    <button type="button" aria-label="Hinweis schließen">×</button>
  `;
  item.querySelector("button").addEventListener("click", () => item.remove());
  $("toast-region").append(item);
  setTimeout(() => item.remove(), 4500);
}

function showAuth() {
  document.title = "Anmelden | haviko.";
  document.body.classList.remove("is-booting");
  $("boot-shell")?.classList.add("hidden");
  $("verify-shell")?.classList.add("hidden");
  $("forgot-password-shell")?.classList.add("hidden");
  $("reset-shell")?.classList.add("hidden");
  $("auth-shell").classList.remove("hidden");
  $("app-shell").classList.add("hidden");
}

function showWorkspace() {
  document.title = "Dashboard | haviko.";
  document.body.classList.remove("is-booting");
  $("boot-shell")?.classList.add("hidden");
  $("verify-shell")?.classList.add("hidden");
  $("auth-shell").classList.add("hidden");
  $("app-shell").classList.remove("hidden");
  $("restaurant-name").textContent = app.data.restaurantName;
  $("restaurant-code").textContent = app.workspace.restaurantCode;
  $("restaurant-role").textContent = roleTitles[app.workspace.role] || app.workspace.role;
  $("sidebar-user-name").textContent = app.workspace.displayName;
  $("sidebar-user-role").textContent = roleTitles[app.workspace.role] || app.workspace.role;
  if (!routeAllowed(app.route)) app.route = roleRouteList()[0]?.id || "overview";
  buildNavigation();
  render();
}

function routeCount(route) {
  if (route.id === "orders") {
    return app.data.tickets.filter((ticket) => !["Serviert", "Abgebrochen"].includes(ticket.status)).length;
  }
  if (route.id === "reservations") {
    return app.data.reservations.filter(
      (reservation) =>
        sameDay(reservation.time) &&
        ["Zu bestätigen", "Geplant", "Platziert", "Warteliste"].includes(reservation.status)
    ).length;
  }
  if (route.id === "reviews") return app.reviews.length || app.data.guestReviews.length;
  return 0;
}

function navButton(route, mobile = false) {
  const count = routeCount(route);
  const mobileTitles = {
    overview: "Start",
    tables: "Tische",
    orders: "Bons",
    reservations: "Reserv.",
    shifts: "Schicht",
    more: "Mehr"
  };
  const title = mobile ? (mobileTitles[route.id] || route.title) : route.title;
  return `
    <button class="nav-button ${app.route === route.id ? "selected" : ""}"
      type="button" data-route="${route.id}" aria-current="${app.route === route.id ? "page" : "false"}">
      <span>${escapeHTML(title)}</span>
      ${count && !mobile ? `<span class="nav-count">${count}</span>` : ""}
    </button>
  `;
}

function buildNavigation() {
  const allowed = roleRouteList();
  const core = CORE_NAV_ROUTES.map((id) => allowed.find((route) => route.id === id)).filter(Boolean);
  const tucked = allowed.filter((route) => !core.some((item) => item.id === route.id));
  const desktopItems = tucked.length ? [...core, { id: "more-desktop", title: "Mehr", roles: [] }] : core;
  $("desktop-navigation").innerHTML = desktopItems.map((route) => navButton(route)).join("");
  const preferred = ["overview", "tables", "orders", "reservations", "shifts"];
  const mobileRoutes = preferred
    .map((id) => allowed.find((route) => route.id === id))
    .filter(Boolean)
    .slice(0, 4);
  const remaining = allowed.filter((route) => !mobileRoutes.some((item) => item.id === route.id));
  if (remaining.length) {
    mobileRoutes.push({ id: "more", title: "Mehr", roles: [] });
  } else {
    mobileRoutes.push(...allowed.filter((route) => !mobileRoutes.includes(route)).slice(0, 5 - mobileRoutes.length));
  }
  $("mobile-navigation").innerHTML = mobileRoutes.map((route) => navButton(route, true)).join("");
}

function navigate(routeID) {
  if (routeID === "more") {
    showMoreNavigation();
    return;
  }
  if (routeID === "more-desktop") {
    showHiddenDesktopNavigation();
    return;
  }
  if (!routeAllowed(routeID)) return;
  app.route = routeID;
  buildNavigation();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function render() {
  const route = routes.find((item) => item.id === app.route);
  $("page-title").textContent = route?.title || "haviko.";
  switch (app.route) {
    case "tables": renderTables(); break;
    case "orders": renderOrders(); break;
    case "reservations": renderReservations(); break;
    case "guests": renderGuests(); break;
    case "products": renderProducts(); break;
    case "team": renderTeam(); break;
    case "shifts": renderShifts(); break;
    case "analytics": renderAnalytics(); break;
    case "reviews": renderReviews(); break;
    case "stations": renderStations(); break;
    case "settings": renderSettings(); break;
    default: renderOverview();
  }
}

function metric(title, value, note) {
  return `
    <article class="metric">
      <div class="metric-head"><span>${escapeHTML(title)}</span></div>
      <strong>${escapeHTML(value)}</strong>
      <small>${escapeHTML(note)}</small>
    </article>
  `;
}

function renderOverview() {
  const todayReservations = app.data.reservations.filter(
    (reservation) => sameDay(reservation.time) && !["Storniert", "Nicht erschienen"].includes(reservation.status)
  );
  const activeTables = app.data.tables.filter((table) => table.status === "besetzt");
  const openTickets = app.data.tickets.filter((ticket) => ["Neu", "In Zubereitung", "Fertig"].includes(ticket.status));
  const revenue = app.data.paymentRecords
    .filter((payment) => sameDay(payment.createdAt))
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const activities = [
    ...todayReservations.map((reservation) => ({
      symbol: "R",
      title: reservation.name,
      subtitle: `${reservation.guests} Personen · ${reservation.status}`,
      date: reservation.time
    })),
    ...openTickets.map((ticket) => ({
      symbol: "B",
      title: `${ticket.table} · ${ticket.station}`,
      subtitle: `${ticket.lineItems?.length || ticket.items?.length || 0} Positionen · ${ticket.status}`,
      date: ticket.createdAt
    }))
  ].sort((a, b) => dateFromSwift(a.date) - dateFromSwift(b.date)).slice(0, 8);

  $("view").innerHTML = `
    <div class="metric-grid">
      ${metric("Umsatz heute", formatCurrency(revenue), canManage() ? "Erfasste Zahlungen" : "Für deine Rolle")}
      ${metric("Reservierungen", String(todayReservations.length), `${todayReservations.reduce((sum, item) => sum + Number(item.guests || 0), 0)} Personen`)}
      ${metric("Aktive Tische", String(activeTables.length), `${app.data.tables.length} Tische insgesamt`)}
      ${metric("Offene Bons", String(openTickets.length), `${openTickets.filter((ticket) => ticket.status === "Fertig").length} abholbereit`)}
    </div>
    <div class="split-layout">
      <section class="section">
        <header class="section-header"><div><h2>Heute im Betrieb</h2><span>Live aus haviko.</span></div></header>
        <div class="section-body">
          ${activities.length ? `
            <div class="activity-list">${activities.map((item) => `
              <div class="activity-row no-icon">
                <div class="activity-copy"><strong>${escapeHTML(item.title)}</strong><span>${escapeHTML(item.subtitle)}</span></div>
                <time>${formatDate(item.date, { hour: "2-digit", minute: "2-digit" })}</time>
              </div>`).join("")}
            </div>` : emptyHTML("Noch nichts los", "Reservierungen und Bestellungen erscheinen hier automatisch.")}
        </div>
      </section>
      <section class="section">
        <header class="section-header"><div><h2>Schnellzugriff</h2><span>Häufige Aktionen</span></div></header>
        <div class="section-body compact-list">
          ${quickAction("reservations", "Reservierung anlegen", "Gast und Tisch eintragen")}
          ${routeAllowed("tables") ? quickAction("tables", "Tisch öffnen", "Walk-in platzieren oder bestellen") : ""}
          ${routeAllowed("orders") ? quickAction("orders", "Bons prüfen", "Küche und Abholung") : ""}
          ${routeAllowed("shifts") ? quickAction("shifts", "Schicht verwalten", "Ein- und ausstempeln") : ""}
        </div>
      </section>
    </div>
  `;
}

function quickAction(route, title, subtitle) {
  if (!routeAllowed(route)) return "";
  return `
    <button class="compact-row quiet full no-icon" type="button" data-route="${route}">
      <span class="activity-copy"><strong>${escapeHTML(title)}</strong>${subtitle ? `<span>${escapeHTML(subtitle)}</span>` : ""}</span>
      <span>›</span>
    </button>
  `;
}

function emptyHTML(title, text) {
  return `
    <div class="empty-state">
      <img class="empty-mark" src="./assets/haviko-app-icon.png" alt="">
      <h2>${escapeHTML(title)}</h2>
      <p>${escapeHTML(text)}</p>
    </div>
  `;
}

function tableStatusColor(status) {
  return {
    frei: "#0a8f70",
    besetzt: "#2878c7",
    reserviert: "#e9ad28",
    reinigen: "#7a55b3"
  }[status] || "#68746f";
}

function itemColor(name) {
  return {
    mint: "#0a8f70",
    green: "#3d9b55",
    orange: "#ef7b45",
    red: "#c83d4d",
    purple: "#7a55b3",
    blue: "#2878c7"
  }[name] || "#2878c7";
}

function tableRunningTotal(tableID) {
  return (app.data.tableSaleItems[tableID] || [])
    .reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);
}

function upcomingReservationForTable(tableID, date = new Date()) {
  return app.data.reservations
    .filter(
      (reservation) =>
        reservation.tableID === tableID &&
        sameDay(reservation.time, localDateInput(date)) &&
        ["Zu bestätigen", "Geplant", "Platziert"].includes(reservation.status)
    )
    .sort((a, b) => dateFromSwift(a.time) - dateFromSwift(b.time))[0];
}

function renderTables() {
  const areas = [...new Set(app.data.tables.map((table) => table.area).filter(Boolean))];
  if (!areas.includes(app.tableArea)) app.tableArea = areas[0] || "";
  const tables = app.data.tables.filter((table) => table.area === app.tableArea);
  const viewMode = app.tableViewMode === "list" ? "list" : "grid";
  $("view").innerHTML = `
    <div class="page-tools">
      <div><h2>Tischübersicht</h2><p>Belegung, Reservierungen und laufende Umsätze.</p></div>
      <div class="tool-actions">
        <div class="segmented" role="tablist" aria-label="Ansicht" style="min-width:180px;margin-bottom:0;">
          <button class="${viewMode === "grid" ? "selected" : ""}" type="button" data-view-mode="grid">Plan</button>
          <button class="${viewMode === "list" ? "selected" : ""}" type="button" data-view-mode="list">Liste</button>
        </div>
        ${canManage() ? `<button class="secondary" type="button" data-action="add-table">+ Tisch</button>` : ""}
      </div>
    </div>
    <div class="filter-row">
      ${areas.map((area) => `<button class="filter-button ${area === app.tableArea ? "selected" : ""}" type="button" data-area="${escapeHTML(area)}">${escapeHTML(area)}</button>`).join("")}
    </div>
    ${tables.length ? (viewMode === "list" ? renderTableList(tables) : renderTableGrid(tables)) : emptyHTML("Noch keine Tische", canManage() ? "Lege deinen ersten Bereich und Tisch an." : "Die Restaurantleitung hat noch keine Tische angelegt.")}
  `;
}

function renderTableGrid(tables) {
  return `<div class="table-grid">
    ${tables.map((table) => {
      const reservation = upcomingReservationForTable(table.id);
      const total = tableRunningTotal(table.id);
      return `
        <button class="table-tile" type="button" data-table-id="${table.id}"
          style="--table-color:${tableStatusColor(table.status)};--status-color:${tableStatusColor(table.status)}">
          <span class="status-dot"></span>
          <div>
            <h3>${escapeHTML(table.number ? `${table.name} · ${table.number}` : table.name)}</h3>
            <p>${escapeHTML(table.area)} · ${escapeHTML(table.status)}</p>
            ${reservation ? `<span class="badge orange">${escapeHTML(reservation.name)} · ${formatDate(reservation.time, { hour: "2-digit", minute: "2-digit" })}</span>` : ""}
          </div>
          <div class="table-meta">
            <strong>${table.guests ? `${table.guests}/${table.capacity} Gäste` : `bis ${table.capacity} Gäste`}</strong>
            ${total ? `<span class="table-total">${formatCurrency(total)}</span>` : ""}
          </div>
        </button>`;
    }).join("")}
  </div>`;
}

function renderTableList(tables) {
  return `<section class="section table-section">
    <table class="data-table">
      <thead><tr><th>Tisch</th><th>Status</th><th>Gäste</th><th>Reservierung</th><th>Umsatz</th></tr></thead>
      <tbody>
        ${tables.map((table) => {
          const reservation = upcomingReservationForTable(table.id);
          const total = tableRunningTotal(table.id);
          return `
            <tr>
              <td><button class="row-button" type="button" data-table-id="${table.id}">${escapeHTML(table.number ? `${table.name} · ${table.number}` : table.name)}</button></td>
              <td><span class="badge" style="background:color-mix(in srgb, ${tableStatusColor(table.status)} 16%, white);color:${tableStatusColor(table.status)}">${escapeHTML(table.status)}</span></td>
              <td>${table.guests ? `${table.guests}/${table.capacity}` : `bis ${table.capacity}`}</td>
              <td>${reservation ? `${escapeHTML(reservation.name)} · ${formatDate(reservation.time, { hour: "2-digit", minute: "2-digit" })}` : "–"}</td>
              <td>${total ? formatCurrency(total) : "–"}</td>
            </tr>`;
        }).join("")}
      </tbody>
    </table>
  </section>`;
}

function ticketColor(status) {
  return status === "Neu" ? "#2878c7" : status === "In Zubereitung" ? "#ef7b45" : "#0a8f70";
}

function renderOrders() {
  const lanes = [
    { status: "Neu", title: "Neu" },
    { status: "In Zubereitung", title: "In Vorbereitung" },
    { status: "Fertig", title: "Fertig" }
  ];
  $("view").innerHTML = `
    <div class="page-tools">
      <div><h2>Küchen- und Servicebons</h2><p>Statusänderungen sind sofort für App und Web sichtbar.</p></div>
      ${routeAllowed("tables") ? `<button class="secondary" type="button" data-route="tables">Tisch auswählen</button>` : ""}
    </div>
    <div class="ticket-board">
      ${lanes.map((lane) => {
        const tickets = app.data.tickets.filter((ticket) => ticket.status === lane.status);
        return `
          <section class="ticket-lane">
            <header class="ticket-lane-header"><h3>${lane.title}</h3><span>${tickets.length}</span></header>
            <div class="ticket-stack">
              ${tickets.length ? tickets.map(ticketCard).join("") : emptyHTML("Leer", `Keine Bons in „${lane.title}“.`)}
            </div>
          </section>`;
      }).join("")}
    </div>
  `;
}

function ticketCard(ticket) {
  return `
    <article class="ticket-card" style="--ticket-color:${ticketColor(ticket.status)}">
      <header>
        <div><h4>${escapeHTML(ticket.table)}</h4><span class="badge">${escapeHTML(ticket.station)}</span></div>
        <time>${formatDate(ticket.createdAt, { hour: "2-digit", minute: "2-digit" })}</time>
      </header>
      <ul class="ticket-items">
        ${(ticket.lineItems || []).map((item) => `<li><strong>${Number(item.quantity || 1)}×</strong> ${escapeHTML(item.name)}${item.notes ? `<br><small>${escapeHTML(item.notes)}</small>` : ""}</li>`).join("") ||
          (ticket.items || []).map((item) => `<li>${escapeHTML(item)}</li>`).join("")}
      </ul>
      ${ticket.isReorder ? `<span class="badge orange">Nachbestellung</span>` : ""}
    </article>
  `;
}

function renderReservations() {
  const reservations = app.data.reservations
    .filter((reservation) => sameDay(reservation.time, app.reservationDate))
    .sort((a, b) => dateFromSwift(a.time) - dateFromSwift(b.time));
  const active = reservations.filter((item) => !["Storniert", "Nicht erschienen"].includes(item.status));
  const tableCount = new Set(active.map((item) => item.tableID).filter(Boolean)).size;
  const guests = active.reduce((sum, item) => sum + Number(item.guests || 0), 0);
  $("view").innerHTML = `
    <div class="page-tools">
      <div><h2>Reservierungen</h2><p>Gäste, Tischzuweisung und Status an einem Ort.</p></div>
      <div class="tool-actions">
        <input id="reservation-date" type="date" value="${app.reservationDate}" aria-label="Reservierungsdatum">
        <button class="primary" type="button" data-action="add-reservation">+ Reservierung</button>
      </div>
    </div>
    <div class="metric-grid">
      ${metric("Buchungen", String(active.length), "am ausgewählten Tag")}
      ${metric("Tische", String(tableCount), `${active.filter((item) => !item.tableID).length} ohne Tisch`)}
      ${metric("Personen", String(guests), "erwartete Gäste")}
      ${metric("Platziert", String(active.filter((item) => item.status === "Platziert").length), "aktuell im Restaurant")}
    </div>
    <section class="section table-section">
      ${reservations.length ? `
        <table class="data-table">
          <thead><tr><th>Zeit</th><th>Gast</th><th>Personen</th><th>Tisch</th><th>Status</th><th></th></tr></thead>
          <tbody>
            ${reservations.map((reservation) => `
              <tr>
                <td>${formatDate(reservation.time, { hour: "2-digit", minute: "2-digit" })}</td>
                <td><button class="row-button" type="button" data-guest-id="${escapeHTML(guestKeyFor(reservation))}"><strong>${escapeHTML(reservation.name)}</strong></button><br><small>${escapeHTML(reservation.phone || reservation.email || "")}</small></td>
                <td>${Number(reservation.guests || 0)}</td>
                <td>${escapeHTML(reservation.table || "Nicht zugewiesen")}</td>
                <td>${statusBadge(reservation.status)}</td>
                <td><div class="row-actions"><button class="row-button" type="button" data-reservation-id="${reservation.id}">Öffnen</button></div></td>
              </tr>`).join("")}
          </tbody>
        </table>` : emptyHTML("Keine Reservierungen", "Für dieses Datum wurden noch keine Gäste eingetragen.")}
    </section>
  `;
}

function statusBadge(status) {
  const type =
    ["Geplant", "Zu bestätigen"].includes(status) ? "blue" :
    status === "Platziert" ? "green" :
    ["Storniert", "Nicht erschienen"].includes(status) ? "red" :
    status === "Warteliste" ? "purple" : "";
  return `<span class="badge ${type}">${escapeHTML(status)}</span>`;
}

function renderProducts() {
  const categories = ["Alle", ...new Set(app.data.categories)];
  $("view").innerHTML = `
    <div class="page-tools">
      <div><h2>Produkte</h2><p>Preise, Steuern, Kategorien und Stationen.</p></div>
      <div class="row-actions"><button class="secondary" type="button" data-action="manage-categories">Kategorien</button><button class="primary" type="button" data-action="add-product">+ Produkt</button></div>
    </div>
    <div class="filter-row">${categories.map((category, index) => `<span class="badge ${index === 0 ? "green" : ""}">${escapeHTML(category)}</span>`).join("")}</div>
    ${app.data.products.length ? `<div class="product-grid">
      ${app.data.products.map((product) => `
        <article class="product-card" style="--product-color:${itemColor(product.colorName)}">
          <header><div><h3>${escapeHTML(product.name)}</h3><p>${escapeHTML(product.category)} · ${escapeHTML(product.station)}</p>${productRoutingIssue(product) ? `<span class="routing-warning">Hinweis: ${escapeHTML(productRoutingIssue(product))}</span>` : ""}</div>${product.isAvailable ? `<span class="badge green">Aktiv</span>` : `<span class="badge red">Pausiert</span>`}</header>
          <strong>${formatCurrency(product.price)}</strong>
          <footer><span class="badge">${Number(product.taxRate || 0)} % MwSt.</span><button class="row-button" type="button" data-product-id="${product.id}">Bearbeiten</button></footer>
        </article>`).join("")}
    </div>` : emptyHTML("Noch keine Produkte", "Erstelle Speisen und Getränke mit Preis, Steuer und Zielstation.")}
  `;
}

function openCategoryManager() {
  const rootCategories = app.data.categories.filter((category) => !app.data.categoryParents[category]);
  openModal({
    eyebrow: "Produkte",
    title: "Kategorien",
    body: `
      <form id="category-form">
        <div class="field-grid">
          <label class="field"><span>Name</span><input id="category-name" required></label>
          <label class="field"><span>Übergeordnet</span><select id="category-parent"><option value="">Keine</option>${rootCategories.map((category) => `<option>${escapeHTML(category)}</option>`).join("")}</select></label>
        </div>
        <label class="field"><span>Farbe</span><select id="category-color">${["blue", "mint", "green", "orange", "red", "purple"].map((color) => `<option value="${color}">${color}</option>`).join("")}</select></label>
        <button class="primary" type="button" data-modal-action="save-category">Hinzufügen</button>
      </form>
      <div class="compact-list category-manager-list">
        ${app.data.categories.map((category, index) => `
          <div class="compact-row category-row">
            <span class="category-swatch" style="background:${itemColor(app.data.categoryColors[category] || "blue")}"></span>
            <div class="activity-copy"><strong>${escapeHTML(category)}</strong><span>${app.data.categoryParents[category] ? `Unterkategorie von ${escapeHTML(app.data.categoryParents[category])}` : "Hauptkategorie"}</span></div>
            <div class="category-actions">
              <button class="row-button" type="button" data-modal-action="move-category-up" data-id="${escapeHTML(category)}" aria-label="${escapeHTML(category)} nach oben verschieben" ${index === 0 ? "disabled" : ""}>↑</button>
              <button class="row-button" type="button" data-modal-action="move-category-down" data-id="${escapeHTML(category)}" aria-label="${escapeHTML(category)} nach unten verschieben" ${index === app.data.categories.length - 1 ? "disabled" : ""}>↓</button>
              <button class="row-button danger-text" type="button" data-modal-action="delete-category" data-id="${escapeHTML(category)}" aria-label="${escapeHTML(category)} löschen" ${category === "Speisen" || app.data.products.some((product) => product.category === category) ? "disabled" : ""}>−</button>
            </div>
          </div>`).join("")}
      </div>`,
    footer: `<button class="primary" type="button" data-modal-action="close">Fertig</button>`
  });
}

async function saveCategory() {
  const name = $("category-name")?.value.trim();
  if (!name || app.data.categories.some((category) => category.toLowerCase() === name.toLowerCase())) {
    toast("Kategorie nicht angelegt", "Gib einen eindeutigen Namen ein.", "error");
    return;
  }
  const categories = [...app.data.categories, name];
  const categoryColors = { ...app.data.categoryColors, [name]: $("category-color").value };
  const categoryParents = { ...app.data.categoryParents };
  if ($("category-parent").value) categoryParents[name] = $("category-parent").value;
  if (await savePatch({ categories, categoryColors, categoryParents }, "Kategorie wurde angelegt.")) {
    openCategoryManager();
  }
}

async function moveCategory(name, direction) {
  const categories = [...app.data.categories];
  const index = categories.indexOf(name);
  const destination = index + direction;
  if (index < 0 || destination < 0 || destination >= categories.length) return;
  [categories[index], categories[destination]] = [categories[destination], categories[index]];
  if (await savePatch({ categories }, "Reihenfolge wurde gespeichert.")) openCategoryManager();
}

async function deleteCategory(name) {
  if (name === "Speisen" || app.data.products.some((product) => product.category === name)) return;
  const categoryColors = { ...app.data.categoryColors };
  const categoryParents = { ...app.data.categoryParents };
  delete categoryColors[name];
  delete categoryParents[name];
  Object.keys(categoryParents).forEach((child) => {
    if (categoryParents[child] === name) delete categoryParents[child];
  });
  if (await savePatch({
    categories: app.data.categories.filter((category) => category !== name),
    categoryColors,
    categoryParents
  }, "Kategorie wurde entfernt.")) openCategoryManager();
}

function renderTeam() {
  const seenNames = new Set();
  const visibleTeam = app.data.team.filter((member) => {
    const key = member.name.trim().toLowerCase();
    if (seenNames.has(key)) return false;
    seenNames.add(key);
    return true;
  });
  $("view").innerHTML = `
    <div class="page-tools">
      <div><h2>Team & Geräte</h2><p>Persönliche Zugänge und fest zugewiesene Betriebsgeräte getrennt verwalten.</p></div>
      <div class="tool-actions">
        <button class="secondary" type="button" data-action="add-device">Gerät hinzufügen</button>
        <button class="primary" type="button" data-action="add-member">Mitarbeiter hinzufügen</button>
      </div>
    </div>
    <section class="section table-section">
      <div class="section-heading"><div><p class="eyebrow">Persönliche Zugänge</p><h3>Mitarbeiter</h3></div></div>
      <table class="data-table">
        <thead><tr><th>Name und Anmeldung</th><th>Rolle</th><th>Telefon</th><th></th></tr></thead>
        <tbody>
          ${visibleTeam.map((member) => `
            <tr>
              <td><strong>${escapeHTML(member.name)}</strong></td>
              <td>${statusBadge(member.role)}</td>
              <td>${escapeHTML(member.phone || "–")}</td>
              <td><div class="row-actions"><button class="row-button" type="button" data-member-id="${member.id}">Bearbeiten</button></div></td>
            </tr>`).join("")}
        </tbody>
      </table>
    </section>
    <section class="section table-section">
      <div class="section-heading"><div><p class="eyebrow">Festes Gerät</p><h3>Geräte</h3><p>Der Gerätename ist zugleich der eindeutige Anmeldename.</p></div></div>
      ${app.data.devices.length ? `
        <table class="data-table">
          <thead><tr><th>Name und Anmeldung</th><th>Typ</th><th>Station</th><th></th></tr></thead>
          <tbody>
            ${app.data.devices.map((device) => {
              const station = app.data.stations.find((item) => item.id === device.stationID);
              return `<tr>
                <td><strong>${escapeHTML(device.name)}</strong><br><span class="muted">${escapeHTML(device.loginName || device.name)}</span></td>
                <td>${statusBadge(device.kind === "Küchenanzeige" ? "Digitales Stationsdisplay" : "Kasse")}</td>
                <td>${escapeHTML(station?.name || "–")}</td>
                <td><button class="row-button" type="button" data-device-id="${device.id}">Bearbeiten</button></td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      ` : `<div class="empty-inline"><strong>Noch keine Gerätezugänge</strong><span>Lege eine Kasse oder ein digitales Stationsdisplay an.</span></div>`}
    </section>
  `;
}

function renderShifts() {
  const activeStart = app.data.activeShiftStart;
  const records = [...app.data.shiftRecords].sort(
    (a, b) => dateFromSwift(b.start) - dateFromSwift(a.start)
  );
  const current = currentMember();
  const planned = [...app.data.scheduledShifts]
    .filter((shift) => canManage() || shift.memberID === current?.id)
    .sort((a, b) => dateFromSwift(a.start) - dateFromSwift(b.start));
  $("view").innerHTML = `
    <div class="page-tools">
      <div><h2>Meine Schicht</h2><p>${activeStart ? `Gestartet um ${formatDate(activeStart, { hour: "2-digit", minute: "2-digit" })}` : "Derzeit nicht eingestempelt."}</p></div>
      <div class="tool-actions">
        ${canManage() ? `<button class="secondary" type="button" data-action="plan-shift">Schicht planen</button>` : ""}
        ${activeStart ? `
          <button class="secondary" type="button" data-action="toggle-break">${app.data.activeBreakStart ? "Pause beenden" : "Pause starten"}</button>
          <button class="danger" type="button" data-action="end-shift">Ausstempeln</button>
        ` : `<button class="primary" type="button" data-action="start-shift">Einstempeln</button>`}
      </div>
    </div>
    <div class="metric-grid">
      ${metric("Status", activeStart ? (app.data.activeBreakStart ? "Pause" : "Im Dienst") : "Nicht im Dienst", current?.name || app.workspace.displayName)}
      ${metric("Schichten", String(records.length), "gespeicherte Einsätze")}
      ${metric("Arbeitszeit", durationText(records.reduce((sum, record) => sum + workedSeconds(record), 0)), "gesamte Aufzeichnung")}
      ${metric("Offene Anfragen", String(app.data.shiftRequests.filter((request) => request.status === "Offen").length), "Schichtübernahmen")}
    </div>
    <section class="section table-section">
      <header class="section-header"><h2>${canManage() ? "Dienstplan" : "Meine geplanten Schichten"}</h2><span class="badge">${planned.length}</span></header>
      ${planned.length ? `<table class="data-table">
        <thead><tr><th>Mitarbeiter</th><th>Datum</th><th>Beginn</th><th>Ende</th><th>Notiz</th></tr></thead>
        <tbody>${planned.slice(0, 50).map((shift) => `
          <tr><td><strong>${escapeHTML(shift.memberName)}</strong></td><td>${formatDate(shift.start, { dateStyle: "medium" })}</td><td>${formatDate(shift.start, { hour: "2-digit", minute: "2-digit" })}</td><td>${formatDate(shift.end, { hour: "2-digit", minute: "2-digit" })}</td><td>${escapeHTML(shift.note || "–")}</td></tr>`).join("")}</tbody>
      </table>` : emptyHTML("Noch keine geplanten Schichten", "Die Restaurantleitung kann hier den Dienstplan aufbauen.")}
    </section>
    <section class="section table-section">
      <header class="section-header"><h2>Schichtberichte</h2></header>
      ${records.length ? `<table class="data-table">
        <thead><tr><th>Mitarbeiter</th><th>Datum</th><th>Beginn</th><th>Ende</th><th>Pause</th><th>Arbeitszeit</th></tr></thead>
        <tbody>${records.slice(0, 30).map((record) => `
          <tr><td>${escapeHTML(app.data.team.find((member) => member.id === record.memberID)?.name || "Mitarbeiter")}</td><td>${formatDate(record.start, { dateStyle: "medium" })}</td><td>${formatDate(record.start, { hour: "2-digit", minute: "2-digit" })}</td><td>${formatDate(record.end, { hour: "2-digit", minute: "2-digit" })}</td><td>${durationText(record.breakDuration || 0)}</td><td><strong>${durationText(workedSeconds(record))}</strong></td></tr>`).join("")}</tbody>
      </table>` : emptyHTML("Noch keine Schichten", "Nach dem Ausstempeln erscheint deine Arbeitszeit hier.")}
    </section>
  `;
}

function guestKeyFor(reservation) {
  const contactKey = String(reservation.email || reservation.phone || "").trim().toLowerCase();
  return contactKey || `name:${String(reservation.name || "").trim().toLowerCase()}`;
}

function guestProfiles() {
  const profiles = new Map();
  for (const reservation of app.data.reservations) {
    const contactKey = String(reservation.email || reservation.phone || "").trim().toLowerCase();
    const key = contactKey || `name:${String(reservation.name || "").trim().toLowerCase()}`;
    if (!key || key === "name:") continue;
    const existing = profiles.get(key) || {
      id: key,
      name: reservation.name,
      email: reservation.email || "",
      phone: reservation.phone || "",
      street: reservation.street || "",
      houseNumber: reservation.houseNumber || "",
      postalCode: reservation.postalCode || "",
      city: reservation.city || "",
      reservations: []
    };
    existing.reservations.push(reservation);
    if (dateFromSwift(reservation.time) > dateFromSwift(existing.latest?.time || 0)) {
      existing.latest = reservation;
      Object.assign(existing, {
        name: reservation.name,
        email: reservation.email || existing.email,
        phone: reservation.phone || existing.phone,
        street: reservation.street || existing.street,
        houseNumber: reservation.houseNumber || existing.houseNumber,
        postalCode: reservation.postalCode || existing.postalCode,
        city: reservation.city || existing.city
      });
    }
    profiles.set(key, existing);
  }
  const loyalty = app.data.loyaltyConfiguration;
  const visitsRequired = Math.max(1, Number(loyalty?.visitsRequired || 5));
  return [...profiles.values()].map((profile) => {
    const stampCount = profile.reservations.filter(
      (reservation) => !["Storniert", "Nicht erschienen"].includes(reservation.status)
    ).length;
    const rewardsEarned = Math.floor(stampCount / visitsRequired);
    const stampsIntoCurrentCard = stampCount % visitsRequired;
    return {
      ...profile,
      stampCount,
      rewardsEarned,
      stampsIntoCurrentCard,
      rewardReady: loyalty?.enabled && stampCount > 0 && stampsIntoCurrentCard === 0
    };
  }).sort((a, b) => a.name.localeCompare(b.name, "de"));
}

function loyaltyRewardDescription(loyalty) {
  if (!loyalty) return "";
  if (loyalty.rewardKind === "voucher") {
    return `Gutschein im Wert von ${formatCurrency(Number(loyalty.voucherValue || 0))}`;
  }
  if (loyalty.rewardKind === "discount") {
    return `${Number(loyalty.discountPercentage || 10)}% Rabatt`;
  }
  return loyalty.freeProductName || loyalty.rewardDescription || "Gratis Produkt";
}

function renderGuests() {
  const guests = guestProfiles();
  const loyalty = app.data.loyaltyConfiguration;
  const visitsRequired = Math.max(1, Number(loyalty?.visitsRequired || 5));
  $("view").innerHTML = `
    <div class="page-tools"><div><h2>Gästeregister</h2><p>Kontaktdaten und Besuchshistorie aus Reservierungen und Walk-ins.</p></div><span class="badge">${guests.length}</span></div>
    <section class="section table-section">
      ${guests.length ? `<table class="data-table">
        <thead><tr><th>Gast</th><th>Kontakt</th><th>Besuche</th>${loyalty?.enabled ? `<th>Stempelkarte</th>` : ""}<th>Letzter Besuch</th><th></th></tr></thead>
        <tbody>${guests.map((guest) => `
          <tr>
            <td><strong>${escapeHTML(guest.name)}</strong></td>
            <td>${escapeHTML(guest.email || guest.phone || "–")}</td>
            <td>${guest.reservations.length}</td>
            ${loyalty?.enabled ? `<td>${guest.stampsIntoCurrentCard}/${visitsRequired}${guest.rewardReady ? ` <span class="badge green">Belohnung fällig</span>` : ""}</td>` : ""}
            <td>${formatDate(guest.latest?.time, { dateStyle: "medium" })}</td>
            <td><button class="row-button" type="button" data-guest-id="${escapeHTML(guest.id)}">Profil</button></td>
          </tr>`).join("")}</tbody>
      </table>` : emptyHTML("Noch keine Gäste", "Gäste erscheinen automatisch nach der ersten Reservierung oder einem Walk-in.")}
    </section>`;
}

function openGuestProfile(guestID) {
  const guest = guestProfiles().find((item) => item.id === guestID);
  if (!guest) return;
  const loyalty = app.data.loyaltyConfiguration;
  const visitsRequired = Math.max(1, Number(loyalty?.visitsRequired || 5));
  const visits = [...guest.reservations].sort((a, b) => dateFromSwift(b.time) - dateFromSwift(a.time));
  openModal({
    eyebrow: "Gästeregister",
    title: guest.name,
    body: `
      <div class="detail-list">
        <div><span>E-Mail</span><strong>${escapeHTML(guest.email || "–")}</strong></div>
        <div><span>Telefon</span><strong>${escapeHTML(guest.phone || "–")}</strong></div>
        <div><span>Adresse</span><strong>${escapeHTML([guest.street, guest.houseNumber, guest.postalCode, guest.city].filter(Boolean).join(" ") || "–")}</strong></div>
        <div><span>Besuche</span><strong>${visits.length}</strong></div>
        ${loyalty?.enabled ? `
        <div><span>Stempelkarte</span><strong>${guest.stampsIntoCurrentCard}/${visitsRequired}${guest.rewardReady ? " · Belohnung fällig" : ""}</strong></div>
        <div><span>Eingelöste Belohnungen</span><strong>${guest.rewardsEarned}</strong></div>
        <div><span>Prämie</span><strong>${escapeHTML(loyaltyRewardDescription(loyalty) || "–")}</strong></div>` : ""}
      </div>
      <div class="activity-list">${visits.map((visit) => `
        <article class="activity-row no-icon"><div class="activity-copy"><strong>${formatDate(visit.time)}</strong><span>${Number(visit.guests)} Personen · ${escapeHTML(visit.status)}</span></div></article>`).join("")}</div>`,
    footer: `
      <button class="secondary" type="button" data-modal-action="edit-guest" data-id="${escapeHTML(guest.latest?.id || "")}">Bearbeiten</button>
      <button class="primary" type="button" data-modal-action="close">Fertig</button>`
  });
}

function workedSeconds(record) {
  const start = dateFromSwift(record.start);
  const end = dateFromSwift(record.end);
  if (!start || !end) return 0;
  return Math.max(0, (end - start) / 1000 - Number(record.breakDuration || 0));
}

function durationText(seconds) {
  const hours = Math.floor(Number(seconds || 0) / 3600);
  const minutes = Math.floor((Number(seconds || 0) % 3600) / 60);
  return `${hours} Std. ${minutes} Min.`;
}

function renderAnalytics() {
  const payments = app.data.paymentRecords;
  const revenue = payments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const tableRevenue = Object.values(app.data.tableRevenue).reduce((sum, item) => sum + Number(item || 0), 0);
  const reservationGuests = app.data.reservations.reduce((sum, item) => sum + Number(item.guests || 0), 0);
  const productSales = {};
  Object.values(app.data.tableSaleItems).flat().forEach((item) => {
    productSales[item.name] = (productSales[item.name] || 0) + Number(item.quantity || 1);
  });
  const topProducts = Object.entries(productSales).sort((a, b) => b[1] - a[1]).slice(0, 8);
  $("view").innerHTML = `
    <div class="page-tools"><div><h2>Betriebsstatistik</h2><p>Aus den synchronisierten haviko.-Vorgängen.</p></div></div>
    <div class="metric-grid">
      ${metric("Erfasster Umsatz", formatCurrency(revenue || tableRevenue), `${payments.length} Zahlungen`)}
      ${metric("Reservierungsgäste", String(reservationGuests), `${app.data.reservations.length} Buchungen`)}
      ${metric("Bons", String(app.data.tickets.length), `${app.data.tickets.filter((item) => item.status === "Serviert").length} serviert`)}
      ${metric("Bewertung", reviewAverage(), `${app.reviews.length || app.data.guestReviews.length} Rückmeldungen`)}
    </div>
    <div class="split-layout">
      <section class="section"><header class="section-header"><h2>Meistbestellte Produkte</h2></header><div class="section-body compact-list">
        ${topProducts.length ? topProducts.map(([name, quantity], index) => `
          <div class="compact-row"><span class="activity-icon">${index + 1}</span><div class="activity-copy"><strong>${escapeHTML(name)}</strong><span>Bestellmenge</span></div><strong>${quantity}</strong></div>`).join("") : emptyHTML("Noch keine Produktdaten", "Nach den ersten Bestellungen entsteht hier die Auswertung.")}
      </div></section>
      <section class="section"><header class="section-header"><h2>Zahlungsarten</h2></header><div class="section-body compact-list">
        ${paymentMethodRows(payments)}
      </div></section>
    </div>
  `;
}

function paymentMethodRows(payments) {
  const groups = {};
  payments.forEach((payment) => {
    groups[payment.methodName] = (groups[payment.methodName] || 0) + Number(payment.amount || 0);
  });
  const entries = Object.entries(groups);
  return entries.length ? entries.map(([name, amount]) => `
    <div class="compact-row"><span class="activity-icon">€</span><div class="activity-copy"><strong>${escapeHTML(name)}</strong><span>Zahlungen</span></div><strong>${formatCurrency(amount)}</strong></div>`).join("") : emptyHTML("Noch keine Zahlungen", "Zahlungsarten werden nach dem Kassieren ausgewertet.");
}

function reviewAverage() {
  const reviews = app.reviews.length ? app.reviews : app.data.guestReviews;
  if (!reviews.length) return "–";
  return `${(reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / reviews.length).toFixed(1)} / 5`;
}

async function renderReviews() {
  $("view").innerHTML = emptyHTML("Bewertungen werden geladen", "Einen Moment bitte.");
  try {
    app.reviews = await rpc("list_guest_reviews", {
      p_restaurant_id: app.workspace.restaurantId
    }) || [];
  } catch {
    app.reviews = app.data.guestReviews || [];
  }
  $("view").innerHTML = `
    <div class="page-tools"><div><h2>Gästebewertungen</h2><p>${reviewAverage()} aus ${app.reviews.length} Rückmeldungen.</p></div></div>
    <section class="section"><div class="section-body">
      ${app.reviews.length ? `<div class="activity-list">${app.reviews.map((review) => `
        <article class="activity-row no-icon">
          <div class="activity-copy"><strong>${escapeHTML(review.guest_name || review.guestName)} · ${Math.max(1, Math.min(5, Number(review.rating)))} von 5</strong><span>${escapeHTML(review.comment || "Keine schriftliche Rückmeldung")}${review.contact_requested || review.contactRequested ? " · Kontakt gewünscht" : ""}</span></div>
          <time>${formatDate(review.created_at || review.createdAt, { dateStyle: "medium" })}</time>
        </article>`).join("")}</div>` : emptyHTML("Noch keine Bewertungen", "Nach abgeschlossenen Besuchen können Gäste eine verifizierte Rückmeldung senden.")}
    </div></section>
  `;
}

function renderStations() {
  $("view").innerHTML = `
    <div class="page-tools"><div><h2>Stationen & Ausgabe</h2><p>Lege fest, ob Aufträge digital, gedruckt oder über beide Wege ausgegeben werden.</p></div><button class="primary" type="button" data-action="add-station">Station hinzufügen</button></div>
    <section class="section">
      <header class="section-header"><div><h2>Auftragsausgabe</h2><p>Diese Einstellung gilt für Küche, Bar, Getränke und weitere Stationen.</p></div></header>
      <div class="section-body setting-choice">
        <div>
          <select id="kitchen-operating-mode" aria-label="Ausgabeart">
          <option value="digitalKitchen" ${app.data.kitchenOperatingMode === "digitalKitchen" ? "selected" : ""}>Nur digitale Stationen</option>
          <option value="printedKitchen" ${app.data.kitchenOperatingMode === "printedKitchen" ? "selected" : ""}>Nur Bondruck</option>
          <option value="hybrid" ${app.data.kitchenOperatingMode === "hybrid" ? "selected" : ""}>Kombiniert</option>
          </select>
          <p>Digitale Stationen zeigen Aufträge auf einem Display. Beim Bondruck werden sie an einen zugewiesenen Drucker übergeben.</p>
        </div>
        <button class="secondary" type="button" data-action="save-operating-mode">Übernehmen</button>
      </div>
    </section>
    <section class="section table-section">
      ${app.data.stations.length ? `<table class="data-table"><thead><tr><th>Name</th><th>Ausgabeweg</th><th>Warnzeit</th><th>Status</th><th></th></tr></thead><tbody>
        ${app.data.stations.map((station) => `<tr class="${station.isActive === false ? "is-disabled" : ""}"><td><strong>${escapeHTML(station.name)}</strong></td><td>${station.defaultMode === "digital" ? "Digitales Stationsdisplay" : "Bondruck"}</td><td>${Number(station.warningMinutes || 12)} Min.</td><td>${station.isActive ? `<span class="badge green">Aktiv</span>` : `<span class="badge red">Deaktiviert</span>`}</td><td><div class="row-actions"><button class="row-button" type="button" data-station-id="${station.id}">Bearbeiten</button></div></td></tr>`).join("")}
      </tbody></table>` : emptyHTML("Noch keine Station", "Lege Küche, Bar oder eine eigene Station an.")}
    </section>
  `;
}

async function saveKitchenOperatingMode() {
  const mode = $("kitchen-operating-mode")?.value;
  if (!mode) return;
  const incompatible = app.data.stations.some(
    (station) => station.isActive !== false && !operatingModeSupports(mode, station.defaultMode)
  );
  if (incompatible) {
    toast("Ausgabeart nicht geändert", "Deaktiviere oder ändere zuerst unpassende Stationen.", "error");
    return;
  }
  await savePatch({ kitchenOperatingMode: mode }, `${kitchenOperatingModeTitle(mode)} ist aktiv.`);
  renderStations();
}

function renderSettings() {
  if (!app.fiscalStatus) loadFiscalStatus();
  const fiscal = app.data.fiscalConfiguration;
  const booking = app.data.onlineBookingConfiguration;
  const cashDay = activeCashDay();
  $("view").innerHTML = `
    <div class="page-tools"><div><h2>Einstellungen</h2><p>Restaurant, Online-Buchung und Kassenvorbereitung.</p></div></div>
    <div class="settings-layout">
      <section class="section">
        <header class="section-header"><h2>Restaurant</h2></header>
        <div class="section-body">
          <label class="field"><span>Name</span><input value="${escapeHTML(app.data.restaurantName)}" readonly aria-readonly="true"></label>
          <label class="field"><span>Restaurantkennung</span><input value="${escapeHTML(app.workspace.restaurantCode)}" readonly aria-readonly="true"></label>
        </div>
      </section>
      <section class="section">
        <header class="section-header"><h2>Betriebstag</h2>${cashDay ? `<span class="badge ${sameDay(cashDay.businessDate) ? "green" : "warning"}">${sameDay(cashDay.businessDate) ? "Heute geöffnet" : "Vortag offen"}</span>` : `<span class="badge">Geschlossen</span>`}</header>
        <div class="section-body">
          ${cashDay ? `
            <div class="compact-list">
              ${settingStatus("Geschäftsdatum", formatDate(cashDay.businessDate, { dateStyle: "long" }), sameDay(cashDay.businessDate))}
              ${settingStatus("Geöffnet von", cashDay.openedBy || app.workspace.displayName, true)}
              ${settingStatus("Startbestand", formatCurrency(cashDay.openingFloat), true)}
            </div>
            <form id="cash-day-close-form">
              <label class="field"><span>Gezählter Kassenbestand</span><input id="cash-day-actual" type="number" min="0" step="0.01" required></label>
              <label class="field"><span>Abschlussnotiz</span><textarea id="cash-day-note"></textarea></label>
              <button class="danger" type="submit">Tag abschließen</button>
            </form>` : `
            <form id="cash-day-open-form">
              <label class="field"><span>Startbestand</span><input id="cash-day-float" type="number" min="0" step="0.01" value="0" required></label>
              <button class="primary" type="submit">Tag öffnen</button>
            </form>`}
        </div>
      </section>
      <section class="section">
        <header class="section-header"><h2>Online-Reservierung</h2></header>
        <div class="section-body">
          <form id="business-settings-form">
            <label class="field"><span>Restaurantadresse</span><input id="business-address" value="${escapeHTML(booking?.restaurant?.address || "")}" autocomplete="street-address" required></label>
            <div class="field-grid">
              <label class="field"><span>Telefon</span><input id="business-phone" value="${escapeHTML(booking?.restaurant?.phone || "")}" autocomplete="tel"></label>
              <label class="field"><span>E-Mail</span><input id="business-email" type="email" value="${escapeHTML(booking?.restaurant?.email || "")}" autocomplete="email"></label>
            </div>
            <label class="field"><span>Öffnungszeiten-Hinweis</span><textarea id="business-opening-text" placeholder="z. B. Dienstag bis Sonntag, 17:00–23:00 Uhr">${escapeHTML(booking?.restaurant?.openingHoursText || "")}</textarea></label>
            <label class="check"><input id="business-booking-enabled" type="checkbox" ${booking?.restaurant?.settings?.bookingEnabled ? "checked" : ""}><span>Online-Reservierung veröffentlichen</span></label>
            <label class="check"><input id="business-auto-confirm" type="checkbox" ${booking?.restaurant?.settings?.automaticConfirmation !== false ? "checked" : ""}><span>Reservierungen automatisch bestätigen</span></label>
            <label class="check"><input id="business-location-required" type="checkbox" ${booking?.restaurant?.settings?.clockInRequiresLocation ? "checked" : ""}><span>Einstempeln nur am Restaurant erlauben</span></label>
            <label class="field"><span>Erlaubter Radius</span><input id="business-location-radius" type="number" min="50" max="1000" step="25" value="${Number(booking?.restaurant?.settings?.clockInRadiusMeters || 150)}"></label>
            <button class="secondary" type="button" data-action="use-current-location">Aktuellen Standort übernehmen</button>
            <p class="field-hint">${booking?.restaurant?.settings?.clockInLatitude != null ? "Standort ist hinterlegt." : "Für die Standortprüfung zuerst den Standort übernehmen oder die Adresse in der App bestätigen."}</p>
            <button class="primary" type="submit">Betriebsdaten speichern</button>
          </form>
          ${booking?.publicID ? `<a class="secondary" href="../?r=${encodeURIComponent(booking.publicID)}" target="_blank" rel="noopener">Reservierungsseite öffnen</a>` : ""}
        </div>
      </section>
      <section class="section">
        <header class="section-header"><h2>Kundenbindungsprogramm</h2></header>
        <div class="section-body">
          <form id="loyalty-settings-form">
            <label class="check"><input id="loyalty-enabled" type="checkbox" ${app.data.loyaltyConfiguration?.enabled ? "checked" : ""}><span>Stempelkarte aktivieren</span></label>
            <label class="field"><span>Besuche bis zur Belohnung</span><input id="loyalty-visits-required" type="number" min="1" max="100" step="1" value="${Number(app.data.loyaltyConfiguration?.visitsRequired || 5)}" required></label>
            <label class="field"><span>Art der Belohnung</span>
              <select id="loyalty-reward-kind">
                <option value="freeProduct" ${(app.data.loyaltyConfiguration?.rewardKind || "freeProduct") === "freeProduct" ? "selected" : ""}>Gratis Produkt</option>
                <option value="discount" ${app.data.loyaltyConfiguration?.rewardKind === "discount" ? "selected" : ""}>Rabatt</option>
                <option value="voucher" ${app.data.loyaltyConfiguration?.rewardKind === "voucher" ? "selected" : ""}>Gutschein</option>
              </select>
            </label>
            <label class="field" id="loyalty-freeproduct-field"><span>Produkt</span><input id="loyalty-free-product-name" value="${escapeHTML(app.data.loyaltyConfiguration?.freeProductName || "Gratis Dessert")}" placeholder="z. B. Gratis Dessert"></label>
            <label class="field" id="loyalty-discount-field"><span>Rabatt in %</span><input id="loyalty-discount-percentage" type="number" min="1" max="100" step="1" value="${Number(app.data.loyaltyConfiguration?.discountPercentage || 10)}"></label>
            <label class="field" id="loyalty-voucher-field"><span>Gutscheinwert</span><input id="loyalty-voucher-value" type="number" min="0" step="0.5" value="${Number(app.data.loyaltyConfiguration?.voucherValue || 10)}"></label>
            <p class="field-hint">Zählt jede Reservierung, die nicht storniert wurde oder als „Nicht erschienen" markiert ist. Sichtbar in App, Dashboard und auf der Reservierungsseite.</p>
            <button class="primary" type="submit">Kundenbindungsprogramm speichern</button>
          </form>
          <script>
            (() => {
              const kindSelect = document.getElementById("loyalty-reward-kind");
              const groups = {
                freeProduct: document.getElementById("loyalty-freeproduct-field"),
                discount: document.getElementById("loyalty-discount-field"),
                voucher: document.getElementById("loyalty-voucher-field")
              };
              function sync() {
                Object.entries(groups).forEach(([key, el]) => {
                  el?.classList.toggle("hidden", kindSelect?.value !== key);
                });
              }
              kindSelect?.addEventListener("change", sync);
              sync();
            })();
          </script>
        </div>
      </section>
      <section class="section">
        <header class="section-header"><h2>Kassenstatus (Server)</h2></header>
        <div class="section-body compact-list">
          ${renderFiscalStatusSection()}
        </div>
      </section>
      <section class="section">
        <header class="section-header"><h2>Geräte, Stationen & Drucker</h2></header>
        <div class="section-body">
          <p>Gerätezugänge werden im Team-Bereich verwaltet und ausschließlich in der haviko.-App angemeldet.</p>
          <p class="field-hint">Kassen öffnen Tische und Theke. Digitale Stationsdisplays zeigen nur die Aufträge ihrer zugewiesenen Station. Klassische Bondrucker besitzen keinen Mitarbeiterzugang.</p>
        </div>
      </section>
    </div>
  `;
}

function settingStatus(title, value, positive) {
  return `<div class="compact-row no-icon"><div class="activity-copy"><strong>${escapeHTML(title)}</strong><span>${escapeHTML(value)}</span></div><span class="badge ${positive ? "green" : "orange"}">${positive ? "Bereit" : "Offen"}</span></div>`;
}

async function saveBusinessSettings(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const email = $("business-email").value.trim();
  const phone = $("business-phone").value.trim();
  const phoneDigits = phone.replace(/\D/g, "");
  if (email && !$("business-email").checkValidity()) {
    toast("E-Mail prüfen", "Bitte gib eine vollständige E-Mail-Adresse ein.", "error");
    $("business-email").focus();
    return;
  }
  if (phone && (!/^[+0-9 ()/-]+$/.test(phone) || phoneDigits.length < 6 || phoneDigits.length > 18)) {
    toast("Telefonnummer prüfen", "Bitte gib eine gültige Telefonnummer ein.", "error");
    $("business-phone").focus();
    return;
  }
  const configuration = structuredClone(
    app.data.onlineBookingConfiguration ||
      defaultOnlineBookingConfiguration(app.workspace)
  );
  configuration.restaurant.address = $("business-address").value.trim();
  configuration.restaurant.phone = phone;
  configuration.restaurant.email = email;
  configuration.restaurant.openingHoursText =
    $("business-opening-text").value.trim();
  configuration.restaurant.settings.bookingEnabled =
    $("business-booking-enabled").checked;
  configuration.restaurant.settings.automaticConfirmation =
    $("business-auto-confirm").checked;
  configuration.restaurant.settings.clockInRequiresLocation =
    $("business-location-required").checked;
  configuration.restaurant.settings.clockInRadiusMeters = Math.max(
    50,
    Math.min(1000, Number($("business-location-radius").value || 150))
  );
  await savePatch(
    { onlineBookingConfiguration: configuration },
    "Betriebs- und Reservierungsdaten wurden gespeichert."
  );
}

async function saveLoyaltySettings(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const visitsRequired = Math.max(1, Math.min(100, Number($("loyalty-visits-required").value || 5)));
  const rewardKind = $("loyalty-reward-kind").value;
  const voucherValue = Math.max(0, Number($("loyalty-voucher-value").value || 0));
  const discountPercentage = Math.max(1, Math.min(100, Number($("loyalty-discount-percentage").value || 10)));
  const freeProductName = $("loyalty-free-product-name").value.trim() || "Gratis Dessert";
  await savePatch(
    {
      loyaltyConfiguration: {
        enabled: $("loyalty-enabled").checked,
        visitsRequired,
        rewardKind,
        voucherValue,
        discountPercentage,
        freeProductName
      }
    },
    "Kundenbindungsprogramm wurde gespeichert."
  );
}

function renderFiscalStatusSection() {
  const status = app.fiscalStatus;
  if (!status) {
    return `<p class="field-hint">Kassenstatus wird geladen…</p>`;
  }
  if (status.error) {
    return `<p class="field-hint">Kassenstatus konnte nicht geladen werden: ${escapeHTML(status.error)}</p>`;
  }
  const register = status.register;
  const stateTitles = {
    notConfigured: "Nicht eingerichtet",
    testMode: "Testmodus",
    ready: "Bereit",
    error: "Fehler",
    offline: "Offline"
  };
  const stateGood = { testMode: true, ready: true };
  const rows = register
    ? [
        settingStatus("Status", stateTitles[register.fiscalization_state] || register.fiscalization_state, Boolean(stateGood[register.fiscalization_state])),
        settingStatus("Kasse", register.label, true),
        settingStatus("TSE-Anbieter", register.tse_provider || "Kein Anbieter hinterlegt", Boolean(register.tse_provider)),
        settingStatus("Letzte Signierung", register.last_signed_at ? formatDate(register.last_signed_at, { dateStyle: "medium", timeStyle: "short" }) : "–", Boolean(register.last_signed_at))
      ].join("")
    : `<p class="field-hint">Noch keine Kasse eingerichtet.</p>`;
  return `
    ${rows}
    ${settingStatus("Belege (Server)", String(status.receiptCount || 0), status.exportReady)}
    <p class="field-hint">Vorbereitete DSFinV-K-Dateistruktur inkl. Kassenbewegungen, noch keine geprüfte oder zertifizierte DSFinV-K-Kasse.</p>
    <button class="secondary" type="button" data-action="export-dsfinvk" ${status.exportReady ? "" : "disabled"}>DSFinV-K-Export herunterladen</button>
  `;
}

async function loadFiscalStatus() {
  if (!app.workspace?.restaurantId) return;
  try {
    const status = await rpc("get_fiscal_status", { p_restaurant_id: app.workspace.restaurantId });
    app.fiscalStatus = status;
    if (app.route === "settings") render();
  } catch (error) {
    app.fiscalStatus = { error: error.message };
  }
}

async function exportDsfinvk(fromDate, toDate) {
  await ensureSession();
  const response = await fetch(`${SUPABASE_URL}/functions/v1/dsfinvk-export`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      restaurantID: app.workspace.restaurantId,
      fromDate,
      toDate
    })
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || "Export fehlgeschlagen.");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `dsfinvk-export-${fromDate}-${toDate}.zip`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function useCurrentBusinessLocation() {
  if (!navigator.geolocation) {
    toast("Standort nicht verfügbar", "Dieser Browser unterstützt keine Standortabfrage.", "error");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    async ({ coords }) => {
      const configuration = structuredClone(
        app.data.onlineBookingConfiguration ||
          defaultOnlineBookingConfiguration(app.workspace)
      );
      configuration.restaurant.settings.clockInLatitude = coords.latitude;
      configuration.restaurant.settings.clockInLongitude = coords.longitude;
      if (await savePatch(
        { onlineBookingConfiguration: configuration },
        "Der Restaurantstandort wurde übernommen."
      )) {
        renderSettings();
      }
    },
    () => {
      toast(
        "Standort nicht übernommen",
        "Erlaube den Standortzugriff im Browser und versuche es erneut.",
        "error"
      );
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
  );
}

function openModal({ eyebrow = "haviko.", title, body, footer = "" }) {
  $("modal-eyebrow").textContent = eyebrow;
  $("modal-title").textContent = title;
  $("modal-body").innerHTML = body;
  $("modal-footer").innerHTML = footer;
  if (!$("modal").open) $("modal").showModal();
}

function closeModal() {
  $("modal").close();
}

function showMoreNavigation() {
  const items = roleRouteList().filter(
    (route) => !["overview", "tables", "orders", "reservations"].includes(route.id)
  );
  openModal({
    title: "Mehr",
    body: `
      <div class="compact-list">${items.map((route) => quickAction(route.id, route.title)).join("")}</div>
      <div class="modal-account-actions">
        <button class="secondary full" type="button" data-modal-action="account">Restaurant & Konto</button>
        <button class="quiet full" type="button" data-modal-action="logout">Abmelden</button>
      </div>`
  });
}

function showHiddenDesktopNavigation() {
  const items = roleRouteList().filter((route) => !CORE_NAV_ROUTES.includes(route.id));
  openModal({
    title: "Mehr",
    body: `<div class="compact-list">${items.map((route) => quickAction(route.id, route.title)).join("")}</div>`
  });
}

function openTable(tableID) {
  const table = app.data.tables.find((item) => item.id === tableID);
  if (!table) return;
  const reservation = upcomingReservationForTable(tableID);
  const total = tableRunningTotal(tableID);
  const body = `
    <div class="metric-grid">
      ${metric("Status", table.status, table.area)}
      ${metric("Gäste", `${table.guests || 0}/${table.capacity}`, reservation?.name || "Keine Reservierung")}
    </div>
    ${reservation && ["frei", "reserviert"].includes(table.status) ? `
      <div class="review-block">
        <strong>${escapeHTML(reservation.name)}</strong>
        <p>${Number(reservation.guests)} Personen · ${formatDate(reservation.time)}</p>
      </div>` : ""}
    ${table.status === "besetzt" ? `
      <div class="review-block"><strong>Laufender Umsatz: ${formatCurrency(total)}</strong></div>
    ` : ""}
    <p class="modal-note">Platzieren, Bestellen, Bezahlen und Abschließen sind ausschließlich in der haviko.-App möglich. Das Web-Dashboard zeigt den Status nur an.</p>
  `;
  openModal({ eyebrow: table.area, title: table.number ? `${table.name} · ${table.number}` : table.name, body });
}

async function placeWalkIn(tableID) {
  if (blockOperationalAction()) return;
  const guests = Math.max(1, Number($("walkin-guests")?.value || 1));
  const tables = structuredClone(app.data.tables);
  const table = tables.find((item) => item.id === tableID);
  if (!table) return;
  table.guests = Math.min(guests, table.capacity);
  table.status = "besetzt";
  const reservations = structuredClone(app.data.reservations);
  reservations.push({
    id: uuid(),
    name: "Walk-in",
    email: "",
    phone: "",
    street: "",
    houseNumber: "",
    postalCode: "",
    city: "",
    notes: "",
    tableID: table.id,
    table: table.number ? `${table.name} · ${table.number}` : table.name,
    guests: table.guests,
    time: swiftDate(),
    status: "Platziert",
    createdBy: app.workspace.displayName,
    source: "Laufkundschaft",
    receivedAt: swiftDate(),
    waitlistPosition: null
  });
  if (await savePatch({ tables, reservations }, "Walk-in wurde platziert.")) {
    closeModal();
    openOrder(tableID);
  }
}

async function placeReservation(reservationID) {
  if (blockOperationalAction()) return;
  const reservations = structuredClone(app.data.reservations);
  const reservation = reservations.find((item) => item.id === reservationID);
  if (!reservation?.tableID) return;
  reservation.status = "Platziert";
  const tables = structuredClone(app.data.tables);
  const table = tables.find((item) => item.id === reservation.tableID);
  if (table) {
    table.status = "besetzt";
    table.guests = Math.min(Number(reservation.guests || 1), table.capacity);
  }
  if (await savePatch({ tables, reservations }, "Reservierung wurde platziert.")) {
    closeModal();
    openOrder(reservation.tableID);
  }
}

async function setTableStatus(tableID, status, guests = 0) {
  if (blockOperationalAction()) return;
  const tables = structuredClone(app.data.tables);
  const table = tables.find((item) => item.id === tableID);
  if (!table) return;
  table.status = status;
  table.guests = guests;
  const patch = { tables };
  if (status === "reinigen") {
    patch.tableSaleItems = { ...app.data.tableSaleItems, [tableID]: [] };
  }
  if (await savePatch(patch, status === "frei" ? "Tisch ist wieder frei." : "Besuch wurde beendet.")) {
    closeModal();
  }
}

function openOrder(tableID) {
  if (blockOperationalAction()) return;
  const table = app.data.tables.find((item) => item.id === tableID);
  if (!table) return;
  app.orderTableID = tableID;
  app.orderCart = [];
  renderOrderModal(table);
}

function renderOrderModal(table) {
  const categories = app.data.categories.filter((category) =>
    app.data.products.some((product) => product.category === category)
  );
  const cashDay = activeCashDay();
  const cartTotal = app.orderCart.reduce(
    (sum, item) => sum + Number(item.price) * Number(item.quantity),
    0
  );
  openModal({
    eyebrow: table.area,
    title: `Bestellung · ${table.number ? `${table.name} ${table.number}` : table.name}`,
    body: `
      ${app.data.products.length ? categories.map((category) => `
        <div class="review-block">
          <h3>${escapeHTML(category)}</h3>
          <div class="product-grid">
            ${app.data.products.filter((product) => product.category === category && product.isAvailable).map((product) => `
              <button class="product-card" type="button" data-modal-action="add-cart" data-id="${product.id}" style="--product-color:${itemColor(product.colorName)}">
                <strong>${escapeHTML(product.name)}</strong><span>${formatCurrency(product.price)}</span>
              </button>`).join("")}
          </div>
        </div>`).join("") : emptyHTML("Keine Produkte", "Die Restaurantleitung muss zuerst Produkte anlegen.")}
      <div class="section">
        <header class="section-header"><h3>Auswahl</h3><strong>${formatCurrency(cartTotal)}</strong></header>
        <div class="section-body compact-list">
          ${app.orderCart.length ? app.orderCart.map((item) => `
            <div class="compact-row"><span class="activity-icon">${item.quantity}</span><div class="activity-copy"><strong>${escapeHTML(item.name)}</strong><span>${formatCurrency(item.price)} je Position</span></div><button class="row-button" type="button" data-modal-action="remove-cart" data-id="${item.productID}">−</button></div>`).join("") : `<p class="field-hint">Tippe auf Produkte, um sie hinzuzufügen.</p>`}
        </div>
      </div>
      ${cashDay ? "" : `<div class="inline-alert"><strong>Betriebstag geschlossen</strong><span>Öffne den Tag in den Einstellungen, bevor du bonierst.</span></div>`}
      ${cashDay && !sameDay(cashDay.businessDate) ? `<div class="inline-alert"><strong>Vortag noch offen</strong><span>Diese Bestellung wird dem Betriebstag ${escapeHTML(formatDate(cashDay.businessDate, { dateStyle: "medium" }))} zugeordnet.</span></div>` : ""}`,
    footer: `
      <button class="secondary" type="button" data-modal-action="close">Abbrechen</button>
      <button class="primary" type="button" data-modal-action="submit-order" ${app.orderCart.length && cashDay ? "" : "disabled"}>Bonieren · ${formatCurrency(cartTotal)}</button>
    `
  });
}

function addCart(productID) {
  const product = app.data.products.find((item) => item.id === productID);
  const table = app.data.tables.find((item) => item.id === app.orderTableID);
  if (!product || !table) return;
  if (product.optionGroups?.length) {
    openProductOptions(product);
    return;
  }
  commitCartProduct(product, []);
}

function commitCartProduct(product, options) {
  const table = app.data.tables.find((item) => item.id === app.orderTableID);
  if (!product || !table) return;
  const extras = options.map((option) =>
    Number(option.priceDelta || 0)
      ? `${option.name} (+${formatCurrency(option.priceDelta)})`
      : option.name
  );
  const existing = app.orderCart.find(
    (item) => item.productID === product.id && JSON.stringify(item.extras || []) === JSON.stringify(extras)
  );
  if (existing) existing.quantity += 1;
  else {
    app.orderCart.push({
      id: uuid(),
      productID: product.id,
      name: product.name,
      station: product.station,
      price: Number(product.price) + options.reduce((sum, option) => sum + Number(option.priceDelta || 0), 0),
      quantity: 1,
      variants: [],
      extras,
      notes: "",
      allergens: product.allergens || [],
      itemKind: "product",
      taxRate: Number(product.taxRate || 19),
      voucherCode: null
    });
  }
  renderOrderModal(table);
}

function openProductOptions(product) {
  openModal({
    eyebrow: product.category,
    title: product.name,
    body: `
      <form id="product-options-form" data-id="${product.id}">
        ${(product.optionGroups || []).map((group) => `
          <fieldset class="option-group" data-group-id="${group.id}" data-min="${Number(group.minSelections || 0)}" data-max="${Number(group.maxSelections || 1)}">
            <legend>${escapeHTML(group.name)} ${Number(group.minSelections || 0) > 0 ? "<span>Erforderlich</span>" : "<span>Optional</span>"}</legend>
            ${(group.options || []).map((option) => `
              <label class="check">
                <input type="${Number(group.maxSelections || 1) === 1 ? "radio" : "checkbox"}" name="group-${group.id}" value="${option.id}">
                <span>${escapeHTML(option.name)}</span>
                <strong>${Number(option.priceDelta || 0) ? `+${formatCurrency(option.priceDelta)}` : ""}</strong>
              </label>`).join("")}
          </fieldset>`).join("")}
      </form>`,
    footer: `
      <button class="secondary" type="button" data-modal-action="order" data-id="${app.orderTableID}">Zurück</button>
      <button class="primary" type="button" data-modal-action="add-configured-cart" data-id="${product.id}">Hinzufügen</button>`
  });
}

function addConfiguredCart(productID) {
  const product = app.data.products.find((item) => item.id === productID);
  const form = $("product-options-form");
  if (!product || !form) return;
  const selected = [];
  for (const group of product.optionGroups || []) {
    const values = [...form.querySelectorAll(`[name="group-${group.id}"]:checked`)].map((input) => input.value);
    if (values.length < Number(group.minSelections || 0)) {
      toast("Auswahl fehlt", `Wähle bei „${group.name}“ mindestens ${group.minSelections} Option aus.`, "error");
      return;
    }
    selected.push(...(group.options || []).filter((option) => values.includes(option.id)));
  }
  commitCartProduct(product, selected);
}

function removeCart(productID) {
  const item = app.orderCart.find((entry) => entry.productID === productID);
  const table = app.data.tables.find((entry) => entry.id === app.orderTableID);
  if (!item || !table) return;
  item.quantity -= 1;
  if (item.quantity <= 0) app.orderCart = app.orderCart.filter((entry) => entry !== item);
  renderOrderModal(table);
}

async function submitOrder() {
  if (blockOperationalAction()) return;
  const table = app.data.tables.find((item) => item.id === app.orderTableID);
  if (!table || !app.orderCart.length || table.status !== "besetzt") return;
  const cashDay = activeCashDay();
  if (!cashDay) {
    toast("Betriebstag geschlossen", "Öffne zuerst den Betriebstag in den Einstellungen.", "error");
    return;
  }
  if (!sameDay(cashDay.businessDate)
      && !window.confirm("Der offene Betriebstag ist vom Vortag. Trotzdem auf diesen Tag bonieren?")) {
    return;
  }
  const tickets = structuredClone(app.data.tickets);
  const saleItems = structuredClone(app.data.tableSaleItems);
  saleItems[table.id] = [...(saleItems[table.id] || []), ...structuredClone(app.orderCart)];
  const grouped = Map.groupBy
    ? Map.groupBy(app.orderCart, (item) => item.station)
    : app.orderCart.reduce((map, item) => {
        const list = map.get(item.station) || [];
        list.push(item);
        map.set(item.station, list);
        return map;
      }, new Map());
  for (const [station, items] of grouped) {
    const ticketID = uuid();
    const createdAt = swiftDate();
    tickets.push({
      id: ticketID,
      table: table.number ? `${table.name} · ${table.number}` : table.name,
      station,
      items: items.map((item) => `${item.quantity}x ${item.name}`),
      status: "Neu",
      minutesWaiting: 0,
      createdAt,
      updatedAt: createdAt,
      area: table.area,
      guests: table.guests,
      orderNumber: `#${ticketID.slice(0, 6).toUpperCase()}`,
      serviceName: app.workspace.displayName,
      course: "Hauptgang",
      priority: "Normal",
      lineItems: items.map((item) => ({
        id: uuid(),
        productID: item.productID,
        name: item.name,
        quantity: item.quantity,
        variants: item.variants || [],
        extras: item.extras || [],
        notes: item.notes || "",
        allergens: item.allergens || [],
        status: "Offen"
      })),
      comments: [],
      isReorder: Boolean((saleItems[table.id] || []).length > app.orderCart.length),
      isDeferred: false,
      deferredAt: null
    });
  }
  if (await savePatch({ tickets, tableSaleItems: saleItems }, "Bestellung erfolgreich abgeschickt.")) {
    closeModal();
    navigate("tables");
  }
}

function openReservationEditor(reservationID = null, initialTableID = null) {
  const reservation = app.data.reservations.find((item) => item.id === reservationID);
  const date = reservation ? dateFromSwift(reservation.time) : new Date(`${app.reservationDate}T18:00:00`);
  const tableOptions = app.data.tables
    .filter((table) => !table.isPlaceholder)
    .map((table) => `<option value="${table.id}" ${(reservation?.tableID || initialTableID) === table.id ? "selected" : ""}>${escapeHTML(table.number ? `${table.name} · ${table.number}` : table.name)} · ${escapeHTML(table.area)}</option>`)
    .join("");
  openModal({
    eyebrow: reservation ? "Bearbeiten" : "Neu",
    title: "Reservierung",
    body: `
      <form id="reservation-form" data-id="${reservation?.id || ""}">
        <label class="field"><span>Gastname</span><input id="reservation-name" value="${escapeHTML(reservation?.name || "")}" required></label>
        <div class="field-grid">
          <label class="field"><span>E-Mail</span><input id="reservation-email" type="email" value="${escapeHTML(reservation?.email || "")}"></label>
          <label class="field"><span>Telefon</span><input id="reservation-phone" type="tel" value="${escapeHTML(reservation?.phone || "")}"></label>
        </div>
        <div class="field-grid">
          <label class="field"><span>Datum</span><input id="reservation-form-date" type="date" value="${localDateInput(date)}" required></label>
          <label class="field"><span>Uhrzeit</span><input id="reservation-form-time" type="time" step="900" value="${date.toTimeString().slice(0, 5)}" required></label>
        </div>
        <div class="field-grid">
          <label class="field"><span>Personen</span><input id="reservation-guests" type="number" min="1" max="100" value="${Number(reservation?.guests || 2)}" required></label>
          <label class="field"><span>Tisch</span><select id="reservation-table"><option value="">Noch nicht zuweisen</option>${tableOptions}</select></label>
        </div>
        <label class="field"><span>Adresse</span><input id="reservation-address" value="${escapeHTML([reservation?.street, reservation?.houseNumber].filter(Boolean).join(" "))}" placeholder="Straße und Hausnummer"></label>
        <div class="field-grid">
          <label class="field"><span>Postleitzahl</span><input id="reservation-postal" value="${escapeHTML(reservation?.postalCode || "")}"></label>
          <label class="field"><span>Ort</span><input id="reservation-city" value="${escapeHTML(reservation?.city || "")}"></label>
        </div>
        <label class="field"><span>Notiz</span><textarea id="reservation-notes" rows="3">${escapeHTML(reservation?.notes || "")}</textarea></label>
      </form>`,
    footer: `
      ${reservation ? `<button class="danger" type="button" data-modal-action="cancel-reservation" data-id="${reservation.id}">Stornieren</button>` : ""}
      <button class="secondary" type="button" data-modal-action="close">Abbrechen</button>
      <button class="primary" type="button" data-modal-action="save-reservation">Speichern</button>
    `
  });
}

async function saveReservation() {
  const form = $("reservation-form");
  if (!form?.reportValidity()) return;
  const tableID = $("reservation-table").value || null;
  if (!tableID && !window.confirm("Willst du die Reservierung wirklich ohne Tisch speichern?")) return;
  const reservations = structuredClone(app.data.reservations);
  const existing = reservations.find((item) => item.id === form.dataset.id);
  const table = app.data.tables.find((item) => item.id === tableID);
  const address = $("reservation-address").value.trim().split(/\s+/);
  const record = {
    id: existing?.id || uuid(),
    name: $("reservation-name").value.trim(),
    email: $("reservation-email").value.trim(),
    phone: $("reservation-phone").value.trim(),
    street: address.length > 1 ? address.slice(0, -1).join(" ") : address.join(" "),
    houseNumber: address.length > 1 ? address.at(-1) : "",
    postalCode: $("reservation-postal").value.trim(),
    city: $("reservation-city").value.trim(),
    notes: $("reservation-notes").value.trim(),
    tableID,
    table: table ? (table.number ? `${table.name} · ${table.number}` : table.name) : null,
    guests: Number($("reservation-guests").value),
    time: swiftDate(dateTimeFromInputs($("reservation-form-date").value, $("reservation-form-time").value)),
    status: existing?.status || "Geplant",
    createdBy: existing?.createdBy || app.workspace.displayName,
    source: existing?.source || "Mitarbeiter",
    receivedAt: existing?.receivedAt || swiftDate(),
    waitlistPosition: existing?.waitlistPosition || null
  };
  if (existing) Object.assign(existing, record);
  else reservations.push(record);
  if (await savePatch({ reservations }, existing ? "Reservierung wurde aktualisiert." : "Reservierung wurde angelegt.")) closeModal();
}

async function changeReservationStatus(reservationID, status) {
  const reservations = structuredClone(app.data.reservations);
  const reservation = reservations.find((item) => item.id === reservationID);
  if (!reservation) return;
  reservation.status = status;
  await savePatch({ reservations }, `Reservierung ist jetzt „${status}“.`);
  closeModal();
}

function openProductEditor(productID = null) {
  const product = app.data.products.find((item) => item.id === productID);
  const stations = app.data.stations.map((station) => `<option ${product?.station === station.name ? "selected" : ""}>${escapeHTML(station.name)}</option>`).join("");
  const categories = app.data.categories.map((category) => `<option ${product?.category === category ? "selected" : ""}>${escapeHTML(category)}</option>`).join("");
  openModal({
    eyebrow: product ? "Bearbeiten" : "Neu",
    title: "Produkt",
    body: `
      <form id="product-form" data-id="${product?.id || ""}">
        <label class="field"><span>Name</span><input id="product-name" value="${escapeHTML(product?.name || "")}" required></label>
        <div class="field-grid">
          <label class="field"><span>Kategorie</span><select id="product-category">${categories}</select></label>
          <label class="field"><span>Station</span><select id="product-station">${stations}</select></label>
        </div>
        <div class="field-grid">
          <label class="field"><span>Preis</span><input id="product-price" type="number" min="0" step="0.01" value="${Number(product?.price || 0)}" required></label>
          <label class="field"><span>Mehrwertsteuer</span><select id="product-tax"><option value="19" ${Number(product?.taxRate) === 19 ? "selected" : ""}>19 %</option><option value="7" ${Number(product?.taxRate) === 7 ? "selected" : ""}>7 %</option><option value="0" ${Number(product?.taxRate) === 0 ? "selected" : ""}>0 %</option></select></label>
        </div>
        <label class="field"><span>Beschreibung</span><textarea id="product-description">${escapeHTML(product?.productDescription || "")}</textarea></label>
        <label class="check"><input id="product-available" type="checkbox" ${product?.isAvailable !== false ? "checked" : ""}><span>Produkt ist verfügbar</span></label>
        <div class="review-block">
          <div class="section-header"><h3>Auswahl und Extras</h3><button class="row-button" type="button" data-modal-action="add-option-group">+ Gruppe</button></div>
          <div id="product-option-groups">
            ${(product?.optionGroups || []).map(optionGroupEditorHTML).join("")}
          </div>
          <p class="field-hint">Beispiele: Beilage, Garstufe oder „Pommes +1,00 €“.</p>
        </div>
      </form>`,
    footer: `
      ${product ? `<button class="danger" type="button" data-modal-action="delete-product" data-id="${product.id}">Löschen</button>` : ""}
      <button class="secondary" type="button" data-modal-action="close">Abbrechen</button>
      <button class="primary" type="button" data-modal-action="save-product">Speichern</button>`
  });
}

function optionGroupEditorHTML(group = {}) {
  const groupID = group.id || uuid();
  return `
    <div class="option-group-editor" data-group-id="${groupID}">
      <div class="field-grid">
        <label class="field"><span>Gruppenname</span><input data-option-field="name" value="${escapeHTML(group.name || "")}" placeholder="z. B. Beilage" required></label>
        <label class="field"><span>Maximale Auswahl</span><input data-option-field="max" type="number" min="1" max="10" value="${Number(group.maxSelections || 1)}"></label>
      </div>
      <label class="check"><input data-option-field="required" type="checkbox" ${Number(group.minSelections || 0) > 0 ? "checked" : ""}><span>Auswahl erforderlich</span></label>
      <div data-options>
        ${(group.options || []).map(optionEditorHTML).join("")}
      </div>
      <div class="row-actions">
        <button class="row-button" type="button" data-modal-action="add-product-option" data-id="${groupID}">+ Option</button>
        <button class="row-button danger-text" type="button" data-modal-action="remove-option-group" data-id="${groupID}">Gruppe entfernen</button>
      </div>
    </div>`;
}

function optionEditorHTML(option = {}) {
  return `
    <div class="option-editor" data-option-id="${option.id || uuid()}">
      <input data-option-value="name" value="${escapeHTML(option.name || "")}" placeholder="Option" required>
      <input data-option-value="price" type="number" step="0.01" value="${Number(option.priceDelta || 0)}" aria-label="Aufpreis">
      <button class="row-button" type="button" data-modal-action="remove-product-option" aria-label="Option entfernen">−</button>
    </div>`;
}

function addOptionGroupEditor() {
  $("product-option-groups")?.insertAdjacentHTML("beforeend", optionGroupEditorHTML());
}

function addProductOptionEditor(groupID) {
  document
    .querySelector(`.option-group-editor[data-group-id="${groupID}"] [data-options]`)
    ?.insertAdjacentHTML("beforeend", optionEditorHTML());
}

function readProductOptionGroups() {
  return [...document.querySelectorAll(".option-group-editor")].map((group) => ({
    id: group.dataset.groupId,
    name: group.querySelector('[data-option-field="name"]').value.trim(),
    minSelections: group.querySelector('[data-option-field="required"]').checked ? 1 : 0,
    maxSelections: Number(group.querySelector('[data-option-field="max"]').value || 1),
    options: [...group.querySelectorAll(".option-editor")].map((option) => ({
      id: option.dataset.optionId,
      name: option.querySelector('[data-option-value="name"]').value.trim(),
      priceDelta: Number(option.querySelector('[data-option-value="price"]').value || 0)
    })).filter((option) => option.name)
  })).filter((group) => group.name && group.options.length);
}

async function saveProduct() {
  const form = $("product-form");
  if (!form?.reportValidity()) return;
  const products = structuredClone(app.data.products);
  const existing = products.find((item) => item.id === form.dataset.id);
  const product = {
    id: existing?.id || uuid(),
    name: $("product-name").value.trim(),
    category: $("product-category").value,
    station: $("product-station").value,
    price: Number($("product-price").value),
    isAvailable: $("product-available").checked,
    colorName: existing?.colorName || "mint",
    taxRate: Number($("product-tax").value),
    sku: existing?.sku || "",
    productDescription: $("product-description").value.trim(),
    allergens: existing?.allergens || [],
    sortOrder: Number(existing?.sortOrder || products.length),
    optionGroups: readProductOptionGroups()
  };
  if (existing) Object.assign(existing, product);
  else products.push(product);
  if (await savePatch({ products }, "Produkt wurde gespeichert.")) closeModal();
}

async function openCashDay(event) {
  event.preventDefault();
  const openingFloat = Number($("cash-day-float")?.value || 0);
  if (openingFloat < 0 || activeCashDay()) return;
  const sessions = structuredClone(app.data.cashDaySessions || []);
  const now = new Date();
  sessions.unshift({
    id: uuid(),
    businessDate: swiftDate(new Date(now.getFullYear(), now.getMonth(), now.getDate())),
    openedAt: swiftDate(now),
    openedBy: app.workspace.displayName,
    openingFloat,
    status: "open",
    closedAt: null,
    closedBy: null,
    expectedCash: null,
    actualCash: null,
    closingNote: ""
  });
  if (await savePatch({ cashDaySessions: sessions }, "Betriebstag wurde geöffnet.")) renderSettings();
}

async function closeCashDay(event) {
  event.preventDefault();
  const actualCash = Number($("cash-day-actual")?.value);
  const note = $("cash-day-note")?.value.trim() || "";
  const sessions = structuredClone(app.data.cashDaySessions || []);
  const session = sessions.find((item) => item.status === "open");
  if (!session || !Number.isFinite(actualCash) || actualCash < 0) {
    toast("Nicht abgeschlossen", "Prüfe den gezählten Kassenbestand.", "error");
    return;
  }
  const openedAt = dateFromSwift(session.openedAt);
  const cashMethodIDs = new Set(
    app.data.paymentMethods.filter((method) => method.kind === "Bar").map((method) => method.id)
  );
  const cashRevenue = app.data.paymentRecords
    .filter((payment) => cashMethodIDs.has(payment.methodID) && dateFromSwift(payment.createdAt) >= openedAt)
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  session.status = "closed";
  session.closedAt = swiftDate();
  session.closedBy = app.workspace.displayName;
  session.expectedCash = Number(session.openingFloat || 0) + cashRevenue;
  session.actualCash = actualCash;
  session.closingNote = note;
  if (await savePatch({ cashDaySessions: sessions }, "Betriebstag wurde abgeschlossen.")) renderSettings();
}

async function deleteProduct(productID) {
  if (!window.confirm("Produkt wirklich löschen? Historische Bons bleiben erhalten.")) return;
  if (await savePatch({ products: app.data.products.filter((item) => item.id !== productID) }, "Produkt wurde gelöscht.")) closeModal();
}

function permissionEditorHTML(member, role) {
  const selected = new Set(member?.permissions || defaultPermissions(role));
  const manager = role === "Restaurantleitung";
  return `
    <div class="permission-list" id="member-permissions">
      ${teamPermissions.map(([id, title, explanation]) => `
        <label class="permission-row">
          <span><strong>${escapeHTML(title)}</strong><small>${escapeHTML(explanation)}</small></span>
          <span class="switch">
            <input type="checkbox" value="${id}" ${manager || selected.has(id) ? "checked" : ""} ${manager ? "disabled" : ""}>
            <span aria-hidden="true"></span>
          </span>
        </label>`).join("")}
    </div>`;
}

function openMemberEditor(memberID = null) {
  const member = app.data.team.find((item) => item.id === memberID);
  const role = member?.role || "Service";
  openModal({
    eyebrow: "Geschützter Zugang",
    title: member ? "Mitarbeiter bearbeiten" : "Mitarbeiter anlegen",
    body: `
      <form id="member-form" data-id="${member?.id || ""}" data-login-name="${escapeHTML(member?.username || member?.name || "")}">
        <label class="field"><span>Name</span><input id="member-name" value="${escapeHTML(member?.name || "")}" required></label>
        <label class="field"><span>Rolle</span><select id="member-role"><option ${role === "Restaurantleitung" ? "selected" : ""}>Restaurantleitung</option><option ${role === "Service" ? "selected" : ""}>Service</option><option ${role === "Management" ? "selected" : ""}>Management</option><option ${role === "Küche" ? "selected" : ""}>Küche</option><option ${role === "Bar" ? "selected" : ""}>Bar</option></select></label>
        ${member
          ? `<label class="field"><span>Neues Passwort (optional)</span><input id="member-password" type="password" minlength="8" autocomplete="new-password"></label>`
          : `<label class="field"><span>E-Mail</span><input id="member-email" type="email" inputmode="email" autocomplete="off" maxlength="254" required placeholder="name@beispiel.de"></label>
             <p class="field-hint">Das Teammitglied bekommt einen Einladungscode per E-Mail und legt sein Passwort selbst fest. Dabei entsteht seine haviko. ID oder sein bestehendes Konto wird verbunden.</p>`}
        <label class="field"><span>Telefon</span><input id="member-phone" type="tel" value="${escapeHTML(member?.phone || "")}"></label>
        <p class="field-hint">Der Name ist gleichzeitig der eindeutige Anmeldename. Groß- und Kleinschreibung werden nicht unterschieden. Passwörter werden ausschließlich als sicherer Hash gespeichert.</p>
        <div id="member-permission-editor">${permissionEditorHTML(member, role)}</div>
      </form>`,
    footer: `${member ? `<button class="danger" type="button" data-modal-action="delete-member" data-id="${member.id}">Mitarbeiter löschen</button>` : ""}<button class="secondary" type="button" data-modal-action="close">Abbrechen</button><button class="primary" type="button" data-modal-action="save-member">${member ? "Speichern" : "Zugang erstellen"}</button>`
  });
  $("member-role")?.addEventListener("change", () => {
    $("member-permission-editor").innerHTML =
      permissionEditorHTML(null, $("member-role").value);
  });
}

function openScheduledShiftEditor() {
  if (!canManage()) return;
  const start = new Date();
  start.setMinutes(Math.ceil(start.getMinutes() / 15) * 15, 0, 0);
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  openModal({
    eyebrow: "Dienstplan",
    title: "Schicht planen",
    body: `
      <form id="scheduled-shift-form">
        <label class="field"><span>Mitarbeiter</span><select id="scheduled-shift-member" required>
          <option value="">Bitte auswählen</option>
          ${app.data.team.map((member) => `<option value="${member.id}">${escapeHTML(member.name)} · ${escapeHTML(member.role)}</option>`).join("")}
        </select></label>
        <div class="field-grid">
          <label class="field"><span>Beginn</span><input id="scheduled-shift-start" type="datetime-local" step="900" value="${localDateInput(start)}T${start.toTimeString().slice(0, 5)}" required></label>
          <label class="field"><span>Ende</span><input id="scheduled-shift-end" type="datetime-local" step="900" value="${localDateInput(end)}T${end.toTimeString().slice(0, 5)}" required></label>
        </div>
        <label class="field"><span>Notiz</span><textarea id="scheduled-shift-note" rows="3"></textarea></label>
      </form>`,
    footer: `<button class="secondary" type="button" data-modal-action="close">Abbrechen</button><button class="primary" type="button" data-modal-action="save-scheduled-shift">Speichern</button>`
  });
}

async function saveScheduledShift() {
  if (!canManage()) return;
  const form = $("scheduled-shift-form");
  if (!form?.reportValidity()) return;
  const member = app.data.team.find((item) => item.id === $("scheduled-shift-member").value);
  const start = new Date($("scheduled-shift-start").value);
  const end = new Date($("scheduled-shift-end").value);
  if (!member || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    toast("Nicht gespeichert", "Bitte prüfe Mitarbeiter, Beginn und Ende.", "error");
    return;
  }
  const shift = {
    id: uuid(),
    memberID: member.id,
    memberName: member.name,
    start: swiftDate(start),
    end: swiftDate(end),
    note: $("scheduled-shift-note").value.trim(),
    createdBy: app.workspace.displayName,
    updatedAt: swiftDate()
  };
  if (await savePatch(
    { scheduledShifts: [...app.data.scheduledShifts, shift] },
    "Schicht wurde eingeplant."
  )) closeModal();
}

async function saveMember() {
  const form = $("member-form");
  if (!form?.reportValidity()) return;
  const memberID = form.dataset.id || null;
  const previousLoginName = form.dataset.loginName;
  const roleTitle = $("member-role").value;
  const member = {
    id: memberID || uuid(),
    name: $("member-name").value.trim(),
    role: roleTitle,
    phone: $("member-phone").value.trim(),
    username: $("member-name").value.trim(),
    permissions: roleTitle === "Restaurantleitung"
      ? defaultPermissions(roleTitle)
      : [...form.querySelectorAll("#member-permissions input:checked")].map((input) => input.value)
  };
  if (app.data.team.some((item) =>
    item.id !== memberID &&
    String(item.name).localeCompare(member.name, "de", { sensitivity: "base" }) === 0
  ) || app.data.stations.some((item) =>
    String(item.accessUsername || item.name).localeCompare(member.name, "de", { sensitivity: "base" }) === 0
  ) || app.data.devices.some((item) =>
    String(item.loginName || item.name).localeCompare(member.name, "de", { sensitivity: "base" }) === 0
  )) {
    toast("Name bereits vergeben", "Jeder Anmeldename muss im Restaurant eindeutig sein.", "error");
    return;
  }
  const email = memberID ? "" : String($("member-email")?.value || "").trim().toLowerCase();
  if (!memberID && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)) {
    toast("Nicht gespeichert", "Bitte gib eine gültige E-Mail-Adresse für die Einladung ein.", "error");
    return;
  }
  try {
    if (memberID) {
      await rpc("update_restaurant_credential_identity", {
        target_restaurant_id: app.workspace.restaurantId,
        previous_username: previousLoginName,
        member_name: member.name,
        member_password: $("member-password").value,
        member_role: stateRoleToDatabaseRole[roleTitle]
      });
    } else {
      // Zufälliges Übergangspasswort, nie angezeigt; das Teammitglied legt sein Passwort mit dem Einladungscode fest.
      const bytes = new Uint8Array(24);
      crypto.getRandomValues(bytes);
      await rpc("upsert_restaurant_credential", {
        target_restaurant_id: app.workspace.restaurantId,
        member_username: member.username,
        member_password: Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(""),
        member_display_name: member.name,
        member_role: stateRoleToDatabaseRole[roleTitle],
        member_email: email,
        member_must_change_password: true
      });
    }
    await rpc("set_restaurant_member_profile_edit_permission", {
      target_restaurant_id: app.workspace.restaurantId,
      member_username: member.username,
      is_enabled: member.permissions.includes("editOwnProfile")
    });
    const team = memberID
      ? app.data.team.map((item) => item.id === memberID ? member : item)
      : [...app.data.team, member];
    if (await savePatch({ team }, memberID ? "Mitarbeiter wurde aktualisiert." : "Mitarbeiterzugang wurde erstellt.")) closeModal();
    if (!memberID) {
      try {
        await ensureSession();
        const response = await fetch(`${SUPABASE_URL}/functions/v1/team-member-invite-email`, {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ restaurantCode: app.workspace.restaurantCode, username: member.username, memberName: member.name })
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok || body.sent !== true) throw new Error("Die Einladung konnte nicht verschickt werden.");
        toast("Einladung gesendet", `${member.name} bekommt einen Einladungscode an ${email} und legt das Passwort selbst fest.`);
      } catch (error) {
        toast("Zugang erstellt, Einladung nicht gesendet", "Du kannst die Einladung im Business-Dashboard erneut senden.", "error");
      }
    }
  } catch (error) {
    toast("Zugang nicht gespeichert", friendlyError(error), "error");
  }
}

async function deleteMember(memberID) {
  const member = app.data.team.find((item) => item.id === memberID);
  if (!member) return;
  const managerCount = app.data.team.filter((item) => item.role === "Restaurantleitung").length;
  if (member.role === "Restaurantleitung" && managerCount <= 1) {
    toast("Nicht möglich", "Die letzte Restaurantleitung kann nicht gelöscht werden.", "error");
    return;
  }
  if (String(member.username).localeCompare(String(app.workspace.username), "de", { sensitivity: "base" }) === 0) {
    toast("Nicht möglich", "Der aktuell angemeldete Zugang kann hier nicht gelöscht werden.", "error");
    return;
  }
  if (!window.confirm(`Mitarbeiterzugang „${member.name}“ endgültig löschen?`)) return;
  try {
    await rpc("delete_restaurant_credential", {
      target_restaurant_id: app.workspace.restaurantId,
      member_username: member.username || member.name
    });
    if (await savePatch(
      { team: app.data.team.filter((item) => item.id !== memberID) },
      "Mitarbeiterzugang wurde gelöscht."
    )) closeModal();
  } catch (error) {
    toast("Mitarbeiter nicht gelöscht", friendlyError(error), "error");
  }
}

function openDeviceEditor(deviceID = null) {
  const device = app.data.devices.find((item) => item.id === deviceID);
  const kind = device?.kind || "Bonier-Tablet";
  const digitalStations = app.data.stations.filter(
    (station) => station.defaultMode === "digital" && station.isActive !== false
  );
  openModal({
    eyebrow: "Geschützter Gerätezugang",
    title: device ? "Gerät bearbeiten" : "Gerät anlegen",
    body: `
      <form id="device-form" data-id="${device?.id || ""}" data-login-name="${escapeHTML(device?.loginName || device?.name || "")}">
        <label class="field"><span>Gerätename</span><input id="device-name" value="${escapeHTML(device?.name || "")}" required></label>
        <label class="field"><span>Gerätetyp</span>
          <select id="device-kind">
            <option value="Bonier-Tablet" ${kind === "Bonier-Tablet" ? "selected" : ""}>Kasse</option>
            <option value="Küchenanzeige" ${kind === "Küchenanzeige" ? "selected" : ""}>Digitales Stationsdisplay</option>
          </select>
        </label>
        <label class="field" id="device-station-field"><span>Digitale Station</span>
          <select id="device-station">
            <option value="">Bitte auswählen</option>
            ${digitalStations.map((station) => `<option value="${station.id}" ${device?.stationID === station.id ? "selected" : ""}>${escapeHTML(station.name)}</option>`).join("")}
          </select>
        </label>
        <label class="field"><span>${device ? "Neues Passwort (optional)" : "Gerätepasswort"}</span><input id="device-password" type="password" minlength="6" autocomplete="new-password" ${device ? "" : "required"}></label>
        <div class="notice-card">
          <strong>Anmeldung am Gerät</strong>
          <p>Restaurantkennung, Gerätename und Gerätepasswort öffnen direkt die passende Oberfläche. Der Anmeldename ändert sich automatisch mit dem Gerätenamen.</p>
        </div>
      </form>`,
    footer: `
      ${device ? `<button class="danger" type="button" data-modal-action="delete-device" data-id="${device.id}">Gerät löschen</button>` : ""}
      <button class="secondary" type="button" data-modal-action="close">Abbrechen</button>
      <button class="primary" type="button" data-modal-action="save-device">Speichern</button>`
  });
  updateDeviceStationVisibility();
  $("device-kind")?.addEventListener("change", updateDeviceStationVisibility);
}

function updateDeviceStationVisibility() {
  const isKitchen = $("device-kind")?.value === "Küchenanzeige";
  $("device-station-field")?.classList.toggle("hidden", !isKitchen);
  if ($("device-station")) $("device-station").required = isKitchen;
}

async function saveDevice() {
  const form = $("device-form");
  if (!form?.reportValidity()) return;
  const deviceID = form.dataset.id || null;
  const previousLoginName = form.dataset.loginName;
  const name = $("device-name").value.trim();
  const kind = $("device-kind").value;
  const stationID = kind === "Küchenanzeige" ? $("device-station").value : null;
  const password = $("device-password").value;
  const duplicate =
    app.data.team.some((item) =>
      String(item.name).localeCompare(name, "de", { sensitivity: "base" }) === 0
    ) ||
    app.data.stations.some((item) =>
      String(item.accessUsername || item.name).localeCompare(name, "de", { sensitivity: "base" }) === 0
    ) ||
    app.data.devices.some((item) =>
      item.id !== deviceID &&
      String(item.loginName || item.name).localeCompare(name, "de", { sensitivity: "base" }) === 0
    );
  if (duplicate) {
    toast("Name bereits vergeben", "Mitarbeiter, Stationen und Geräte benötigen eindeutige Anmeldenamen.", "error");
    return;
  }

  const devices = structuredClone(app.data.devices);
  const existing = devices.find((item) => item.id === deviceID);
  const device = existing || {
    id: uuid(),
    createdAt: swiftDate()
  };
  device.name = name;
  device.loginName = name;
  device.kind = kind;
  device.stationID = stationID || null;

  try {
    if (existing) {
      await rpc("update_restaurant_credential_identity", {
        target_restaurant_id: app.workspace.restaurantId,
        previous_username: previousLoginName,
        member_name: name,
        member_password: password,
        member_role: kind === "Küchenanzeige" ? "kitchen" : "service"
      });
    } else {
      await rpc("upsert_restaurant_credential", {
        target_restaurant_id: app.workspace.restaurantId,
        member_username: name,
        member_password: password,
        member_display_name: `Gerät · ${name}`,
        member_role: kind === "Küchenanzeige" ? "kitchen" : "service"
      });
      devices.push(device);
    }
    if (await savePatch({ devices }, "Gerätezugang wurde gespeichert.")) closeModal();
  } catch (error) {
    toast("Gerät nicht gespeichert", friendlyError(error), "error");
  }
}

async function deleteDevice(deviceID) {
  const device = app.data.devices.find((item) => item.id === deviceID);
  if (!device || !window.confirm(`Gerätezugang „${device.name}“ endgültig löschen?`)) return;
  try {
    await rpc("delete_restaurant_credential", {
      target_restaurant_id: app.workspace.restaurantId,
      member_username: device.loginName || device.name
    });
    if (await savePatch(
      { devices: app.data.devices.filter((item) => item.id !== deviceID) },
      "Gerätezugang wurde gelöscht."
    )) closeModal();
  } catch (error) {
    toast("Gerät nicht gelöscht", friendlyError(error), "error");
  }
}

function openTableEditor() {
  const areaOptions = app.data.areas.map((area) => `<option>${escapeHTML(area)}</option>`).join("");
  openModal({
    eyebrow: "Tischplan",
    title: "Tisch anlegen",
    body: `
      <form id="table-form">
        <div class="field-grid"><label class="field"><span>Name</span><input id="table-name" value="Tisch" required></label><label class="field"><span>Nummer</span><input id="table-number" required></label></div>
        <label class="field"><span>Bereich</span><input id="table-area" list="areas-list" required><datalist id="areas-list">${areaOptions}</datalist></label>
        <div class="field-grid"><label class="field"><span>Kapazität</span><input id="table-capacity" type="number" min="1" max="100" value="4" required></label><label class="field"><span>Form</span><select id="table-shape"><option value="rectangle">Rechteck</option><option value="square">Quadrat</option><option value="round">Rund</option><option value="oval">Oval</option></select></label></div>
        <label class="check"><input id="table-online" type="checkbox"><span>Dieser Tisch kann online gebucht werden.</span></label>
      </form>`,
    footer: `<button class="secondary" type="button" data-modal-action="close">Abbrechen</button><button class="primary" type="button" data-modal-action="save-table">Speichern</button>`
  });
}

async function saveTable() {
  const form = $("table-form");
  if (!form) return;
  const requiredFields = [...form.querySelectorAll("[required]")];
  const missingField = requiredFields.find((field) => !String(field.value || "").trim());
  if (missingField) {
    missingField.focus();
    toast("Angabe fehlt", "Bitte fülle alle Pflichtfelder aus.", "error");
    return;
  }
  const area = $("table-area").value.trim();
  const table = {
    id: uuid(),
    name: $("table-name").value.trim(),
    number: $("table-number").value.trim(),
    area,
    guests: 0,
    status: "frei",
    capacity: Number($("table-capacity").value),
    isOnlineBookable: $("table-online").checked,
    isPlaceholder: false,
    positionX: null,
    positionY: null,
    width: 120,
    height: 90,
    shape: $("table-shape").value,
    colorName: "mint"
  };
  const areas = app.data.areas.includes(area) ? app.data.areas : [...app.data.areas, area];
  if (await savePatch({ tables: [...app.data.tables, table], areas }, "Tisch wurde angelegt.")) closeModal();
}

function openStationEditor(stationID = null) {
  const station = app.data.stations.find((item) => item.id === stationID);
  openModal({
    eyebrow: station ? "Bearbeiten" : "Neu",
    title: "Station",
    body: `
      <form id="station-form" data-id="${station?.id || ""}">
        <label class="field"><span>Name</span><input id="station-name" value="${escapeHTML(station?.name || "")}" required></label>
        <div class="field-grid"><label class="field"><span>Ausgabeweg</span><select id="station-mode"><option value="digital" ${station?.defaultMode === "digital" ? "selected" : ""}>Digitales Stationsdisplay</option><option value="print" ${station?.defaultMode === "print" ? "selected" : ""}>Bondruck</option></select></label><label class="field"><span>Warnung nach Minuten</span><input id="station-warning" type="number" min="1" max="120" value="${Number(station?.warningMinutes || 12)}"></label></div>
        <label class="check"><input id="station-active" type="checkbox" ${station?.isActive !== false ? "checked" : ""}><span>Station ist aktiv</span></label>
      </form>`,
    footer: `<button class="secondary" type="button" data-modal-action="close">Abbrechen</button><button class="primary" type="button" data-modal-action="save-station">Speichern</button>`
  });
}

function openAccountMenu() {
  openModal({
    eyebrow: roleTitles[app.workspace.role] || "haviko.",
    title: app.data.restaurantName,
    body: `
      <div class="detail-list">
        <div><span>Restaurantkennung</span><strong>${escapeHTML(app.workspace.restaurantCode)}</strong></div>
        <div><span>Angemeldet als</span><strong>${escapeHTML(app.workspace.displayName || app.workspace.username)}</strong></div>
        <div><span>Anmeldename</span><strong>${escapeHTML(app.workspace.username)}</strong></div>
      </div>
      <p class="modal-note">Geräte- und Druckerzugänge werden aus Sicherheitsgründen ausschließlich in der haviko.-App verwendet.</p>`,
    footer: `
      <button class="secondary" type="button" data-modal-action="copy-code">Kennung kopieren</button>
      <button class="danger" type="button" data-modal-action="logout">Abmelden</button>`
  });
}

async function saveStation() {
  const form = $("station-form");
  if (!form?.reportValidity()) return;
  const stations = structuredClone(app.data.stations);
  const existing = stations.find((item) => item.id === form.dataset.id);
  const name = $("station-name").value.trim();
  const stationMode = $("station-mode").value;
  if (stations.some((item) =>
    item.id !== form.dataset.id &&
    String(item.name).localeCompare(name, "de", { sensitivity: "base" }) === 0
  ) || app.data.team.some((item) =>
    String(item.name).localeCompare(name, "de", { sensitivity: "base" }) === 0
  ) || app.data.devices.some((item) =>
    String(item.loginName || item.name).localeCompare(name, "de", { sensitivity: "base" }) === 0
  )) {
    toast("Name bereits vergeben", "Stations-, Mitarbeiter- und Gerätenamen müssen eindeutig sein.", "error");
    return;
  }
  let operatingMode = app.data.kitchenOperatingMode;
  if (!operatingModeSupports(operatingMode, stationMode)) {
    if (!window.confirm("Diese Station passt nicht zur aktuellen Ausgabeart. Auf „Kombiniert“ wechseln?")) return;
    operatingMode = "hybrid";
  }
  const station = {
    id: existing?.id || uuid(),
    name,
    icon: existing?.icon || "flame",
    defaultMode: stationMode,
    accessUsername: existing?.accessUsername || null,
    colorName: existing?.colorName || "orange",
    isActive: $("station-active").checked,
    warningMinutes: Number($("station-warning").value),
    printerID: existing?.printerID || null
  };
  if (existing) Object.assign(existing, station);
  else stations.push(station);
  if (await savePatch(
    { stations, kitchenOperatingMode: operatingMode },
    "Station wurde gespeichert."
  )) closeModal();
}

async function shiftAction(action) {
  const now = swiftDate();
  if (action === "start") {
    await savePatch({ activeShiftStart: now, activeBreakStart: null, accumulatedBreak: 0 }, "Schicht wurde gestartet.");
    return;
  }
  if (action === "break") {
    if (app.data.activeBreakStart) {
      const breakSeconds = Math.max(0, (dateFromSwift(now) - dateFromSwift(app.data.activeBreakStart)) / 1000);
      await savePatch({
        activeBreakStart: null,
        accumulatedBreak: Number(app.data.accumulatedBreak || 0) + breakSeconds
      }, "Pause wurde beendet.");
    } else {
      await savePatch({ activeBreakStart: now }, "Pause wurde gestartet.");
    }
    return;
  }
  if (action === "end" && app.data.activeShiftStart) {
    let breakDuration = Number(app.data.accumulatedBreak || 0);
    if (app.data.activeBreakStart) {
      breakDuration += Math.max(0, (dateFromSwift(now) - dateFromSwift(app.data.activeBreakStart)) / 1000);
    }
    const member = currentMember();
    const record = {
      id: uuid(),
      memberID: member?.id || null,
      start: app.data.activeShiftStart,
      end: now,
      breakDuration
    };
    await savePatch({
      activeShiftStart: null,
      activeBreakStart: null,
      accumulatedBreak: 0,
      shiftRecords: [...app.data.shiftRecords, record]
    }, "Schicht wurde beendet.");
  }
}

function handleViewClick(event) {
  const route = event.target.closest("[data-route]")?.dataset.route;
  if (route) {
    if ($("modal").open) closeModal();
    navigate(route);
    return;
  }
  const tableID = event.target.closest("[data-table-id]")?.dataset.tableId;
  if (tableID) return openTable(tableID);
  const reservationID = event.target.closest("[data-reservation-id]")?.dataset.reservationId;
  if (reservationID) return openReservationEditor(reservationID);
  const productID = event.target.closest("[data-product-id]")?.dataset.productId;
  if (productID) return openProductEditor(productID);
  const stationID = event.target.closest("[data-station-id]")?.dataset.stationId;
  if (stationID) return openStationEditor(stationID);
  const memberID = event.target.closest("[data-member-id]")?.dataset.memberId;
  if (memberID) return openMemberEditor(memberID);
  const deviceID = event.target.closest("[data-device-id]")?.dataset.deviceId;
  if (deviceID) return openDeviceEditor(deviceID);
  const guestID = event.target.closest("[data-guest-id]")?.dataset.guestId;
  if (guestID) return openGuestProfile(guestID);
  const area = event.target.closest("[data-area]")?.dataset.area;
  if (area) {
    app.tableArea = area;
    renderTables();
    return;
  }
  const viewMode = event.target.closest("[data-view-mode]")?.dataset.viewMode;
  if (viewMode) {
    app.tableViewMode = viewMode;
    renderTables();
    return;
  }
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (!action) return;
  if (action === "add-table") openTableEditor();
  if (action === "add-reservation") openReservationEditor();
  if (action === "add-product") openProductEditor();
  if (action === "manage-categories") openCategoryManager();
  if (action === "add-member") openMemberEditor();
  if (action === "add-device") openDeviceEditor();
  if (action === "add-station") openStationEditor();
  if (action === "save-operating-mode") saveKitchenOperatingMode();
  if (action === "plan-shift") openScheduledShiftEditor();
  if (action === "start-shift") shiftAction("start");
  if (action === "toggle-break") shiftAction("break");
  if (action === "end-shift") shiftAction("end");
  if (action === "use-current-location") useCurrentBusinessLocation();
  if (action === "export-dsfinvk") {
    const toDate = localDateInput(new Date());
    const from = new Date();
    from.setDate(from.getDate() - 30);
    const fromDate = localDateInput(from);
    exportDsfinvk(fromDate, toDate).catch((error) => {
      toast("Export fehlgeschlagen", error.message, "error");
    });
  }
}

function handleModalClick(event) {
  const target = event.target.closest("[data-modal-action]");
  if (!target) return;
  const action = target.dataset.modalAction;
  const id = target.dataset.id;
  if (action === "close") closeModal();
  if (action === "edit-guest" && id) openReservationEditor(id);
  if (action === "walkin") placeWalkIn(id);
  if (action === "place-reservation") placeReservation(id);
  if (action === "order") openOrder(id);
  if (action === "end-visit") setTableStatus(id, "reinigen", 0);
  if (action === "cleaned") setTableStatus(id, "frei", 0);
  if (action === "add-cart") addCart(id);
  if (action === "add-configured-cart") addConfiguredCart(id);
  if (action === "remove-cart") removeCart(id);
  if (action === "submit-order") submitOrder();
  if (action === "save-reservation") saveReservation();
  if (action === "cancel-reservation") changeReservationStatus(id, "Storniert");
  if (action === "save-product") saveProduct();
  if (action === "save-category") saveCategory();
  if (action === "move-category-up") moveCategory(id, -1);
  if (action === "move-category-down") moveCategory(id, 1);
  if (action === "delete-category") deleteCategory(id);
  if (action === "add-option-group") addOptionGroupEditor();
  if (action === "add-product-option") addProductOptionEditor(id);
  if (action === "remove-option-group") {
    document.querySelector(`.option-group-editor[data-group-id="${id}"]`)?.remove();
  }
  if (action === "remove-product-option") target.closest(".option-editor")?.remove();
  if (action === "delete-product") deleteProduct(id);
  if (action === "save-member") saveMember();
  if (action === "delete-member") deleteMember(id);
  if (action === "save-device") saveDevice();
  if (action === "delete-device") deleteDevice(id);
  if (action === "save-scheduled-shift") saveScheduledShift();
  if (action === "save-table") saveTable();
  if (action === "save-station") saveStation();
  if (action === "account") openAccountMenu();
  if (action === "copy-code") {
    navigator.clipboard
      .writeText(app.workspace.restaurantCode)
      .then(() => toast("Kopiert", "Die Restaurantkennung liegt in der Zwischenablage.", "success"))
      .catch(() => toast("Nicht kopiert", "Bitte kopiere die Kennung manuell.", "error"));
  }
  if (action === "logout") {
    closeModal();
    logout();
  }
}

function showLoginStep1() {
  $("login-step-2").classList.add("hidden");
  $("login-step-1").classList.remove("hidden");
  $("login-error").classList.add("hidden");
  $("login-password").value = "";
  $("login-code").focus();
}

function showLoginStep2() {
  $("login-step-1").classList.add("hidden");
  $("login-step-2").classList.remove("hidden");
  $("login-password").focus();
}

/* ---------- Einladung annehmen (Teammitglieder) ----------
   Code aus der Einladungs-E-Mail und eigenes Passwort. Der Code geht nur im POST-Body an team-invitation-accept,
   nie in eine URL. #einladung öffnet diese Ansicht direkt (ohne Code). */
function showInvitationShell() {
  document.body.classList.remove("is-booting");
  $("boot-shell")?.classList.add("hidden");
  $("invite-step-form").classList.remove("hidden");
  $("invite-step-done").classList.add("hidden");
  $("invite-error").classList.add("hidden");
  $("invite-form").reset();
  $("invite-shell").classList.remove("hidden");
  document.title = "Einladung annehmen | haviko.";
  setTimeout(() => $("invite-code")?.focus(), 50);
}

function hideInvitationShell() {
  $("invite-shell").classList.add("hidden");
  app.acceptedInvitation = null;
  if (window.location.hash === "#einladung") history.replaceState({}, "", window.location.pathname + window.location.search);
}

function invitationHavikoText(status) {
  switch (status) {
    case "created": return "Deine haviko. ID wurde mit deiner E-Mail-Adresse angelegt und mit dem Restaurant verbunden. Damit meldest du dich künftig per E-Mail-Code an.";
    case "linked":
    case "already_linked": return "Das Restaurant ist jetzt mit deiner haviko. ID verbunden. Du kannst dich mit „Mit haviko. ID anmelden“ anmelden.";
    case "unconfirmed": return "Zu deiner E-Mail-Adresse gibt es eine haviko. ID, die noch nicht bestätigt ist. Melde dich einmal mit E-Mail-Code an, dann wird das Restaurant automatisch verbunden.";
    case "conflict": return "Deine haviko. ID ist in diesem Restaurant schon mit einem anderen Zugang verbunden. Melde dich mit Restaurant-Kennung, Benutzername und Passwort an.";
    default: return "";
  }
}

async function submitInvitation(event) {
  event.preventDefault();
  const error = $("invite-error");
  const button = $("invite-submit");
  const fail = (text) => {
    error.textContent = text;
    error.classList.remove("hidden");
  };
  error.classList.add("hidden");
  const code = $("invite-code").value.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  const password = $("invite-password").value;
  if (code.length !== 12) return fail("Der Einladungscode hat 12 Zeichen. Du findest ihn in deiner Einladungs-E-Mail.");
  if (password.length < 8) return fail("Dein Passwort braucht mindestens 8 Zeichen.");
  if (password !== $("invite-password-confirm").value) return fail("Die beiden Passwörter stimmen nicht überein.");
  if (!$("invite-terms").checked) return fail("Bitte stimme den Nutzungsbedingungen und der Datenschutzerklärung zu.");
  button.disabled = true;
  button.textContent = "Wird geprüft …";
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/team-invitation-accept`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ code, password, acceptTerms: true, session: false })
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.status !== "accepted") {
      return fail(body.error || "Das hat nicht geklappt. Bitte versuche es erneut.");
    }
    app.acceptedInvitation = { restaurantCode: body.restaurantCode || "", username: body.username || "", password, role: body.role || "" };
    $("invite-done-code").textContent = body.restaurantCode || "–";
    $("invite-done-username").textContent = body.username || "–";
    const courier = body.role === "delivery";
    $("invite-done-message").textContent = courier
      ? `Dein Passwort ist gespeichert. Melde dich jetzt in der App haviko. Kurier bei ${body.restaurantName || "deinem Restaurant"} an.`
      : `Dein Passwort ist gespeichert. Du gehörst jetzt zum Team von ${body.restaurantName || "deinem Restaurant"}.`;
    $("invite-done-haviko").textContent = invitationHavikoText(body.havikoId);
    $("invite-login").classList.toggle("hidden", courier);
    $("invite-form").reset();
    $("invite-step-form").classList.add("hidden");
    $("invite-step-done").classList.remove("hidden");
  } catch (caught) {
    fail(/fetch|network/i.test(String(caught?.message)) ? "haviko. konnte den Server nicht erreichen." : "Das hat nicht geklappt. Bitte versuche es erneut.");
  } finally {
    button.disabled = false;
    button.textContent = "Einladung annehmen";
  }
}

async function loginAfterInvitation() {
  const accepted = app.acceptedInvitation;
  hideInvitationShell();
  if (!accepted?.restaurantCode || !accepted?.username) {
    switchAuth("login");
    showAuth();
    return;
  }
  $("login-code").value = accepted.restaurantCode;
  $("login-username").value = accepted.username;
  switchAuth("login");
  showAuth();
  await continueLoginStep1();
  if (!$("login-step-2").classList.contains("hidden")) {
    $("login-password").value = accepted.password;
    $("login-form").requestSubmit();
  }
}

async function continueLoginStep1() {
  const button = $("login-continue-button");
  const error = $("login-step-1-error");
  error.classList.add("hidden");
  const restaurantCode = $("login-code").value.trim().toUpperCase();
  const username = $("login-username").value.trim();
  if (!restaurantCode || !username) {
    error.textContent = "Bitte Restaurantkennung und Name eingeben.";
    error.classList.remove("hidden");
    return;
  }
  button.disabled = true;
  button.textContent = "Wird geprüft …";
  try {
    const requirementRows = await rpc("get_team_member_login_requirement", {
      p_restaurant_code: restaurantCode,
      p_username: username
    });
    const requirement = Array.isArray(requirementRows) ? requirementRows[0] : requirementRows;
    if (!requirement) throw new Error("Invalid restaurant credentials");
    showLoginStep2();
  } catch (caught) {
    error.textContent = friendlyError(caught);
    error.classList.remove("hidden");
  } finally {
    button.disabled = false;
    button.textContent = "Weiter";
  }
}

async function login(event) {
  event.preventDefault();
  const button = $("login-submit");
  const error = $("login-error");
  error.classList.add("hidden");
  if (!$("login-password").value) {
    error.textContent = "Bitte gib dein Passwort ein.";
    error.classList.remove("hidden");
    return;
  }
  button.disabled = true;
  button.textContent = "Anmeldung läuft …";
  try {
    await ensureSession({ anonymous: true });
    let rows;
    try {
      rows = await rpc("claim_restaurant_access", {
        p_restaurant_code: $("login-code").value.trim().toUpperCase(),
        p_member_username: $("login-username").value.trim(),
        p_member_password: $("login-password").value
      });
    } catch (claimError) {
      if (String(claimError?.message || claimError).includes("approval_required")) {
        // Das alte Geraet bleibt angemeldet und bestaetigt den Wechsel in der Haviko-App.
        const switchCode = $("login-code").value.trim().toUpperCase();
        const switchUser = $("login-username").value.trim();
        let switchEmail = false, switchTotp = false, switchApp = true;
        try {
          const reqRows = await rpc("get_team_member_login_requirement", { p_restaurant_code: switchCode, p_username: switchUser });
          switchEmail = Boolean((Array.isArray(reqRows) ? reqRows[0] : reqRows)?.two_factor_enabled);
        } catch { switchEmail = false; }
        try {
          const mRows = await rpc("get_team_member_login_methods", { p_restaurant_code: switchCode, p_username: switchUser });
          const m = Array.isArray(mRows) ? mRows[0] : mRows;
          switchTotp = Boolean(m?.totp_enabled);
          switchApp = Boolean(m?.has_app_device);
        } catch { /* Standard */ }
        app.pendingLogin2FA = {
          restaurantCode: switchCode,
          username: switchUser,
          password: $("login-password").value,
          session: null, useApp: switchApp, useEmail: switchEmail, useTotp: switchTotp, deviceSwitch: true,
          secondFactor: String(claimError?.details || "").includes("second_factor")
        };
        if (!switchApp && switchTotp) { showTotpCodeShell(); return; }
        if (!switchApp && switchEmail) { await startEmailLoginCode(); return; }
        await startAppApproval();
        return;
      }
      throw claimError;
    }
    const session = Array.isArray(rows) ? rows[0] : rows;
    if (!session?.restaurant_id) throw new Error("Invalid restaurant credentials");
    if (!Object.keys(roleTitles).includes(session.role)) {
      throw new Error("Gerätezugänge können sich nicht im Web-Dashboard anmelden.");
    }

    try {
      const accessStatus = await rpc("get_restaurant_access_status", { p_restaurant_id: session.restaurant_id });
      if (accessStatus === "email_unverified") {
        let sentEmail = "";
        let sendFailed = false;
        try {
          const sendResult = await requestOwnerEmailVerification(null, session.restaurant_id);
          sentEmail = sendResult?.recipientEmail || "";
        } catch {
          sendFailed = true;
        }
        showEmailVerificationGate({
          restaurantID: session.restaurant_id,
          email: sentEmail,
          sendFailed
        });
        return;
      }
      if (accessStatus === "pending_review") {
        $("pending-review-shell").classList.remove("hidden");
        return;
      }
      if (accessStatus === "rejected") {
        throw new Error("Dieses Restaurant konnte nicht freigeschaltet werden. Bitte kontaktiere den haviko.-Support.");
      }
    } catch (statusError) {
      if (statusError instanceof Error && statusError.message.includes("Support")) throw statusError;
      // If the status check itself fails, don't block an otherwise valid login over it.
    }

    const restaurantCode = $("login-code").value.trim().toUpperCase();
    const username = $("login-username").value.trim();
    let requirement = null;
    try {
      const requirementRows = await rpc("get_team_member_login_requirement", {
        p_restaurant_code: restaurantCode,
        p_username: username
      });
      requirement = Array.isArray(requirementRows) ? requirementRows[0] : requirementRows;
    } catch {
      /* if the check itself fails, fall back to normal login rather than locking the user out */
    }

    // HAVIKO ID: welche Bestaetigung nach dem Passwort? Faellt die Abfrage
    // aus (z. B. Migration noch nicht eingespielt), gilt der bisherige Ablauf.
    let methods = null;
    try {
      const methodRows = await rpc("get_team_member_login_methods", {
        p_restaurant_code: restaurantCode,
        p_username: username
      });
      methods = Array.isArray(methodRows) ? methodRows[0] : methodRows;
    } catch {
      methods = null;
    }
    const useEmail = Boolean(requirement?.two_factor_enabled);
    const useApp = Boolean(methods?.app_approval_enabled && methods?.has_app_device);

    if (useApp || useEmail) {
      app.pendingLogin2FA = { restaurantCode, username, session, useApp, useEmail };
      if (useApp) {
        await startAppApproval();
      } else {
        await startEmailLoginCode();
      }
      return;
    }

    await loadWorkspace(session.restaurant_id);
    redirectToDashboardIfOnLoginHost();
    const isDeviceAccess = app.data.devices.some(
      (device) =>
        String(device.loginName || device.name).localeCompare(
          session.username,
          "de",
          { sensitivity: "base" }
        ) === 0
    );
    if (isDeviceAccess) {
      await logout();
      throw new Error("Gerätezugänge können sich nur in der haviko.-App anmelden.");
    }
  } catch (caught) {
    error.textContent = friendlyError(caught);
    error.classList.remove("hidden");
  } finally {
    button.disabled = false;
    button.textContent = "Anmelden";
  }
}

async function register(event) {
  event.preventDefault();
  const button = $("register-submit");
  const error = $("register-error");
  error.classList.add("hidden");
  button.disabled = true;
  button.textContent = "Einrichtung wird erstellt …";
  try {
    if (!$("register-terms").checked || !$("register-privacy").checked) {
      throw new Error("Bitte bestätige Nutzungsbedingungen und Datenschutzerklärung.");
    }
    const setup = registrationSetup();
    if (!setup.email || !$("register-email").checkValidity()) {
      throw new Error("Bitte gib eine gültige Recovery-E-Mail-Adresse ein.");
    }
    await ensureSession({ anonymous: true });
    // Hard stop before anything else (no email is ever sent) if this looks
    // like a restaurant that already has an active Haviko account.
    const isDuplicate = await rpc("find_matching_active_restaurant", {
      p_name: $("register-name").value.trim(),
      p_address: setup.address
    }).catch(() => false);
    if (isDuplicate) {
      $("register-duplicate-warning").classList.remove("hidden");
      button.disabled = false;
      button.textContent = "Einrichtung abschließen";
      return;
    }
    // Eine E-Mail = eine HAVIKO ID mit beliebig vielen Restaurants und Rollen. Gesperrt ist nur eine Adresse,
    // die schon Inhaber-Adresse eines Restaurants ist (gleiche Regel wie in der App).
    let emailAvailable;
    try {
      emailAvailable = await rpc("is_restaurant_email_available", { p_email: setup.email });
    } catch (probeError) {
      if (!/Could not find the function|PGRST202|404/i.test(String(probeError?.message))) throw probeError;
      emailAvailable = await rpc("is_email_available", { p_email: setup.email });
    }
    if (!emailAvailable) {
      throw new Error("Mit dieser E-Mail-Adresse ist bereits ein Restaurant registriert. Melde dich mit deiner haviko. ID an oder nutze eine andere Adresse.");
    }
    const legalBundle = await fetchLegalBundle();
    const rows = await rpc("create_restaurant_account", {
      p_restaurant_name: $("register-name").value.trim(),
      p_restaurant_type: $("register-type").value,
      p_owner_username: $("register-username").value.trim(),
      p_owner_password: $("register-password").value,
      p_owner_display_name: $("register-username").value.trim(),
      p_terms_version: legalBundle.terms_version || 1,
      p_privacy_version: legalBundle.privacy_version || 1
    });
    const session = Array.isArray(rows) ? rows[0] : rows;
    if (!session?.restaurant_id) throw new Error("Restaurant konnte nicht erstellt werden.");
    await initializeRestaurantState(session, setup);
    if (CLAIM_PARAMS?.placeId) {
      try {
        await rpc("claim_discovered_place", {
          p_restaurant_id: session.restaurant_id,
          p_place_id: CLAIM_PARAMS.placeId
        });
      } catch {
        // Registration itself already succeeded - a failed claim link-up
        // just means manual review has to match it up by hand later.
      }
    }
    let emailVerificationSent = false;
    try {
      await requestOwnerEmailVerification(setup.email, session.restaurant_id);
      emailVerificationSent = true;
    } catch {
      emailVerificationSent = false;
    }
    showRegistrationSuccess(session);
    showEmailVerificationGate({
      restaurantID: session.restaurant_id,
      email: setup.email,
      sendFailed: !emailVerificationSent
    });
  } catch (caught) {
    error.textContent = friendlyError(caught);
    error.classList.remove("hidden");
  } finally {
    button.disabled = false;
    button.textContent = "Einrichtung abschließen";
  }
}

function visibleRequiredRegisterFields(step) {
  return [...document.querySelector(`[data-register-step="${step}"]`)
    .querySelectorAll("input[required], select[required]")]
    .filter((element) => !element.closest(".hidden"));
}

function validateRegisterStep(step, showErrors = false) {
  const error = $(`register-step${step}-error`);
  let valid = true;
  for (const element of visibleRequiredRegisterFields(step)) {
    const fieldValid = element.type === "checkbox"
      ? element.checked
      : element.value.trim() !== "" && element.checkValidity();
    element.setAttribute("aria-invalid", showErrors && !fieldValid ? "true" : "false");
    valid = valid && fieldValid;
  }
  if (error) {
    error.textContent = "Bitte fülle die markierten Felder gültig aus.";
    error.classList.toggle("hidden", !showErrors || valid);
  }
  return valid;
}

async function loadLegalBundleForReview() {
  app.legalBundle = await fetchLegalBundle();
}

function updateLegalReadHint() {
  const bothRead = !$("register-terms").disabled && !$("register-privacy").disabled;
  $("legal-read-hint").classList.toggle("hidden", bothRead);
}

async function openLegalDocument(documentType) {
  const isTerms = documentType === "terms_of_use";
  const link = $(isTerms ? "read-terms-link" : "read-privacy-link");
  const checkbox = $(isTerms ? "register-terms" : "register-privacy");
  if (!app.legalBundle) {
    await loadLegalBundleForReview();
  }
  const doc = app.legalBundle?.documents?.find((item) => item.document_type === documentType);
  if (!doc) {
    openModal({
      title: "Nicht verfügbar",
      body: `<p>Der Text konnte nicht geladen werden. Bitte prüfe deine Internetverbindung und versuche es erneut.</p>`,
      footer: `<button class="primary" type="button" data-modal-action="close">Schließen</button>`
    });
    return;
  }
  openModal({
    title: doc.title,
    body: (doc.sections || [])
      .map((section) => `<h3>${escapeHTML(section.title)}</h3><p>${escapeHTML(section.body)}</p>`)
      .join(""),
    footer: `<button class="primary" type="button" data-modal-action="close">Schließen</button>`
  });
  link.classList.add("is-read");
  checkbox.disabled = false;
  updateLegalReadHint();
}

function renderRegisterReview() {
  const setup = registrationSetup();
  $("register-review").innerHTML = `
    <h3>${escapeHTML($("register-name").value.trim() || "–")}</h3>
    <p>${escapeHTML($("register-type").value)}</p>
    <div class="detail-list">
      <div><span>Restaurantleitung</span><strong>${escapeHTML($("register-username").value.trim() || "–")}</strong></div>
      <div><span>Recovery-E-Mail</span><strong>${escapeHTML(setup.email || "–")}</strong></div>
      <div><span>Telefon</span><strong>${escapeHTML(setup.phone || "–")}</strong></div>
      <div><span>Adresse</span><strong>${escapeHTML(setup.address || "–")}</strong></div>
    </div>
  `;
}

function goToRegisterStep(nextStep) {
  const currentSection = document.querySelector(".register-step:not(.hidden)");
  const current = Number(currentSection?.dataset.registerStep);
  if (Number.isFinite(current) && Number(nextStep) > current && !validateRegisterStep(current, true)) return;
  for (const section of document.querySelectorAll("[data-register-step]")) {
    section.classList.toggle("hidden", section.dataset.registerStep !== String(nextStep));
  }
  if (nextStep === 4) {
    renderRegisterReview();
    if (!app.legalBundle) loadLegalBundleForReview();
    checkForDuplicateRestaurant();
  }
  $("register-form").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function checkForDuplicateRestaurant() {
  const warning = $("register-duplicate-warning");
  warning.classList.add("hidden");
  try {
    const name = $("register-name").value.trim();
    const address = registrationSetup().address || "";
    const matches = await rpc("find_matching_active_restaurant", {
      p_name: name,
      p_address: address
    });
    if (matches) warning.classList.remove("hidden");
  } catch {
    // If the check itself fails, don't block registration over it.
  }
}

function resetRegisterWizard() {
  $("register-form").reset();
  app.legalBundle = null;
  $("register-terms").disabled = true;
  $("register-privacy").disabled = true;
  $("read-terms-link").classList.remove("is-read");
  $("read-privacy-link").classList.remove("is-read");
  updateLegalReadHint();
  goToRegisterStep(1);
}

async function logout() {
  if (app.isLoggingOut) return;
  app.isLoggingOut = true;
  try {
    // Sitzungsdienst: beendet die Sitzung und löscht auch das HttpOnly-Cookie. Nicht erreichbar: wie bisher direkt.
    const api = await sessionApi("logout", "web");
    if (!api && app.session?.access_token) {
      await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
        method: "POST",
        headers: authHeaders(false)
      });
    }
  } finally {
    clearSession();
    if ($("modal")?.open) closeModal();
    if (IS_LOGIN_HOST) {
      showAuth();
      app.isLoggingOut = false;
    } else {
      window.location.replace(LOGIN_URL);
    }
  }
}

function switchAuth(mode) {
  const loginMode = mode === "login";
  document.title = loginMode ? "Anmelden | haviko." : "Restaurant erstellen | haviko.";
  $("login-form").classList.toggle("hidden", !loginMode);
  $("register-form").classList.toggle("hidden", loginMode);
  $("login-tab").classList.toggle("selected", loginMode);
  $("register-tab").classList.toggle("selected", !loginMode);
  $("login-tab").setAttribute("aria-selected", String(loginMode));
  $("register-tab").setAttribute("aria-selected", String(!loginMode));
  $("auth-title").textContent = loginMode ? "Anmelden" : "Restaurant erstellen";
  $("auth-subtitle").textContent = loginMode
    ? "Mit Restaurantkennung und persönlichem Zugang."
    : "Starte leer und richte deinen Betrieb anschließend ein.";
  if (!loginMode && document.querySelector(".register-step:not(.hidden)")?.dataset.registerStep === "done") {
    resetRegisterWizard();
  }
  if (loginMode) showLoginStep1();
}

async function submitGate(event) {
  event.preventDefault();
  const valid = (await sha256($("gate-pin").value)) === DEVELOPMENT_PIN_HASH;
  $("gate-error").classList.toggle("hidden", valid);
  if (!valid) return;
  $("development-gate").classList.add("hidden");
  await start();
}

function updateOnlineStatus() {
  $("offline-banner").classList.toggle("hidden", navigator.onLine);
  if (!navigator.onLine) setSyncState("error", "Offline");
  else if (app.workspace) setSyncState("ready", "Aktuell");
}

async function start() {
  if (app.isLoggingOut) return;
  switchAuth(INITIAL_AUTH_MODE);
  prefillClaimFields();
  try {
    const stored = readStoredSession();
    const linkMode = sessionStorage.getItem("haviko-link-mode") === "1";
    if (!stored?.access_token && !stored?.refresh_token) {
      if (IS_DASHBOARD_HOST) window.location.replace(LOGIN_URL);
      else if (!(await havikoIdEntry())) showAuth();
      return;
    }
    app.session = stored;
    await ensureSession({ anonymous: false });
    await loadWorkspace(readLastRestaurant());
    if (linkMode && IS_LOGIN_HOST && !(await offerHavikoIdLink())) {
      // Schon verbunden: zurück zur HAVIKO ID
      finishLoginRedirect();
      return;
    }
    redirectToDashboardIfOnLoginHost();
  } catch {
    clearSession();
    if (IS_DASHBOARD_HOST) window.location.replace(LOGIN_URL);
    else if (!(await havikoIdEntry().catch(() => false))) showAuth();
  }
}

document.addEventListener("click", (event) => {
  const route = event.target.closest("[data-route]")?.dataset.route;
  if (route && !event.target.closest("#view")) {
    if ($("modal").open) closeModal();
    navigate(route);
  }
});
$("view").addEventListener("click", handleViewClick);
$("modal-shell").addEventListener("click", handleModalClick);
$("login-form").addEventListener("submit", login);
$("invite-form").addEventListener("submit", submitInvitation);
$("invite-cancel").addEventListener("click", () => {
  hideInvitationShell();
  if ($("auth-shell").classList.contains("hidden") && !app.workspace) start();
});
$("invite-login").addEventListener("click", loginAfterInvitation);
$("invite-link").addEventListener("click", showInvitationShell);
$("invite-code").addEventListener("input", (event) => {
  const clean = event.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 12);
  const grouped = clean.replace(/(.{4})(?=.)/g, "$1-");
  if (grouped !== event.target.value) event.target.value = grouped;
});
$("login-continue-button").addEventListener("click", continueLoginStep1);
$("login-back-button").addEventListener("click", showLoginStep1);
$("login-code").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    continueLoginStep1();
  }
});
$("login-username").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    continueLoginStep1();
  }
});
$("register-form").addEventListener("submit", register);
$("login-tab").addEventListener("click", () => switchAuth("login"));
$("register-tab").addEventListener("click", async () => {
  // Neues Restaurant: zuerst die HAVIKO ID (Person), danach das Restaurant
  if (IS_LOGIN_HOST && !STAFF_MODE && !(await ensureIdSession())) {
    window.location.href = `${ID_LOGIN_URL}?from=business&mode=register&next=${encodeURIComponent(LOGIN_URL + "?mode=register")}`;
    return;
  }
  switchAuth("register");
});
$("register-duplicate-login-button").addEventListener("click", () => {
  window.location.href = LOGIN_URL;
});
$("pending-review-close-button").addEventListener("click", () => {
  $("pending-review-shell").classList.add("hidden");
  switchAuth("login");
});
$("register-form").addEventListener("click", (event) => {
  const nextButton = event.target.closest("[data-next-step]");
  if (nextButton) goToRegisterStep(Number(nextButton.dataset.nextStep));
  const previousButton = event.target.closest("[data-previous-step]");
  if (previousButton) goToRegisterStep(Number(previousButton.dataset.previousStep));
});
$("register-form").addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.target.tagName === "TEXTAREA") return;
  const nextButton = document.querySelector(".register-step:not(.hidden) [data-next-step]");
  if (nextButton) {
    event.preventDefault();
    goToRegisterStep(Number(nextButton.dataset.nextStep));
  }
});
$("read-terms-link").addEventListener("click", () => openLegalDocument("terms_of_use"));
$("read-privacy-link").addEventListener("click", () => openLegalDocument("privacy_policy"));
$("verify-refresh-button").addEventListener("click", checkEmailVerification);
$("verify-resend-button").addEventListener("click", resendEmailVerification);
$("verify-logout-button").addEventListener("click", () => {
  app.pendingVerification = null;
  hideEmailVerificationGate();
  logout();
});
$("forgot-password-link").addEventListener("click", showForgotPasswordShell);
$("forgot-password-close").addEventListener("click", hideForgotPasswordShell);
$("forgot-code-link").addEventListener("click", showForgotCodeShell);
$("forgot-code-close").addEventListener("click", hideForgotCodeShell);
$("forgot-code-form").addEventListener("submit", submitForgotCode);
$("login-2fa-confirm-button").addEventListener("click", confirmLogin2FA);
$("login-method-app").addEventListener("click", () => { startAppApproval(); });
$("login-method-email").addEventListener("click", async () => {
  try {
    await startEmailLoginCode();
  } catch (caught) {
    $("login-method-error").textContent = friendlyError(caught);
    $("login-method-error").classList.remove("hidden");
  }
});
$("login-method-cancel").addEventListener("click", () => { cancelAppApproval(); });
$("login-approval-cancel").addEventListener("click", () => { cancelAppApproval(); });
$("login-approval-retry").addEventListener("click", () => { retryAppApproval(); });
$("login-approval-totp").addEventListener("click", () => { showTotpCodeShell(); });
$("login-approval-email").addEventListener("click", async () => {
  try {
    await startEmailLoginCode();
  } catch (caught) {
    $("login-approval-error").textContent = friendlyError(caught);
    $("login-approval-error").classList.remove("hidden");
  }
});
$("login-2fa-resend-button").addEventListener("click", resendLogin2FACode);
$("login-2fa-cancel-button").addEventListener("click", cancelLogin2FA);
$("login-2fa-code").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    confirmLogin2FA();
  }
});
$("forgot-password-form").addEventListener("submit", submitForgotPassword);
$("reset-password-form").addEventListener("submit", submitPasswordReset);
$("logout-button").addEventListener("click", logout);
$("sidebar-profile-button")?.addEventListener("click", () => navigate("settings"));
$("restaurant-button").addEventListener("click", openAccountMenu);
$("refresh-button").addEventListener("click", () => loadWorkspace(app.workspace.restaurantId));
$("gate-form").addEventListener("submit", submitGate);
$("view").addEventListener("change", (event) => {
  if (event.target.id === "reservation-date") {
    app.reservationDate = event.target.value;
    renderReservations();
  }
});
$("view").addEventListener("submit", (event) => {
  if (event.target.id === "cash-day-open-form") openCashDay(event);
  if (event.target.id === "cash-day-close-form") closeCashDay(event);
  if (event.target.id === "business-settings-form") saveBusinessSettings(event);
  if (event.target.id === "loyalty-settings-form") saveLoyaltySettings(event);
});
window.addEventListener("online", updateOnlineStatus);
window.addEventListener("offline", updateOnlineStatus);

async function checkMaintenanceMode() {
  try {
    const status = await rpc("get_system_status");
    const active = Boolean(status?.maintenance_mode);
    if (status?.maintenance_message) {
      $("maintenance-message").textContent = status.maintenance_message;
    }
    $("maintenance-shell").classList.toggle("hidden", !active);
    if (active) {
      $("boot-shell")?.classList.add("hidden");
      document.body.classList.remove("is-booting");
    }
    return active;
  } catch {
    return false;
  }
}

updateOnlineStatus();
const isEmailConfirmationRedirect =
  new URLSearchParams(window.location.search).has("verify_restaurant") ||
  /(^|&)type=(email_change|signup)(&|$)/.test(window.location.hash.replace(/^#/, ""));
const isInvitationEntry = window.location.hash === "#einladung";
const isPasswordResetRedirect =
  new URLSearchParams(window.location.search).has("password_reset") ||
  /(^|&)type=recovery(&|$)/.test(window.location.hash.replace(/^#/, ""));
(async () => {
  const underMaintenance = await checkMaintenanceMode();
  setInterval(checkMaintenanceMode, 30000);
  setInterval(checkSessionStillValid, 30000);
  if (underMaintenance) return;
  if (isInvitationEntry) {
    $("development-gate").classList.add("hidden");
    showInvitationShell();
  } else if (isPasswordResetRedirect) {
    handlePasswordResetRedirect();
  } else if (isEmailConfirmationRedirect) {
    handleEmailConfirmationRedirect();
  } else if (
    !DEVELOPMENT_MODE ||
    readCookie("haviko_preview_access") === "granted"
  ) {
    $("development-gate").classList.add("hidden");
    start();
  } else {
    $("development-gate").classList.add("hidden");
    start();
  }
})();
