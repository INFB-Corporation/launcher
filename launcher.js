"use strict";
(() => {
  const E = window.EINSTELLUNGEN;
  const SPIELE = window.SPIELE;
  const inhalt = document.getElementById("inhalt");
  const verbunden = Boolean(E.supabaseAdresse && E.supabaseSchluessel);

  // ---- Gemerkte Anmeldung ----
  const SPEICHER = "infb-anmeldung";
  const merken = (wert) => {
    try { wert ? localStorage.setItem(SPEICHER, wert) : localStorage.removeItem(SPEICHER); } catch { /* geht auch ohne */ }
  };
  let marke = "";
  try { marke = localStorage.getItem(SPEICHER) || ""; } catch { /* geht auch ohne */ }
  let spieler = "";
  let besitz = [];
  let danach = ""; // Spiel, das nach dem Anmelden geholt werden soll
  let neuesKonto = true;

  // ---- Bausteine: Text wird immer als Text eingesetzt, nie als HTML ----
  function el(art, eigenschaften = {}, ...kinder) {
    const e = document.createElement(art);
    for (const [k, w] of Object.entries(eigenschaften)) {
      if (k === "klick") e.addEventListener("click", w);
      else if (k === "klasse") e.className = w;
      else e.setAttribute(k, w);
    }
    e.append(...kinder);
    return e;
  }
  const bild = (s, klasse = "") => el("img", { src: s.bild, alt: s.bildText, klasse });

  // ---- Server ----
  async function server(name, daten) {
    if (!verbunden) return { ok: false, fehler: "Der Launcher ist noch nicht mit dem Server verbunden." };
    try {
      const a = await fetch(`${E.supabaseAdresse.replace(/\/+$/, "")}/rest/v1/rpc/${name}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: E.supabaseSchluessel },
        body: JSON.stringify(daten)
      });
      if (!a.ok) throw new Error(String(a.status));
      return await a.json();
    } catch {
      return { ok: false, netz: true, fehler: "Der Server antwortet gerade nicht. Versuch es gleich noch mal." };
    }
  }
  function abgemeldet() {
    marke = ""; spieler = ""; besitz = [];
    merken("");
  }

  // ---- Spiel holen und herunterladen ----
  async function holen(id, knopf, meldung) {
    if (!spieler) { danach = id; neuesKonto = true; location.hash = "#account"; return; }
    knopf.disabled = true;
    const a = await server("infb_holen", { p_marke: marke, p_spiel: id });
    if (a.ok) { besitz = a.spiele; location.hash = "#bibliothek"; return; }
    knopf.disabled = false;
    if (a.abgelaufen) { abgemeldet(); danach = id; neuesKonto = false; location.hash = "#account"; return; }
    meldung.textContent = a.fehler;
  }
  function holKnopf(s, gross) {
    const groesse = gross ? " gross" : "";
    if (besitz.includes(s.id)) return [el("a", { href: "#bibliothek", klasse: "knopf voll" + groesse }, "In deiner Bibliothek")];
    const meldung = el("p", { klasse: "fehler", role: "status" });
    const knopf = el("button", { type: "button", klasse: "voll" + groesse, klick: () => holen(s.id, knopf, meldung) }, "Kostenlos holen");
    return [knopf, meldung];
  }

  // ---- Seiten ----
  function shop() {
    const [erstes, ...rest] = SPIELE;
    const [knopf, meldung = ""] = holKnopf(erstes, true);
    const karten = rest.map((s) => {
      const [k, m = ""] = holKnopf(s);
      return el("article", { klasse: "karte" }, bild(s),
        el("div", {}, el("h3", {}, s.name), el("p", {}, s.kurz),
          el("div", { klasse: "reihe" }, k, el("a", { klasse: "knopf", href: "#spiel/" + s.id, "aria-label": s.name + " ansehen" }, "Ansehen")), m));
    });
    return ["Shop",
      el("section", { klasse: "oben" },
        el("a", { href: "#spiel/" + erstes.id, "aria-label": erstes.name + " ansehen" }, bild(erstes)),
        el("div", {}, el("h1", {}, erstes.name), el("p", {}, erstes.kurz),
          el("p", { klasse: "leise" }, `${erstes.art}, Version ${erstes.version}`),
          el("div", { klasse: "reihe" }, knopf, el("a", { klasse: "knopf gross", href: "#spiel/" + erstes.id }, "Mehr ansehen")), meldung)),
      el("section", {}, el("h2", {}, "Weitere Spiele"), el("div", { klasse: "karten" }, ...karten))];
  }

  function spielSeite(s) {
    const zeile = (a, b) => [el("dt", {}, a), el("dd", {}, b)];
    return [s.name, el("div", { klasse: "stapel" },
      el("a", { href: "#shop" }, "Zurück zum Shop"),
      el("h1", {}, s.name),
      el("div", { klasse: "detail" }, bild(s, "bild"),
        el("div", { klasse: "kasten" }, el("p", {}, s.lang),
          el("dl", {}, ...zeile("Art", s.art), ...zeile("Version", s.version), ...zeile("Läuft auf", "Windows"), ...zeile("Preis", "0,00 €")),
          ...holKnopf(s, true))))];
  }

  function bibliothek() {
    if (!spieler) return account("Melde dich an, um deine Spiele zu sehen.");
    const meine = SPIELE.filter((s) => besitz.includes(s.id));
    const teile = meine.map((s) => el("article", { klasse: "eintrag" }, bild(s),
      el("div", {}, el("h2", {}, s.name), el("p", { klasse: "leise" }, `Version ${s.version}`)),
      el("a", { klasse: "knopf", href: "#launcher", "aria-label": s.name + " im Launcher spielen" }, "Im Launcher spielen")));
    if (!meine.length) {
      teile.push(el("div", { klasse: "kasten" }, el("p", {}, "Hier ist noch nichts. Hol dir im Shop dein erstes Spiel."),
        el("div", {}, el("a", { klasse: "knopf voll", href: "#shop" }, "Zum Shop"))));
    }
    return ["Bibliothek", el("div", { klasse: "stapel" }, el("h1", {}, "Bibliothek"), ...teile)];
  }

  function launcher() {
    return ["Launcher", el("div", { klasse: "stapel" }, el("h1", {}, "INFB Launcher"),
      el("div", { klasse: "kasten" }, el("p", {}, "Alle Spiele an einem Ort: installieren, spielen, aktualisieren. Deine Spielzeit siehst du auch."),
        el("div", {}, el("a", { klasse: "knopf voll gross", href: "programm/INFB-Launcher-Setup.exe", download: "" }, "Für Windows herunterladen")),
        el("p", { klasse: "leise" }, "Version 1.0.0, 97 MB. Du brauchst ein Konto mit Einladungscode."),
        el("p", { klasse: "leise" }, "Windows zeigt beim ersten Start vielleicht eine Warnung, weil der Launcher keine gekaufte Signatur hat. Hast du ihn von dieser Seite, klick auf „Weitere Informationen“ und dann auf „Trotzdem ausführen“.")))];
  }

  function account(hinweis) {
    if (spieler) {
      return ["Account", el("div", { klasse: "kasten formular" }, el("h1", {}, spieler),
        el("p", {}, besitz.length === 1 ? "1 Spiel in deiner Bibliothek" : `${besitz.length} Spiele in deiner Bibliothek`),
        el("a", { klasse: "knopf voll", href: "#bibliothek" }, "Zur Bibliothek"))];
    }
    const feld = (id, text, mehr, hilfe) => el("div", { klasse: "feld" }, el("label", { for: id }, text),
      el("input", { id, name: id, required: "", ...(hilfe ? { "aria-describedby": id + "-hilfe" } : {}), ...mehr }),
      ...(hilfe ? [el("span", { id: id + "-hilfe", klasse: "leise" }, hilfe)] : []));
    const fehler = el("p", { klasse: "fehler", role: "alert" });
    const senden = el("button", { type: "submit", klasse: "voll gross" }, neuesKonto ? "Konto erstellen" : "Anmelden");
    const form = el("form", { klasse: "kasten formular", novalidate: "" },
      el("h1", {}, "Dein INFB-Konto"),
      el("p", {}, hinweis || (danach ? "Melde dich an, dann kommt das Spiel in deine Bibliothek." : "Ein Konto für alle Spiele.")),
      feld("name", "Spielername", { autocomplete: "username", maxlength: "20", autocapitalize: "none", spellcheck: "false" }),
      feld("passwort", "Passwort", { type: "password", maxlength: "72", autocomplete: neuesKonto ? "new-password" : "current-password" },
        neuesKonto ? "Mindestens 8 Zeichen. Nimm keins, das du woanders benutzt." : ""),
      ...(neuesKonto ? [feld("code", "Einladungscode", { autocomplete: "off", maxlength: "40", autocapitalize: "characters", spellcheck: "false" }, "Den Code bekommst du von Lukas.")] : []),
      fehler, senden,
      el("button", { type: "button", klick: () => { neuesKonto = !neuesKonto; zeigen(); } }, neuesKonto ? "Ich habe schon ein Konto" : "Neues Konto erstellen"));
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const w = (n) => form.elements[n].value;
      const name = w("name").trim();
      const passwort = w("passwort");
      const falsch = (text, n) => { fehler.textContent = text; form.elements[n].focus(); };
      if (!/^[A-Za-zÄÖÜäöüß0-9_-]{3,20}$/.test(name)) return falsch("Der Spielername braucht 3 bis 20 Buchstaben oder Zahlen, ohne Leerzeichen.", "name");
      if (neuesKonto && passwort.length < 8) return falsch("Das Passwort braucht mindestens 8 Zeichen.", "passwort");
      if (!passwort) return falsch("Gib dein Passwort ein.", "passwort");
      if (neuesKonto && !w("code").trim()) return falsch("Gib deinen Einladungscode ein.", "code");
      fehler.textContent = "";
      senden.disabled = true;
      const a = neuesKonto
        ? await server("infb_registrieren", { p_name: name, p_passwort: passwort, p_code: w("code").trim() })
        : await server("infb_anmelden", { p_name: name, p_passwort: passwort });
      senden.disabled = false;
      if (!a.ok) { fehler.textContent = a.fehler; return; }
      marke = a.marke; spieler = a.name; besitz = a.spiele;
      merken(marke);
      let ziel = "#shop";
      if (danach) {
        const h = await server("infb_holen", { p_marke: marke, p_spiel: danach });
        if (h.ok) { besitz = h.spiele; ziel = "#bibliothek"; } else ziel = "#spiel/" + danach;
        danach = "";
      } else if (location.hash === "#bibliothek") ziel = "#bibliothek";
      if (location.hash === ziel) zeigen(); else location.hash = ziel;
    });
    return ["Account", form];
  }

  // ---- Anzeigen ----
  function kopf(seite) {
    for (const [id, an] of [["nav-shop", seite === "shop" || seite === "spiel"], ["nav-bibliothek", seite === "bibliothek"], ["nav-launcher", seite === "launcher"]]) {
      const e = document.getElementById(id);
      an ? e.setAttribute("aria-current", "page") : e.removeAttribute("aria-current");
    }
    const konto = document.getElementById("konto");
    const link = el("a", { href: "#account", ...(seite === "account" ? { "aria-current": "page" } : {}) }, spieler || "Account");
    konto.replaceChildren(link);
    if (spieler) konto.append(el("button", { type: "button", klasse: "nackt", klick: () => {
      server("infb_abmelden", { p_marke: marke });
      abgemeldet();
      if (location.hash === "#shop") zeigen(); else location.hash = "#shop";
    } }, "Abmelden"));
  }
  function zeigen() {
    const [seite, id] = location.hash.slice(1).split("/");
    const s = SPIELE.find((x) => x.id === id);
    const wo = seite === "spiel" && s ? "spiel" : ["bibliothek", "account", "launcher"].includes(seite) ? seite : "shop";
    if (wo === "shop" || wo === "spiel") danach = "";
    const [titel, ...teile] = wo === "spiel" ? spielSeite(s) : wo === "bibliothek" ? bibliothek() : wo === "account" ? account() : wo === "launcher" ? launcher() : shop();
    kopf(wo);
    inhalt.replaceChildren(...teile);
    document.title = titel + " – INFB Launcher";
  }
  window.addEventListener("hashchange", () => { zeigen(); window.scrollTo(0, 0); inhalt.focus({ preventScroll: true }); });

  (async () => {
    if (marke) {
      const a = await server("infb_bibliothek", { p_marke: marke });
      if (a.ok) { spieler = a.name; besitz = a.spiele; }
      else if (a.abgelaufen) abgemeldet();
    }
    zeigen();
  })();
})();
