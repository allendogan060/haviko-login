// HAVIKO Produkt- und Paketregister: eine Quelle für die Produkt-Subdomains (HAVIKO Apps Worker)
// und für den Store in HAVIKO Studio (Kopie in HavikoAccount/public/products.js, siehe sync-products.sh).
// Status: "live" = nutzbar, "beta" = nutzbar mit Einschränkungen, "soon" = in Vorbereitung.
// Sichtbar ist nur, was nutzbar ist (Allen, 08.12.2026): "live" und "beta" (ohne eigenes Kennzeichen, siehe isVisible).
// "soon" bleibt im Register (Datenbank, Weiterleitungen), erscheint aber nirgends: keine "Bald"-Kacheln, kein "Demnächst".
// Keine Preise (Freigabe fehlt). Business ist bewusst in keiner Suite.

export const ICONS = {
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/>',
  at: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
  booking: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  design: '<path d="m12 19 7-7 3 3-7 7-3-3z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="m2 2 7.6 7.6"/><circle cx="11" cy="11" r="2"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  palette: '<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c.9 0 1.7-.8 1.7-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.8-1.7 1.7-1.7h2A5.6 5.6 0 0 0 22 11c0-5-4.5-9-10-9z"/>',
  idcard: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="11" r="2"/><path d="M14 10h4M14 14h4M5 16.5a3 3 0 0 1 6 0"/>',
  resume: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><circle cx="12" cy="12.5" r="2"/><path d="M8.5 18.5a3.5 3.5 0 0 1 7 0"/>',
  signature: '<path d="M3 17c3-3 4-9 6-9s-1 9 1 9 3-5 5-5 1 4 3 4 2-2 3-2"/><path d="M3 21h18"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  short: '<path d="M9 17H7A5 5 0 0 1 7 7h2M15 7h2a5 5 0 0 1 0 10h-2M8 12h8"/>',
  pdf: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 11v7M9 15l3 3 3-3"/>',
  convert: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15v4M8 19h.01M12 19h.01"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/>',
  wheel: '<circle cx="12" cy="12" r="10"/><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1"/>',
  text: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  password: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4M12 15v3"/>',
  code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
  notes: '<path d="M4 4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M8 2v20M12 7h4M12 11h4"/>',
  tasks: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m8 12 3 3 5-6"/>',
  drive: '<path d="M17.5 19H8a6 6 0 1 1 5.7-7.9A4.5 4.5 0 1 1 17.5 19z"/>',
  transfer: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  forms: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M8 12h8M8 16h5"/>',
  polls: '<rect x="3" y="4" width="14" height="4" rx="1"/><rect x="3" y="10" width="18" height="4" rx="1"/><rect x="3" y="16" width="9" height="4" rx="1"/>',
  learn: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
  events: '<path d="M2 9a3 3 0 0 0 0 6v3a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-3a3 3 0 0 0 0-6V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
  sign: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  ai: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  docs: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 9h2M8 13h8M8 17h8"/>',
  slides: '<path d="M2 3h20M3 3v11a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V3M12 16v5M8 21h8"/>',
  sheets: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
  quiz: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  classroom: '<rect x="2" y="3" width="20" height="12" rx="2"/><path d="M6 7h6M6 10h4"/><circle cx="17" cy="9" r="2"/><path d="M8 21v-1a4 4 0 0 1 8 0v1"/>',
  rewards: '<circle cx="12" cy="8" r="6"/><path d="M15.5 13 17 22l-5-3-5 3 1.5-9"/>',
  portfolio: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  analytics: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 6-6"/>',
  education: '<path d="M22 10 12 5 2 10l10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5M22 10v6"/>',
  office: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  creative: '<path d="M9.06 11.9l8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08"/><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z"/>',
  web: '<rect x="2" y="3" width="20" height="18" rx="2"/><path d="M2 8h20M6 5.5h.01M9 5.5h.01"/>',
  essentials: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z"/>',
  studio: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  fork: '<path d="M3 2v7c0 1.1.9 2 2 2h2a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
  team: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  bike: '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6h3l3 11.5M5.5 17.5 9 10h6l3.5 7.5M12 10 10 6H7"/>',
  tablet: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M11 18h2"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  cloud: '<path d="M17.5 19H8a6 6 0 1 1 5.7-7.9A4.5 4.5 0 1 1 17.5 19z"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  receipt: '<path d="M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
  warehouse: '<path d="M3 21V8l9-5 9 5v13"/><path d="M7 21v-8h10v8M7 17h10"/>'
};

export const CATEGORIES = [
  ["web", "Web und Verkauf"],
  ["office", "Büro und Organisation"],
  ["learn", "Lernen"],
  ["creative", "Kreativ"],
  ["tools", "Werkzeuge"],
  ["ai", "Künstliche Intelligenz"]
];

const P = (key, name, icon, category, status, phase, tagline, text, features, extra = {}) =>
  ({ key, name, host: `${key}.haviko.de`, icon, category, status, phase, tagline, text, features, ...extra });

export const PRODUCTS = [
  P("websites", "Websites", "globe", "web", "live", 3, "Deine Website, in Minuten online.",
    "Website mit Vorlagen gestalten, Texte und Bilder anpassen und mit einem Klick veröffentlichen. Ohne Programmieren.",
    [["Vorlagen", "Über 20 Vorlagen für Restaurants, Vereine, Selbstständige und Privates."], ["Bearbeiten wie im Dokument", "Texte, Bilder und Farben direkt auf der Seite ändern."], ["Sofort online", "Veröffentlichen unter einer eigenen Adresse, Statistiken inklusive."]],
    { url: "https://builder.haviko.de/", cta: "Website erstellen" }),
  P("domains", "Domains", "at", "web", "live", 3, "Deine eigene Adresse im Netz.",
    "Eigene Domain mit deiner haviko. Website verbinden und Einstellungen an einem Ort verwalten.",
    [["Domain verbinden", "Schritt-für-Schritt-Anleitung für deine vorhandene Domain."], ["Prüfung", "Wir prüfen die Einstellungen und zeigen, was noch fehlt."], ["Verschlüsselt", "Sichere Verbindung für jede verbundene Adresse."]],
    { url: "https://builder.haviko.de/", cta: "Domain verbinden" }),
  P("shop", "Shop", "bag", "web", "soon", 7, "Verkaufen, ohne eigenen Onlineshop zu programmieren.",
    "Produkte anlegen, Bestellungen annehmen und Gutscheine verkaufen, direkt auf deiner haviko. Website.",
    [["Produkte und Varianten", "Artikel mit Bildern, Größen und Lagerbestand."], ["Bestellungen", "Alle Bestellungen an einem Ort, mit Benachrichtigung."], ["Gutscheine", "Wertgutscheine verkaufen und einlösen."]]),
  P("booking", "Booking", "booking", "web", "soon", 7, "Termine buchen lassen, rund um die Uhr.",
    "Kunden buchen freie Termine selbst. Du legst Leistungen, Zeiten und Pausen fest.",
    [["Buchungsseite", "Eigene Seite oder eingebunden in deine Website."], ["Erinnerungen", "Automatische Bestätigungen und Erinnerungen per E-Mail."], ["Kalender", "Alle Termine in einer übersichtlichen Ansicht."]]),
  P("mail", "Mail", "mail", "office", "soon", 7, "Alle deine Postfächer an einem Ort.",
    "Gmail, GMX, WEB.DE, T-Online, iCloud und Postfächer mit eigener Domain in einer Oberfläche. Lesen, schreiben und ordnen, privat und fürs Restaurant.",
    [["Bis zu fünf Adressen", "Ein Posteingang für alle verbundenen Postfächer."], ["Anbieter-Erkennung", "Server werden automatisch erkannt, mit Hinweisen zu App-Passwörtern."], ["Bilder erst auf Klick", "Zählpixel in Newslettern sehen nicht, wann du liest."]]),
  P("links", "Links", "link", "web", "soon", 4, "Alle deine Links auf einer Seite.",
    "Eine schöne Linkseite für Social-Media-Profile, Visitenkarten und QR-Codes.",
    [["Eine Adresse", "Ein Link, der zu allem führt, was du teilen willst."], ["Gestaltung", "Farben, Profilbild und Reihenfolge frei wählbar."], ["Klicks", "Sehen, welche Links am meisten genutzt werden."]]),
  P("design", "Design", "design", "creative", "soon", 7, "Grafiken gestalten, ohne Designprogramm.",
    "Beiträge, Flyer, Plakate und Speisekarten aus Vorlagen gestalten und als Bild oder PDF herunterladen.",
    [["Vorlagen", "Fertige Formate für Social Media und Druck."], ["Eigene Marke", "Farben, Schriften und Logo einmal festlegen."], ["Export", "Als PNG, JPG oder PDF herunterladen."]]),
  P("images", "Images", "image", "creative", "soon", 4, "Bilder zuschneiden, verkleinern und verbessern.",
    "Fotos direkt im Browser bearbeiten: zuschneiden, Größe ändern, Format umwandeln.",
    [["Zuschneiden", "Passende Formate für Website und Social Media."], ["Verkleinern", "Kleinere Dateien, schnellere Seiten."], ["Im Browser", "Deine Bilder bleiben auf deinem Gerät."]]),
  P("colors", "Colors", "palette", "creative", "soon", 4, "Passende Farben finden.",
    "Farbpaletten erstellen, Kontraste prüfen und Farbcodes kopieren.",
    [["Paletten", "Harmonische Farbkombinationen auf Knopfdruck."], ["Kontrast", "Prüfen, ob Texte gut lesbar sind."], ["Farbcodes", "HEX, RGB und HSL zum Kopieren."]]),
  P("cards", "Cards", "idcard", "creative", "soon", 4, "Digitale Visitenkarten und Grußkarten.",
    "Visitenkarten mit QR-Code und Kontaktdatei und Karten für jeden Anlass, zum Teilen, Herunterladen und Drucken.",
    [["Digitale Visitenkarte", "Kontakt per QR-Code oder als Kontaktdatei weitergeben."], ["Grußkarten", "Gestalten, als Bild teilen oder drucken."], ["QR-Code", "Für Druck und Bildschirm."]]),
  P("resume", "Resume", "resume", "office", "soon", 5, "Lebenslauf in wenigen Minuten.",
    "Lebenslauf aus klaren Vorlagen erstellen, aktuell halten und als PDF speichern. Bleibt auf deinem Gerät.",
    [["Vorlagen", "Klassisch, modern, kompakt, kreativ und für die Ausbildung."], ["Immer aktuell", "Einmal pflegen, Vorlage jederzeit wechseln."], ["PDF", "Saubere A4-Seiten für jede Bewerbung."]]),
  P("signature", "Signature", "signature", "office", "soon", 4, "E-Mail-Signaturen, die gut aussehen.",
    "Einheitliche Signaturen für dich oder dein Team erstellen und in jedes Mailprogramm übernehmen.",
    [["Vorlagen", "Mit Logo, Kontaktdaten und Links."], ["Für Teams", "Gleiche Signatur für alle Mitarbeiter."], ["Einfach einfügen", "Anleitungen für gängige Mailprogramme."]]),
  P("qr", "QR", "qr", "tools", "soon", 4, "QR-Codes erstellen, kostenlos.",
    "QR-Codes für Links, WLAN, Kontakte und Speisekarten, in hoher Auflösung zum Drucken.",
    [["Viele Inhalte", "Link, WLAN, Kontakt, Text oder E-Mail."], ["Gestaltung", "Farben und Logo in der Mitte."], ["Druckfertig", "Als PNG oder SVG herunterladen."]]),
  P("short", "Short", "short", "tools", "soon", 4, "Lange Links kurz machen.",
    "Kurze, merkbare Links erstellen und sehen, wie oft sie geöffnet werden.",
    [["Kurzlinks", "Kurz, sauber und leicht zu teilen."], ["Klickzahlen", "Wie oft wurde dein Link geöffnet?"], ["Sicher", "Links werden auf Missbrauch geprüft."]]),
  P("pdf", "PDF", "pdf", "tools", "soon", 4, "PDFs zusammenfügen, teilen und verkleinern.",
    "Die wichtigsten PDF-Werkzeuge an einem Ort, direkt im Browser.",
    [["Zusammenfügen", "Mehrere Dateien zu einem PDF."], ["Teilen und drehen", "Seiten auswählen, sortieren und drehen."], ["Verkleinern", "Kleinere Dateien zum Verschicken."]]),
  P("convert", "Convert", "convert", "tools", "soon", 4, "Dateien umwandeln.",
    "Bilder in das passende Format umwandeln, Bilder zu einem PDF zusammenfügen und Einheiten umrechnen.",
    [["Bildformate", "JPG, PNG und WebP."], ["Bilder zu PDF", "Mehrere Bilder in ein PDF."], ["Einheiten", "Länge, Gewicht, Temperatur und mehr."]]),
  P("calc", "Calc", "calc", "tools", "soon", 4, "Rechner für jeden Tag.",
    "Prozente, Mehrwertsteuer, Trinkgeld und Zinsen schnell und verständlich berechnen.",
    [["Prozente", "Rabatte und Aufschläge in Sekunden."], ["Mehrwertsteuer", "Brutto und netto umrechnen."], ["Verlauf", "Letzte Rechnungen bleiben sichtbar."]]),
  P("timer", "Timer", "timer", "tools", "soon", 4, "Timer, Stoppuhr und Countdown.",
    "Für Küche, Unterricht, Sport und Meetings, auch mehrere Timer gleichzeitig.",
    [["Mehrere Timer", "Gleichzeitig laufen lassen und benennen."], ["Stoppuhr", "Mit Rundenzeiten."], ["Vollbild", "Gut lesbar aus der Entfernung."]]),
  P("wheel", "Wheel", "wheel", "tools", "soon", 4, "Glücksrad für faire Entscheidungen.",
    "Namen oder Optionen eintragen, drehen, fertig. Für Unterricht, Gewinnspiele und Teams.",
    [["Eigene Einträge", "Namen, Aufgaben oder Preise."], ["Fair", "Zufällige Auswahl, nachvollziehbar."], ["Vollbild", "Ideal für Beamer und Bildschirm."]]),
  P("text", "Text", "text", "tools", "soon", 4, "Texte zählen, umwandeln und bereinigen.",
    "Wörter und Zeichen zählen, Groß- und Kleinschreibung ändern, Leerzeichen entfernen.",
    [["Zählen", "Wörter, Zeichen und Lesezeit."], ["Umwandeln", "Groß, klein, Satzanfang."], ["Bereinigen", "Doppelte Leerzeichen und Umbrüche entfernen."]]),
  P("password", "Password", "password", "tools", "soon", 4, "Sichere Passwörter erzeugen.",
    "Starke Passwörter und Merksätze erzeugen, direkt auf deinem Gerät.",
    [["Stark", "Länge und Zeichen frei wählbar."], ["Merkbar", "Passphrasen aus Wörtern."], ["Privat", "Nichts wird gespeichert oder übertragen."]]),
  P("code", "Code", "code", "tools", "soon", 4, "Kleine Helfer für Entwickler.",
    "JSON formatieren, Texte kodieren, Farben und Zeitstempel umrechnen.",
    [["Formatieren", "JSON und HTML lesbar machen."], ["Kodieren", "Base64, URL und mehr."], ["Umrechnen", "Zeitstempel und Farbwerte."]]),
  P("notes", "Notes", "notes", "learn", "soon", 5, "Notizen schnell festhalten und ordnen.",
    "Gedanken, Mitschriften und Checklisten festhalten, mit Ordnern, Schlagworten und Suche. Bleibt auf deinem Gerät.",
    [["Ordnen", "Ordner, Schlagworte und Suche."], ["Checklisten", "Abhaken direkt in der Notiz."], ["Exportieren", "Als Text oder Markdown sichern."]]),
  P("tasks", "Tasks", "tasks", "office", "soon", 5, "Aufgaben im Griff.",
    "Aufgaben planen und abhaken, mit Listen, Unteraufgaben, Fälligkeiten und Schnelleingabe wie \"morgen 17 Uhr\". Bleibt auf deinem Gerät.",
    [["Listen", "Eigene Listen, Heute, Geplant und Wichtig."], ["Fälligkeiten", "Mit Wiederholung und Erinnerung bei geöffneter Seite."], ["Unteraufgaben", "Große Aufgaben in Schritte teilen."]]),
  P("drive", "Drive", "drive", "office", "soon", 7, "Deine Dateien, sicher in der Cloud.",
    "Dateien speichern, ordnen und teilen. Alle haviko.-Apps greifen auf denselben Speicher zu.",
    [["Ein Speicher", "Für Dokumente, Bilder und Projekte."], ["Teilen", "Mit Link oder für bestimmte Personen."], ["Geschützt", "Verschlüsselte Übertragung und Speicherung."]]),
  P("transfer", "Transfer", "transfer", "office", "soon", 7, "Große Dateien einfach verschicken.",
    "Dateien hochladen, Link teilen, fertig. Mit Ablaufdatum und Download-Bestätigung.",
    [["Große Dateien", "Mehr als per E-Mail möglich."], ["Ablaufdatum", "Links löschen sich selbst."], ["Bestätigung", "Sehen, wann heruntergeladen wurde."]]),
  P("forms", "Forms", "forms", "office", "soon", 5, "Formulare und Umfragen erstellen.",
    "Anmeldungen, Feedback und Bestellungen sammeln, mit übersichtlicher Auswertung.",
    [["Baukasten", "Neun Fragetypen, Abschnitte und Vorlagen."], ["Auswertung", "Antworten als Diagramm, einzeln und als CSV."], ["Teilen", "Per Link oder QR-Code, ausfüllen ohne Konto."]]),
  P("polls", "Polls", "polls", "office", "soon", 5, "Schnelle Abstimmungen.",
    "Termine finden, Meinungen einholen und live abstimmen lassen.",
    [["Terminabstimmung", "Den passenden Termin für alle finden."], ["Live", "Ergebnisse in Echtzeit."], ["Anonym", "Du siehst nur, wie viele Stimmen jede Antwort hat."]]),
  P("learn", "Learn", "learn", "learn", "soon", 5, "Karteikarten, die sich an dich anpassen.",
    "Karteikarten anlegen, mit Wiederholungen lernen und den Fortschritt sehen. Bleibt auf deinem Gerät.",
    [["Karteikarten", "Eigene Stapel, Vorlagen und Übernahme aus Anki oder CSV."], ["Wiederholung", "Schwieriges öfter, Leichtes seltener, dazu Test und Tippen."], ["Fortschritt", "Sehen, was schon sitzt, mit Lernserie."]]),
  P("events", "Events", "events", "web", "soon", 5, "Veranstaltungen planen und Gäste einladen.",
    "Event-Seite erstellen, Anmeldungen ohne Konto sammeln und den Termin in jeden Kalender bringen.",
    [["Event-Seite", "Alle Infos auf einer Seite, mit Link und QR-Code."], ["Anmeldungen", "Mit Teilnehmerliste, Warteliste und CSV-Export."], ["Kalender", "Gäste übernehmen den Termin mit einem Klick."]]),
  P("sign", "Sign", "sign", "office", "soon", 7, "PDFs im Browser unterschreiben.",
    "Unterschrift, Initialen, Datum, Text und Häkchen in jede PDF setzen, ohne Ausdrucken und Einscannen.",
    [["Unterschreiben", "Zeichnen, tippen oder als Bild einfügen."], ["Felder", "Datum, Name, Text und Häkchen an jede Stelle."], ["Protokoll", "Auf Wunsch mit Protokollseite und Prüfsumme."]]),
  P("ai", "Haviki", "ai", "ai", "soon", 6, "Dein KI-Assistent für Texte, Pläne, Ideen und Ziele.",
    "Frag Haviki alles. Antworten kommen als Text, Checkliste, Tabelle, Diagramm, Ablaufskizze oder Formular, und dein Verlauf ist in allen haviko.-Apps dabei.",
    [["Chats", "Ein Verlauf mit deiner haviko. ID, in jeder App."], ["Ideen und Ziele", "Festhalten, weiterdenken, planen."], ["Bibliothek", "Gute Antworten, Skizzen und Pläne aufheben."]]),
  P("docs", "Docs", "docs", "office", "soon", 5, "Dokumente schreiben, schön und einfach.",
    "Briefe, Bewerbungen, Hausarbeiten und Berichte schreiben und formatieren. Bleibt auf deinem Gerät.",
    [["Schreiben", "Überschriften, Listen, Tabellen, Bilder und Inhaltsverzeichnis."], ["Vorlagen", "Brief nach DIN 5008, Bewerbung, Bericht, Protokoll und mehr."], ["Export", "Als PDF, Word-Datei, HTML oder Markdown, Word-Dateien öffnen."]]),
  P("slides", "Slides", "slides", "office", "soon", 5, "Präsentationen, die überzeugen.",
    "Folien aus Vorlagen gestalten und direkt im Browser präsentieren. Bleibt auf deinem Gerät.",
    [["Vorlagen", "Klare Designs für Schule und Beruf."], ["Präsentieren", "Vollbild mit Referentenansicht, Notizen und Timer."], ["Export", "Als PDF oder Bilder, Gliederung als Text."]]),
  P("sheets", "Sheets", "sheets", "office", "soon", 5, "Tabellen und Berechnungen.",
    "Listen, Budgets und Auswertungen mit deutschen Formeln, Diagrammen und mehreren Blättern. Bleibt auf deinem Gerät.",
    [["Formeln", "SUMME, WENN, SVERWEIS und viele mehr."], ["Diagramme", "Säulen, Linie und Kreis, als Bild speichern."], ["Excel und CSV", "Dateien öffnen und als XLSX oder CSV speichern."]]),
  P("quiz", "Quiz", "quiz", "learn", "soon", 5, "Quiz erstellen und gemeinsam spielen.",
    "Fragen anlegen, allein üben oder als Spielrunde auf einem Bildschirm spielen, im Unterricht, im Team oder zu Hause. Bleibt auf deinem Gerät.",
    [["Fragetypen", "Auswahl, Wahr oder Falsch, Freitext, Schätzen und mehr."], ["Spielrunde", "Teams im Raum, du deckst auf und vergibst Punkte."], ["Auswertung", "Ergebnisse und Statistik für jede Frage."]]),
  P("classroom", "Classroom", "classroom", "learn", "soon", 7, "Der digitale Klassenraum.",
    "Klassen anlegen, Material teilen, Aufgaben verteilen und Abgaben sammeln. Geschützt für Schulen.",
    [["Klassen", "Schüler und Lehrkräfte mit eigenen Rollen."], ["Aufgaben", "Verteilen, abgeben, zurückgeben."], ["Geschützt", "Geschlossene Bereiche nur für die Klasse."]]),
  P("rewards", "Rewards", "rewards", "learn", "soon", 5, "Erfolge sichtbar machen.",
    "Punkte, Abzeichen und Ziele, die zum Lernen und Dranbleiben motivieren.",
    [["Punkte", "Für erledigte Aufgaben und Lernzeiten."], ["Abzeichen", "Erfolge sammeln und zeigen."], ["Ziele", "Eigene Ziele setzen und erreichen."]]),
  P("portfolio", "Portfolio", "portfolio", "creative", "soon", 5, "Deine Arbeiten schön präsentiert.",
    "Projekte, Fotos und Referenzen als Portfolio-Seite zeigen, für Bewerbung und Kunden.",
    [["Galerien", "Bilder und Projekte übersichtlich zeigen."], ["Eigene Adresse", "Teilen mit einem Link."], ["Kontakt", "Anfragen direkt über die Seite."]]),
  // Analytics ist kein eigenes Produkt mehr, sondern der Bereich Analytics in haviko. Studio (area: immer nutzbar, öffnet den Bereich).
  P("analytics", "Analytics", "analytics", "web", "live", 5, "Aufrufe, Klicks und Antworten an einem Ort.",
    "Sieh, wie oft deine Websites, Kurzlinks, Linkseiten, Events, Formulare und Abstimmungen genutzt werden, ohne Werbe-Tracking.",
    [["Alles im Blick", "Websites, Links, Events, Formulare und Abstimmungen."], ["Zeiträume", "Heute, 7 Tage, 30 Tage und mehr, mit Diagramm."], ["Datensparsam", "Gezählt wird ohne Cookies und ohne IP-Adressen."]],
    { url: "https://studio.haviko.de/#analytics", cta: "Analytics öffnen", area: "analytics" }),
  P("products", "Products", "box", "web", "soon", 7, "Deine Produkte an einem Ort.",
    "Artikel mit Bildern, Preisen und Varianten pflegen und in Shop und Website verwenden.",
    [["Artikel", "Bilder, Beschreibung, Preis und Varianten."], ["Kategorien", "Übersichtlich sortiert und schnell gefunden."], ["Überall nutzen", "Dieselben Produkte in Shop und Website."]]),
  P("orders", "Orders", "receipt", "web", "soon", 7, "Alle Bestellungen im Blick.",
    "Bestellungen annehmen, bearbeiten und verschicken, mit Benachrichtigung bei jedem neuen Eingang.",
    [["Eingang", "Neue Bestellungen sofort sehen."], ["Status", "Bezahlt, verpackt, verschickt."], ["Kunden", "Rückfragen und Rechnungen an einem Ort."]]),
  P("inventory", "Inventory", "warehouse", "web", "soon", 7, "Lagerbestand, der stimmt.",
    "Bestände führen, Mindestmengen festlegen und rechtzeitig nachbestellen.",
    [["Bestand", "Immer aktuell, auch bei Verkäufen im Shop."], ["Mindestmengen", "Hinweis, bevor etwas ausgeht."], ["Verlauf", "Wareneingänge und Abgänge nachvollziehen."]])
];

// Suiten (Allen, 08.12.2026, HAVIKO_PLATTFORM_STRUKTUR.md): Apps leben unter <suite-host>/<key>, z. B. studio.haviko.de/calc.
// Jede App hat genau EINE Heimat-Suite: eine Adresse = ein Speicherort im Browser (localStorage/IndexedDB hängen am Origin).
// Gehört eine App auch zu einer anderen Suite, steht sie dort unter "also" und verlinkt auf ihre Heimat-Adresse.
// Die alten Subdomains (<key>.haviko.de, p.host) bleiben: öffentliche Seiten, Datenbrücke /__haviko-migrate, Weiterleitung.
// Suiten mit status "soon" haben noch keine Adresse; ihre Apps bleiben bis dahin auf der eigenen Subdomain (kein Doppelumzug).
export const SUITES = [
  { key: "studio", name: "haviko. Studio", host: "studio.haviko.de", icon: "studio", status: "live",
    tagline: "Werkzeuge für jeden Tag und alle haviko.-Apps an einem Ort.",
    apps: ["calc", "qr", "pdf", "password", "convert", "short", "design", "images", "colors", "cards", "resume", "signature", "timer", "wheel", "text", "code"] },
  { key: "workspace", name: "haviko. Workspace", host: "workspace.haviko.de", icon: "office", status: "live",
    tagline: "Dokumente, Tabellen, Präsentationen, Aufgaben und Dateien.",
    apps: ["docs", "sheets", "slides", "drive", "mail", "tasks", "notes", "forms", "polls", "sign", "transfer"] },
  { key: "education", name: "haviko. Education", host: "education.haviko.de", icon: "education", status: "live",
    tagline: "Lernen, lehren und dranbleiben.",
    apps: ["classroom", "learn", "quiz", "rewards"], also: ["docs", "slides", "sheets", "notes", "tasks", "forms"] },
  // Commerce ist ausgeblendet, bis Shop, Produkte, Bestellungen und Lager fertig sind (Allen, 08.12.2026). Die Adresse leitet ins Studio.
  { key: "commerce", name: "haviko. Commerce", host: "commerce.haviko.de", icon: "bag", status: "soon",
    tagline: "Shop, Produkte, Bestellungen und Lager.",
    apps: ["shop", "products", "orders", "inventory"] },
  { key: "creator", name: "haviko. Creator", host: null, icon: "creative", status: "soon", apps: ["portfolio", "links"] },
  { key: "booking", name: "haviko. Booking", host: null, icon: "booking", status: "soon", apps: ["booking"] },
  { key: "events", name: "haviko. Events", host: null, icon: "events", status: "soon", apps: ["events"] },
  { key: "connect", name: "haviko. Connect", host: null, icon: "link", status: "soon", apps: [] },
  { key: "automate", name: "haviko. Automate", host: null, icon: "convert", status: "soon", apps: [] }
];
export const LIVE_SUITES = SUITES.filter((s) => s.host && s.status !== "soon");
// Heimat-Suite einer App (oder null: App bleibt auf <key>.haviko.de)
export const suiteOf = (key) => LIVE_SUITES.find((s) => s.apps.includes(key)) || null;
export const suiteByHost = (host) => LIVE_SUITES.find((s) => s.host === host) || null;
// Adresse einer App für Links, App-Umschalter, Rücksprünge (next=) und Weiterleitungen. Nie Hostnamen selbst zusammenbauen.
export function appUrl(key) {
  const s = suiteOf(key);
  if (s) return `https://${s.host}/${key}`;
  const p = PRODUCTS.find((x) => x.key === key);
  return p ? `https://${p.host}/` : "https://studio.haviko.de/";
}
// Alte Adresse einer App (bis 08.12.2026 ihre Heimat), z. B. calc.haviko.de
export const legacyHost = (key) => PRODUCTS.find((x) => x.key === key)?.host || null;

// Phase 4: Werkzeuge, die direkt auf ihrer Subdomain im Browser laufen (kostenlos, ohne Server, ohne Konto).
// Nur Keys eintragen, deren Werkzeug unter HavikoApps/public/tools/<key>.js fertig und geprüft ist.
export const TOOLS = ["qr", "password", "text", "calc", "timer", "wheel", "colors", "code", "images", "convert", "signature", "cards", "pdf", "resume", "learn", "docs", "slides", "notes", "tasks", "sheets", "quiz", "sign", "design", "forms", "polls", "links", "short", "events", "mail", "ai"];
// In Arbeit: nur lokal (wrangler dev) als Werkzeug sichtbar, live ausgeblendet. Fertige Werkzeuge wandern nach TOOLS.
export const TOOLS_PREVIEW = [];
for (const p of PRODUCTS) if (TOOLS.includes(p.key)) Object.assign(p, { status: "live", tool: true, url: appUrl(p.key), cta: `${p.name} öffnen` });

// Pakete (bis 08.12.2026): werden nicht mehr gezeigt, es gibt nur noch Suiten (Allen, 08.12.2026). Die Paket-Adressen
// leiten auf die passende Suite weiter (suite). Die Liste bleibt für erlaubte Rücksprung-Adressen und das Datenbank-Register.
export const PACKAGES = [
  { key: "education", suite: "education", name: "haviko. Education", host: "education.haviko.de", icon: "education",
    tagline: "Lernen, lehren und organisieren.",
    text: "Für Schülerinnen und Schüler, Studierende und Lehrkräfte: Dokumente, Präsentationen, Tabellen, Notizen, Karteikarten, Quiz und Aufgaben mit einer haviko. ID.",
    audience: ["Schülerinnen und Schüler", "Studierende", "Lehrkräfte"],
    apps: ["docs", "slides", "sheets", "notes", "learn", "quiz", "tasks", "drive", "rewards", "classroom", "forms", "ai"] },
  { key: "office", suite: "workspace", name: "haviko. Office", host: "office.haviko.de", icon: "office",
    tagline: "Alles fürs Büro, in einem Konto.",
    text: "Dokumente, Tabellen, Präsentationen, E-Mail, Aufgaben und Unterschriften für Selbstständige, Vereine und kleine Firmen.",
    audience: ["Selbstständige", "Vereine", "Kleine Firmen"],
    apps: ["docs", "sheets", "slides", "drive", "mail", "tasks", "sign", "ai"] },
  { key: "creative", suite: "studio", name: "haviko. Creative", host: "creative.haviko.de", icon: "creative",
    tagline: "Gestalten ohne Designprogramm.",
    text: "Grafiken, Bilder, Farben, Karten und ein Portfolio für alle, die zeigen wollen, was sie machen.",
    audience: ["Kreative", "Social Media", "Vereine und Läden"],
    apps: ["design", "images", "colors", "portfolio", "cards", "ai"] },
  { key: "web", suite: "studio", name: "haviko. Web", host: "web.haviko.de", icon: "web",
    tagline: "Dein Auftritt im Netz.",
    text: "Website, eigene Domain, Linkseite, Shop, Formulare und Statistiken, alles aufeinander abgestimmt.",
    audience: ["Selbstständige", "Läden und Restaurants", "Vereine"],
    apps: ["websites", "domains", "links", "shop", "analytics", "forms"] },
  { key: "essentials", suite: "studio", name: "haviko. Essentials", host: "essentials.haviko.de", icon: "essentials",
    tagline: "Kleine Werkzeuge für jeden Tag.",
    text: "QR-Codes, PDF-Werkzeuge, Umwandler, Kurzlinks, Rechner, Timer und mehr, schnell und ohne Umwege.",
    audience: ["Alle"],
    apps: ["qr", "pdf", "convert", "short", "calc", "timer", "wheel", "text", "password", "code"] }
];

// Gastronomie: eigenständige Plattform, nicht Teil der Suiten (Allen, 08.12.2026):
// Kiosk ist die Geräte-App für alle Geräte im Restaurant. Direkt ist kein eigenes Produkt mehr, sondern die
// Direktbestellung in haviko. Business (die Adresse direkt.haviko.de bleibt technisch bestehen).
export const GASTRO = [
  { key: "business", name: "haviko. Business", icon: "fork", url: "https://login.haviko.de/", text: "Restaurant, Kasse, Bestellungen mit Direktbestellung, Team und Statistiken" },
  { key: "gastportal", name: "haviko. Gastportal", icon: "bag", url: "https://gastportal.haviko.de/", text: "Bestellen, reservieren, Punkte sammeln" },
  { key: "team", name: "haviko. Team", icon: "team", url: "https://team.haviko.de/", text: "Dienstplan, Zeiten und Aufgaben" },
  { key: "kurier", name: "haviko. Kurier", icon: "bike", url: "https://kurier.haviko.de/", text: "Lieferungen und Touren" },
  { key: "kiosk", name: "haviko. Kiosk", icon: "tablet", url: null, text: "Die Geräte-App für Kasse, Theke, Küche, Bonier-Tablet und Selbstbedienung" }
];
// Apps aus PRODUCTS, die Business-Nutzer zusätzlich in ihrer Navigation sehen (z. B. Mail für die Kontaktadresse
// des Restaurants). Keine Gastro-Plattform, daher nicht in GASTRO.
export const BUSINESS_APPS = ["mail"];

// "beta" zeigt kein eigenes Kennzeichen mehr (Allen, 08.12.2026), "soon" wird nicht angezeigt.
export const STATUS_TEXT = { live: "Verfügbar", beta: "Verfügbar", soon: "Demnächst" };
export const VISIBLE_STATUS = ["live", "beta"];
export const isVisible = (p) => !!p && VISIBLE_STATUS.includes(p.status);
export const productByKey = (key) => PRODUCTS.find((p) => p.key === key);
export const packagesFor = (key) => PACKAGES.filter((pk) => pk.apps.includes(key));

// Eigene Farbe je App (Verlauf hell -> dunkel), damit sich die App-Zeichen klar unterscheiden (Allen, 07.12.).
// Daraus erzeugt gen-app-colors.mjs die Datei app-colors.css (Klassen pi-<key>) für Studio und Apps.
export const APP_COLORS = {
  docs: ["#3f7be6", "#1e4fae"], sheets: ["#1f9d63", "#0f6640"], slides: ["#e2683c", "#a63c16"], notes: ["#e3a21a", "#a86d05"],
  tasks: ["#7a62e0", "#4a35a8"], mail: ["#2f9be8", "#145fa3"], drive: ["#3bb0a0", "#167567"], forms: ["#9b55d6", "#5f2aa0"],
  polls: ["#d64fa0", "#962066"], transfer: ["#26b3d1", "#0f6f88"], sign: ["#2d8bb0", "#135572"], resume: ["#5b77a8", "#2f4570"],
  signature: ["#5263d6", "#2b3796"], websites: ["#12a37f", "#07614b"], domains: ["#3a86c8", "#1b4f82"], shop: ["#ee7a3a", "#b0471a"],
  booking: ["#3f9f8f", "#17655a"], links: ["#1aa6c2", "#0c6276"], events: ["#e2577a", "#a12749"], analytics: ["#4e6fd8", "#26408f"],
  design: ["#e04b86", "#9c1f52"], images: ["#9e68e6", "#5f33a8"], colors: ["#f0b429", "#b37a06"], cards: ["#d0607a", "#8d2f45"],
  portfolio: ["#b06cd6", "#6e3596"], qr: ["#4a4f57", "#16191d"], short: ["#22b89f", "#0b7461"], pdf: ["#e5534b", "#a3221c"],
  convert: ["#3fa3cf", "#1d6285"], calc: ["#6f8191", "#3a4753"], timer: ["#f39a2e", "#b0600a"], wheel: ["#8bbf3f", "#4f7d16"],
  text: ["#a47a5b", "#664530"], password: ["#6a5acd", "#3a2c8c"], code: ["#34516e", "#132436"], learn: ["#14a8a0", "#0b6a66"],
  ai: ["#7c5ce6", "#3d2a9e"], quiz: ["#f07f2a", "#b14a08"], classroom: ["#3fa66b", "#1c6a40"], rewards: ["#e8b33a", "#a87708"],
  products: ["#e0904a", "#a1561c"], orders: ["#c96a4a", "#8a3a22"], inventory: ["#8a7a5c", "#544833"]
};
// Vorschaubilder für die Studio-Startseite (Karussell und "Entdecke etwas Neues").
// Datei: HavikoAccount/public/img/thumbs/<key>.webp (16:9, mind. 1600 x 900, ohne Text im Bild). Standardbilder erzeugt
// `node HavikoApps/gen-thumbs.mjs`; eigene Bilder ersetzen die Datei. Key hier eintragen, dann sync-products.sh.
export const THUMBS = [
  "websites", "domains", "shop", "booking", "mail", "links", "design", "images", "colors", "cards", "resume", "signature", "qr", "short", "pdf",
  "convert", "calc", "timer", "wheel", "text", "password", "code", "notes", "tasks", "drive", "transfer", "forms", "polls", "learn", "events",
  "sign", "ai", "docs", "slides", "sheets", "quiz", "classroom", "rewards", "portfolio", "analytics", "products", "orders", "inventory"
];
