// ============================================================================
//  CRONOMETRO DAL VIVO (allenatore) — Parte 1: lo strumento
//  Un crono "grande" fa partire TUTTI gli atleti presenti sulla stessa ripetuta;
//  ogni atleta ha la sua riga con Stop individuale → registra il tempo e parte il
//  recupero. I recuperi/tempi degli altri continuano indipendenti. Ripremendo il
//  crono grande tutti ripartono sincronizzati (ripetuta successiva).
//  I tempi si salvano a fine allenamento (Parte 2) sulla giornata dell'atleta.
// ============================================================================

function _clEsc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
// orologio ad alta risoluzione e MONOTONO (non risente di scatti/aggiustamenti dell'ora di sistema):
// ogni tempo è sempre (adesso − start), quindi niente deriva accumulata.
function _clNow() { return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now(); }
function _clFmt(ms) {            // m:ss.cc (CENTESIMI) per i tempi che corrono
  if (!(ms > 0)) ms = 0;
  const cc = Math.floor(ms / 10) % 100, t = Math.floor(ms / 1000), s = t % 60, m = Math.floor(t / 60);
  return m + ":" + String(s).padStart(2, "0") + "." + String(cc).padStart(2, "0");
}
function _clFmtRec(ms) {         // m:ss per il recupero
  if (!(ms > 0)) ms = 0;
  const t = Math.floor(ms / 1000), s = t % 60, m = Math.floor(t / 60);
  return m + ":" + String(s).padStart(2, "0");
}
function _clIniz(n) { return (String(n || "").trim().split(/\s+/).slice(0, 2).map(w => w[0] || "").join("") || "?").toUpperCase(); }
// lavoro di OGGI del singolo atleta (dal suo programma): etichetta breve + distanza del blocco a ripetute.
// Serve a mostrare chi fa un lavoro diverso E a far finire i tempi sull'elemento giusto della sua seduta.
function _clTargetAtleta(a, oggi) {
  try {
    const sd = (typeof seduteDelGiorno === "function") ? (seduteDelGiorno(oggi, false, a) || []) : [];
    const s = sd.find(x => x.tipo === "pista"); if (!s) return { label: "", distanza: 0 };
    const parts = []; let dist = 0, nrip = 0;
    for (const e of (s.elementi || [])) {
      if (e.bici) parts.push("🚴 bici");
      else if (e.fk) parts.push("fartlek");
      else if (e.seg) parts.push("segment");
      else if (Number(e.distanza) > 0 && Number(e.ripetute) > 0) { parts.push(e.ripetute + "×" + e.distanza + "m"); if (!dist) { dist = Number(e.distanza); nrip = Number(e.ripetute); } }
      else if (Number(e.min) > 0) parts.push(e.min + "′");
      else if ((e.contenuto || "").trim()) parts.push(e.contenuto.trim());
      if (parts.length >= 2) break;
    }
    return { label: parts.join(" · "), distanza: dist, nrip: nrip };
  } catch (e) { return { label: "", distanza: 0, nrip: 0 }; }
}

// ---- avvio dalla schermata "Oggi" ----
function avviaCronoLive() {
  const g = (typeof S !== "undefined" && S.gruppo) ? S.gruppo : "vel";
  if (g === "online") { alert("Il cronometro dal vivo è per gli allenamenti di gruppo in pista/campo, non per gli atleti online."); return; }
  // c'è un cronometro di oggi lasciato a metà (es. l'app si è ricaricata)? offri di riprenderlo
  if (_clRipresaDisponibile()) {
    if (typeof confirm === "function" && confirm("C'è un cronometro di oggi con dei tempi non ancora salvati. Vuoi riprenderlo?")) { _clRiprendi(); return; }
    _clClearSave();
  }
  const oggi = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const lista = ((typeof atletiDelGruppo === "function") ? atletiDelGruppo(g) : (DEMO.atleti || [])).filter(a => a && !a.bloccato);
  if (!lista.length) { alert("Nessun atleta in questo gruppo."); return; }
  // opzioni di lavoro dal programma madre di oggi (pista)
  const madre = (typeof _madreRigheOggi === "function") ? _madreRigheOggi(g, "pista", oggi) : null;
  const righe = (madre && madre.righe) || [];
  const opzioni = righe.map(r => ({
    label: (typeof _txtRigaProg === "function") ? _txtRigaProg(r, g, "pista") : (r.contenuto || ""),
    distanza: Number(r.distanza) || 0, nrip: Number(r.n) || 0
  })).filter(x => (x.label || "").trim());
  // presenti di default: chi ha una seduta programmata oggi (altrimenti tutti)
  const presenti = {};
  lista.forEach(a => { let has = false; try { has = ((typeof seduteDelGiorno === "function") ? (seduteDelGiorno(oggi, false, a) || []) : []).length > 0; } catch (e) { } if (has) presenti[a.id] = true; });
  if (!Object.keys(presenti).length) lista.forEach(a => { presenti[a.id] = true; });
  const atl = {}, lavoroAtl = {}, distAtl = {}, nripAtl = {};
  lista.forEach(a => { atl[a.id] = { running: false, runStart: null, recStart: null, tempi: [] }; const tg = _clTargetAtleta(a, oggi); lavoroAtl[a.id] = tg.label; distAtl[a.id] = tg.distanza; nripAtl[a.id] = tg.nrip; });
  // scelta di default: la prima riga con distanza (il "corpo" di ripetute), altrimenti la prima
  let sel = opzioni.findIndex(o => o.distanza > 0); if (sel < 0) sel = opzioni.length ? 0 : -1;
  S.cronoLive = { gruppo: g, data: oggi, lista: lista.map(a => a.id), opzioni, sel, custom: "", presenti, lavoroAtl, distAtl, nripAtl, selRip: {}, modo: null, repStart: null, nRep: 0, rip: 1, atl, setup: true };
  disegna(); window.scrollTo(0, 0);
}
function chiudiCronoLive() {
  _clStopTick();
  const fatti = _clQualcosaFatto();
  if (fatti && typeof confirm === "function" && !confirm("Uscire dal cronometro? I tempi non ancora salvati andranno persi.")) { _clStartTick(); return; }
  _clClearSave(); S.cronoLive = null; disegna(); window.scrollTo(0, 0);
}
function _clQualcosaFatto() {
  const C = S.cronoLive; if (!C) return false;
  if (C.repStart != null) return true;
  if (C.serie && ((C.serie.passaggi || []).length || C.serie.nRep)) return true;
  return Object.keys(C.atl || {}).some(id => (C.atl[id].tempi || []).length);
}

// ---- tick: aggiorna i tempi a schermo senza ridisegnare tutto ----
function _clStartTick() { if (!S._clHandle) S._clHandle = setInterval(_clTick, 30); }   // ~33fps: i centesimi scorrono fluidi e gira anche col pannello in background
function _clStopTick() { if (S._clHandle) { clearInterval(S._clHandle); S._clHandle = null; } }
function _clTick() {
  const C = S.cronoLive;
  if (!C) { _clStopTick(); return; }
  const now = _clNow();
  const big = document.getElementById("cl-big");
  if (C.modo === "serie") {
    const se = C.serie || {};
    if (big) big.textContent = se.start ? _clFmt(now - se.start) : "0:00.00";
    const sr = document.getElementById("cl-serie-rec");
    if (sr) sr.textContent = se.recStart ? ("rec dal 1°: " + _clFmtRec(now - se.recStart)) : "";
    return;
  }
  if (big) big.textContent = C.repStart ? _clFmt(now - C.repStart) : "0:00.00";
  (C.lista || []).forEach(id => {
    if (!C.presenti[id]) return;
    const st = C.atl[id]; if (!st) return;
    const te = document.getElementById("cl-t-" + id);
    const re = document.getElementById("cl-r-" + id);
    if (st.running && st.runStart) { if (te) te.textContent = _clFmt(now - st.runStart); if (re) re.textContent = ""; }
    else {
      const ultimo = st.tempi.length ? st.tempi[st.tempi.length - 1] : null;
      if (te) te.textContent = ultimo != null ? _clFmt((ultimo.t != null ? ultimo.t : ultimo) * 1000) : "–";
      if (re) re.textContent = st.recStart ? ("rec " + _clFmtRec(now - st.recStart)) : "";
    }
  });
}

// ---- azioni ----
function cronoGo() {               // crono grande: parte/riparte TUTTI i presenti sulla stessa ripetuta
  const C = S.cronoLive; if (!C) return;
  C.rip = C.rip || 1;
  // non riparte chi ha già concluso l'ultima ripetuta: per lui il crono è fermo
  const avviabili = (C.lista || []).filter(id => C.presenti[id] && !_clAtlFinito(id));
  if (!avviabili.length) { if (typeof alert === "function") alert("Tutti gli atleti presenti hanno concluso le ripetute previste."); return; }
  // se la ripetuta corrente ha già dei tempi, premendo di nuovo stai iniziando QUELLA DOPO
  const curHaTempi = avviabili.some(id => (C.atl[id].tempi || []).some(x => (x && x.rip) === C.rip));
  if (C.repStart != null && curHaTempi) C.rip = C.rip + 1;
  const now = _clNow();
  C.repStart = now; C.nRep = (C.nRep || 0) + 1; C.setup = false;
  avviabili.forEach(id => { const st = C.atl[id]; st.running = true; st.runStart = now; st.recStart = null; });
  disegna();
}
// crono del SINGOLO atleta: fa (ri)partire solo il suo tempo, indipendente dagli altri
function cronoViaUno(id) {
  const C = S.cronoLive; if (!C) return;
  const st = C.atl[id]; if (!st) return;
  if (_clAtlFinito(id)) { if (typeof alert === "function") alert("Ha già concluso l'ultima ripetuta prevista."); return; }   // crono fermo per chi ha finito
  C.rip = C.rip || 1; C.presenti[id] = true; C.setup = false;
  st.running = true; st.runStart = _clNow(); st.recStart = null;
  if (C.repStart == null) C.repStart = st.runStart;   // così il crono grande mostra comunque qualcosa
  disegna();
}
function cronoStop(id) {            // stop del singolo atleta: registra il tempo (dal SUO start) e parte il recupero
  const C = S.cronoLive; if (!C) return;
  const st = C.atl[id]; if (!st || !st.running || !st.runStart) return;
  const t = Math.round((_clNow() - st.runStart) / 10) / 100;   // secondi, 2 decimali
  st.tempi.push({ t: t, dist: _clSelDist(), rip: C.rip || 1 });   // ogni tempo porta distanza + n° ripetuta scelti ORA
  st.running = false; st.recStart = _clNow();
  disegna();
}
function cronoAnnullaUltimo(id) {   // togli l'ultimo tempo registrato (mistap)
  const C = S.cronoLive; if (!C) return;
  const st = C.atl[id]; if (!st || !st.tempi.length) return;
  st.tempi.pop(); st.recStart = null;
  disegna();
}
function cronoTogglePresente(id) {
  const C = S.cronoLive; if (!C) return;
  if (C.presenti[id]) delete C.presenti[id]; else C.presenti[id] = true;
  disegna();
}
function cronoSetLavoro(v) {
  const C = S.cronoLive; if (!C) return;
  const n = Number(v);
  if (v === "custom") { C.sel = -1; } else { C.sel = n; }
  disegna();
}
function cronoSetCustom(v) { const C = S.cronoLive; if (C) C.custom = v; }
function _clLavoroLabel() {
  const C = S.cronoLive; if (!C) return "";
  if (C.sel >= 0 && C.opzioni[C.sel]) return C.opzioni[C.sel].label;
  return (C.custom || "").trim() || "Allenamento";
}
// DISTANZA del lavoro SELEZIONATO ora (è questa che va salvata con ogni tempo, non quella del programma dell'atleta)
function _clSelDist() {
  const C = S.cronoLive; if (!C) return 0;
  if (C.sel >= 0 && C.opzioni[C.sel]) return Number(C.opzioni[C.sel].distanza) || 0;
  const m = String(C.custom || "").match(/(\d+)\s*m\b/i);   // dal testo a mano: "5 × 1000 m" → 1000
  return m ? Number(m[1]) : 0;
}
// numero MASSIMO di ripetute per l'atleta (dal lavoro selezionato o dal suo lavoro se diverso). 0 = nessun limite noto.
function _clMaxRip(id) {
  const C = S.cronoLive; if (!C) return 0;
  const selN = (C.sel >= 0 && C.opzioni[C.sel]) ? Number(C.opzioni[C.sel].nrip) || 0 : 0;
  const perN = (C.nripAtl && C.nripAtl[id]) ? Number(C.nripAtl[id]) || 0 : 0;
  const selD = _clSelDist(), atlD = (C.distAtl && C.distAtl[id]) ? Number(C.distAtl[id]) : 0;
  if (perN && atlD && selD && atlD !== selD) return perN;   // atleta con lavoro proprio diverso → il suo numero
  return selN || perN || 0;
}
// l'atleta ha CONCLUSO l'ultima ripetuta? (non deve più ripartire: il crono per lui si ferma)
function _clAtlFinito(id) {
  const C = S.cronoLive; if (!C) return false;
  const max = _clMaxRip(id); if (!(max > 0)) return false;
  const st = C.atl[id]; if (!st) return false;
  return (st.tempi || []).length >= max || (st.tempi || []).some(x => (x && (x.rip || 0)) >= max);
}
// numero della ripetuta che stai cronometrando ORA (modo ripetute): si imposta a mano e avanza da solo
function cronoRipSet(n) { const C = S.cronoLive; if (C) { C.rip = Math.max(1, Number(n) || 1); disegna(); } }
function cronoRipMeno() { const C = S.cronoLive; if (C) { C.rip = Math.max(1, (C.rip || 1) - 1); disegna(); } }
function cronoRipPiu() { const C = S.cronoLive; if (C) { C.rip = (C.rip || 1) + 1; disegna(); } }
function cronoToggleSetup() { const C = S.cronoLive; if (C) { C.setup = !C.setup; disegna(); } }

// --- persistenza locale: niente va perso se l'app si ricarica a metà allenamento ---
function _clSave() { try { if (S.cronoLive) localStorage.setItem("metis_crono_live", JSON.stringify(S.cronoLive)); } catch (e) { } }
function _clClearSave() { try { localStorage.removeItem("metis_crono_live"); } catch (e) { } }
function _clRipresaDisponibile() {
  try {
    const raw = localStorage.getItem("metis_crono_live"); if (!raw) return false;
    const C = JSON.parse(raw); const oggi = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
    if (!C || C.data !== oggi) { _clClearSave(); return false; }
    return Object.keys(C.atl || {}).some(id => (C.atl[id].tempi || []).length) || (C.serie && (C.serie.nRep || 0) > 0);
  } catch (e) { return false; }
}
function _clRiprendi() {
  try {
    const C = JSON.parse(localStorage.getItem("metis_crono_live"));
    // i timer IN CORSO non si riprendono dopo un reload: azzero lo stato "in corsa", tengo i tempi REGISTRATI
    C.repStart = null;
    Object.keys(C.atl || {}).forEach(id => { const st = C.atl[id]; st.running = false; st.runStart = null; st.recStart = null; });
    if (C.serie) { C.serie.start = null; C.serie.recStart = null; C.serie.passaggi = []; }
    C.selRip = C.selRip || {};
    S.cronoLive = C; disegna(); window.scrollTo(0, 0);
  } catch (e) { }
}
// --- ordine della lista (ripetute): sposta un atleta su/giù (metti i più veloci in alto) ---
function cronoReorder(id, dir) {
  const C = S.cronoLive; if (!C) return;
  const pres = (C.lista || []).filter(x => C.presenti[x]);
  const pi = pres.indexOf(id), pj = pi + dir;
  if (pi < 0 || pj < 0 || pj >= pres.length) return;
  const other = pres[pj], ia = C.lista.indexOf(id), ib = C.lista.indexOf(other);
  C.lista[ia] = other; C.lista[ib] = id;
  disegna();
}
// --- ordine alfabetico A→Z: riordina tutta la lista per nome ---
function cronoOrdinaAlfabetico() {
  const C = S.cronoLive; if (!C) return;
  const nome = id => { const a = (DEMO.atleti || []).find(x => x.id === id); return a ? (a.nome || "") : ""; };
  (C.lista || []).sort((a, b) => nome(a).localeCompare(nome(b), "it", { sensitivity: "base" }));
  disegna();
}
// --- selezione per far partire più atleti INSIEME (anche con recuperi diversi), riutilizzabile ogni ripetuta ---
function cronoSelRip(id) { const C = S.cronoLive; if (!C) return; C.selRip = C.selRip || {}; if (C.selRip[id]) delete C.selRip[id]; else C.selRip[id] = true; disegna(); }
function cronoViaSelezionati() {
  const C = S.cronoLive; if (!C) return; C.selRip = C.selRip || {};
  const sel = (C.lista || []).filter(id => C.selRip[id] && C.presenti[id] && !_clAtlFinito(id));
  if (!sel.length) return;
  C.rip = C.rip || 1;
  const curHaTempi = sel.some(id => (C.atl[id].tempi || []).some(x => (x && x.rip) === C.rip));
  if (C.repStart != null && curHaTempi) C.rip = C.rip + 1;
  const now = _clNow(); C.repStart = now; C.nRep = (C.nRep || 0) + 1; C.setup = false;
  sel.forEach(id => { const st = C.atl[id]; st.running = true; st.runStart = now; st.recStart = null; });
  disegna();
}

// ====================== MODO "DA SERIE / BATTERIA" ======================
function cronoScegliModo(modo) {
  const C = S.cronoLive; if (!C) return;
  C.modo = modo;
  if (modo === "serie") {
    const pres = (C.lista || []).filter(id => C.presenti[id]);
    C.batt = {}; pres.forEach((id, i) => { C.batt[id] = Math.floor(i / 10) + 1; });   // batterie da max 10
    C.battAttiva = 1;
    C.serie = { start: null, nRep: 0, passaggi: [], recStart: null, ordine: [], ripB: {} };
    C.setup = true;
  }
  disegna(); window.scrollTo(0, 0);
}
// numero della ripetuta IN CORSO per la batteria attiva (ogni batteria ha il suo conteggio)
function _clBattRip() { const C = S.cronoLive; if (!C) return 1; const se = _clSerie(); se.ripB = se.ripB || {}; return se.ripB[C.battAttiva] || 1; }
function _clVistaScegliModo(C) {
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const dataLbl = (typeof dataLunga === "function") ? cap(dataLunga(C.data)) : C.data;
  const gruppoNome = (typeof nomeGruppo === "function") ? nomeGruppo(C.gruppo) : "";
  return `<button class="indietro" onclick="chiudiCronoLive()">‹ Esci dal cronometro</button>
    <div class="card" style="background:var(--blu);color:#fff;border:0"><h3 style="color:#fff;margin:0">⏱ Allenamento dal vivo</h3><p class="et" style="color:#fff;opacity:.9;margin-top:3px">${gruppoNome} · ${dataLbl}</p></div>
    <div class="card"><p class="et" style="margin:0 0 10px">Che tipo di cronometro vuoi usare?</p>
      <button class="cl-go" style="background:linear-gradient(135deg,#2f6fd6,#4d8df0)" onclick="cronoScegliModo('ripetuta')">🔂 Da ripetuta<br><span style="font-size:12.5px;font-weight:600;opacity:.92">ogni atleta ha la sua riga e il suo STOP · parte col crono grande</span></button>
      <button class="cl-go" style="margin-top:11px;background:linear-gradient(135deg,#2f8f4e,#7bc043)" onclick="cronoScegliModo('serie')">🏁 Da serie / batteria<br><span style="font-size:12.5px;font-weight:600;opacity:.92">partono insieme (max 10): segni i passaggi con un tasto, poi assegni l'ordine d'arrivo</span></button>
    </div>`;
}
function _clSerie() { const C = S.cronoLive; if (!C) return null; C.serie = C.serie || { start: null, nRep: 0, passaggi: [], recStart: null, ordine: [], ripB: {} }; return C.serie; }
function cronoSetBatt(id, n) { const C = S.cronoLive; if (!C) return; C.batt = C.batt || {}; C.batt[id] = Number(n) || 1; disegna(); }
function cronoBattAttiva(n) { const C = S.cronoLive; if (!C) return; const se = _clSerie(); se.start = null; se.passaggi = []; se.recStart = null; se.ordine = []; C.battAttiva = Number(n) || 1; disegna(); }   // la batteria tiene il SUO n° di ripetuta (se.ripB)
function cronoSerieVia() { const C = S.cronoLive; if (!C) return; const se = _clSerie(); se.start = _clNow(); se.passaggi = []; se.recStart = null; se.ordine = []; C.setup = false; disegna(); }
function cronoSeriePassaggio() {
  const C = S.cronoLive; if (!C) return; const se = _clSerie(); if (se.start == null) return;
  const heat = (C.lista || []).filter(id => C.presenti[id] && (C.batt[id] || 1) === C.battAttiva);
  if (se.passaggi.length >= heat.length && heat.length) return;   // presi tutti
  const idx = se.passaggi.length;
  se.passaggi.push(Math.round((_clNow() - se.start) / 10) / 100);
  if (se.ordine[idx] == null) se.ordine[idx] = heat[idx] || null;   // default: ordine della lista (così anche l'ULTIMO tempo è già assegnato e verrà salvato)
  if (se.recStart == null) se.recStart = _clNow();   // recupero dal 1° arrivato
  disegna();
}
function cronoSeriePassaggioUndo() { const C = S.cronoLive; if (!C) return; const se = _clSerie(); if (!se.passaggi.length) return; se.passaggi.pop(); se.ordine.pop(); if (!se.passaggi.length) se.recStart = null; disegna(); }
function cronoSerieSetOrdine(pos, aid) { const C = S.cronoLive; if (!C) return; const se = _clSerie(); se.ordine[pos] = aid || null; disegna(); }
// «Chiudi batteria»: salva TUTTI i tempi (ultimo compreso) nella ripetuta appena conclusa, fa partire il recupero
// e prepara la ripetuta successiva (pronta per il «Via!»). Ogni tempo porta distanza + n° di ripetuta.
function cronoSerieConferma() {
  const C = S.cronoLive; if (!C) return; const se = _clSerie();
  if (!se.passaggi.length) { alert("Non hai ancora segnato nessun passaggio da salvare."); return; }
  const dist = _clSelDist(), rip = _clBattRip();
  se.passaggi.forEach((t, i) => { const aid = se.ordine[i]; if (aid && C.atl[aid]) C.atl[aid].tempi.push({ t: t, dist: dist, rip: rip }); });
  se.ripB = se.ripB || {}; se.ripB[C.battAttiva] = rip + 1;   // batteria attiva: pronta per la ripetuta successiva
  se.nRep = (se.nRep || 0) + 1;
  se.recStart = _clNow();                 // parte SUBITO il recupero
  se.start = null; se.passaggi = []; se.ordine = [];
  disegna(); window.scrollTo(0, 0);
}
function _clVistaSerie(C) {
  const esc = _clEsc;
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const dataLbl = (typeof dataLunga === "function") ? cap(dataLunga(C.data)) : C.data;
  const nomeDi = id => { const a = (DEMO.atleti || []).find(x => x.id === id); return a ? a.nome : "?"; };
  const gruppoNome = (typeof nomeGruppo === "function") ? nomeGruppo(C.gruppo) : "";
  const se = _clSerie();
  const pres = (C.lista || []).filter(id => C.presenti[id]);
  const nBatt = pres.length ? Math.max(1, ...pres.map(id => C.batt[id] || 1)) : 1;
  const heat = pres.filter(id => (C.batt[id] || 1) === C.battAttiva);
  const opt = C.opzioni.map((o, i) => `<option value="${i}" ${C.sel === i ? "selected" : ""}>${esc(o.label)}</option>`).join("");

  const setup = C.setup ? `<div class="card">
      <label class="lab">Lavoro del gruppo</label>
      <select onchange="cronoSetLavoro(this.value)" style="margin-top:6px">${opt}<option value="custom" ${C.sel < 0 ? "selected" : ""}>✎ scrivilo a mano…</option></select>
      ${C.sel < 0 ? `<input value="${esc(C.custom)}" placeholder="es. 5 × 200 m" oninput="cronoSetCustom(this.value)" onchange="disegna()" style="margin-top:8px">` : ""}
      <label class="lab" style="display:block;margin-top:14px">Chi partecipa oggi (${pres.length}) <span style="color:var(--txt3)">— togli chi è assente o messo per sbaglio (resta nel gruppo)</span></label>
      <div class="cl-presenti">${(C.lista || []).map(id => `<button class="cl-chip ${C.presenti[id] ? "on" : ""}" onclick="cronoTogglePresente('${id}')">${C.presenti[id] ? "✓ " : ""}${esc(nomeDi(id))}</button>`).join("")}</div>
      <label class="lab" style="display:block;margin-top:14px">Batterie (max 10 per batteria) — tocca il numero per spostare</label>
      ${pres.map(id => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid var(--line)">
          <span>${esc(nomeDi(id))}</span>
          <div class="cl-batt-sel">${Array.from({ length: nBatt + 1 }, (_, b) => b + 1).map(b => `<button class="cl-bchip ${(C.batt[id] || 1) === b ? "on" : ""}" onclick="cronoSetBatt('${id}',${b})">${b}</button>`).join("")}</div>
        </div>`).join("")}
      <p class="et" style="margin-top:8px;color:var(--txt3)">Ogni batteria parte per conto suo. Dopo il «Via!» <b>tutta l'area verde del cronometro è un tasto</b>: tocchi <b>ovunque lì</b> a ogni arrivo (comodo e veloce). Poi assegni l'ordine d'arrivo.</p>
      <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)">
        <label class="lab">🎮 Telecomando Bluetooth (facoltativo, a mani libere)</label>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:7px">
          ${S.cronoLearn
      ? `<span class="cl-chip on" style="cursor:default">⏺ Premi ora un tasto sul telecomando…</span>`
      : `<button class="btn btn-2" style="width:auto;padding:8px 12px" onclick="cronoAbbinaRemoto()">Abbina un tasto</button>`}
          ${_cronoRemotoKey() ? `<span class="et" style="margin:0">abbinato: <b>${esc(_cronoRemotoKey())}</b></span><button class="btn btn-2" style="width:auto;padding:6px 9px;font-size:12px" onclick="cronoResetRemoto()">✕</button>` : ``}
        </div>
        <p class="et" style="margin-top:7px;color:var(--txt3)">Spia — ultimo tasto ricevuto: <b id="cl-lastkey">${esc(S._cronoLastKey || "— nessuno —")}</b>. Se premendo il telecomando resta «nessuno», quel telecomando manda comandi <b>volume</b> (il browser non li riceve): serve un telecomando che faccia da <b>tastiera</b> (spesso c'è una modalità iOS/Android — prova a cambiarla).</p>
      </div>
    </div>` : "";

  const battSel = nBatt > 1 ? `<div class="cl-presenti" style="margin-bottom:10px">${Array.from({ length: nBatt }, (_, b) => b + 1).map(b => `<button class="cl-chip ${C.battAttiva === b ? "on" : ""}" onclick="cronoBattAttiva(${b})">Batteria ${b} · ${pres.filter(id => (C.batt[id] || 1) === b).length}</button>`).join("")}</div>` : "";

  const lavoro = _clLavoroLabel();
  // in corsa: tutta l'area clock+passaggio è un TASTO GIGANTE (tocca ovunque qui a ogni arrivo)
  const ripN = _clBattRip();
  const corpoGrande = se.start == null
    ? `<div class="cl-big" id="cl-big">0:00.00</div><button class="cl-go" onclick="cronoSerieVia()">▶ Via! · Ripetuta ${ripN}${nBatt > 1 ? " · batteria " + C.battAttiva : ""}</button>`
    : `<div class="cl-tapzone" onclick="cronoSeriePassaggio()">
        <div class="cl-big" id="cl-big">0:00.00</div>
        <div class="cl-tapzone-lbl">⏱ PASSAGGIO · ${se.passaggi.length}/${heat.length}</div>
        <div class="cl-tapzone-sub">tocca qui a ogni arrivo</div>
      </div>`;
  const grande = `<div class="card cl-grande">
      <div class="cl-grande-top"><div><div class="et" style="margin:0">Lavoro del gruppo</div><div class="cl-lavoro">${esc(lavoro)}</div></div>
        <button class="btn btn-2" style="width:auto;padding:6px 10px;font-size:12px" onclick="cronoToggleSetup()">${C.setup ? "Nascondi" : "⚙ Setup"}</button></div>
      ${battSel}
      ${corpoGrande}
      <p class="cl-rec" id="cl-serie-rec" style="text-align:center;margin:8px 0 0;min-height:16px"></p>
      <p class="et" style="text-align:center;margin:4px 0 0"><b>Ripetuta ${ripN}</b> · batteria di ${heat.length}${se.start == null && se.recStart ? " · recupero in corso, poi «Via!» per la prossima" : (se.start == null ? " · premi «Via!»" : " · tocca a ogni arrivo")}</p>
    </div>`;

  const assegna = se.passaggi.length ? `<div class="card">
      <p class="sez" style="margin-top:0">Ripetuta ${ripN} · ordine d'arrivo (già assegnato di default, correggi se serve)</p>
      ${se.passaggi.map((t, i) => `<div class="cl-ass-row">
          <span class="cl-ass-pos">${i + 1}°</span>
          <span class="cl-ass-t">${_clFmt(t * 1000)}</span>
          <select onchange="cronoSerieSetOrdine(${i},this.value)" style="flex:1;min-width:110px"><option value="">— atleta —</option>${heat.map(aid => `<option value="${aid}" ${se.ordine[i] === aid ? "selected" : ""}>${esc(nomeDi(aid))}</option>`).join("")}</select>
        </div>`).join("")}
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
        <button class="btn btn-2" style="width:auto;padding:8px 12px" onclick="cronoSeriePassaggioUndo()">↶ togli ultimo</button>
        <button class="btn" style="flex:1" onclick="cronoSerieConferma()">🏁 Chiudi batteria · salva Ripetuta ${ripN}</button>
      </div>
    </div>` : "";

  const prog = heat.map(id => { const tp = C.atl[id].tempi; return `<div class="card cl-row"><span class="av" style="width:34px;height:34px;font-size:11px">${_clIniz(nomeDi(id))}</span><div style="flex:1;min-width:0"><h3 style="margin:0;font-size:14px">${esc(nomeDi(id))}</h3>${tp.length ? `<div class="cl-times">${tp.map((o, i) => `<span class="cl-time-chip">${(o.rip || i + 1)}: ${_clFmt((o.t != null ? o.t : o) * 1000)}</span>`).join("")}</div>` : `<span class="et" style="margin:0">nessun tempo</span>`}</div></div>`; }).join("");

  const fine = _clQualcosaFatto() ? `<button class="btn" style="margin-top:14px" onclick="cronoFine()">✓ Fine allenamento · salva i tempi</button>` : "";

  return `<button class="indietro" onclick="chiudiCronoLive()">‹ Esci dal cronometro</button>
    <div class="card" style="background:var(--blu);color:#fff;border:0"><h3 style="color:#fff;margin:0">🏁 Serie / batteria dal vivo</h3><p class="et" style="color:#fff;opacity:.9;margin-top:3px">${gruppoNome} · ${dataLbl}</p></div>
    ${setup}
    ${grande}
    ${assegna}
    ${heat.length ? `<p class="sez">Batteria ${C.battAttiva} · ${heat.length}</p>${prog}` : `<div class="card"><p class="et" style="margin:0">Nessun atleta in questa batteria: apri il setup.</p></div>`}
    ${fine}`;
}
// telecomando Bluetooth / tastiera nel modo "serie": un tasto → Via!/Passaggio (mani libere).
// Molti telecomandi mandano tasti diversi, quindi si può ABBINARE il proprio (impara qualunque tasto);
// senza abbinamento valgono i tasti più comuni. Una spia mostra l'ultimo tasto ricevuto (diagnostica).
function _cronoRemotoKey() { try { return localStorage.getItem("metis_crono_remoto") || ""; } catch (e) { return ""; } }
function cronoAbbinaRemoto() { S.cronoLearn = true; disegna(); }
function cronoResetRemoto() { try { localStorage.removeItem("metis_crono_remoto"); } catch (e) { } S.cronoLearn = false; disegna(); }
const _CL_DEF_KEYS = ["Space", "Enter", "NumpadEnter", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "AudioVolumeUp", "AudioVolumeDown"];
if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("keydown", function (e) {
    const C = (typeof S !== "undefined") ? S.cronoLive : null;
    if (!C || C.modo !== "serie" || (typeof S !== "undefined" && S.seduta)) return;
    // spia: mostra SEMPRE l'ultimo tasto ricevuto (così si vede se il telecomando manda qualcosa)
    const info = (e.key === " " ? "Spazio" : e.key) + (e.code && e.code !== e.key ? " · " + e.code : "");
    S._cronoLastKey = info;
    const le = document.getElementById("cl-lastkey"); if (le) le.textContent = info;
    // modalità abbinamento: memorizza questo tasto come comando del telecomando
    if (S.cronoLearn) {
      if (e.key === "Escape") { S.cronoLearn = false; disegna(); return; }
      e.preventDefault();
      try { localStorage.setItem("metis_crono_remoto", e.code || e.key); } catch (x) { }
      S.cronoLearn = false; disegna(); return;
    }
    if (e.target && e.target.matches && e.target.matches("input,select,textarea")) return;
    const learned = _cronoRemotoKey();
    const match = (_CL_DEF_KEYS.indexOf(e.code) >= 0 || e.key === " " || e.key === "Enter")
      || (learned && (e.code === learned || e.key === learned));   // tasti comuni SEMPRE attivi + quello abbinato
    if (!match) return;
    e.preventDefault();
    const se = C.serie || {};
    if (se.start == null) cronoSerieVia(); else cronoSeriePassaggio();
  });
}

// ---- vista ----
function vistaCronoLive() {
  const C = S.cronoLive;
  if (!C) return "";
  _clStartTick();
  _clSave();   // salva lo stato a ogni azione: se l'app si ricarica a metà non si perde nulla
  if (!C.modo) return _clVistaScegliModo(C);
  if (C.modo === "serie") return _clVistaSerie(C);
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const dataLbl = (typeof dataLunga === "function") ? cap(dataLunga(C.data)) : C.data;
  const nomeDi = id => { const a = (DEMO.atleti || []).find(x => x.id === id); return a ? a.nome : "?"; };
  const gruppoNome = (typeof nomeGruppo === "function") ? nomeGruppo(C.gruppo) : "";
  const nPres = (C.lista || []).filter(id => C.presenti[id]).length;

  // --- setup: presenti + lavoro ---
  const opt = C.opzioni.map((o, i) => `<option value="${i}" ${C.sel === i ? "selected" : ""}>${_clEsc(o.label)}</option>`).join("");
  const setup = C.setup ? `<div class="card">
      <label class="lab">Lavoro da cronometrare</label>
      <select onchange="cronoSetLavoro(this.value)" style="margin-top:6px">${opt}<option value="custom" ${C.sel < 0 ? "selected" : ""}>✎ scrivilo a mano…</option></select>
      ${C.sel < 0 ? `<input value="${_clEsc(C.custom)}" placeholder="es. 5 × 1000 m" oninput="cronoSetCustom(this.value)" onchange="disegna()" style="margin-top:8px">` : ""}
      <label class="lab" style="display:block;margin-top:14px">Chi è presente (${nPres})</label>
      <div class="cl-presenti">${(C.lista || []).map(id => `<button class="cl-chip ${C.presenti[id] ? "on" : ""}" onclick="cronoTogglePresente('${id}')">${C.presenti[id] ? "✓ " : ""}${_clEsc(nomeDi(id))}</button>`).join("")}</div>
      <label class="lab" style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:14px">
        <span>Ordine in lista <span style="color:var(--txt3)">(i più veloci in alto)</span></span>
        <button class="cl-ord-az" onclick="cronoOrdinaAlfabetico()" title="ordina per nome A→Z">A→Z</button>
      </label>
      <div class="cl-ordlist">${(C.lista || []).filter(id => C.presenti[id]).map((id, i, arr) => `<div class="cl-ord-row">
          <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${i + 1}. ${_clEsc(nomeDi(id))}</span>
          <button class="cl-ord-btn" ${i === 0 ? "disabled" : ""} onclick="cronoReorder('${id}',-1)">↑</button>
          <button class="cl-ord-btn" ${i === arr.length - 1 ? "disabled" : ""} onclick="cronoReorder('${id}',1)">↓</button>
        </div>`).join("")}</div>
      <p class="et" style="margin-top:8px;color:var(--txt3)">Puoi includere anche chi fa un <b>lavoro diverso</b>. Spunta la casella accanto ai nomi per <b>far partire insieme</b> più atleti (anche con recuperi diversi); poi ognuno ha il suo tempo e il suo recupero.</p>
    </div>` : "";

  // --- crono grande ---
  const lavoro = _clLavoroLabel();
  const nSel = (C.lista || []).filter(id => C.selRip && C.selRip[id] && C.presenti[id]).length;
  const bigBtn = `<button class="cl-go" onclick="cronoGo()">${C.repStart ? "↻ Via! (tutti)" : "▶ Via! (tutti)"}</button>`;
  const selBtn = nSel ? `<button class="cl-go cl-go-sel" onclick="cronoViaSelezionati()">▶ Via ai ${nSel} selezionati (insieme)</button>` : "";
  const grande = `<div class="card cl-grande">
      <div class="cl-grande-top">
        <div><div class="et" style="margin:0">Lavoro del gruppo</div><div class="cl-lavoro">${_clEsc(lavoro)}</div></div>
        <button class="btn btn-2" style="width:auto;padding:6px 10px;font-size:12px" onclick="cronoToggleSetup()">${C.setup ? "Nascondi" : "⚙ Setup"}</button>
      </div>
      <div class="cl-riprow">
        <span class="cl-riplbl">Ripetuta</span>
        <button class="cl-ripbtn" onclick="cronoRipMeno()" ${(C.rip || 1) <= 1 ? "disabled" : ""}>−</button>
        <span class="cl-ripn" id="cl-ripn">${C.rip || 1}</span>
        <button class="cl-ripbtn" onclick="cronoRipPiu()">+</button>
        <span class="cl-riphint">i tempi vanno su questa ripetuta${_clSelDist() ? " · " + _clSelDist() + "m" : ""}</span>
      </div>
      <div class="cl-big" id="cl-big">0:00.00</div>
      ${bigBtn}${selBtn}
      <p class="et" style="text-align:center;margin:8px 0 0">${nSel ? "Spunta i nomi per partire insieme in sottogruppo" : "Premi «Via!» per far partire tutti insieme · poi «+» per la ripetuta dopo (avanza anche da solo)"}</p>
    </div>`;

  // --- righe atleti ---
  const righe = (C.lista || []).filter(id => C.presenti[id]).map(id => {
    const st = C.atl[id];
    const _ult = st.tempi.length ? st.tempi[st.tempi.length - 1] : null;
    const tDisp = st.running ? "0:00.00" : (_ult != null ? _clFmt((_ult.t != null ? _ult.t : _ult) * 1000) : "–");
    const finito = _clAtlFinito(id);
    const maxR = _clMaxRip(id);
    const stato = st.running ? "s-run" : (finito ? "s-done" : (st.recStart ? "s-rec" : ""));
    const sel = (C.selRip && C.selRip[id]) ? "s-sel" : "";
    const azione = st.running
      ? `<button class="cl-stop cl-stopc" onclick="cronoStop('${id}')">STOP</button>`
      : (finito
        ? `<span class="cl-done" title="ha concluso tutte le ripetute">✓</span>`
        : `<button class="cl-via1 cl-via1c" onclick="cronoViaUno('${id}')" title="fai partire solo lui">▶</button>`);
    const undo = (!st.running && st.tempi.length) ? `<button class="cl-undo-c" onclick="cronoAnnullaUltimo('${id}')" title="annulla l'ultimo tempo">↶</button>` : "";
    const cont = st.tempi.length ? `<span class="cl-rowc-n-rip">·${st.tempi.length}${maxR ? "/" + maxR : ""}</span>` : "";
    return `<div class="cl-rowc ${stato} ${sel}">
      <input type="checkbox" class="cl-selck" ${(C.selRip && C.selRip[id]) ? "checked" : ""} ${finito ? "disabled" : ""} onclick="cronoSelRip('${id}')" title="seleziona per partire insieme">
      <span class="cl-rowc-n">${_clEsc(nomeDi(id))}${cont}</span>
      <span class="cl-rec" id="cl-r-${id}"></span>
      <span class="cl-t" id="cl-t-${id}">${tDisp}</span>
      ${undo}${azione}
    </div>`;
  }).join("");

  const fine = _clQualcosaFatto()
    ? `<button class="btn" style="margin-top:14px" onclick="cronoFine()">✓ Fine allenamento · salva i tempi</button>`
    : "";

  return `<button class="indietro" onclick="chiudiCronoLive()">‹ Esci dal cronometro</button>
    <div class="card" style="background:var(--blu);color:#fff;border:0">
      <h3 style="color:#fff;margin:0">⏱ Allenamento dal vivo</h3>
      <p class="et" style="color:#fff;opacity:.9;margin-top:3px">${gruppoNome} · ${dataLbl}</p>
    </div>
    ${setup}
    ${grande}
    ${nPres ? `<p class="sez">Atleti · ${nPres}</p>${righe}` : `<div class="card"><p class="et" style="margin:0">Nessun atleta selezionato: apri il setup e scegli chi è presente.</p></div>`}
    ${fine}`;
}

// ---- fine allenamento: salva i tempi sulla giornata di OGNI atleta come seduta "da confermare" ----
async function cronoFine() {
  const C = S.cronoLive; if (!C) return;
  const oggi = C.data;
  const conTempi = (C.lista || []).filter(id => C.presenti[id] && (C.atl[id].tempi || []).length);
  if (!conTempi.length) { alert("Nessun tempo registrato da salvare."); return; }
  const nomiFinali = conTempi.map(id => { const a = (DEMO.atleti || []).find(x => x.id === id); return a ? a.nome : ""; }).filter(Boolean);
  if (typeof confirm === "function" && !confirm("Salvare i tempi e mandarli sulla giornata di " + conTempi.length + " atlet" + (conTempi.length === 1 ? "a" : "i") + "?\nOgnuno li controllerà, metterà l'RPE e confermerà.")) return;
  let n = 0;
  for (const id of conTempi) {
    const a = (DEMO.atleti || []).find(x => x.id === id); if (!a) continue;
    const giorno = (typeof giornoDataAtleta === "function") ? giornoDataAtleta(a, oggi, "pista") : 1;
    const tempi = C.atl[id].tempi.slice();   // oggetti {t, dist, rip}: ognuno sa la sua distanza e ripetuta
    const dati = {
      daConfermare: true,
      cronoContenuto: (C.lavoroAtl && C.lavoroAtl[id]) ? C.lavoroAtl[id] : _clLavoroLabel(),
      cronoDist: (tempi[0] && tempi[0].dist) || _clSelDist() || ((C.sel >= 0 && C.opzioni[C.sel]) ? C.opzioni[C.sel].distanza : 0),
      cronoTempi: tempi
    };
    if (typeof salvaCronoDaConfermareDB === "function") { try { await salvaCronoDaConfermareDB(id, oggi, giorno, dati); } catch (e) { } }
    n++;
  }
  if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen();   // le sedute si rigenerano coi tempi del cronometro
  _clStopTick(); _clClearSave(); S.cronoLive = null;
  if (typeof S !== "undefined") S.vista = "oggi";
  disegna(); window.scrollTo(0, 0);
  alert("✓ Salvato per " + n + " atlet" + (n === 1 ? "a" : "i") + ".\nI tempi sono sulla loro giornata: controllano, mettono l'RPE e confermano.");
}
