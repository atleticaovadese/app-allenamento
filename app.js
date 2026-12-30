// Avvio, accesso, menù laterale e disegno delle schermate.
const S = { utente: null, vista: "oggi", seduta: null, menu: false, gruppi: {}, atletaSel: null, calModo: "mesociclo", libCat: null, routineEdit: null, esercizioEdit: null, mostraScheda: false, nuovoAtleta: null, infortunio: null, risultatoGara: null, modificaDati: null, nuovoTest: false, gruppo: "vel", progGruppo: "vel", progAtleta: null, mostraRegistra: false, onboarding: null, tourStep: 0, calOff: 0, pianoGrafici: false, pistaMeso: 0, pistaGiorno: 0, palMeso: 0, palGiorno: 0 };
function setProgGruppo(g) { S.progGruppo = g; S.pistaMeso = 0; S.pistaGiorno = 0; S.palMeso = 0; S.palGiorno = 0; disegna(); window.scrollTo(0, 0); }
const GRUPPI_PROG = [["vel", "Velocisti / Saltatori"], ["lanci", "Lanciatori"], ["mezzo", "Mezzofondo / Fondo"]];
// target dell'editor: MADRE del gruppo (default) oppure un singolo atleta (programma personale, isolato)
function setProgAtleta(v) {
  if (!v) { S.progAtleta = null; disegna(); window.scrollTo(0, 0); return; }
  const a = DEMO.atleti.find(x => x.id === v); if (!a) return;
  if (typeof atletaBloccato === "function" && atletaBloccato(v)) { alert("🔒 Scheda bloccata (esempio dimostrativo): non modificabile."); return; }
  S.progAtleta = v;
  if (typeof gruppoDi === "function") S.progGruppo = gruppoDi(a);   // editor giusto (vel/mezzo/lanci)
  S.pistaMeso = 0; S.pistaGiorno = 0; S.palMeso = 0; S.palGiorno = 0;
  disegna(); window.scrollTo(0, 0);
}
// crea il programma personale (copia dell'attuale madre) per l'atleta puntato — solo per il tipo indicato
function creaProgAtletaTipo(tipo) {
  const id = S.progAtleta, a = DEMO.atleti.find(x => x.id === id); if (!a) return;
  const g = (typeof gruppoDi === "function") ? gruppoDi(a) : "vel";
  const clone = x => JSON.parse(JSON.stringify(x || {}));
  if (tipo === "palestra") { DEMO.palAtleta = DEMO.palAtleta || {}; if (!DEMO.palAtleta[id] && typeof palDi === "function") { DEMO.palAtleta[id] = clone(palDi(g)); DEMO.palAtleta[id].atletaRif = id; } if (DEMO.draftPalAtleta) delete DEMO.draftPalAtleta[id]; }
  else { DEMO.pistaAtleta = DEMO.pistaAtleta || {}; if (!DEMO.pistaAtleta[id] && typeof pistaDi === "function") { DEMO.pistaAtleta[id] = clone(pistaDi(g)); DEMO.pistaAtleta[id].atletaRif = id; } if (DEMO.draftPistaAtleta) delete DEMO.draftPistaAtleta[id]; }
  if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen();
  if (typeof salvaCustom === "function") salvaCustom();
  disegna(); window.scrollTo(0, 0);
}
// rimuove il programma personale → l'atleta torna a seguire il madre del gruppo
function rimuoviProgAtletaTipo(tipo) {
  const id = S.progAtleta, a = DEMO.atleti.find(x => x.id === id); if (!a) return;
  if (typeof confirm === "function" && !confirm(`Rimuovere il programma personale di ${a.nome} (${tipo === "palestra" ? "palestra" : "pista"}) e tornare al programma madre del gruppo?\nLe modifiche personali andranno perse.`)) return;
  if (tipo === "palestra") { if (DEMO.palAtleta) delete DEMO.palAtleta[id]; if (DEMO.draftPalAtleta) delete DEMO.draftPalAtleta[id]; }
  else { if (DEMO.pistaAtleta) delete DEMO.pistaAtleta[id]; if (DEMO.draftPistaAtleta) delete DEMO.draftPistaAtleta[id]; }
  if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen();
  if (typeof salvaCustom === "function") salvaCustom();
  disegna(); window.scrollTo(0, 0);
}
// prompt di creazione mostrato al posto dell'editor quando l'atleta puntato non ha ancora un programma personale
function _gateProgAtleta(tipo) {
  const id = S.progAtleta, a = DEMO.atleti.find(x => x.id === id);
  if (!a) { S.progAtleta = null; return null; }
  const has = tipo === "palestra" ? (DEMO.palAtleta && DEMO.palAtleta[id]) : (DEMO.pistaAtleta && DEMO.pistaAtleta[id]);
  if (has) return null;   // esiste già → l'editor procede sul personale
  const lab = tipo === "palestra" ? "palestra" : "pista";
  return (typeof selettoreProgGruppo === "function" ? selettoreProgGruppo() : "") + `<div class="card" style="border-color:var(--blu)">
    <p class="et" style="margin:0"><b>👤 ${a.nome}</b> segue il <b>programma MADRE</b> del gruppo per la ${lab}.</p>
    <p class="et" style="margin:8px 0 0">Per cambiarlo <b>solo per ${a.nome}</b> (aggiungere giorni, scegliere esercizi, ecc.) crea un <b>programma personale</b>: parte da una copia dell'attuale madre e le modifiche <b>non toccano gli altri</b>. Una volta dentro, puoi anche <b>copiare un mesociclo da un altro atleta</b> (scegli atleta e mesociclo).</p>
    <button class="btn" style="margin-top:10px" onclick="creaProgAtletaTipo('${tipo}')">✎ Crea programma personale per ${a.nome}</button></div>`;
}
// in cima a ogni editor di programma: 1) madre o singolo atleta  2) gruppo  3) chi lo segue (finestra coi nomi)
function selettoreProgGruppo() {
  const atl = S.progAtleta ? DEMO.atleti.find(x => x.id === S.progAtleta) : null;
  const gk = S.progGruppo || "vel";
  const grpNome = (GRUPPI_PROG.find(x => x[0] === gk) || [])[1] || "";
  const seg = `<div class="segm" style="margin-top:6px">
      <button class="${atl ? "" : "on"}" onclick="setProgAtleta('')">🎯 Programma madre</button>
      <button class="${atl ? "on" : ""}" onclick="apriSceltaAtletaProg()">👤 Singolo atleta</button></div>`;
  if (atl) {
    const tipo = S.vista === "palestra" ? "palestra" : "pista";
    const ha = tipo === "palestra" ? (DEMO.palAtleta && DEMO.palAtleta[atl.id]) : (DEMO.pistaAtleta && DEMO.pistaAtleta[atl.id]);
    return `<div class="card" style="border-color:var(--blu)">
      <label class="lab">Programma per</label>${seg}
      <div style="display:flex;align-items:center;gap:10px;margin-top:12px;padding:10px 12px;border:1px solid var(--line2);border-radius:12px;background:var(--card2)">
        <div style="flex:1;min-width:0"><b style="font-size:15px">👤 ${escH(atl.nome)}</b><p class="et" style="margin:2px 0 0">${grpNome} · ${tipo} · ${ha ? "programma personale" : "segue il madre"}</p></div>
        <button class="btn btn-2" style="width:auto;padding:7px 12px;font-size:13px;flex:none" onclick="apriSceltaAtletaProg()">Cambia ›</button></div>
      <p class="et" style="margin-top:8px;color:var(--blu)"><b>Stai programmando SOLO per ${escH(atl.nome)}</b>. Gli altri NON cambiano.</p>
      ${ha ? `<button class="btn btn-2" style="width:auto;padding:7px 12px;margin-top:6px" onclick="rimuoviProgAtletaTipo('${tipo}')">↺ Torna a far seguire il madre</button>` : ""}</div>`;
  }
  const grpBtn = GRUPPI_PROG.map(([k, l]) => `<button class="${gk === k ? "on" : ""}" onclick="setProgGruppo('${k}')">${l}</button>`).join("");
  return `<div class="card" style="border-color:var(--blu)">
    <label class="lab">Programma per</label>${seg}
    <label class="lab" style="display:block;margin-top:12px">Gruppo</label>
    <div class="segm segm-wrap" style="margin-top:6px">${grpBtn}</div>
    ${typeof _barraProgrammaMadre === "function" ? _barraProgrammaMadre(gk) : ""}
  </div>`;
}
// finestra per scegliere il singolo atleta (cerca per nome, divisi per gruppo): niente elenco lunghissimo in pagina
function apriSceltaAtletaProg() {
  const tipo = S.vista === "palestra" ? "palestra" : "pista";
  const haPers = id => tipo === "palestra" ? !!(DEMO.palAtleta && DEMO.palAtleta[id]) : !!(DEMO.pistaAtleta && DEMO.pistaAtleta[id]);
  const gruppi = GRUPPI_PROG.map(([k, l]) => [k, l, DEMO.atleti.filter(a => (typeof gruppoDi === "function" ? gruppoDi(a) : "vel") === k).sort((x, y) => String(x.nome).localeCompare(String(y.nome)))]).filter(x => x[2].length);
  const righe = gruppi.map(([k, l, arr]) => `<p class="et fh" data-h="${k}" style="margin:12px 0 4px;color:var(--txt3);font-weight:600">${l} (${arr.length})</p>` + arr.map(a => `
      <div class="riga tocca fr" data-g="${k}" data-n="${escH(String(a.nome).toLowerCase())}" onclick="chiudiScheda();setProgAtleta('${a.id}')" style="${S.progAtleta === a.id ? "background:var(--blu-bg)" : ""}">
        <span>${escH(a.nome)}${haPers(a.id) ? ' <span class="pill p-blu" style="font-size:10.5px;padding:1px 6px">personale</span>' : ""}${(typeof atletaEOnline === "function" && atletaEOnline(a)) ? ' <span class="et" style="margin:0">💻</span>' : ""}</span><span class="freccia">›</span></div>`).join("")).join("");
  mostraFoglio(`
    <div class="foglio-top"><h3>Programma per un atleta</h3>
      <button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
    <p class="et" style="margin-bottom:8px">Scegli l'atleta: le modifiche valgono <b>solo per lui/lei</b> (programma personale ${tipo}), gli altri continuano col madre.</p>
    <input id="saCerca" placeholder="🔍 Cerca un nome" oninput="_filtraNomi('saLista',this.value)" style="margin-bottom:4px">
    <div id="saLista">${righe || '<p class="et">Nessun atleta.</p>'}</div>`);
  setTimeout(() => { const i = document.getElementById("saCerca"); if (i && window.innerWidth > 700) i.focus(); }, 50);
}
// filtro per nome dentro una finestra (righe .fr con data-n; titoli di gruppo .fh nascosti se il gruppo è vuoto)
function _filtraNomi(contId, q) {
  q = String(q || "").trim().toLowerCase();
  const box = document.getElementById(contId); if (!box) return;
  const vis = {};
  box.querySelectorAll(".fr").forEach(r => { const ok = !q || r.dataset.n.indexOf(q) >= 0; r.style.display = ok ? "" : "none"; if (ok) vis[r.dataset.g] = 1; });
  box.querySelectorAll(".fh").forEach(h => { h.style.display = vis[h.dataset.h] ? "" : "none"; });
}
const $ = (id) => document.getElementById(id);
// ESCAPE HTML per QUALSIASI testo scritto da utenti (note, nomi, esercizi…) prima di metterlo in innerHTML:
// senza, un atleta potrebbe inserire codice che gira nel browser del coach (XSS).
function escH(v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
// per i parametri stringa dentro onclick="f('...')": niente apici/virgolette che rompono l'attributo
// link esterno (video ecc.) sicuro da mettere in href: solo http(s), altrimenti "#" (blocca "javascript:...")
function urlSicuro(u) { const s = String(u == null ? "" : u).trim(); return /^https?:\/\//i.test(s) ? escH(s) : "#"; }
function escJ(v) { return String(v == null ? "" : v).replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, "&quot;").replace(/</g, "\\x3c").replace(/\n/g, " "); }

// ---------- menù: tutti i fogli, raggruppati ----------
const MENU_ATLETA = [
  { k: "oggi", ic: "◧", l: "Oggi" },
  { k: "calendario", ic: "▦", l: "Calendario" },
  { k: "svolti", ic: "✓", l: "Allenamenti svolti" },
  { k: "andamento", ic: "📈", l: "Il mio andamento" },
  { k: "diario", ic: "✎", l: "Diario" },
  { k: "gare", ic: "★", l: "Gare" },
  { g: "Librerie", ic: "▤", subs: [["lib-sala", "Sala"], ["lib-mobilita", "Mobilità"], ["lib-video", "Video"], ["lib-plio", "Pliometria"]] },
  { k: "io", ic: "◉", l: "I miei dati" },
  { k: "presenze", ic: "◍", l: "Presenze" },
  { k: "impostazioni", ic: "⚙", l: "Impostazioni" },
  { k: "aiuto", ic: "?", l: "Guida e glossario" }
];

const MENU_COACH = [
  { k: "oggi", ic: "📅", l: "Oggi" },
  { k: "squadra", ic: "◧", l: "Squadra" },
  { k: "atleti", ic: "◉", l: "Atleti" },
  { k: "allenatori", ic: "🧑‍🏫", l: "Allenatori" },
  { k: "cal-squadra", ic: "▦", l: "Calendario squadra" },
  { k: "notifiche", ic: "🔔", l: "Notifiche" },
  { g: "Programma", ic: "▦", subs: [
    ["pista", "Pista"], ["palestra", "Palestra"], ["adatta", "Adatta contenuto (per atleta)"], ["adatta-gruppo", "Adatta di gruppo"], ["riscaldamento", "Riscaldamento"],
    ["template", "Template microcicli"], ["piano", "Piano e picco"], ["per-disciplina", "Per disciplina"], ["guida-mezzi", "Guida mezzi (mezzo)"], ["guida-mezzi-lanci", "Guida mezzi (lanci)"]] },
  { g: "Analisi", ic: "◭", subs: [
    ["test", "Test"], ["fv", "Profilo F-V"], ["fv-sprint", "Profilo F-V sprint"], ["test-lanciato", "Test del lanciato (vel. max)"], ["dropjump", "Drop Jump & RSI"],
    ["stima1rm", "Stima 1RM"], ["vel-target", "Velocità target"], ["ritmi-mezzo", "Ritmi mezzofondo"], ["test-lattato", "Test lattato"], ["critical-speed", "Velocità critica"], ["riepilogo-test", "Riepilogo test"], ["profilo-attrezzo", "Profilo attrezzo (lanci)"], ["traino", "Traino"],
    ["vbt", "Monitoraggio VBT"], ["guida-test", "Guida test mezzofondo"]] },
  { g: "Monitoraggio", ic: "◍", subs: [
    ["screening", "Screening"], ["andamento-pista", "Andamento pista"], ["andamento-palestra", "Andamento palestra"], ["carico", "Carico e forma"], ["infortuni", "Infortuni"], ["prevenzione", "Prevenzione"], ["presenze", "Presenze"], ["diario-c", "Diario"], ["extra-c", "Allenamenti in più"]] },
  { g: "Librerie", ic: "▤", subs: [["lib-sala", "Sala"], ["lib-mobilita", "Mobilità"], ["lib-video", "Video"], ["lib-plio", "Pliometria"], ["esercizi-speciali", "Esercizi speciali"]] },
  { k: "gare", ic: "★", l: "Gare" },
  { k: "report", ic: "✉", l: "Report settimanale" },
  { k: "dati", ic: "⇅", l: "Import / Export" },
  { k: "aiuto", ic: "?", l: "Guida e glossario" }
];

// Da quale foglio dell'Excel arriva ogni voce (serve a non perdere niente)
const DA_EXCEL = {
  squadra: "Cruscotto", atleti: "Atleta", io: "Atleta",
  pista: "Pista", palestra: "Palestra", riscaldamento: "Riscaldamento",
  template: "Template microcicli", piano: "Piano & Picco", "per-disciplina": "Per distanza + Periodizzazione & Volumi", "guida-mezzi": "Guida mezzi", "guida-test": "Guida test", "guida-mezzi-lanci": "Guida mezzi (lanci)", "esercizi-speciali": "Esercizi speciali",
  test: "Test", "test-lanciato": "(nuovo: velocità massima dal lanciato)", fv: "Profilo F-V", "fv-sprint": "Profilo F-V Sprint", dropjump: "Drop Jump & RSI", cmj: "Test (CMJ/SJ)", "sprint-test": "Test (sprint)", stima1rm: "Stima 1RM",
  "vel-target": "Velocita target", "ritmi-mezzo": "Ritmi target (mezzofondo)", "test-lattato": "Test lattato", "critical-speed": "Critical Speed", "riepilogo-test": "Riepilogo test (mezzofondo)", "profilo-attrezzo": "Profilo attrezzo", traino: "Traino (Sled)", vbt: "Monitoraggio VBT",
  "andamento-pista": "Andamento Pista", "andamento-palestra": "Andamento Palestra", screening: "(nuovo: settimana/mesociclo)", carico: "Carico & Forma",
  infortuni: "Infortuni & Prevenzione", prevenzione: "Infortuni & Prevenzione (asimmetrie)", presenze: "Presenze", "diario-c": "Diario",
  "lib-sala": "Libreria Sala", "lib-mobilita": "Libreria Mobilita", "lib-video": "Libreria Video",
  "lib-plio": "Pliometria", gare: "Calendario gare", calendario: "Pista (mesocicli)", diario: "Diario",
  aiuto: "Legenda + Start", report: "(nuovo: non c'è in Excel)"
};

// Librerie condivise (atleta e allenatore): voce del menù -> [tipo dati, titolo]
const LIB = {
  "lib-sala": ["sala", "Libreria Sala"],
  "lib-mobilita": ["mobilita", "Libreria Mobilità"],
  "lib-plio": ["pliometria", "Pliometria"]
};

const TITOLI_EXTRA = { cmj: "CMJ e SJ", "sprint-test": "Sprint — tempi", "test-lanciato": "Test del lanciato" };
function titoloVista(v, menu) {
  for (const m of menu) {
    if (m.k === v) return m.l;
    if (m.subs) { const s = m.subs.find(x => x[0] === v); if (s) return s[1]; }
  }
  return TITOLI_EXTRA[v] || "In arrivo";
}

// ---------- accesso ----------
function entra(ruolo) {
  S.utente = DEMO.utenti.find(u => u.ruolo === ruolo);
  S.vista = ruolo === "coach" ? "squadra" : "oggi";
  localStorage.setItem("utente", S.utente.id);
  // programma demo pulito SOLO al primo login della sessione (poi conserva le modifiche fatte in demo)
  if (!window._demoProgFatto && typeof _installaProgrammaDemo === "function") { _installaProgrammaDemo(); window._demoProgFatto = true; }
  if (typeof allineaDemoProgramma === "function") allineaDemoProgramma();
  disegna();
}
// 🔄 Aggiorna: ricarica i dati dal server (modifiche mie/di altri coach, tempi messi dagli atleti…) senza chiudere l'app
async function aggiornaDati() {
  if (S._aggiornando) return;
  S._aggiornando = true; disegna();
  try {
    if (S.curiosando && typeof sb !== "undefined" && sb && typeof _popolaSnapshot === "function") {
      const r = await sb.rpc("admin_snapshot", { target: S.curiosando.id });   // super-admin: rinfresca la società curiosata
      if (r && r.data) _popolaSnapshot(r.data);
    } else if (typeof caricaDati === "function") {
      await caricaDati();
    }
  } catch (e) { /* offline o errore: si resta com'era */ }
  S._aggiornando = false; disegna();
}
async function esci() {
  S._avvisiFatti = false;
  // 1) scrive le modifiche in sospeso (prima andavano perse se si usciva entro 1,5 s dall'ultima modifica)
  if (typeof flushDatiDB === "function") { try { await flushDatiDB(); } catch (e) { } }
  if (typeof disconnetti === "function") { try { await disconnetti(); } catch (e) { } }
  if (typeof fermaTimer === "function") fermaTimer();   // ferma il recupero galleggiante all'uscita
  S.utente = null; S.seduta = null; S.vista = "oggi"; S.menu = false; S.atletaSel = null; S.curiosando = null;
  // 2) niente dati di questo utente per chi entra dopo sullo stesso telefono/PC (programmi, diario, foto…):
  //    tolgo la copia locale e ricarico la pagina così la memoria riparte pulita.
  //    Le CODE offline (sedute/diari non ancora inviati) restano: si inviano quando questo utente rientra.
  try { localStorage.removeItem("utente"); localStorage.removeItem(CHIAVE_SALVATAGGIO); localStorage.removeItem("metis_custom_soc"); } catch (e) { }
  if (typeof location !== "undefined" && typeof haDB === "function" && typeof sb !== "undefined" && sb) { location.reload(); return; }
  disegna();
}
// avviso breve in basso (sparisce da solo)
function avvisoBreve(msg, ms) {
  try {
    let el = document.getElementById("avvisoBreve");
    if (!el) { el = document.createElement("div"); el.id = "avvisoBreve"; document.body.appendChild(el); }
    el.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:70px;z-index:7000;padding:10px 16px;border-radius:12px;background:var(--card2,#171c28);border:1px solid var(--line2,#2a3550);box-shadow:0 6px 22px rgba(0,0,0,.45);font-size:14px;color:var(--txt,#e6ebf5);max-width:92vw;text-align:center";
    el.textContent = msg;
    clearTimeout(el._t); el._t = setTimeout(() => { try { el.remove(); } catch (e) { } }, ms || 4500);
  } catch (e) { }
}
function ripristina() {
  const id = localStorage.getItem("utente");
  if (id) {
    S.utente = DEMO.utenti.find(u => u.id === id) || null;
    if (S.utente && S.utente.ruolo === "coach") S.vista = "squadra";
  }
}

function vistaLogin() {
  const reg = S.mostraRegistra;
  let savedEmail = ""; try { savedEmail = localStorage.getItem("metis_email") || ""; } catch (e) { }
  return `<div class="login">
    <h1>${CONFIG.nome}</h1>
    <p class="sub" style="font-style:italic">${reg ? "Registrazione atleta" : "«Chi non pianifica è destinato a fallire.»"}</p>
    <div id="loginErr" class="login-err" style="display:none"></div>
    <form autocomplete="on" onsubmit="${reg ? "registraUI()" : "accediUI()"};return false">
      <div class="campo"><label>Email</label><input id="inEmail" name="email" type="email" autocomplete="username" inputmode="email" placeholder="nome@esempio.it" value="${(reg ? "" : savedEmail).replace(/"/g, "&quot;")}"></div>
      <div class="campo"><label>Password</label>
        <input id="inPwd" name="password" type="password" autocomplete="${reg ? "new-password" : "current-password"}" placeholder="${reg ? "almeno 6 caratteri" : "••••••••"}"></div>
      ${reg
        ? `<button class="btn" type="submit">Registrati</button>
           <p class="et" style="text-align:center;margin-top:12px">Usa l'email che ti ha dato l'allenatore.<br>
             <button type="button" class="link-indietro" onclick="toggleRegistra()">Hai già l'accesso? Entra ›</button></p>`
        : `<label class="check" style="margin:4px 2px 14px"><input type="checkbox" id="inRicorda" ${savedEmail ? "checked" : ""}><span>Ricorda la mia email</span></label>
           <button class="btn" type="submit">Entra</button>
           <p class="et" style="text-align:center;margin-top:10px">
             <button type="button" class="link-indietro" onclick="recuperoUI()">Password dimenticata?</button></p>
           <p class="et" style="text-align:center;margin-top:2px">
             <button type="button" class="link-indietro" onclick="toggleRegistra()">Sei un atleta? Registrati ›</button></p>`}
    </form>
  </div>`;
}
// "Password dimenticata?": invia l'email di reset all'indirizzo scritto nel campo Email
function recuperoUI() {
  const email = ($("inEmail") || {}).value || "";
  if (typeof recuperoPassword === "function") recuperoPassword(email);
}
// schermata per scegliere la NUOVA password, aperta dal link ricevuto via email
function vistaNuovaPassword() {
  return `<div class="login">
    <h1>${CONFIG.nome}</h1>
    <p class="sub" style="font-style:italic">Scegli una nuova password</p>
    <div id="loginErr" class="login-err" style="display:none"></div>
    <form autocomplete="on" onsubmit="salvaNuovaPassword();return false">
      <div class="campo"><label>Nuova password</label>
        <input id="inPwd1" name="password" type="password" autocomplete="new-password" placeholder="almeno 6 caratteri"></div>
      <div class="campo"><label>Ripeti la password</label>
        <input id="inPwd2" name="password2" type="password" autocomplete="new-password" placeholder="ripeti"></div>
      <button class="btn" type="submit">Salva la nuova password</button>
      <p class="et" style="text-align:center;margin-top:12px">
        <button type="button" class="link-indietro" onclick="annullaRecupero()">‹ Torna al login</button></p>
    </form>
  </div>`;
}
function salvaNuovaPassword() {
  const p1 = ($("inPwd1") || {}).value || "", p2 = ($("inPwd2") || {}).value || "";
  if (p1 !== p2) { if (typeof mostraErroreLogin === "function") mostraErroreLogin("Le due password non coincidono."); return; }
  if (typeof impostaNuovaPassword === "function") impostaNuovaPassword(p1);
}
async function annullaRecupero() {
  S.recupero = false;
  try { if (sb) await sb.auth.signOut(); } catch (e) { }
  try { history.replaceState(null, "", location.origin + location.pathname); } catch (e) { }
  if (typeof ripristina === "function") ripristina();
  disegna();
}
function toggleRegistra() { S.mostraRegistra = !S.mostraRegistra; disegna(); }
function accediUI() {
  const email = ($("inEmail") || {}).value || "";
  const pwd = ($("inPwd") || {}).value || "";
  const ric = ($("inRicorda") || {}).checked;
  try { if (ric && email.trim()) localStorage.setItem("metis_email", email.trim().toLowerCase()); else localStorage.removeItem("metis_email"); } catch (e) { }
  if (typeof accedi === "function") accedi(email, pwd);
}
function registraUI() {
  const email = ($("inEmail") || {}).value || "";
  const pwd = ($("inPwd") || {}).value || "";
  if (typeof registraAtleta === "function") registraAtleta(email, pwd);
}

function apriMenu() { S.menu = !S.menu; aggiornaMenu(); }
function aggiornaMenu() {
  $("lato").classList.toggle("on", S.menu);
  $("ombra").classList.toggle("on", S.menu);
}
function apriGruppo(g) { S.gruppi[g] = !S.gruppi[g]; disegna(); }
// uscendo dall'editor di un programma con modifiche NON salvate: chiede di salvarle (prima restavano solo in bozza
// e alla chiusura dell'app si perdevano → «ho aggiunto gli allenamenti ma non spuntano»)
function _lasciaEditorOk(v) {
  const t = S.vista;
  if ((t !== "pista" && t !== "palestra") || v === t || typeof _bozzaModificata !== "function") return true;
  let mod = false; try { mod = _bozzaModificata(t); } catch (e) { mod = false; }
  if (!mod || typeof confirm !== "function") return true;
  if (confirm("✏️ In questo programma ci sono modifiche NON salvate: gli atleti non le vedono finché non premi «💾 Salva programma».\n\nOK = salva adesso ed esci\nAnnulla = resta qui")) { salvaProgMadre(t, true); return true; }
  return false;
}
function vai(v) { if (!_lasciaEditorOk(v)) return; if (v !== "pista" && v !== "palestra") S.progAtleta = null; /* uscendo dall'editor si torna al MADRE (prima riapriva il personale dell'ultimo atleta) */ if ((v === "pista" || v === "palestra") && S.vista !== v) { S._mesoCtx = {}; S.mesoArch = {}; } /* entrando nel programma si riparte dal mesociclo IN CORSO */ S.vista = v; S.seduta = null; S.share = null; if (S.cronoLive) { S.cronoLive = null; if (typeof _clStopTick === "function") _clStopTick(); } S.stampaProg = null; S.stampaProgMeso = null; S.stampaProgAtleti = null; S.atletaSel = null; S.diarioAtleta = null; S.spostaGiorni = null; S.adatta = null; S.adattaGruppo = null; S.sedSvolte = null; S.report = null; S.libCat = null; S.libQuery = null; S.routineEdit = null; S.esercizioEdit = null; S.mostraScheda = false; S.nuovoAtleta = null; S.infortunio = null; S.risultatoGara = null; S.modificaDati = null; S.nuovoTest = false; S.calOff = 0; S.pianoGrafici = false; S.pistaMeso = 0; S.pistaGiorno = 0; S.palMeso = 0; S.palGiorno = 0; S.coachData = null; S.notifApri = null; S.modEdit = null; S.riepMeso = null; S._metisInviato = null; S.progSbloccato = false; S.menu = false; disegna(); window.scrollTo(0, 0); }

// atleta attualmente loggato (o il primo, in anteprima)
function atletaCorrente() {
  return DEMO.atleti.find(x => S.utente && x.id === S.utente.atletaId) || DEMO.atleti[0];
}

// banner "attiva notifiche push" in Home — solo se il telefono le supporta (app installata) e non sono già attive
function _bottoneNotifiche() {
  if (typeof pushSupportato !== "function" || !pushSupportato()) return "";
  if (typeof pushAttivo === "function" && pushAttivo()) return "";
  let denied = false; try { denied = (typeof Notification !== "undefined") && Notification.permission === "denied"; } catch (e) { }
  if (denied) return "";
  return `<div class="card" style="border-color:var(--blu);background:var(--blu-bg);display:flex;align-items:center;gap:11px;cursor:pointer" onclick="attivaNotifiche()">
    <span style="font-size:22px;flex:none">🔔</span>
    <div style="flex:1;min-width:0"><b style="color:var(--blu)">Attiva le notifiche sul telefono</b>
      <div class="et" style="margin-top:2px">Così ti ricordiamo il diario anche ad app chiusa. Tocca qui →</div></div>
  </div>`;
}
// Impostazioni atleta: on/off del promemoria diario (notifiche push)
function vistaImpostazioni() {
  const supp = (typeof pushSupportato === "function") && pushSupportato();
  const attivo = (typeof pushAttivo === "function") && pushAttivo();
  let perm = "default"; try { if (typeof Notification !== "undefined") perm = Notification.permission; } catch (e) { }
  let blocco;
  if (!supp) blocco = `<p class="et" style="margin:0">Per ricevere le notifiche sul telefono <b>aggiungi prima l'app alla schermata Home</b> (su iPhone è obbligatorio), poi aprila da quell'icona.</p>`;
  else if (perm === "denied") blocco = `<p class="et" style="margin:0;color:var(--rosso)">Le notifiche sono <b>bloccate</b>. Riattivale dalle impostazioni del telefono (Metis → Notifiche), poi torna qui.</p>`;
  else if (attivo) blocco = `<p style="margin:0;font-weight:600;color:var(--verde)">✓ Notifiche attive su questo telefono</p>
      <button class="btn btn-2" style="margin-top:10px;width:auto;padding:9px 14px" onclick="disattivaNotifiche()">Disattiva</button>`;
  else blocco = `<p class="et" style="margin:0 0 10px">Attivale per ricevere il promemoria sul telefono, anche ad app chiusa.</p>
      <button class="btn" onclick="attivaNotifiche()">🔔 Attiva le notifiche</button>`;
  return `<div class="card"><h3>⚙ Impostazioni</h3></div>
    <div class="card">
      <p class="et" style="margin:0 0 8px;font-weight:600">Notifiche</p>
      <p class="et" style="margin:0 0 12px">📝 <b>Promemoria diario</b> — se entro <b>mezzogiorno</b> non hai compilato il diario di oggi, ti arriva un avviso sul telefono.</p>
      ${blocco}
    </div>`;
}

// ---------- atleta: cruscotto a quadranti ----------
function vistaOggi() {
  const a = atletaCorrente();
  const g = (typeof prossimaGaraGruppo === "function" && typeof gruppoDi === "function") ? prossimaGaraGruppo(gruppoDi(a)) : DEMO.prossimaGara;
  const pos = typeof posizioneProgramma === "function" ? posizioneProgramma() : null;
  const oggiSed = typeof seduteDelGiorno === "function" ? seduteDelGiorno(oggiISO(), false) : [];
  const cardOggi = oggiSed.length
    ? oggiSed.map(s => `<div class="card oggi" onclick="apriSeduta('${s.id}')"${s.chiusa ? ' style="opacity:.92"' : ""}>
        <p class="et">${s.chiusa ? "✓ Allenamento di oggi · svolto — tocca per rivederlo" : "Allenamento di oggi"}</p>
        <h3>${s.tipo === "pista" ? "Pista" : "Palestra"} · giorno ${s.giorno}</h3>
        <p class="et" style="color:#dbe9ff">${typeof riepilogoSeduta === "function" ? riepilogoSeduta(s) : ""}</p></div>`).join("")
    : `<div class="card riposo" onclick="vai('calendario')">
        <div class="riposo-ic">🌙</div>
        <div><p class="et" style="margin:0">Oggi</p>
          <div style="font-weight:600;font-size:16px;margin-top:1px">Riposo — nessun allenamento</div>
          <p class="et" style="margin-top:2px;color:var(--blu)">Recupera bene · guarda il calendario ›</p></div>
      </div>`;
  const tacche = pos ? Array.from({ length: pos.tot },
    (_, i) => `<i class="${i < pos.sett ? "on" : ""}"></i>`).join("") : "";
  // presenze dalla STESSA fonte della vista Presenze (evita che Home e Presenze diano numeri diversi)
  const pres = _presenzeAtleta(a);
  const adMeso = pres.mesociclo.pct;      // aderenza del mesociclo attuale
  const pmSett = pres.settimana.pct;      // aderenza di questa settimana
  const d = DEMO.diarioOggi, fatto = d.salvato && diarioCompleto(d);

  // il cruscotto si adatta: per il mezzofondo mostra ritmi/zone e km invece di sprint/salti
  const isMezzo = (typeof gruppoDi === "function") && gruppoDi(a) === "mezzo";
  const isLanci = (typeof gruppoDi === "function") && gruppoDi(a) === "lanci";
  const rm = isMezzo && typeof ritmiHomeMezzo === "function" ? ritmiHomeMezzo(a) : null;
  const kmSettF = isMezzo && typeof kmFattiSett === "function" ? kmFattiSett(a) : null;   // km FATTI (svolti) settimana
  const kmMesoF = isMezzo && typeof kmMesoFatti === "function" ? kmMesoFatti(a) : null;    // km FATTI nel mesociclo
  const kmEx = isMezzo && typeof kmExtraSett === "function" ? kmExtraSett(a) : 0;
  const kmExM = isMezzo && typeof kmExtraMese === "function" ? kmExtraMese(a) : 0;
  const lanciN = isLanci && typeof lanciSettAtleta === "function" ? lanciSettAtleta(a) : null;
  const li = isLanci && typeof pbLanciInfo === "function" ? pbLanciInfo(a) : null;
  const obiL = isLanci && typeof obiettivoLanciScheda === "function" ? obiettivoLanciScheda(a) : null;
  const cardVolume = isMezzo ? `<div class="q" onclick="vai('calendario')"><div class="q-ic">🏃</div>
      <div class="k">Km fatti</div>
      <div><div class="v">${kmSettF != null ? kmSettF : 0} km</div><div class="d">questa settimana${kmMesoF != null ? " · " + kmMesoF + " km nel mesociclo" : ""}</div></div>
    </div>`
    : isLanci ? `<div class="q" onclick="vai('calendario')"><div class="q-ic">🏋</div>
      <div class="k">Lanci settimana</div>
      <div><div class="v">${lanciN != null ? lanciN : "—"}</div><div class="d">${lanciN != null ? "programmati" : "nessun lancio"}</div></div>
    </div>` : "";
  const cardTestZone = isMezzo
    ? `<div class="q wide" onclick="vai('calendario')"><div class="q-ic">🏃</div>
        <div class="k">Le mie zone di ritmo (/km)</div>
        <div class="d" style="margin-top:6px;font-size:13px;color:var(--txt)">Facile <b>${rm.facile}</b> &nbsp;·&nbsp; Soglia <b>${rm.soglia}</b> &nbsp;·&nbsp; VO2max <b>${rm.vo2}</b> &nbsp;·&nbsp; Gara 5k <b>${rm.gara5}</b></div>
      </div>`
    : isLanci
    ? `<div class="q wide" onclick="vai('io')"><div class="q-ic">📏</div>
        <div class="k">Le mie misure</div>
        <div class="d" style="margin-top:6px;font-size:13px;color:var(--txt)">${li && li.pb != null ? `PB <b>${li.pb.toFixed(2)} m</b>${li.evento ? " (" + li.evento + ")" : ""}` : "PB —"}${obiL != null ? ` &nbsp;·&nbsp; Obiettivo <b>${obiL.toFixed(2)} m</b>` : ""}</div>
      </div>`
    : `<div class="q wide" onclick="vai('io')"><div class="q-ic">🧪</div>
        <div class="k">Ultimi test</div>
        <div class="d" style="margin-top:6px;font-size:13px;color:var(--txt)">${a.test.map(([n, v, dd]) => `${n} <b>${v}</b> <span style="color:var(--verde)">${dd}</span>`).join(" &nbsp;·&nbsp; ")}</div>
      </div>`;

  return `
  ${cardOggi}
  ${typeof _bannerCoda === "function" ? _bannerCoda() : ""}
  ${typeof _bottoneNotifiche === "function" ? _bottoneNotifiche() : ""}
  ${isMezzo ? `<button class="btn btn-2" style="margin-bottom:11px" onclick="apriExtra()">➕ Ho corso in più (aggiungi km · corsa extra)</button>${kmExM > 0 ? `<p class="et" style="margin:-6px 2px 11px;color:var(--txt3)">Km corsi in più: <b>${kmEx}</b> questa settimana · <b>${kmExM}</b> questo mese</p>` : ""}
    <button class="btn btn-2" style="margin-bottom:11px" onclick="apriExtraGen()">➕ Altro allenamento in più (palestra / bici)</button>`
    : `<button class="btn btn-2" style="margin-bottom:11px" onclick="apriExtraGen()">➕ Ho fatto un allenamento in più</button>`}

  <div class="quadri">
    ${pos ? `<div class="q wide" onclick="vai('calendario')"><div class="q-ic">📊</div>
      <div><div class="k">Dove sei nel programma</div>
        <div class="v s">${pos.titolo}</div>
        <div class="d">settimana ${pos.sett} di ${pos.tot} · ${pos.dal} – ${pos.al}</div></div>
      <div class="tacche">${tacche}</div>
    </div>` : ""}
    ${cardVolume}

    <div class="q ${fatto ? "q-ok" : "q-attn"}" onclick="vai('diario')"><div class="q-ic">${fatto ? "✅" : "📝"}</div>
      <div class="k">Diario di oggi</div>
      <div><div class="v s" style="${fatto ? "color:var(--verde)" : "color:var(--ambra)"}">${fatto ? "Fatto ✓" : "Da fare"}</div>
        <div class="d">${fatto ? "grazie" : "tocca per compilarlo"}</div></div>
    </div>

    <div class="q" onclick="vai('gare')"><div class="q-ic">🏁</div>
      <div class="k">Prossima gara</div>
      <div>${g ? `<div class="v s">${g.luogo}</div>
        <div class="d"><span class="qpill">tra ${g.traSettimane} sett</span>${g.gara} · ${g.obiettivo}</div>` : `<div class="v s">—</div><div class="d">nessuna in programma</div>`}</div>
    </div>

    <div class="q" onclick="vai('presenze')"><div class="q-ic">📅</div>
      <div class="k">Presenze settimana</div>
      <div><div class="v">${pres.settimana.fatti} / ${pres.settimana.prog}</div>
        <div class="qbar"><i style="width:${pmSett}%"></i></div></div>
    </div>

    <div class="q" onclick="vai('presenze')"><div class="q-ic">📈</div>
      <div class="k">Mesociclo</div>
      <div style="display:flex;align-items:center;gap:11px;margin-top:5px">
        ${_ringPct(adMeso, 46, adMeso >= 85 ? "var(--verde)" : "var(--blu)")}
        <div class="d">${pres.mesociclo.fatti} su ${pres.mesociclo.prog}<br>nel mesociclo</div>
      </div>
    </div>

    ${cardTestZone}
  </div>`;
}
// piccolo anello di progresso (donut SVG) con la percentuale al centro
function _ringPct(pct, size, color) {
  size = size || 46; color = color || "var(--blu)";
  pct = Math.max(0, Math.min(100, isFinite(pct) ? pct : 0));
  const r = (size - 5) / 2, c = 2 * Math.PI * r, off = c * (1 - pct / 100), cx = size / 2;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex:none">
    <circle cx="${cx}" cy="${cx}" r="${r.toFixed(1)}" fill="none" stroke="var(--line2)" stroke-width="4"/>
    <circle cx="${cx}" cy="${cx}" r="${r.toFixed(1)}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 ${cx} ${cx})"/>
    <text x="${cx}" y="${cx}" text-anchor="middle" dominant-baseline="central" font-size="${(size * 0.29).toFixed(0)}" font-weight="700" fill="var(--txt)">${Math.round(pct)}%</text>
  </svg>`;
}

function apriSeduta(id) { S.seduta = id; T.id = null; fermaTimer(); disegna(); window.scrollTo(0, 0); }

// ---------- Gare (atleta e allenatore) ----------
const DIST_GARA = ["60 m", "80 m", "100 m", "120 m", "150 m", "200 m", "300 m", "400 m", "60 hs", "100 hs", "110 hs", "400 hs", "Altro"];
function nomeAtletaGara(id) { const a = DEMO.atleti.find(x => x.id === id); return a ? a.nome : "—"; }

function vistaGare() {
  const coach = S.utente && S.utente.ruolo === "coach";
  const mio = S.utente && S.utente.atletaId;
  const grL = g => ({ vel: "Velocisti / Salti", lanci: "Lanci", mezzo: "Mezzofondo" })[g] || "tutti i gruppi";
  const mioGr = (!coach && typeof atletaCorrente === "function" && typeof gruppoDi === "function") ? gruppoDi(atletaCorrente()) : null;
  // coach = tutte le gare (di ogni gruppo); atleta = solo quelle del suo gruppo
  const tutte = coach ? (DEMO.gareRaw || []) : (typeof gareGruppo === "function" ? gareGruppo(mioGr) : (DEMO.gareRaw || []));
  const cut = Date.now() - 86400000;
  const future = tutte.filter(g => g.data && new Date(g.data + "T00:00:00").getTime() >= cut).sort((a, b) => (a.data < b.data ? -1 : 1));
  const p = coach ? null : (typeof prossimaGaraGruppo === "function" ? prossimaGaraGruppo(mioGr) : null);
  const grp = (typeof GRUPPI_PROG !== "undefined") ? GRUPPI_PROG : [["vel", "Velocisti / Saltatori"], ["lanci", "Lanciatori"], ["mezzo", "Mezzofondo / Fondo"]];
  const prog = future.map(g => `
    <div class="riga">
      <div style="flex:1;min-width:0"><div style="font-weight:500">${g.luogo || "—"}${g.gara ? " · " + g.gara : ""}${g.obiettivo ? ` <span style="color:var(--txt3)">(${g.obiettivo})</span>` : ""}</div>
        <div class="et">${coach ? `<b style="color:var(--blu)">${grL(g.gruppo)}</b> · ` : ""}${typeof fmtData === "function" ? fmtData(g.data) : g.data}${coach && g.id ? ` · <button class="link-indietro" style="color:var(--rosso);font-size:12px;padding:0" onclick="eliminaGaraUI('${g.id}')">togli</button>` : ""}</div></div>
    </div>`).join("");
  const ris = (DEMO.risultatiGara || []).filter(r => coach || r.atletaId === mio).slice(0, 30).map(r => `
    <div class="card" style="padding:12px 14px">
      <div style="display:flex;justify-content:space-between;align-items:baseline">
        <h3 style="font-size:16px">${coach ? nomeAtletaGara(r.atletaId) : (r.gara || r.distanza)}</h3>
        <b style="font-size:17px">${r.tempo}${typeof r.tempo === "number" ? " s" : ""}</b></div>
      <p class="et" style="margin-top:4px">${r.distanza}${r.gara ? " · " + r.gara : ""} · ${typeof fmtDataAnno === "function" ? fmtDataAnno(r.data) : r.data}</p>
      <p class="et" style="margin-top:2px">${[r.posizione ? "pos. " + r.posizione : "", r.vento ? "vento " + r.vento : "", r.note].filter(Boolean).join(" · ") || ""}</p>
      ${coach ? `<button class="link-indietro" style="color:var(--rosso);margin-top:4px" onclick="eliminaRisultatoGara('${r.id}')">elimina</button>` : ""}
    </div>`).join("");
  return `
  <div class="card"><h3>Gare</h3>
    <p class="et" style="margin-top:2px">${coach ? "Aggiungi le gare al calendario del <b>gruppo</b> (velocisti / mezzofondo / lanci): compaiono nel Piano &amp; Picco di quella disciplina." : "Le tue prossime gare. I risultati aggiornano in automatico i tuoi PB in gara."}</p></div>

  ${coach ? `<div class="card">
    <p class="et" style="margin-bottom:8px"><b>＋ Aggiungi una gara al calendario</b></p>
    <label class="lab">Per quale gruppo (madre)</label>
    <select id="ngGruppo" style="margin-top:6px">${grp.map(([k, l]) => `<option value="${k}" ${k === (S.gruppo || "vel") ? "selected" : ""}>${l}</option>`).join("")}</select>
    <div class="griglia2" style="margin-top:10px">
      <div><label class="lab">Data</label><input id="ngData" type="date" style="margin-top:6px"></div>
      <div><label class="lab">Obiettivo</label>
        <select id="ngOb" style="margin-top:6px"><option value="A">A · principale</option><option value="B">B · secondaria</option><option value="C">C · preparazione</option></select></div>
    </div>
    <div class="griglia2" style="margin-top:10px">
      <div><label class="lab">Luogo</label><input id="ngLuogo" placeholder="es. Rieti" style="margin-top:6px"></div>
      <div><label class="lab">Gara / distanza</label><input id="ngGara" placeholder="es. 100 m" style="margin-top:6px"></div>
    </div>
    <button class="btn" style="margin-top:12px" onclick="salvaNuovaGaraUI()">Aggiungi al calendario</button>
    <p class="et" style="margin-top:8px;color:var(--txt3)">Vale per tutti gli atleti del gruppo (compare nel loro «Prossima gara» e nel Piano &amp; Picco).</p>
  </div>` : ""}

  <button class="btn ${coach ? "btn-2" : ""}" style="margin-bottom:12px" onclick="apriRisultatoGara('${coach ? "" : (mio || "")}')">＋ Registra risultato</button>

  <p class="sez">${coach ? "Risultati recenti" : "I tuoi risultati"}</p>
  ${ris || `<div class="card"><p class="et">Nessun risultato registrato. Tocca «Registra risultato».</p></div>`}

  ${!coach ? `<p class="sez">Prossima gara</p>
  ${p ? `<div class="card" style="border-color:var(--blu)">
    <p class="et" style="color:var(--blu)">tra ${p.traSettimane} settimane</p>
    <h3 style="margin-top:4px">${p.luogo || "—"}${p.gara ? " · " + p.gara : ""}</h3>
    <p class="et" style="margin-top:2px">obiettivo ${p.obiettivo || "—"}</p>
  </div>` : `<div class="card"><p class="et">Nessuna gara in programma.</p></div>`}` : ""}

  <div class="card">
    <p class="et" style="margin-bottom:6px">${coach ? "Calendario gare (tutti i gruppi)" : "In programma"}</p>
    ${prog || `<p class="et">Nessuna gara in calendario.</p>`}
  </div>`;
}
async function salvaNuovaGaraUI() {
  const data = ($("ngData") || {}).value || "";
  const luogo = (($("ngLuogo") || {}).value || "").trim();
  const gara = (($("ngGara") || {}).value || "").trim();
  const ob = ($("ngOb") || {}).value || "A";
  const gruppo = ($("ngGruppo") || {}).value || "vel";
  if (!data) { alert("Metti la data della gara."); return; }
  if (!luogo && !gara) { alert("Metti almeno il luogo o la gara."); return; }
  const ok = typeof creaGara === "function" ? await creaGara({ data, luogo, gara, obiettivo: ob, gruppo }) : false;
  if (ok) { disegna(); window.scrollTo(0, 0); }
}
async function eliminaGaraUI(id) {
  if (typeof confirm === "function" && !confirm("Togliere questa gara dal calendario?")) return;
  if (typeof eliminaGara === "function") await eliminaGara(id);
  disegna();
}

function apriRisultatoGara(atletaId) {
  S.risultatoGara = { atletaId: atletaId || "", data: oggiISO(), gara: "", distanza: "", tempo: "", vento: "", posizione: "", note: "" };
  disegna(); window.scrollTo(0, 0);
}
function chiudiRisultatoGara() { S.risultatoGara = null; S.vista = "gare"; disegna(); window.scrollTo(0, 0); }
function vistaRisultatoGaraForm() {
  const f = S.risultatoGara;
  const coach = S.utente && S.utente.ruolo === "coach";
  return `<button class="indietro" onclick="chiudiRisultatoGara()">‹ Indietro</button>
    <div class="card"><h3>Registra risultato</h3>
      <p class="et" style="margin-top:2px">${coach ? "Aggiorna il PB in gara dell'atleta (se è un nuovo migliore)." : "Aggiorna il tuo PB in gara (se è un nuovo migliore)."}</p></div>
    <div class="card">
      ${coach
        ? `<label class="lab">Atleta</label>
      <select onchange="S.risultatoGara.atletaId=this.value;S.risultatoGara.distanza='';disegna()" style="margin-top:6px">
        <option value="">— scegli —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${f.atletaId === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select>`
        : ""}
      ${(() => {
        const disc = ((DEMO.atleti.find(x => x.id === f.atletaId) || {}).disciplina) || "velocita";
        const voci = typeof eventiPB === "function" ? eventiPB(disc) : DIST_GARA;
        const opts = typeof _optsPB === "function" ? _optsPB(voci, f.distanza) : DIST_GARA.map(d => `<option ${f.distanza === d ? "selected" : ""}>${d}</option>`).join("");
        return `<div class="griglia2" style="${coach ? "margin-top:12px" : ""}">
        <div><label class="lab">Data</label>
          <input type="date" value="${f.data || ""}" oninput="S.risultatoGara.data=this.value" style="margin-top:6px"></div>
        <div><label class="lab">${disc === "lanci" ? "Attrezzo" : "Distanza / prova"}</label>
          <select onchange="S.risultatoGara.distanza=this.value" style="margin-top:6px"><option value="" ${!f.distanza ? "selected" : ""}>— scegli —</option>${opts}</select></div>
      </div>`;
      })()}
      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Tempo (s)</label>
          <input inputmode="decimal" value="${f.tempo}" placeholder="es. 10.85" oninput="S.risultatoGara.tempo=this.value" style="margin-top:6px"></div>
        <div><label class="lab">Vento (m/s)</label>
          <input inputmode="decimal" value="${f.vento}" placeholder="es. +1.2" oninput="S.risultatoGara.vento=this.value" style="margin-top:6px"></div>
      </div>
      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Posizione</label>
          <input inputmode="numeric" value="${f.posizione}" placeholder="es. 2" oninput="S.risultatoGara.posizione=this.value" style="margin-top:6px"></div>
        <div><label class="lab">Gara / luogo</label>
          <input value="${(f.gara || "").replace(/"/g, "&quot;")}" placeholder="es. Reg. Novara" oninput="S.risultatoGara.gara=this.value" style="margin-top:6px"></div>
      </div>
      <label class="lab" style="display:block;margin-top:12px">Note</label>
      <textarea rows="2" oninput="S.risultatoGara.note=this.value" placeholder="condizioni, sensazioni…" style="margin-top:6px;width:100%">${(f.note || "").replace(/</g, "&lt;")}</textarea>
    </div>
    <button class="btn" onclick="salvaRisultatoGara()">Salva il risultato</button>`;
}
async function salvaRisultatoGara() {
  const f = S.risultatoGara;
  if (!f.atletaId) { alert("Scegli l'atleta."); return; }
  const t = parseFloat(String(f.tempo).replace(",", "."));
  if (!f.distanza || !(t > 0)) { alert("Distanza e tempo (valido) sono obbligatori."); return; }
  const btn = document.querySelector(".main .btn"); if (btn) { btn.textContent = "Salvataggio…"; btn.disabled = true; }
  DEMO.risultatiGara = DEMO.risultatiGara || [];
  const rg = { id: "rg" + Date.now(), atletaId: f.atletaId, data: f.data, gara: (f.gara || "").trim(), distanza: f.distanza, tempo: Math.round(t * 100) / 100, vento: (f.vento || "").trim(), posizione: (f.posizione || "").trim(), note: (f.note || "").trim() };
  DEMO.risultatiGara.unshift(rg);
  if (typeof salvaCustom === "function") salvaCustom();
  // l'atleta non scrive il bundle del coach: il risultato va salvato anche a parte, sennò resta solo sul suo telefono
  if (S.utente && S.utente.ruolo === "atleta" && typeof salvaRisultatoGaraDB === "function") {
    const okR = await salvaRisultatoGaraDB(rg);
    if (okR === false) { DEMO.risultatiGara = DEMO.risultatiGara.filter(r => r.id !== rg.id); if (btn) { btn.textContent = "Salva il risultato"; btn.disabled = false; } return; }
  }
  const ok = typeof creaPB === "function" ? await creaPB(f.atletaId, { distanza: f.distanza, tempo: Math.round(t * 100) / 100, data: f.data || null, stagione: null, obiettivo: null, origine: "gara" }) : true;
  if (ok !== false) { S.risultatoGara = null; S.vista = "gare"; disegna(); window.scrollTo(0, 0); }
  else if (btn) { btn.textContent = "Salva il risultato"; btn.disabled = false; }
}
function eliminaRisultatoGara(id) {
  if (!confirm("Eliminare questo risultato? (il PB già aggiornato resta)")) return;
  const r = (DEMO.risultatiGara || []).find(x => x.id === id);
  if (r && typeof eliminaRisultatoGaraDB === "function") eliminaRisultatoGaraDB(r);   // anche la copia salvata a parte (se c'è)
  DEMO.risultatiGara = (DEMO.risultatiGara || []).filter(r => r.id !== id);
  if (typeof salvaCustom === "function") salvaCustom();
  disegna();
}

// ---------- Aiuto e glossario ----------
// Ogni voce: [sezione, termine, riga breve, spiegazione completa]. Si tocca per leggere tutto.
const GLOSSARIO = [
  ["Diario", "Prontezza", "Quanto sei pronto ad allenarti oggi (dal diario).",
    "È la media dei quattro valori del diario: qualità del sonno, stress, dolori ed energia (da 1 a 5). Su tutte e quattro le scale 5 = sto bene, quindi più è alta più sei pronto. Indicativamente: <b>sopra 3.5</b> via libera, <b>tra 2.5 e 3.5</b> allenamento un po' più leggero, <b>sotto 2.5</b> conviene scaricare o parlarne con l'allenatore. L'atleta non la vede (per non 'aggiustare' le risposte): la vede solo l'allenatore."],

  ["Carico e forma", "RPE", "Quanto è stato faticoso l'allenamento.",
    "Rate of Perceived Exertion: da 1 (facilissimo) a 10 (massimo sforzo), lo scrivi a fine seduta. Insieme alla durata è la base del carico. È soggettivo ma molto affidabile se sei onesto."],
  ["Carico e forma", "RIR", "Ripetizioni ancora in riserva.",
    "Reps In Reserve: quante ripetizioni potevi ancora fare a fine serie. È il modo di esprimere lo sforzo in palestra: <b>RIR 2 ≈ RPE 8</b>, <b>RIR 0 = a cedimento</b> (RPE 10, massimale). Più RIR = più margine lasciato."],
  ["Carico e forma", "sRPE / Carico", "Il carico di una singola seduta.",
    "Session-RPE: RPE della seduta × durata in minuti (es. RPE 7 per 80' = 560). È il mattone da cui nascono carico acuto, cronico, forma e ACWR."],
  ["Carico e forma", "CTL (Fitness)", "La tua condizione di fondo.",
    "Chronic Training Load: media del carico su ~42 giorni. È la base che costruisci nel tempo: sale e scende lentamente. Più è alta, più 'motore' hai."],
  ["Carico e forma", "ATL (Fatica)", "La stanchezza recente.",
    "Acute Training Load: media del carico su ~7 giorni. Sale e scende in fretta: rappresenta la fatica accumulata negli ultimi giorni."],
  ["Carico e forma", "TSB (Forma)", "La tua freschezza in questo momento.",
    "Training Stress Balance = CTL − ATL (fondo meno fatica recente). <b>Positivo</b> = fresco e scarico, buono vicino alle gare; <b>negativo</b> = affaticato, normale nei blocchi di carico. Non è 'male' essere negativi: dipende dal momento della stagione. <b>Serve ~1 mese di allenamenti</b> perché sia affidabile: all'inizio, senza una base cronica, esce molto negativo (artefatto) — perciò mostriamo «—» finché non ci sono dati."],
  ["Carico e forma", "ACWR", "Rapporto tra carico recente e abituale.",
    "Acute:Chronic Workload Ratio = carico acuto (7 gg) diviso cronico (28 gg). Dice se stai aumentando troppo in fretta. <b>0.8–1.3</b> = zona ideale; <b>1.31–1.50</b> = attenzione; <b>sopra 1.5</b> = rischio infortunio alto, scarica; <b>sotto 0.8</b> = carico basso. Nel monitoraggio è colorato verde/giallo/rosso. <b>Attenzione</b>: con poche sedute il cronico ≈ acuto, quindi l'ACWR uscirebbe sempre ~4 (falso allarme): diventa affidabile dopo <b>~4 settimane</b>. Fino ad allora mostriamo «—»."],

  ["Palestra e VBT", "VBT", "Allenarsi guardando la velocità del bilanciere.",
    "Velocity Based Training: si misura quanto velocemente si muove il bilanciere in ogni serie. Per ogni esercizio c'è una velocità richiesta (target). L'app fa la media delle serie: se cala <b>più del 10% sotto il target</b>, il carico è troppo alto o sei stanco, meglio togliere peso o chiudere."],
  ["Palestra e VBT", "m/s", "L'unità della velocità del bilanciere.",
    "Metri al secondo: la velocità media della fase di salita (concentrica) del bilanciere. È il numero che scrivi in palestra serie per serie."],
  ["Palestra e VBT", "MCV", "Velocità media di una serie.",
    "Mean Concentric Velocity: la velocità media della fase di salita, mediata sulle ripetizioni della serie. È ciò che l'app confronta col target VBT."],
  ["Palestra e VBT", "MVT", "La velocità del tuo massimale.",
    "Minimal Velocity Threshold: la velocità (m/s) a cui il carico diventa un massimale. Cambia per esercizio: Squat ~0.30, Panca ~0.15, Stacco ~0.20. Serve a stimare l'1RM senza farlo davvero."],
  ["Palestra e VBT", "1RM", "Il massimale.",
    "One-Rep Max: il carico che sollevi una sola volta con tecnica corretta. È il riferimento da cui si calcolano le percentuali di lavoro."],
  ["Palestra e VBT", "%1RM", "Percentuale del massimale.",
    "La quota del massimale a cui lavori: 80% = 0,8 × 1RM. Le percentuali decidono se stai allenando forza (alte) o velocità/potenza (medio-basse)."],
  ["Palestra e VBT", "R²", "Quanto è affidabile la stima dell'1RM.",
    "Da 0 a 1: quanto bene i dati velocità-carico stanno su una retta. Vicino a 1 = stima molto affidabile; sotto 0,9 servono più serie o un'esecuzione più pulita."],
  ["Palestra e VBT", "TUT", "Tempo sotto tensione.",
    "Il ritmo di esecuzione, es. 3-1-0-1 = 3s in discesa (eccentrica), 1s di pausa in basso, 0s in salita (esplosiva), 1s in alto. Controlla il tipo di stimolo dell'esercizio."],
  ["Palestra e VBT", "Volume (kg)", "Il tonnellaggio in palestra.",
    "Serie × ripetizioni × peso (es. 4×5 a 100 kg = 2000 kg). Misura quanto lavoro totale hai fatto in palestra."],

  ["Pista e sprint", "Volume pista", "I metri totali in pista.",
    "Somma delle ripetute per i metri della seduta (es. 4×60 m + 6×30 m = 420 m). Misura il carico di corsa."],
  ["Pista e sprint", "Traino / Sled", "Sprint con resistenza.",
    "Sprint resistito trascinando una slitta (sled). Il carico si dosa in base al calo di velocità che provoca: leggeri per la velocità, pesanti per la forza-accelerazione. Vedi il profilo F-V sprint."],
  ["Pista e sprint", "Profilo F-V", "Forza vs velocità: dove sei carente.",
    "Il profilo Forza-Velocità (salti/sprint con metodo Morin-Samozino, bilanciere con la curva di Hill) dice se ti manca più <b>forza</b> (spingi poco) o più <b>velocità</b> (sei lento a esprimerla). Guida su cosa lavorare."],

  ["Test e salti", "CMJ e SJ", "Due salti che misurano la forza esplosiva.",
    "<b>CMJ</b> (Counter Movement Jump) = salto con contromovimento (ti pieghi e risali): usa l'elasticità. <b>SJ</b> (Squat Jump) = parti da fermo piegato, senza rimbalzo: misura la forza pura. La differenza tra i due dice quanto sfrutti l'elasticità."],
  ["Test e salti", "RSI", "Quanto sei reattivo nei salti.",
    "Reactive Strength Index = altezza del salto ÷ tempo di contatto a terra (di solito col drop jump). Più è alto, più sei esplosivo e 'rigido' al contatto — qualità chiave nello sprint. Si misura con app tipo My Jump. Rif.: &lt;1.5 scarso · 1.5-2.0 medio · 2.0-2.5 buono · &gt;2.5 ottimo."],
  ["Test e salti", "Squat Jump (SJ)", "Salto da fermo, senza rimbalzo.",
    "Parti da in piedi, scendi a ginocchia ~90° e <b>fermati 2-3 secondi</b>; poi salti più in alto possibile <b>senza riabbassarti</b> (nessun contromovimento). Mani ai fianchi. Misura la <b>forza esplosiva pura</b>. Se ti abbassi prima di saltare stai facendo un CMJ e il dato non vale."],
  ["Test e salti", "Drop Jump", "Il rimbalzo dopo la caduta.",
    "Scendi da un rialzo (20-60 cm) lasciandoti cadere (non salti verso l'alto dal box) e appena tocchi terra <b>risalti subito</b> col minimo tempo di contatto. Serve a misurare l'RSI e a trovare l'altezza di caduta ottimale."],
  ["Test e salti", "hPO", "La distanza di spinta nel salto.",
    "Push-off distance: l'altezza dell'anca (grande trocantere) a fine spinta in punta di piedi <b>meno</b> quella nella posizione di partenza (~90°). Serve al Profilo F-V salti. Si misura una volta, tipico 0.30-0.40 m."],
  ["Test e salti", "F0 / V0 / Pmax", "I numeri del profilo forza-velocità.",
    "<b>F0</b> = forza massima teorica (a velocità zero). <b>V0</b> = velocità massima teorica (a carico zero). <b>Pmax</b> = potenza massima (F0×V0/4). Lo squilibrio tra la tua pendenza e quella ottimale dice se ti manca più forza o più velocità."],
  ["Test e salti", "RFmax / Vmax", "Efficacia e velocità nello sprint.",
    "<b>Vmax</b> = velocità massima raggiunta nello sprint. <b>RFmax</b> = massima percentuale di forza applicata in orizzontale (efficacia tecnica della spinta): rif. velocisti ~45-60%. Bassa = spingi troppo verso il basso, poco in avanti."],
  ["Prevenzione", "Asimmetria dx/sx (LSI)", "Differenza tra le due gambe.",
    "Limb Symmetry Index: differenza percentuale tra lato destro e sinistro in un test (forza, mobilità, salto monopodalico). <b>&lt;10% ok · 10-15% attenzione · &gt;15% bandiera</b> (rischio infortunio, da correggere lavorando sul lato debole)."],
  ["Prevenzione", "KTW / AKE", "Due test di mobilità.",
    "<b>KTW</b> (Knee-To-Wall) = mobilità della caviglia in dorsiflessione (ginocchio verso il muro, tallone a terra; misuri la distanza alluce-muro). <b>AKE</b> (Active Knee Extension) = estensibilità degli ischiocrurali (supino, anca a 90°, estendi il ginocchio; misuri i gradi mancanti). Confronta sempre dx/sx."],

  ["Periodizzazione", "Mesociclo e Blocco", "Come è organizzato il programma.",
    "Il <b>mesociclo</b> è una fase di 3-4 settimane con un obiettivo, con le prime settimane in carico e l'ultima di <b>scarico</b>. Più mesocicli in fila formano la stagione, costruita da Piano & Picco verso la gara importante."],
  ["Periodizzazione", "Scarico", "La settimana 'leggera'.",
    "Settimana (di solito l'ultima del blocco) con volume e intensità ridotti: serve a recuperare, far salire la forma e trasformare il lavoro in prestazione. Nel calendario è la colonna più chiara."],
  ["Periodizzazione", "AA — Adattamento Anatomico", "Il primo blocco di forza.",
    "Fase iniziale che prepara tendini, articolazioni e struttura al carico e sistema la tecnica. Volumi medi, carichi non massimali: getta le fondamenta per i blocchi successivi."],
  ["Periodizzazione", "Mx-S — Forza massima", "Il blocco di forza pura.",
    "Maximum Strength: carichi alti e poche ripetizioni per alzare la forza massimale. È la base che poi si converte in potenza e velocità."],
  ["Periodizzazione", "Conversione a potenza", "Trasformare la forza in esplosività.",
    "Blocco in cui la forza costruita viene resa veloce/esplosiva con carichi più leggeri mossi rapidamente, pliometria e lavori specifici. Avvicina la forza alla gara."],
  ["Periodizzazione", "Mantenimento (P+MxS)", "Tenere forza e potenza in gara.",
    "Nel periodo competitivo si riduce il volume ma si mantiene lo stimolo di forza e potenza, per non perdere ciò che hai costruito mentre gareggi."],

  ["Sistemi energetici", "O2p — Potenza aerobica", "Il sistema aerobico.",
    "La capacità di produrre energia con l'ossigeno. Nello sprint conta soprattutto per il recupero tra le prove e per i 300-400 m."],
  ["Sistemi energetici", "P. alattacida", "Energia esplosiva immediata.",
    "Il sistema dei fosfati (ATP-PC): energia potentissima ma brevissima (fino a ~6-8 s). È ciò che usi negli sprint brevi e nei massimali."],
  ["Sistemi energetici", "P. lattacida", "Energia per prove intense medie.",
    "Produzione di energia ad alta intensità con accumulo di lattato, tipica delle prove sui 150-300 m."],
  ["Sistemi energetici", "Cap. lattacida", "Tolleranza al lattato.",
    "La capacità di reggere prove intense e prolungate accumulando lattato (prove lunghe/ripetute, tipiche dei 200-400 m)."],

  ["Prestazioni e costanza", "PB e Stagione", "I tuoi migliori tempi.",
    "<b>PB</b> (Personal Best) = miglior tempo di sempre su quella distanza. <b>Stagione</b> = miglior tempo dell'anno in corso. <b>Obiettivo</b> = il tempo a cui punti. Nella scheda atleta li vedi affiancati."],
  ["Prestazioni e costanza", "Aderenza", "Quanto segui il programma.",
    "Percentuale di allenamenti fatti su quelli programmati (es. 27 su 30 = 90%). È il primo segnale di costanza: un'aderenza che cala spesso anticipa cali di forma o fastidi."],

  ["Screening e gare", "PB in gara / in allenamento", "I record, separati.",
    "L'app tiene due liste. <b>PB in gara</b> = migliori tempi in competizione, dai risultati che registri nelle Gare. <b>PB in allenamento</b> = migliori tempi nelle sedute (pista) e nei test sprint. Così vedi il vero valore di gara e quello che esprimi in allenamento."],
  ["Screening e gare", "Screening", "Come sta andando l'atleta.",
    "Riepilogo su <b>settimana</b> e <b>mesociclo</b>: sedute, volume in pista, velocità VBT, gare, e soprattutto i <b>tempi per distanza</b> con la variazione rispetto al periodo precedente (verde = migliora, rosso = peggiora). Integra anche il <b>carico</b> (ACWR, forma, prontezza) per capire performance e freschezza insieme."],
  ["Screening e gare", "Mesociclo", "Il blocco di 3-4 settimane.",
    "Fase di allenamento con un obiettivo, di solito 3-4 settimane (le prime in carico, l'ultima di scarico). Lo screening del mesociclo mostra il trend su tutto il blocco: utile per capire se hai spostato la qualità che volevi."]
];

// Guida all'app: [titolo, riga breve, spiegazione HTML]. Si tocca per leggere tutto.
const METIS_LONG = `<p style="font-size:16px;font-weight:600;color:var(--txt)">«Chi non pianifica è destinato a fallire.»</p>
<p>Nella cultura greca, <i>Mētis</i> rappresenta l'intelligenza strategica, la saggezza pratica e la capacità di prevedere, adattarsi e scegliere la strada migliore per raggiungere un obiettivo.</p>
<p>Da questa filosofia nasce <b>Metis Performance</b>. Un'app che non vuole dirti come allenare e non vuole sostituirsi all'esperienza, alle competenze e alle decisioni dell'allenatore. Vuole essere il tuo alleato, in pista, in palestra e fuori dal campo.</p>
<p>Uno strumento pensato per chi allena un singolo atleta o un'intera squadra e vuole avere tutto sotto mano: pianificare e programmare con semplicità, monitorare il lavoro svolto, analizzare il percorso e organizzare ciò che verrà.</p>
<p>Perché dietro ogni prestazione ci sono delle scelte. Dietro ogni obiettivo c'è un percorso. E dietro ogni grande risultato c'è una strategia.</p>
<p style="font-weight:600;color:var(--txt)">Pianifica. Programma. Monitora. Analizza. Adatta.</p>
<p>Le decisioni restano tue. <b>Metis ti aiuta a renderle migliori.</b> Per costruire, giorno dopo giorno, insieme ai tuoi atleti, la migliore versione di voi stessi.</p>
<p style="font-style:italic;color:var(--txt)">Questo è Metis Performance.<br>Intelligenza nella pianificazione. Strategia nell'allenamento. Visione nella performance.</p>`;
const GUIDA = [
  ["Cos'è Metis Performance", "La filosofia e lo scopo dell'app", METIS_LONG],
  ["Come funziona l'app", "Panoramica in 30 secondi",
    "Metis Performance replica il tuo Excel di programmazione velocità in un'app. Come allenatore hai: <b>Squadra</b> (colpo d'occhio), <b>Atleti</b> (scheda con PB, massimali, test), <b>Programma</b> (pista, palestra, piano annuale), <b>Analisi/Test</b> (calcolatori e batteria di test), <b>Monitoraggio</b> (screening, carico, infortuni, prevenzione), <b>Gare</b> e <b>Librerie</b> di esercizi con video.<br><br>I dati anagrafici, PB, massimali, test e infortuni stanno nel <b>database</b> (condiviso tra gli allenatori). I programmi e i calcoli restano per ora salvati sul dispositivo."],
  ["Oggi (allenatore)", "La giornata della squadra in una pagina",
    "In alto la percentuale di allenamenti fatti e chi è <b>da gestire</b> (fastidio o prontezza bassa). Poi i riquadri <b>Diario</b> e <b>Allenamento</b> con i nomi: <b>verde</b> = fatto, <b>giallo</b> = da fare (½ = ha fatto solo una parte). Sotto gli <b>allenamenti in più</b> di oggi, il <b>programma madre</b> del giorno (tutte le sedute, anche doppie) e gli <b>allenamenti personalizzati</b> di chi oggi fa qualcosa di diverso. Tocca il madre per il dettaglio completo: riscaldamento in ordine con ogni esercizio, pliometria, esercizi speciali, core e lavori. Il <b>Riepilogo</b> raccoglie tempi e RPE di chi ha chiuso, anche dei giorni passati (‹ ›)."],
  ["Allenamenti in più", "Quello che l'atleta fa oltre al programma",
    "L'atleta lo segna da <b>Oggi → «➕ Ho fatto un allenamento in più»</b>: corsa, pista, palestra, bici, nuoto. Può scriverlo a mano o caricare il <b>file dell'orologio</b> (.fit/.tcx): a modulo vuoto l'app lo compila da sola (km, passo, ripetute e tempi) e l'atleta conferma. Gli allenamenti in più contano nel <b>carico</b> (RPE × minuti) ma non nelle presenze; le ripetute entrano nell'<b>Andamento pista</b> segnate ➕. L'allenatore li vede nel <b>Calendario squadra</b> (bordo verde ＋) e in <b>Monitoraggio → Allenamenti in più</b>."],
  ["Frequenza cardiaca (orologio)", "Ripetute, picco, recupero",
    "Dal file dell'orologio l'app trova le <b>ripetute</b> (dai giri o dal GPS) e per ognuna calcola la FC <b>media</b> e di <b>picco</b> e il <b>recupero</b>: quanti battiti scendono dopo 1′ e alla ripartenza. A parità di passo, se la FC scende l'atleta è più in forma. L'allenatore vede tutti i numeri; l'atleta una versione più semplice. In <b>Andamento pista</b> c'è lo storico della FC seduta per seduta."],
  ["Squadra", "Il colpo d'occhio giornaliero",
    "La schermata iniziale dell'allenatore: per ogni atleta vedi lo stato (verde/giallo/rosso) da ACWR, forma, prontezza e aderenza, gli alert (asimmetrie, diario non compilato, sedute saltate) e la settimana di allenamento. Serve a capire in un attimo chi seguire."],
  ["Atleti e scheda", "Anagrafica, PB, massimali, test",
    "In <b>Atleti</b> aggiungi gli atleti e apri la loro <b>scheda</b>. Trovi: dati anagrafici, <b>🏆 PB in gara</b> (dai risultati delle Gare) e <b>🏋 PB in allenamento</b> (dai test sprint e dalle sedute di pista), <b>massimali di forza</b> e <b>salti/test</b>. Puoi aggiungere/eliminare voci; tutto si salva nel database."],
  ["Programma — Pista", "I mesocicli di corsa",
    "Imposti la settimana di pista (giorni × settimane) con le ripetute, i target di tempo e il riscaldamento (attivazione, mobilità, andature, ostacoli). Il mesociclo arriva dal Piano & Picco; nella settimana di scarico il volume cala in automatico. Il volume è la somma dei metri."],
  ["Programma — Palestra", "Forza, VBT e scarico",
    "Costruisci le sedute di forza: esercizi, serie, rep, %1RM (il peso si calcola dal massimale), TUT e velocità VBT target. Nella settimana di scarico i carichi degli esercizi con massimale scendono al 60% (modificabile) e la card diventa gialla."],
  ["Piano, Periodizzazione, Template", "La stagione",
    "<b>Piano & Picco</b>: pianifichi i picchi verso le gare importanti e vedi i grafici volume/intensità. <b>Periodizzazione</b>: la guida ai blocchi (AA, forza max, conversione, mantenimento). <b>Template microcicli</b>: schemi di settimana-tipo pronti."],
  ["Analisi e Test", "I calcolatori e la batteria",
    "La pagina <b>Test</b> è l'organizzatore: scegli l'atleta, premi <b>＋ Nuovo test</b> e scegli cosa fare (Prevenzione, CMJ/SJ, Sprint, Profilo F-V sprint, Drop Jump & RSI, Traino, Stima 1RM, Profilo F-V salti). In ogni test c'è <b>📖 Come si fa</b> (spiegazione passo-passo + video) e il pulsante per <b>salvare</b>: i risultati entrano nella scheda e nella progressione. Trovi anche il protocollo consigliato (ogni 8 settimane)."],
  ["Monitoraggio — Screening", "Come reagisce l'atleta",
    "Scegli l'atleta e vedi due riquadri, <b>Settimana</b> e <b>Mesociclo</b>: sedute, volume pista, VBT, gare, e i <b>tempi per distanza</b> con la variazione (verde = migliora). Un verdetto riassume l'andamento, con anche carico e freschezza (ACWR, forma, prontezza)."],
  ["Monitoraggio — Carico e forma", "ACWR, fitness, fatica",
    "Il carico di ogni seduta (RPE × durata) costruisce fitness (CTL), fatica (ATL) e forma (TSB). L'<b>ACWR</b> (carico recente ÷ abituale) dice se stai aumentando troppo in fretta: zona ideale 0.8-1.3, sopra 1.5 rischio. Colorato verde/giallo/rosso."],
  ["Infortuni e Prevenzione", "Registro e asimmetrie",
    "In <b>Infortuni</b> registri fastidi/infortuni (zona, lato, tipo, gravità, durata, stato) e li segni risolti; puoi segnalarne uno anche durante la seduta. In <b>Prevenzione</b> inserisci i test di asimmetria dx/sx (caviglia, hamstring, anca, salto monopodalico): l'app calcola la % e ti dice cosa fare sul lato debole, con gli esercizi (Nordic, Copenhagen…)."],
  ["Gare", "Risultati e calendario",
    "Con <b>＋ Registra risultato</b> segni data, distanza, tempo, vento, posizione: aggiorna in automatico il <b>PB in gara</b> dell'atleta e compare nello screening. Sotto trovi il calendario delle gare in programma."],
  ["Librerie e Diario", "Esercizi con video, benessere",
    "Le <b>Librerie</b> (Sala, Mobilità, Pliometria, Video) raccolgono gli esercizi con muscoli, indicazioni e video che si aprono dentro l'app. Il <b>Diario</b> raccoglie il benessere quotidiano degli atleti (sonno, stress, dolori, energia) da cui nasce la prontezza."]
];
function apriGuida(i) {
  const [t, , dett] = GUIDA[i];
  mostraFoglio(`
    <div class="foglio-top"><h3>${t}</h3>
      <button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
    <div style="font-size:15px;line-height:1.7">${dett}</div>`);
}

function vistaAiuto() {
  let h = `<div class="card"><h3>Guida e glossario</h3>
    <p class="et" style="margin-top:2px">Come si usa l'app, spiegata sezione per sezione, e tutti i termini/acronimi. Tocca una voce per leggere tutto.</p></div>
    ${S.utente ? `<button class="btn btn-2" style="margin-bottom:12px" onclick="setOnboarding('tour')">▶ ${S.utente.ruolo === "coach" ? "Rivedi il tutorial allenatore" : "Rivedi il tutorial"}</button>` : ""}
    <p class="sez">Guida all'app</p>
    ${GUIDA.map(([t, breve], i) => `<div class="lib-row" onclick="apriGuida(${i})">
      <div style="flex:1;min-width:0"><div style="font-weight:600">${t}</div>
        <div class="et" style="margin-top:1px">${breve}</div></div>
      <span class="freccia">›</span></div>`).join("")}
    <p class="sez" style="margin-top:16px">Glossario</p>`;
  let sez = null;
  GLOSSARIO.forEach(([s, t, breve], i) => {
    if (s !== sez) { h += `<p class="sez">${s}</p>`; sez = s; }
    h += `<div class="lib-row" onclick="apriGlossario(${i})">
      <div style="flex:1;min-width:0"><div style="font-weight:600">${t}</div>
        <div class="et" style="margin-top:1px">${breve}</div></div>
      <span class="freccia">›</span></div>`;
  });

  // Tabella semaforo ACWR (come nella Legenda dell'Excel)
  const acwr = [
    ["&lt; 0.80", "Carico basso: rischio sotto-stimolo. Puoi aumentare gradualmente.", "var(--verde)"],
    ["0.80 – 1.30", "Zona ottimale: progressione sicura del carico.", "var(--verde)"],
    ["1.31 – 1.50", "Attenzione: carico in rapida salita. Occhio a fatica e sensazioni.", "var(--giallo)"],
    ["&gt; 1.50", "Rischio infortunio alto: scarica / riduci il carico.", "var(--rosso)"]
  ];
  h += `<p class="sez">Semaforo ACWR</p>
    <div class="card">${acwr.map(([v, d, c]) => `
      <div style="display:flex;gap:10px;padding:7px 0;border-bottom:1px solid var(--line)">
        <b style="color:${c};min-width:78px">${v}</b>
        <span style="font-size:13px;color:var(--txt2)">${d}</span></div>`).join("")}
      <p class="et" style="margin-top:8px">L'ACWR nel monitoraggio è colorato con questi stessi livelli.</p>
    </div>`;
  return h;
}

function apriGlossario(i) {
  const [, t, , dett] = GLOSSARIO[i];
  mostraFoglio(`
    <div class="foglio-top"><h3>${t}</h3>
      <button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
    <p style="font-size:15px;line-height:1.7">${dett}</p>`);
}

// ---------- onboarding atleta: dati → personali → tutorial guidato ----------
// Testo introduttivo (prima schermata del tutorial)
const METIS_INTRO = `<b style="font-size:18px">«Chi non pianifica è destinato a fallire.»</b><br><br>
Nella cultura greca, <i>Mētis</i> rappresenta l'intelligenza strategica, la saggezza pratica e la capacità di prevedere e scegliere la strada migliore.<br><br>
Da questa filosofia nasce <b>Metis Performance</b>: non per sostituire l'allenatore, non per dirti come allenare, ma per essere il tuo alleato nella <b>pianificazione</b>, nella <b>programmazione</b> e nel <b>monitoraggio</b> dell'allenamento.<br><br>
Le decisioni restano tue. <b>Metis ti aiuta a renderle migliori.</b>`;
// ogni passo: [icona, titolo, testo, come(array how-to), demo(chiave mockup)]
const TOUR = [
  ["", "Metis Performance", METIS_INTRO, [], ""],
  ["◧", "Oggi — le tue sedute", "Nella pagina <b>Oggi</b> trovi l'allenamento del giorno preparato dall'allenatore (pista, palestra o <b>bici</b>), col <b>focus del giorno</b>. Dentro trovi il <b>riscaldamento in ordine</b> (con le andature), la <b>pliometria</b>, gli <b>esercizi speciali</b> e il lavoro con i <b>tempi da fare</b> calcolati dal tuo PB. Segna i tempi o le serie e <b>chiudi con durata e RPE</b>. Se l'allenatore ti ha preso i tempi col cronometro li trovi <b>già scritti</b>: tu li controlli e metti solo l'RPE.", ["Apri la card di oggi e leggi il focus", "Segna i tempi/serie (o controlla quelli del coach)", "Chiudi con durata e RPE"], "oggi"],
  ["✎", "Diario — ogni giorno", "Ogni mattina compila il <b>Diario</b> (sonno, stress, dolori, energia): bastano 30 secondi e aiuta l'allenatore a dosare il carico. Se hai un <b>fastidio</b> segnalalo: all'allenatore arriva subito l'avviso. Sii onesto, il punteggio non lo vedi tu.", ["Dai un voto 1-5 a ogni voce", "Segnala i fastidi (l'allenatore lo sa subito)", "30 secondi ogni mattina"], "diario"],
  ["➕", "Allenamenti in più", "Hai fatto qualcosa <b>oltre al programma</b> (una corsa, pista, palestra, bici, nuoto)? Da <b>Oggi</b> tocca «➕ Ho fatto un allenamento in più». Scrivi cosa hai fatto, oppure <b>carica il file dell'orologio</b>: se il modulo è vuoto <b>si compila da solo</b> (km, passo, ripetute e tempi) e tu confermi con «✓ Sì, è questo». Se hai già scritto tutto, il file aggiunge solo i tempi e la frequenza.", ["Oggi → «➕ Ho fatto un allenamento in più»", "Scrivi tu o carica il file dell'orologio (.fit / .tcx)", "Controlla e conferma: «✓ Sì, è questo · salva»"], "extra"],
  ["❤️", "Frequenza cardiaca dall'orologio", "Dentro una seduta di pista (o in un allenamento in più) puoi caricare il <b>file dell'orologio</b>. L'app trova da sola le <b>ripetute</b> e ti mostra il grafico: per ogni ripetuta la FC e <b>quanto scendono i battiti</b> dopo 1′ di recupero e alla ripartenza. Più scendono, meglio recuperi.", ["Seduta di pista → «⌚ Carica il file dell'orologio»", "Le ripetute si trovano da sole", "Tocca una ripetuta: FC e recupero"], "orologio"],
  ["✓", "Allenamenti svolti e il mio andamento", "In <b>Allenamenti svolti</b> rivedi tutto quello che hai fatto (anche gli allenamenti in più: toccali per il grafico). In <b>Il mio andamento</b> vedi come migliorano i tuoi tempi distanza per distanza e i carichi in palestra. Le ripetute fatte negli allenamenti in più sono segnate con ➕.", ["«Allenamenti svolti»: tutto lo storico", "«Il mio andamento»: tempi e carichi nel tempo", "➕ = ripetute di un allenamento in più"], "andamento"],
  ["◉", "I miei dati e i personali", "In <b>I miei dati</b> ci sono la tua anagrafica e i tuoi <b>PB (personali)</b>. Tienili aggiornati: dai tuoi PB l'app calcola i <b>tempi da fare</b> in allenamento, su misura per te.", ["Controlla anagrafica e PB", "Aggiungi i tuoi personali", "Dai PB escono i tempi da fare"], "profilo"],
  ["★", "Gare — i tuoi risultati", "In <b>Gare</b> vedi le prossime gare e registri i tuoi risultati con «＋ Registra risultato»: il tempo aggiorna in automatico il tuo <b>PB in gara</b> (distinto da quello fatto in allenamento).", ["Guarda le prossime gare", "«＋ Registra risultato» dopo la gara", "Il tempo aggiorna il PB in gara"], "gare"],
  ["▦", "Calendario e Presenze", "Nel <b>Calendario</b> vedi il programma della settimana giorno per giorno (e puoi aprire anche i giorni passati); in <b>Presenze</b> quanti allenamenti hai fatto sul totale programmato.", ["Vedi il programma della settimana", "Controlla le presenze del mese"], "calendario"],
  ["▤", "Librerie con i video", "In <b>Librerie</b> (Sala, Mobilità, Pliometria, Video) trovi gli esercizi spiegati, con i video che si aprono dentro l'app: usale quando non ricordi un esercizio.", ["Scegli la libreria giusta", "Tocca un esercizio", "Il video si apre nell'app"], "video"],
  ["⚙", "Impostazioni e notifiche", "In <b>Impostazioni</b> attivi le <b>notifiche</b>: se a mezzogiorno non hai ancora compilato il diario ti arriva un promemoria sul telefono. Su iPhone prima <b>aggiungi l'app alla schermata Home</b> e aprila da lì.", ["Impostazioni → «🔔 Attiva le notifiche»", "Su iPhone: prima «Aggiungi a Home»"], ""],
  ["✉", "Scrivi a Metis", "In fondo al menu c'è <b>Scrivi a Metis</b>: mandi un messaggio diretto ad Ale per segnalare un <b>errore</b> dell'app o <b>migliorie</b> che si possono apportare (o se vuoi mandare un <b>saluto</b>… ma ti costerà una pizza 🍕).", ["Segnala un bug o cosa non va", "Proponi un'idea per migliorare", "…o un saluto (offri la pizza 🍕)"], "metis"],
  ["?", "Guida e glossario", "Non sai cosa vuol dire un termine (RSI, ACWR, TUT…)? È tutto spiegato in <b>Guida e glossario</b>. Puoi rivedere questo tutorial da lì quando vuoi. Buon allenamento! 💪", ["Cerca un termine che non conosci", "Rivedi questo tutorial quando vuoi"], "guida"]
];
// Tutorial ALLENATORE (per i tecnici che aggiungi)
const TOUR_COACH = [
  ["", "Metis Performance", METIS_INTRO, [], ""],
  ["📅", "Oggi — la giornata della squadra", "La prima pagina è <b>Oggi</b>. In alto la percentuale di allenamenti fatti e chi è <b>da gestire</b> (fastidi, prontezza bassa). Poi due riquadri con i <b>nomi</b>: <b>Diario</b> e <b>Allenamento</b>, <b style=\"color:#2f9e52\">verde</b> = fatto, <b style=\"color:#d99a00\">giallo</b> = da fare. Tocca un nome per la scheda dell'atleta.", ["In alto: % fatti e chi è da gestire", "Nomi verdi = fatto · gialli = da fare", "Tocca un nome per aprire l'atleta"], "oggicoach"],
  ["📋", "Programma madre e personalizzati", "In fondo a <b>Oggi</b> trovi il <b>programma madre</b> del giorno (pista, palestra, bici, anche le doppie sedute) e sotto gli <b>allenamenti personalizzati</b> di chi oggi fa qualcosa di diverso. <b>Tocca il madre</b>: si apre tutto, il riscaldamento <b>in ordine con ogni esercizio</b> (andature, mobilità…), la pliometria, gli esercizi speciali e i lavori. Tocca un personalizzato per la giornata completa di quell'atleta.", ["Tocca il madre: riscaldamento esercizio per esercizio", "Pliometria, speciali, lavori in pista/palestra", "Personalizzati: la giornata di quell'atleta"], "oggicoach"],
  ["📋", "Riepilogo del giorno", "Il pulsante <b>«Riepilogo di oggi»</b> raccoglie tempi, esercizi e RPE di chi ha chiuso la seduta, più gli allenamenti in più. Con <b>‹ ›</b> o la data rivedi anche i <b>giorni passati</b>. Fino alle 7 del mattino ti mostra ancora la giornata di ieri.", ["Oggi → «📋 Riepilogo di oggi»", "‹ › per i giorni passati", "Tempi, RPE, fastidi di tutti"], "riepilogo"],
  ["⏱", "Cronometro dal vivo", "Dalla pagina <b>Oggi</b>, con <b>«Start allenamento»</b>, apri il cronometro di gruppo. Scegli <b>da ripetuta</b> (ogni atleta ha il suo STOP) o <b>da serie/batteria</b> (partono insieme, batti i passaggi e assegni l'ordine d'arrivo). A fine allenamento i <b>tempi vanno sulla giornata di ogni atleta</b>, che li conferma e mette l'RPE.", ["Oggi → «Start allenamento»", "Ripetuta (STOP per atleta) o serie (passaggi)", "I tempi arrivano all'atleta da confermare"], "cronometro"],
  ["◧", "Squadra e Atleti", "La schermata <b>Squadra</b> ti mostra ogni atleta con lo stato (verde/giallo/rosso) da carico, forma, prontezza e aderenza. In <b>Atleti</b> aggiungi gli atleti (nome + email), apri la scheda con PB, massimali, test e il <b>Report PDF</b>. Col flag <b>«Online»</b> gli atleti seguiti da remoto finiscono in una scheda a parte; puoi segnare anche chi fa <b>solo palestra</b>.", ["Colori verde/giallo/rosso = stato", "«＋ Nuovo atleta»: nome + email", "Flag «Online» e «solo palestra»"], "squadra"],
  ["▦", "Programma madre: mesocicli", "In <b>Programma → Pista/Palestra</b> scrivi il programma UNA volta per tutto il gruppo: distanze e % (i tempi escono dal PB di ciascuno) o esercizi e %1RM (il peso dal massimale). Si apre sul <b>mesociclo in corso</b>; quelli finiti sono in <b>«📦 Mesocicli terminati»</b>. Fino a <b>12 giorni</b> per mesociclo (anche doppie sedute), giorno in <b>bici</b>, <b>strada/trail con dislivello</b>, <b>copia</b> un mesociclo. Si salva da solo.", ["Si apre sul mesociclo in corso", "Fino a 12 giorni · bici · copia mesociclo", "«📦 Mesocicli terminati» per lo storico"], "mesocicli"],
  ["🔥", "Riscaldamento, pliometria, speciali", "Dentro ogni giorno del programma scegli il <b>riscaldamento</b> (le parti in ordine: corsa, andature, mobilità… prese dalla pagina <b>Riscaldamento</b> dove crei i tuoi protocolli), la <b>pliometria</b>, il <b>core</b> e gli <b>esercizi speciali</b> (dalla libreria Esercizi speciali). L'atleta li trova nella sua seduta, in ordine.", ["Programma → Riscaldamento: i tuoi protocolli", "Nel giorno: plio, core, esercizi speciali", "L'atleta li vede in ordine nella seduta"], "programma"],
  ["✎", "Su misura: singolo e gruppo", "Dal dettaglio di un atleta puoi <b>spostargli i giorni</b>, <b>adattargli il contenuto</b> o dargli un <b>programma personale</b> (solo per lui). Con <b>Adatta di gruppo</b> cambi i carichi di tutti in un'unica griglia. <b>Template microcicli</b> e <b>Piano e picco</b> ti aiutano a costruire la stagione verso la gara.", ["Sposta i giorni / adatta il singolo", "«Adatta di gruppo»: tutti in una griglia", "Template e Piano e picco per la stagione"], "adatta"],
  ["▦", "Calendario squadra", "In <b>Calendario squadra</b> vedi la settimana di tutti: un quadratino per seduta, colorato quando è fatta. I quadratini col <b>bordo verde ＋</b> sono gli <b>allenamenti in più</b>: toccali per vedere cosa ha fatto l'atleta, col grafico della frequenza se ha caricato il file.", ["Un quadratino per seduta", "Bordo verde ＋ = allenamento in più", "Tocca per i dettagli e la FC"], "calsquadra"],
  ["❤️", "Frequenza cardiaca (orologio)", "Quando un atleta carica il file dell'orologio, tu vedi il <b>grafico completo</b> con le ripetute, la FC di picco e media, e il recupero (battiti dopo 1′ e alla ripartenza). Con <b>«Come lo vede l'atleta»</b> vedi la versione semplice che vede lui (senza i numeri che creano ansia).", ["Grafico, ripetute, FC picco e media", "Recupero dopo 1′ e alla ripartenza", "«Come lo vede l'atleta»: la sua versione"], "orologio"],
  ["◍", "Monitoraggio", "In <b>Monitoraggio</b>: <b>Screening</b>, <b>Andamento pista</b> (tempi per distanza, con la FC media e le ripetute degli allenamenti in più segnate ➕), <b>Andamento palestra</b>, <b>Carico e forma</b> (ACWR, TSB: contano anche gli allenamenti in più), <b>Presenze</b>, <b>Diario</b>, <b>Infortuni</b> e la nuova voce <b>Allenamenti in più</b> (chi, quanti km, minuti, RPE e FC media).", ["Andamento pista con FC e ➕ in più", "Carico e forma: ACWR / TSB", "«Allenamenti in più»: km, minuti, FC"], "monitoraggio"],
  ["◭", "Analisi e Test", "In <b>Analisi</b> trovi Velocità target, Profilo F-V, Stima 1RM, Traino, Monitoraggio VBT, Drop Jump/RSI, i test del mezzofondo (lattato, velocità critica, ritmi) e la batteria Test. Ogni test ha «Come si fa» con video.", ["Profilo F-V, Velocità target, VBT…", "Test mezzofondo: lattato, velocità critica", "Ogni test ha «come si fa» col video"], "analisi"],
  ["🔔", "Notifiche — non ti sfugge nulla", "La <b>campanella</b> ti avvisa quando un atleta segnala un <b>fastidio</b>, o ha un <b>calo di condizione</b> o l'<b>ACWR</b> fuori range. Un doppio controllo oltre ai cruscotti.", ["Avviso se un atleta ha un fastidio", "O un calo di condizione / ACWR alto", "«✓ Visto» per gestirli"], "notifiche"],
  ["🧑‍🏫", "Allenatori e Gare", "In <b>Allenatori</b> aggiungi gli altri tecnici della società. In <b>Gare</b> metti il calendario gare per gruppo: i risultati degli atleti aggiornano i loro PB in gara.", ["«Allenatori»: aggiungi i tecnici", "«Gare»: calendario e risultati"], ""],
  ["⇅", "Report ed Export", "Il <b>Report settimanale</b> riassume la settimana della squadra. Nel dettaglio atleta c'è il <b>Report PDF completo</b> (storico test, grafici, programma per mesociclo); in <b>Import/Export</b> il backup e il Report Excel.", ["Report settimanale della squadra", "Report PDF completo dell'atleta", "Export Excel e backup"], "report"],
  ["✉", "Scrivi a Metis", "In fondo al menu c'è <b>Scrivi a Metis</b>: un messaggio diretto ad Ale per segnalare un <b>errore</b> dell'app o <b>migliorie</b> che si possono apportare (o se vuoi mandare un <b>saluto</b>… ma ti costerà una pizza 🍕).", ["Segnala un bug o cosa non va", "Proponi un'idea per migliorare", "…o un saluto (offri la pizza 🍕)"], "metis"],
  ["?", "Guida e glossario", "Dubbi su un termine (ACWR, RSI, TUT…)? È tutto in <b>Guida e glossario</b>, dove puoi anche rivedere questo tutorial. Buon lavoro! 💪", ["Tutti i termini spiegati semplici", "Rivedi il tutorial da qui"], "guida"]
];
function _tourCorrente() { return (S.utente && S.utente.ruolo === "coach") ? TOUR_COACH : TOUR; }
function setOnboarding(fase) { S.onboarding = fase; S.tourStep = 0; S.tutI = {}; if (fase !== "tour") S.modificaDati = null; disegna(); window.scrollTo(0, 0); }
function tourAvanti() { if (S.tourStep < _tourCorrente().length - 1) { S.tourStep++; S.tutI = {}; disegna(); window.scrollTo(0, 0); } else tourFine(); }
function tourIndietro() { if (S.tourStep > 0) { S.tourStep--; S.tutI = {}; disegna(); window.scrollTo(0, 0); } }
function tourFine() {
  if (S.utente && S.utente.ruolo === "coach") { try { localStorage.setItem("metis_tut_coach", "1"); } catch (e) { } }
  try { localStorage.setItem(_avvChiave("tut2"), "1"); } catch (e) { }   // visto il tutorial nuovo → niente avviso
  S.onboarding = null; S.tourStep = 0; S.vista = (S.utente && S.utente.ruolo === "coach") ? "squadra" : "oggi"; disegna(); window.scrollTo(0, 0);
}
// ---------- AVVISI ALL'APERTURA (una sola volta per utente) ----------
// 1) Auguri di buon anno: solo dal 1° al 7 gennaio 2027.  2) «C'è il nuovo tutorial» (v3.55): una volta sola.
function _avvChiave(k) { const u = S.utente || {}; return "metis_visto_" + k + "_" + (u.id || u.atletaId || u.ruolo || "demo"); }
function _avvVisto(k) { try { return !!localStorage.getItem(_avvChiave(k)); } catch (e) { return true; } }
function _avvSegna(k) { try { localStorage.setItem(_avvChiave(k), "1"); } catch (e) { } }
function _avvisiAvvio() {
  if (S._avvisiFatti || !S.utente || S.onboarding || S.recupero || S.curiosando) return;
  const v = $("velo"); if (v && v.classList.contains("on")) return;
  S._avvisiFatti = true;
  setTimeout(() => {
    const v2 = $("velo"); if (!S.utente || S.onboarding || (v2 && v2.classList.contains("on"))) { S._avvisiFatti = false; return; }
    const oggi = (typeof oggiISO === "function") ? oggiISO() : "";
    if (oggi >= "2027-01-01" && oggi <= "2027-01-07" && !_avvVisto("auguri2027")) { _avvSegna("auguri2027"); mostraAuguri(); return; }
    if (!_avvVisto("tut2")) { _avvSegna("tut2"); mostraNuovoTutorial(); }
  }, 700);
}
function mostraAuguri() {
  mostraFoglio(`<div style="text-align:center;padding:6px 2px 2px">
      <div style="font-size:46px;line-height:1">🎉</div>
      <h3 style="margin:8px 0 2px;font-size:21px">Buon anno da Metis!</h3>
      <p class="et" style="margin:0">Un 2026 di allenamenti alle spalle, un 2027 tutto da correre.</p></div>
    <div class="card" style="margin-top:12px;line-height:1.6;font-size:14.5px">
      <p style="margin:0 0 10px">A breve arriveranno <b>nuovi aggiornamenti</b> dell'app e soprattutto… la <b>pubblicazione di Metis</b>! 🚀</p>
      <p style="margin:0 0 10px">E la notizia più bella: per <b>tutti gli atleti e i coach</b> l'app sarà <b>gratis</b>. Che paraculi che siamo 😏</p>
      <p style="margin:0">Se avete <b>modifiche</b> da fare o <b>migliorie</b> da proporre, scrivetemi in privato così le salvo (anche da «✉️ Scrivi a Metis» nel menu).</p></div>
    <p style="text-align:center;font-size:16px;font-weight:600;margin:14px 0 4px">Buon 2027 e in bocca al lupo per la stagione! 🥷</p>
    <p class="et" style="text-align:center;margin:0 0 14px">— Ale · Metis Performance</p>
    <button class="btn" onclick="chiudiAuguri()">🥷 Crepi!</button>`);
}
function chiudiAuguri() {
  chiudiScheda();
  if (!_avvVisto("tut2")) { _avvSegna("tut2"); setTimeout(mostraNuovoTutorial, 250); }
}
function mostraNuovoTutorial() {
  const coach = S.utente && S.utente.ruolo === "coach";
  const cosa = coach
    ? "la nuova pagina <b>Oggi</b> (nomi verdi e gialli, programma madre e personalizzati), il <b>riepilogo</b> anche dei giorni passati, i <b>mesocicli</b>, la <b>frequenza cardiaca</b> dall'orologio, il <b>calendario squadra</b> e il monitoraggio degli <b>allenamenti in più</b>"
    : "gli <b>allenamenti in più</b> col file dell'orologio, la <b>frequenza cardiaca</b> delle ripetute, <b>il mio andamento</b>, gli allenamenti svolti e le <b>notifiche</b>";
  mostraFoglio(`<div style="text-align:center;padding:6px 2px 2px">
      <div style="font-size:44px;line-height:1">📖</div>
      <h3 style="margin:8px 0 2px;font-size:20px">C'è il nuovo tutorial!</h3></div>
    <p class="et" style="margin:12px 0 0;font-size:14.5px;line-height:1.6;color:var(--txt2)">Abbiamo rifatto la guida: ora spiega <b>tutto quello che c'è</b> in Metis, tra cui ${cosa}. Ci vogliono un paio di minuti, con le schermate da provare.</p>
    <button class="btn" style="margin-top:16px" onclick="chiudiScheda();setOnboarding('tour')">▶ Guardalo ora</button>
    <button class="btn btn-2" style="margin-top:8px" onclick="chiudiScheda()">Più tardi</button>
    <p class="et" style="text-align:center;margin:10px 0 0;color:var(--txt3)">Lo ritrovi sempre in «Guida e glossario».</p>`);
}

function vistaTutorial() {
  const TR = _tourCorrente();
  const step = TR[S.tourStep] || TR[0];
  const ic = step[0], tit = step[1], txt = step[2], come = step[3] || [], demo = step[4] || "";
  const n = TR.length, ultimo = S.tourStep === n - 1, primo = S.tourStep === 0;
  const coach = S.utente && S.utente.ruolo === "coach";
  const prog = Math.round(((S.tourStep + 1) / n) * 100);
  const visual = primo
    ? `<img src="icon-192.png" alt="logo" style="width:92px;height:92px;border-radius:22px;margin:2px auto 0;display:block;box-shadow:0 12px 32px rgba(0,0,0,.38)">`
    : (typeof _tutMock === "function" && demo ? `<div class="tut-anim" style="margin-top:6px">${_tutMock(demo)}</div>` : `<div style="font-size:56px;margin-top:6px">${ic}</div>`);
  const comeHTML = (come && come.length)
    ? `<div class="tut-come tut-anim"><div style="font-size:11px;font-weight:700;letter-spacing:.05em;color:var(--txt3);margin-bottom:6px">▶ COME SI FA</div><ol style="margin:0;padding-left:18px">${come.map(c => `<li>${c}</li>`).join("")}</ol></div>`
    : "";
  const punti = TR.map((_, i) => `<span style="width:7px;height:7px;border-radius:50%;background:${i === S.tourStep ? "var(--blu)" : "var(--line2,#e2e8f2)"}"></span>`).join("");
  return `${typeof _tutCSS === "function" ? _tutCSS() : ""}
  <div class="tut-wrap">
    <span class="tut-badge">${coach ? "Guida allenatore" : "Guida atleta"}</span>
    <div class="tut-prog" style="margin-top:12px"><i style="width:${prog}%"></i></div>
    <p style="font-size:11px;color:var(--txt3);margin:0 0 12px">Passo ${S.tourStep + 1} di ${n}</p>
    <h2 style="font-size:${primo ? "26" : "22"}px;margin:0 0 ${primo ? "12" : "10"}px">${primo ? "" : ic + " "}${tit}</h2>
    ${visual}
    <p style="font-size:${primo ? "14.5" : "15"}px;line-height:1.65;color:var(--txt2);max-width:460px;margin:16px auto 0;text-align:${primo ? "left" : "center"}">${txt}</p>
    ${comeHTML}
    <div style="display:flex;gap:8px;justify-content:center;margin:20px 0 0">${punti}</div>
    <div style="display:flex;gap:10px;max-width:420px;margin:16px auto 0;width:100%">
      ${S.tourStep > 0 ? `<button class="btn btn-2" onclick="tourIndietro()">‹ Indietro</button>` : ""}
      <button class="btn" onclick="tourAvanti()">${ultimo ? "Inizia! 🚀" : "Avanti ›"}</button>
    </div>
    <button class="link-indietro" style="margin-top:14px" onclick="tourFine()">Salta il tutorial</button>
  </div>`;
}

function vistaInArrivo(titolo, foglio) {
  return `<div class="card">
    <h3>${titolo}</h3>
    <p class="et" style="margin-top:6px">Questa parte si gestisce nell'Excel${foglio ? ` (foglio «${foglio}»)` : ""}: è il nostro file di riferimento per programmazione e analisi. I dati entreranno in app con l'import, quando collegheremo il database.</p>
    ${foglio ? `<div style="margin-top:12px;padding:10px 12px;background:var(--blu-bg);border-radius:var(--r)">
      <p style="font-size:12px;color:var(--blu)">📄 Excel · foglio «${foglio}»</p></div>` : ""}
  </div>`;
}

// (le viste dell'allenatore stanno in coach.js)

// ---------- disegno ----------
function disegnaMenu(menu) {
  return menu.map(m => {
    if (m.k) {
      let badge = "";
      if (m.k === "notifiche" && typeof notificheCoach === "function") {
        const n = notificheCoach().filter(x => x.imp).length;   // solo gli avvisi "Da gestire": la casella non è più sempre piena
        if (n) badge = ` <span style="background:#c0392b;color:#fff;border-radius:10px;padding:1px 7px;font-size:11px;margin-left:6px">${n}</span>`;
      }
      return `<a class="${S.vista === m.k ? "on" : ""}" onclick="${m.onclick || ("vai('" + m.k + "')")}">
        <span class="ic">${m.ic}</span>${m.l}${badge}</a>`;
    }
    const aperto = !!S.gruppi[m.g] || m.subs.some(s => s[0] === S.vista);
    return `<a class="gr" onclick="apriGruppo('${m.g}')">
        <span class="ic">${m.ic}</span><span style="flex:1">${m.g}</span>
        <span class="ic" style="font-size:12px">${aperto ? "▾" : "▸"}</span></a>
      ${aperto ? `<div class="sub">${m.subs.map(([k, l]) =>
        `<a class="${S.vista === k ? "on" : ""}" onclick="vai('${k}')">${l}</a>`).join("")}</div>` : ""}`;
  }).join("");
}

// auto-aggiornamento: se il telefono ha in memoria una versione VECCHIA dell'app (capita con le PWA tenute
// aperte in background per giorni), prende l'ultima da sola. Controlla: all'avvio, ogni volta che si TORNA
// sull'app (visibilitychange), e ogni 15 min mentre è aperta. Non interrompe un allenamento aperto: in quel
// caso rimanda il reload a quando l'atleta esce dalla seduta. Guardia in sessionStorage per non entrare in loop.
let _verThrottle = 0, _verPending = null;
// l'app è "occupata" (NON ricaricare ora, si perderebbero dati): allenamento aperto, oppure si sta
// scrivendo in un campo, oppure il diario è iniziato ma non ancora salvato.
function _appOccupato() {
  try {
    if (typeof S !== "undefined" && S.seduta) return true;                         // allenamento aperto
    if (typeof S !== "undefined" && S.cronoLive) return true;                      // cronometro di gruppo in corso (il reload lo azzererebbe)
    if (typeof S !== "undefined" && (S.risultatoGara || S.modificaDati || S.infortunio || S._metisBozza)) return true;   // modulo aperto non ancora salvato
    if (typeof _adattaTimers !== "undefined" && Object.keys(_adattaTimers).some(k => _adattaTimers[k])) return true;     // adattamento in salvataggio
    if (typeof _bundleSporco !== "undefined" && _bundleSporco) return true;        // modifiche del coach non ancora sul DB
    if (typeof document !== "undefined") {
      const ae = document.activeElement;
      if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.tagName === "SELECT" || ae.isContentEditable)) return true;   // sta digitando
    }
    const d = (typeof DEMO !== "undefined") && DEMO.diarioOggi;                     // diario compilato ma non salvato (atleta)
    if (d && d.salvato === false && (d.sonno_qualita != null || d.stress != null || d.dolori != null || d.energia != null || d.peso != null || (d.note && d.note.length))) return true;
  } catch (e) { }
  return false;
}
// salva al volo tutto il salvabile, poi ricarica: così l'aggiornamento non butta via l'ultima modifica.
async function _ricaricaInSicurezza(serverV) {
  try { sessionStorage.setItem("metis_reload_v", serverV); } catch (e) { }
  if (typeof flushDatiDB === "function") { try { await flushDatiDB(); } catch (e) { } }   // scrive subito il bundle del coach (solo se modificato)
  if (typeof flushAdattaDB === "function") { try { await flushAdattaDB(); } catch (e) { } } // adattamenti atleta in attesa
  if (typeof _codaFlush === "function") { try { await _codaFlush(); } catch (e) { } }       // svuota la coda sedute
  if (typeof _codaDiarioFlush === "function") { try { await _codaDiarioFlush(); } catch (e) { } }
  location.reload();
}
async function _controllaVersione(force) {
  try {
    if (typeof fetch !== "function" || typeof CONFIG === "undefined" || !CONFIG.versione) return;
    const now = Date.now();
    if (!force && now - _verThrottle < 60000) return;   // max 1 controllo al minuto
    _verThrottle = now;
    const r = await fetch("config.js?nc=" + now, { cache: "no-store" });
    if (!r || !r.ok) return;
    const t = await r.text();
    const m = t.match(/versione:\s*["']([^"']+)["']/);
    const serverV = m && m[1];
    if (!serverV || serverV === CONFIG.versione) return;   // già aggiornato
    let gia = false; try { gia = sessionStorage.getItem("metis_reload_v") === serverV; } catch (e) { }
    if (gia) return;                                        // già ricaricato per questa versione: niente loop
    if (_appOccupato()) { _verPending = serverV; return; }  // sta lavorando (allenamento/diario/sta scrivendo): rimanda
    await _ricaricaInSicurezza(serverV);
  } catch (e) { /* offline o errore: si resta com'è */ }
}
// applica un aggiornamento rimandato appena l'utente non sta più lavorando
function _applicaAggiornamentoSeInSospeso() {
  if (_verPending && !_appOccupato()) {
    const v = _verPending; _verPending = null;
    _ricaricaInSicurezza(v);
  }
}
// controlla gli aggiornamenti anche quando si TORNA sull'app (senza chiuderla) e a intervalli regolari
if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("visibilitychange", () => {
    // va in background: scrive SOLO le modifiche in sospeso (flushDatiDB non scrive nulla se non c'è niente di nuovo)
    if (document.hidden) {
      if (typeof flushDatiDB === "function") { try { flushDatiDB(); } catch (e) { } }
      if (typeof flushAdattaDB === "function") { try { flushAdattaDB(); } catch (e) { } }
    }
    else {
      _applicaAggiornamentoSeInSospeso(); _controllaVersione();
      // torna sull'app: se il programma è stato cambiato altrove (PC, altro allenatore) lo riprendo aggiornato
      if (typeof aggiornaBundleSeCambiato === "function" && S.utente && !_appOccupato()) {
        aggiornaBundleSeCambiato().then(nuovo => { if (nuovo && !_appOccupato()) disegna(); }).catch(() => { });
      }
    }
  });
  window.addEventListener("pagehide", () => { if (typeof flushDatiDB === "function") { try { flushDatiDB(); } catch (e) { } } });   // app chiusa/ricaricata: ultimo tentativo di salvataggio
}
if (typeof setInterval === "function") { setInterval(() => { _controllaVersione(); }, 15 * 60 * 1000); }
// nasconde lo splash d'avvio (logo + frase) alla prima renderizzazione reale della pagina
function _nascondiSplash() {
  const sp = (typeof document !== "undefined") ? document.getElementById("splash") : null;
  if (!sp || sp._via) return;
  sp._via = true;
  sp.classList.add("hide");
  setTimeout(() => { try { sp.remove(); } catch (e) { } }, 600);
}
function disegna() {
  const r = $("radice");
  _nascondiSplash();   // appena si vede qualcosa (login o app), lo splash sfuma
  // ricordo la posizione di scorrimento: rifacendo tutta la pagina il browser tornerebbe in cima.
  // La navigazione (vai, apriSeduta, tour…) fa window.scrollTo(0,0) DOPO disegna() e sovrascrive questo ripristino;
  // le modifiche in-place (compilo una casella e passo alla successiva) restano dov'erano → niente più salto in alto.
  const _scrollPrec = (typeof window !== "undefined") ? (window.scrollY || window.pageYOffset || 0) : 0;
  const _latoEl = (typeof $ === "function") ? $("lato") : null;   // scorrimento del menù laterale: da mantenere quando apro/chiudo un gruppo
  const _latoScroll = _latoEl ? _latoEl.scrollTop : 0;
  // scorrimento ORIZZONTALE delle tabelle (.p-scroll, es. settimane in «Adatta»): da mantenere quando cambio un peso coi +/−
  let _hScroll = [];
  try { _hScroll = Array.from(document.querySelectorAll("#radice .p-scroll")).map(el => el.scrollLeft || 0); } catch (e) { }
  if (S.recupero && typeof vistaNuovaPassword === "function") { r.innerHTML = vistaNuovaPassword(); return; }
  if (!S.utente) { r.innerHTML = vistaLogin(); return; }

  const coach = S.utente.ruolo === "coach";
  if (typeof _diarioAllinea === "function") _diarioAllinea();   // giorno cambiato / altro utente → diario di oggi a zero
  let menu = coach ? MENU_COACH : MENU_ATLETA;
  // atleta PRO: voce "Il mio programma" per auto-adattare il proprio programma
  if (!coach && typeof _puoAdattareSelf === "function" && _puoAdattareSelf()) {
    menu = MENU_ATLETA.slice();
    menu.splice(2, 0, { k: "mio-programma", ic: "✎", l: "Il mio programma", onclick: "apriAdattaSelf()" });
  }
  let corpo;
  if (S.onboarding === "tour") corpo = vistaTutorial();
  else if (S.vista === "scrivi-metis" && typeof vistaScriviMetis === "function") corpo = vistaScriviMetis();
  else if (S.utente.superAdmin && S.vista === "admin-societa" && typeof vistaSocietaAdmin === "function") corpo = vistaSocietaAdmin();
  else if (S.utente.superAdmin && S.vista === "admin-messaggi" && typeof vistaMessaggiMetis === "function") corpo = vistaMessaggiMetis();
  else if (S.modificaDati) corpo = vistaModificaDati();
  else if (S.infortunio) corpo = vistaInfortunioForm();
  else if (S.risultatoGara) corpo = vistaRisultatoGaraForm();
  else if (S.share && typeof vistaCondividi === "function") corpo = vistaCondividi();
  else if (S.seduta) corpo = vistaSeduta();
  else if (coach && S.cronoLive && typeof vistaCronoLive === "function") corpo = vistaCronoLive();
  else if (S.modEdit && typeof vistaModSeduta === "function") corpo = vistaModSeduta();
  else if (coach && S.spostaGiorni) corpo = vistaSpostaGiorni();
  else if (coach && S.adatta) corpo = vistaAdatta();
  else if (!coach && S.adatta && typeof _puoAdattareSelf === "function" && _puoAdattareSelf()) corpo = vistaAdatta();   // atleta pro: adatta il proprio programma
  else if (coach && S.sedSvolte) corpo = vistaSeduteSvolte();
  else if (coach && S.report) corpo = vistaReportAtleta();
  else if (coach && S.stampaProg && typeof vistaStampaProgramma === "function") corpo = vistaStampaProgramma();
  else if (coach && S.riepMeso && typeof vistaRiepilogoMeso === "function") corpo = vistaRiepilogoMeso();
  else if (coach && S.atletaSel && S.mostraScheda) corpo = vistaSchedaAtleta();
  else if (coach && S.atletaSel) corpo = vistaAtletaDettaglio();
  else if (coach && S.diarioAtleta) corpo = vistaDiarioAtleta();
  else if (coach && S.vista === "oggi") corpo = vistaOggiCoach();
  else if (coach && S.vista === "squadra") corpo = vistaSquadra();
  else if (coach && S.vista === "atleti") corpo = vistaAtleti();
  else if (coach && S.vista === "allenatori") corpo = vistaAllenatori();
  else if (coach && S.vista === "cal-squadra") corpo = vistaCalendarioSquadra();
  else if (coach && S.vista === "report") corpo = vistaReport();
  else if (coach && S.vista === "riscaldamento") corpo = vistaRiscaldamento();
  else if (coach && S.vista === "piano") corpo = vistaPiano();
  else if (coach && S.vista === "periodizzazione") corpo = vistaPeriodizzazione();
  else if (coach && S.vista === "pista") corpo = vistaProgrammaPista();
  else if (coach && S.vista === "palestra") corpo = vistaProgrammaPalestra();
  else if (coach && S.vista === "adatta") corpo = vistaAdattaScegli();
  else if (coach && S.vista === "adatta-gruppo" && typeof vistaAdattaGruppo === "function") corpo = vistaAdattaGruppo();
  else if (coach && S.vista === "vel-target") corpo = vistaVelocitaTarget();
  else if (coach && S.vista === "ritmi-mezzo") corpo = vistaRitmiMezzofondo();
  else if (coach && S.vista === "test-lattato") corpo = vistaTestLattato();
  else if (coach && S.vista === "critical-speed") corpo = vistaCriticalSpeed();
  else if (coach && S.vista === "riepilogo-test") corpo = vistaRiepilogoTest();
  else if (coach && (S.vista === "per-disciplina" || S.vista === "per-distanza")) corpo = vistaPerDistanza();
  else if (coach && S.vista === "notifiche") corpo = vistaNotifiche();
  else if (coach && S.vista === "guida-mezzi") corpo = vistaGuidaMezzi();
  else if (coach && S.vista === "guida-test") corpo = vistaGuidaTest();
  else if (coach && S.vista === "guida-mezzi-lanci") corpo = guidaMezziLanciHTML();
  else if (coach && S.vista === "esercizi-speciali") corpo = vistaEserciziSpeciali();
  else if (coach && S.vista === "profilo-attrezzo") corpo = vistaProfiloAttrezzo();
  else if (coach && S.vista === "periodizzazione-lanci") corpo = vistaPeriodizzazioneLanci();
  else if (coach && S.vista === "stima1rm") corpo = vistaStima1RM();
  else if (coach && S.vista === "traino") corpo = vistaTraino();
  else if (coach && S.vista === "fv") corpo = vistaProfiloFV();
  else if (coach && S.vista === "andamento-pista") corpo = vistaAndamentoPista();
  else if (coach && S.vista === "andamento-palestra") corpo = vistaAndamentoPalestra();
  else if (S.vista === "import-fc") {   // vecchia finestra a sé: ora la FC sta DENTRO la seduta → porto all'andamento pista in modalità Frequenza
    S.vista = coach ? "andamento-pista" : "andamento";
    if (typeof andaPistaState !== "undefined") { andaPistaState.fc = true; andaPistaState.seg = false; andaPistaState.fk = false; }
    corpo = coach ? vistaAndamentoPista() : vistaAndamentoAtleta();
  }
  else if (coach && S.vista === "fv-sprint") corpo = vistaProfiloFVSprint();
  else if (coach && S.vista === "dropjump") corpo = vistaDropJump();
  else if (coach && S.vista === "cmj") corpo = vistaCMJ();
  else if (coach && S.vista === "sprint-test") corpo = vistaSprintTest();
  else if (coach && S.vista === "test-lanciato") corpo = vistaTestLanciato();
  else if (coach && S.vista === "vbt") corpo = vistaMonitoraggioVBT();
  else if (coach && S.vista === "test") corpo = vistaTest();
  else if (coach && S.vista === "template") corpo = vistaTemplate();
  else if (coach && S.vista === "screening") corpo = vistaScreening();
  else if (coach && S.vista === "carico") corpo = vistaCarico();
  else if (coach && S.vista === "infortuni") corpo = vistaInfortuni();
  else if (coach && S.vista === "prevenzione") corpo = vistaPrevenzione();
  else if (coach && S.vista === "presenze") corpo = vistaPresenzeCoach();
  else if (coach && S.vista === "diario-c") corpo = vistaDiarioCoach();
  else if (coach && S.vista === "extra-c" && typeof vistaExtraMonitor === "function") corpo = vistaExtraMonitor();
  else if (coach && S.vista === "dati") corpo = vistaImportExport();
  else if (!coach && S.vista === "oggi") corpo = vistaOggi();
  else if (!coach && S.vista === "calendario") corpo = vistaCalendario();
  else if (!coach && S.vista === "svolti") corpo = vistaMieiAllenamenti();
  else if (!coach && S.vista === "diario") corpo = vistaDiario();
  else if (!coach && S.vista === "io") corpo = vistaIo();
  else if (!coach && S.vista === "presenze") corpo = vistaPresenze();
  else if (!coach && S.vista === "impostazioni") corpo = vistaImpostazioni();
  else if (!coach && S.vista === "andamento") corpo = vistaAndamentoAtleta();
  else if (LIB[S.vista]) corpo = vistaLibreria(LIB[S.vista][0], LIB[S.vista][1]);
  else if (S.vista === "lib-video") corpo = vistaLibreriaVideo();
  else if (S.vista === "gare") corpo = vistaGare();
  else if (S.vista === "aiuto") corpo = vistaAiuto();
  else corpo = vistaInArrivo(titoloVista(S.vista, menu), DA_EXCEL[S.vista]);

  const oggi = new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });

  r.innerHTML = `
    <div class="ombra" id="ombra" onclick="apriMenu()"></div>
    <aside class="lato" id="lato">
      <div style="padding:0 12px 6px"><div style="font-size:19px;font-weight:600">${CONFIG.nome}</div>
        <div style="font-size:12px;color:var(--txt3)">${S.utente.nome}</div></div>
      <div class="tit">${coach ? "Allenatore" : "Atleta"}</div>
      ${disegnaMenu(menu)}
      ${S.utente.superAdmin ? `<div class="tit">Metis · gestione</div>
        <a class="${S.vista === 'admin-societa' ? 'on' : ''}" onclick="vai('admin-societa')"><span class="ic">🏛</span>Società (curiosa)</a>
        <a class="${S.vista === 'admin-messaggi' ? 'on' : ''}" onclick="vai('admin-messaggi')"><span class="ic">📬</span>Messaggi a Metis${(typeof _nMsgMetisNonLetti === 'function' && _nMsgMetisNonLetti()) ? ` <span style="background:var(--rosso);color:#fff;border-radius:10px;padding:0 6px;font-size:11px;margin-left:4px">${_nMsgMetisNonLetti()}</span>` : ''}</a>` : ""}
      <div class="tit">Account</div>
      ${S.utente.superAdmin ? "" : `<a class="${S.vista === 'scrivi-metis' ? 'on' : ''}" onclick="vai('scrivi-metis')"><span class="ic">✉️</span>Scrivi a Metis</a>`}
      <a onclick="esci()"><span class="ic">⏻</span>Esci</a>
      <div style="padding:14px 12px 4px;font-size:11px;color:var(--txt3)">${CONFIG.nome} · versione ${CONFIG.versione}</div>
    </aside>

    <div class="top">
      <button class="hamb" onclick="apriMenu()" aria-label="Menù"><i></i><i></i><i></i></button>
      <div style="flex:1;min-width:0"><div class="nome">Ciao ${String((S.utente && S.utente.nome) || "").split(" ")[0]}</div><div class="data">${oggi}</div></div>
      ${!S.utente.superAdmin && typeof apriScriviMetis === "function" ? `<button onclick="apriScriviMetis()" title="Segnala un problema o una miglioria a Metis" style="flex:none;height:40px;border-radius:10px;border:1px solid var(--line2,#2a3550);background:var(--card2,#171c28);color:var(--txt,#e6ebf5);font-size:13px;font-weight:600;cursor:pointer;margin-left:8px;padding:0 11px;display:inline-flex;align-items:center;gap:6px;white-space:nowrap">✉️<span>Segnala</span></button>` : ""}
      <button onclick="aggiornaDati()" title="Aggiorna i dati" aria-label="Aggiorna i dati" style="flex:none;width:40px;height:40px;border-radius:10px;border:1px solid var(--line2,#2a3550);background:var(--card2,#171c28);color:var(--txt,#e6ebf5);font-size:18px;cursor:pointer;margin-left:8px${S._aggiornando ? ";opacity:.5;pointer-events:none" : ""}">${S._aggiornando ? "⏳" : "🔄"}</button>
      ${!coach && typeof atletaCorrente === "function" && typeof avatarAtleta === "function" ? `<div class="top-av" onclick="vai('io')">${avatarAtleta(atletaCorrente(), 38)}</div>` : ""}
    </div>
    <div class="main">${S.curiosando && typeof _bannerCuriosa === "function" ? _bannerCuriosa() : ""}${!coach ? ((typeof _promemoriaDiario === "function" ? _promemoriaDiario() : "") + (typeof _promemoriaAllenamento === "function" ? _promemoriaAllenamento() : "")) : ""}${corpo}</div>`;
  aggiornaMenu();
  // ripristino la posizione di scorrimento (la navigazione la sovrascrive subito dopo con scrollTo(0,0))
  if (_scrollPrec > 0) { try { window.scrollTo(0, _scrollPrec); } catch (e) { } }
  // ripristino lo scorrimento del menù laterale: aprendo/chiudendo un gruppo non torna più in cima
  if (_latoScroll > 0) { try { const l = $("lato"); if (l) l.scrollTop = _latoScroll; } catch (e) { } }
  // ripristino lo scorrimento ORIZZONTALE delle tabelle (.p-scroll): col +/− sul peso in «Adatta» non torna più a sinistra
  if (_hScroll.length) { try { const ps = document.querySelectorAll("#radice .p-scroll"); _hScroll.forEach((x, i) => { if (x && ps[i]) ps[i].scrollLeft = x; }); } catch (e) { } }
  if (typeof _avvisiAvvio === "function") _avvisiAvvio();   // auguri / nuovo tutorial (una volta sola)
}

if (typeof caricaCustom === "function") caricaCustom();
if (typeof avvioApp === "function") { avvioApp(); }
else { ripristina(); disegna(); }
if (typeof _controllaVersione === "function") { _controllaVersione(); }   // prende l'ultima versione se il telefono ne ha una vecchia in cache
if (typeof _ripristinaTimer === "function") { _ripristinaTimer(); }       // riprende il recupero se la pagina si è ricaricata a timer attivo
