// ============================================================================
//  METIS WRAPPED — la stagione dell'atleta in numeri (dal 1° settembre) + due carte da condividere:
//   Carta 1 "Quanto ti abbiamo visto in pista" (fascia di presenza)
//   Carta 2 "Il tuo alter ego atletico" (10 livelli per specialità, M/F; livello 1 = top)
//  Solo allenatore. Si basa su seduteSvolte / pistaLog / lanciLog / diariStorico.
// ============================================================================

let wrapState = { atletaRif: "", sesso: "" };
function setWrapAtleta(id) { wrapState.atletaRif = id; wrapState.sesso = ""; disegna(); window.scrollTo(0, 0); }
function setWrapSesso(s) { wrapState.sesso = s; disegna(); }

function _wrapEsc(t) { return String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
function _wrapT(sec) {   // tempo ripetuta: <60 → s.cc, altrimenti m'ss
  if (sec == null || isNaN(sec)) return "—"; sec = Number(sec);
  if (sec < 60) return (Math.round(sec * 100) / 100).toFixed(2) + "s";
  const tot = Math.round(sec), m = Math.floor(tot / 60), s = tot - m * 60; return m + "'" + String(s).padStart(2, "0");   // arrotondo PRIMA: 119.6 → 2'00 (prima "1'60")
}
function _wrapDaraIT(d) { return (typeof fmtDataAnno === "function") ? fmtDataAnno(d) : d; }
// 1° settembre della stagione in corso (se oggi è prima di settembre → l'anno precedente)
function _wrapSeasonStart() {
  const oggi = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const y = Number(oggi.slice(0, 4)), m = Number(oggi.slice(5, 7));
  return (m >= 9 ? y : y - 1) + "-09-01";
}
// livello Carta 2 scelto dal tecnico (persistito sul dispositivo finché non ci sono le soglie automatiche)
function _wrapLv(aid) { try { const v = localStorage.getItem("metis_wrap_lv_" + aid); return v ? Number(v) : 0; } catch (e) { return 0; } }
function setWrapLv(aid, v) { try { if (Number(v) > 0) localStorage.setItem("metis_wrap_lv_" + aid, String(Number(v))); else localStorage.removeItem("metis_wrap_lv_" + aid); } catch (e) { } disegna(); }

function _wrapStats(aid) {
  const a = (DEMO.atleti || []).find(x => x.id === aid); if (!a) return null;
  const start = _wrapSeasonStart();
  const oggi = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const inWin = d => d && d >= start && d <= oggi;
  const sv = ((DEMO.seduteSvolte || {})[aid] || []).filter(s => inWin(s.data));
  const svAssegn = sv.filter(s => s.tipo !== "extra");
  const svolti = svAssegn.length;
  const assegnati = (typeof contaProgrammate === "function") ? contaProgrammate(a, start, oggi) : 0;
  const diari = ((DEMO.diariStorico || {})[aid] || []).filter(v => inWin(v.data)).length;
  const presenzaPct = assegnati > 0 ? Math.min(100, Math.round(svolti / assegnati * 100)) : null;
  const ore = Math.round(sv.reduce((s, x) => s + (Number(x.durata_min) || 0), 0) / 60 * 10) / 10;
  // tipo più frequente
  const tipoCount = {}; sv.forEach(s => { const t = s.tipo === "palestra" ? "Palestra" : (s.tipo === "pista" ? "Pista" : (s.tipo === "extra" ? "Extra" : (s.tipo || "Altro"))); tipoCount[t] = (tipoCount[t] || 0) + 1; });
  let tipoTop = null, best = 0; Object.keys(tipoCount).forEach(t => { if (tipoCount[t] > best) { best = tipoCount[t]; tipoTop = t; } });
  // km (velocità/mezzo): metri delle ripetute (pistaLog) + km delle corse (dati.km)
  const metri = (DEMO.pistaLog || []).filter(l => l.atletaId === aid && inWin(l.data)).reduce((s, l) => s + (Number(l.volume) || 0), 0);
  const kmCorse = sv.reduce((s, x) => s + (Number(x.dati && x.dati.km) || 0), 0);
  const km = Math.round((metri / 1000 + kmCorse) * 10) / 10;
  // ripetuta più veloce per distanza
  const perDist = {};
  (DEMO.pistaLog || []).filter(l => l.atletaId === aid && inWin(l.data)).forEach(l => {
    const d = Number(l.distanza); if (!(d > 0)) return;
    const tms = Array.isArray(l.tempi) ? l.tempi.filter(t => t != null).map(Number) : (l.tempo != null ? [Number(l.tempo)] : []);
    if (!tms.length) return; const bt = Math.min(...tms);
    if (!perDist[d] || bt < perDist[d].t) perDist[d] = { t: bt, data: l.data };
  });
  const ripVeloci = Object.keys(perDist).map(Number).sort((a, b) => a - b).map(d => ({ dist: d, tempo: perDist[d].t, data: perDist[d].data }));
  // lanci: migliore per mezzo+kg
  const lanciRows = (DEMO.lanciLog || []).filter(l => l.atletaId === aid && inWin(l.data));
  const lanciMap = {};
  lanciRows.forEach(l => { if (l.misura == null) return; const k = (l.mezzo || "") + "|" + (l.kg != null ? l.kg : ""); if (!lanciMap[k] || l.misura > lanciMap[k].misura) lanciMap[k] = { mezzo: l.mezzo, kg: l.kg, misura: l.misura, data: l.data }; });
  const lanciBest = Object.keys(lanciMap).map(k => lanciMap[k]).sort((a, b) => b.misura - a.misura);
  const nLanci = lanciRows.reduce((s, l) => s + (Number(l.lanci) || 0), 0);
  // chiodate = sedute in pista; seduta da ricordare
  const chiodate = sv.filter(s => s.tipo === "pista").length;
  let memorabile = "";
  if (ripVeloci.length) { const top = ripVeloci.slice().sort((a, b) => (a.tempo / a.dist) - (b.tempo / b.dist))[0]; memorabile = `${top.dist} m in ${_wrapT(top.tempo)} · ${_wrapDaraIT(top.data)}`; }
  else if (lanciBest.length) { memorabile = `${lanciBest[0].misura} m · ${lanciBest[0].mezzo} ${lanciBest[0].kg ? lanciBest[0].kg + "kg" : ""} · ${_wrapDaraIT(lanciBest[0].data)}`; }
  const gruppo = (typeof gruppoDi === "function") ? gruppoDi(a) : "vel";
  return { a, start, oggi, svolti, assegnati, diari, presenzaPct, ore, tipoTop, km, ripVeloci, lanciBest, nLanci, chiodate, memorabile, gruppo };
}

// ---- Carta 1: fasce di presenza ----
const WRAP_BANDE = [
  { min: 90, titolo: "Residenza al Geirino", frase: "Chi ti vuole bene ormai lo sa: per vederti deve venire in pista. Possibilmente durante il recupero." },
  { min: 75, titolo: "Quasi pro", frase: "La pista è la tua seconda casa. La prima comincia a essere gelosa." },
  { min: 50, titolo: "Anima della festa", frase: "Quando ci sei, il gruppo lo sente. Quando salti, sospetta che ieri sera sia andata ai supplementari." },
  { min: 0, titolo: "Avvistamento raro", frase: "Il coach scruta l'ingresso col cannocchiale. Una sagoma in lontananza… sei tu o è di nuovo il custode?" }
];
function _wrapBanda(pct) { if (pct == null) return null; return WRAP_BANDE.find(b => pct >= b.min); }

// ---- Carta 2: alter ego (10 livelli, M/F; indice 0 = livello 1 = top) ----
const WRAP_LIVELLI = {
  vel: {
    M: ["Modalità Usain Bolt", "Il rettilineo di Tyson Gay", "L'accelerazione di Asafa Powell", "I blocchi di Marcell Jacobs", "Freccia del Geirino", "Corsia di sorpasso", "Turbo in rodaggio", "Scheggia a sorpresa", "Re dello sprint al buffet", "Primo al terzo tempo"],
    F: ["Modalità Shelly-Ann Fraser-Pryce", "Il lanciato di Elaine Thompson-Herah", "La volata di Carmelita Jeter", "La partenza di Ewa Swoboda", "Freccia del Geirino", "Corsia di sorpasso", "Turbo in rodaggio", "Scheggia a sorpresa", "Regina dello sprint al buffet", "Prima al terzo tempo"]
  },
  mezzo: {
    M: ["Modalità David Rudisha", "L'ultimo giro di Wilson Kipketer", "Il cambio di passo di Seb Coe", "La campana di Donato Sabia", "Padrone dell'ultimo giro", "Metronomo dei 1000", "Diesel con lo spunto", "Specialista dell'ultimo 200", "Re del giro di aperitivi", "Il giro d'onore al bar"],
    F: ["Modalità Faith Kipyegon", "La volata di Keely Hodgkinson", "Il ritmo di Sifan Hassan", "Il finale di Gabriella Dorio", "Padrona dell'ultimo giro", "Metronoma dei 1000", "Diesel con lo spunto", "Specialista dell'ultimo 200", "Regina del giro di aperitivi", "Il giro d'onore al bar"]
  },
  lanci: {
    M: ["Modalità Ryan Crouser", "Il martello di Paweł Fajdek", "Il disco di Virgilijus Alekna", "La spallata di Leonardo Fabbri", "Il metro è corto", "Braccio da finale", "Geometra del settore", "Collaudatore di attrezzi", "Lanciatore di cori da stadio", "Campione di lancio dei coriandoli"],
    F: ["Modalità Anita Włodarczyk", "Il disco di Sandra Elkasević", "Il peso di Valerie Adams", "Il martello di Sara Fantini", "Il metro è corto", "Braccio da finale", "Geometra del settore", "Collaudatrice di attrezzi", "Lanciatrice di cori da stadio", "Campionessa di lancio dei coriandoli"]
  }
};
function _wrapSesso(a) {
  if (wrapState.sesso) return wrapState.sesso;
  if (DEMO.atletaSesso && DEMO.atletaSesso[a.id]) { const s = String(DEMO.atletaSesso[a.id]).toUpperCase(); if (s === "M" || s === "F") return s; }   // sesso impostato dal coach
  // stessa regola del report (diario col ciclo, categoria "Allieve/Cadette…"). Prima si guardava il PROFILO del
  // programma di gruppo: se il madre era tarato su un'atleta, TUTTI i ragazzi del gruppo diventavano "F".
  if (typeof _waSesso === "function") { const s = String(_waSesso(a) || "").toUpperCase(); if (s === "M" || s === "F") return s; }
  return "M";
}
function _wrapCategoria(a) { return (a.scheda && a.scheda.anagrafica && a.scheda.anagrafica.categoria) || "—"; }
// miglior risultato di un atleta su un evento (gara se c'è, riserva: stagione). tempo per corse, misura per lanci.
function _wrapRisBest(a, disc, evento) {
  if (disc === "lanci") {
    const p = String(evento).split("|"), mezzo = p[0], kg = p[1] || "";
    const rows = (DEMO.lanciLog || []).filter(l => l.atletaId === a.id && (l.mezzo || "") === mezzo && String(l.kg != null ? l.kg : "") === kg && l.misura != null);
    return rows.length ? Math.max.apply(null, rows.map(l => Number(l.misura))) : null;
  }
  const dist = Number(evento);
  let t = (typeof pbRif === "function") ? pbRif(a, dist, true) : null;   // PB di gara
  if (t == null) {
    const start = _wrapSeasonStart(), ts = [];
    (DEMO.pistaLog || []).filter(l => l.atletaId === a.id && Number(l.distanza) === dist && l.data >= start).forEach(l => { (Array.isArray(l.tempi) ? l.tempi : []).forEach(x => { if (x != null) ts.push(Number(x)); }); if (l.tempo != null) ts.push(Number(l.tempo)); });
    if (ts.length) t = Math.min.apply(null, ts);
  }
  return t;
}
// evento di riferimento dell'atleta (per la Carta 2) + il suo miglior risultato
function _wrapEvento(st) {
  const a = st.a, disc = st.gruppo;
  if (disc === "lanci") { const b = st.lanciBest[0]; if (!b) return null; return { disc, dir: "up", evento: (b.mezzo || "") + "|" + (b.kg != null ? b.kg : ""), label: (b.mezzo || "") + (b.kg ? " " + b.kg + "kg" : ""), risultato: Number(b.misura) }; }
  // PRIMO numero della specialità ("100/200" → 100; prima diventava 100200)
  const mDist = String(a.specialita || "").match(/\d+/);
  let dist = mDist ? parseInt(mDist[0], 10) : NaN;
  if (!(dist > 0) && st.ripVeloci[0]) dist = st.ripVeloci[0].dist;
  if (!(dist > 0)) return null;
  const r = _wrapRisBest(a, disc, String(dist));
  if (r == null) return null;
  return { disc, dir: "down", evento: String(dist), label: dist + " m", risultato: r };
}
function _wrapInterp(x, r1, r10, dir) {   // r1 = riferimento livello 1 (top), r10 = livello 10
  const f = dir === "down" ? (x - r1) / (r10 - r1) : (r1 - x) / (r1 - r10);
  return Math.max(1, Math.min(10, Math.round(1 + f * 9)));
}
// livello Carta 2: 1) manuale (override) · 2) soglie assolute del tecnico · 3) relativo al gruppo (≥3 pari) · else 0 (da scoprire)
// livello pseudo-casuale ma STABILE per atleta+stagione (non cambia a ogni apertura)
function _wrapLvAuto(aid) {
  const seed = String(aid) + "|" + (typeof _wrapSeasonStart === "function" ? _wrapSeasonStart() : "");
  let h = 0; for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return (h % 10) + 1;   // 1..10
}
// auto=true (vista ATLETA): se non c'è niente da cui ricavare il livello, lo svela comunque (a caso, stabile).
function _wrapLivelloCalc(st, auto) {
  const a = st.a;
  const man = _wrapLv(a.id); if (man >= 1 && man <= 10) return { livello: man, fonte: "manuale" };
  const ev = _wrapEvento(st); if (!ev) return auto ? { livello: _wrapLvAuto(a.id), fonte: "auto", ev: null } : { livello: 0, fonte: null, ev: null };
  const cat = _wrapCategoria(a), sex = _wrapSesso(a);
  const key = ev.disc + "|" + sex + "|" + cat + "|" + ev.evento;
  const sg = DEMO.wrapSoglie && DEMO.wrapSoglie[key];
  if (sg && sg.l1 != null && sg.l10 != null && Number(sg.l1) !== Number(sg.l10)) return { livello: _wrapInterp(ev.risultato, Number(sg.l1), Number(sg.l10), ev.dir), fonte: "soglie", key, ev };
  // relativo al gruppo
  const pari = (DEMO.atleti || []).filter(x => !x.bloccato && ((typeof gruppoDi === "function") ? gruppoDi(x) : "vel") === ev.disc && _wrapCategoria(x) === cat && _wrapSesso(x) === sex);
  const vals = pari.map(x => _wrapRisBest(x, ev.disc, ev.evento)).filter(v => v != null && v > 0);
  if (vals.length >= 3) {
    const mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    const best = ev.dir === "down" ? mn : mx, worst = ev.dir === "down" ? mx : mn;
    if (best !== worst) return { livello: _wrapInterp(ev.risultato, best, worst, ev.dir), fonte: "gruppo", key, ev };
  }
  return auto ? { livello: _wrapLvAuto(a.id), fonte: "auto", key, ev } : { livello: 0, fonte: null, key, ev };
}
function setWrapSoglia(key, l1, l10) {
  DEMO.wrapSoglie = DEMO.wrapSoglie || {};
  const a = parseFloat(String(l1).replace(",", ".")), b = parseFloat(String(l10).replace(",", "."));
  if (isNaN(a) || isNaN(b)) delete DEMO.wrapSoglie[key]; else DEMO.wrapSoglie[key] = { l1: a, l10: b };
  if (typeof salvaCustom === "function") salvaCustom();
  disegna();
}
// finestra: il Wrapped si vede fino al 31 dicembre della stagione, poi sparisce
function _wrapVisibile() {
  const oggi = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  return oggi <= _wrapSeasonStart().slice(0, 4) + "-12-31";
}
// riga risultato della Carta 2 (sotto il nome): il "tuo numero dell'anno"
function _wrapRisultato(st) {
  if (st.gruppo === "lanci" && st.lanciBest.length) { const b = st.lanciBest[0]; return `Il tuo lancio dell'anno: ${b.misura} m con ${b.mezzo}${b.kg ? " da " + b.kg + " kg" : ""}`; }
  if (st.ripVeloci.length) { const top = st.ripVeloci.slice().sort((a, b) => (a.tempo / a.dist) - (b.tempo / b.dist))[0]; return `La tua ripetuta dell'anno: ${top.dist} m in ${_wrapT(top.tempo)}`; }
  return "";
}

// ======================= CARTE SVG (story 1080×1920) =======================
function _wrapSvgBase(inner, accent) {
  const W = 1080, H = 1920, ac = accent || "sgAccent";
  const logoUri = (typeof window !== "undefined" && window.METIS_LOGO_URI) ? window.METIS_LOGO_URI : "";
  const logo = logoUri
    ? `<clipPath id="wlg"><rect x="64" y="72" width="80" height="80" rx="20"/></clipPath><image clip-path="url(#wlg)" x="64" y="72" width="80" height="80" xlink:href="${logoUri}" href="${logoUri}"/>`
    : `<rect x="64" y="72" width="76" height="76" rx="18" fill="#2563c9"/><text x="102" y="126" font-family="Arial" font-size="46" font-weight="800" fill="#fff" text-anchor="middle">M</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
    <defs>
      <linearGradient id="sgBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1a2740"/><stop offset="1" stop-color="#0a0c12"/></linearGradient>
      <linearGradient id="sgAccent" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4d8df0"/><stop offset="1" stop-color="#7bc043"/></linearGradient>
      <linearGradient id="sgGold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f6c14b"/><stop offset="1" stop-color="#e68a2e"/></linearGradient>
      <linearGradient id="sgGlow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2740" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#sgBg)"/>
    <rect width="${W}" height="${H}" fill="url(#sgGlow)"/>
    ${logo}
    <text x="${logoUri ? 160 : 156}" y="108" font-family="Arial" font-size="42" font-weight="800" fill="#fff" letter-spacing="2">METIS</text>
    <text x="${logoUri ? 162 : 158}" y="140" font-family="Arial" font-size="20" font-weight="700" fill="#cfd6e2" letter-spacing="5">WRAPPED</text>
    ${inner}
  </svg>`;
}
function _wrapCardPresenzaSVG(st) {
  const b = _wrapBanda(st.presenzaPct);
  const esc = _wrapEsc, nome = esc(st.a.nome || "");
  const pct = st.presenzaPct != null ? st.presenzaPct + "%" : "—";
  // frase di apertura con le "chiodate"
  const apertura = st.chiodate ? `Quest'anno hai messo le chiodate ${st.chiodate} volte.` : "La tua stagione in pista.";
  // tre numeri
  const stat = (x, l, cx) => `<text x="${cx}" y="1486" font-family="Arial" font-size="60" font-weight="800" fill="#fff" text-anchor="middle">${esc(x)}</text><text x="${cx}" y="1532" font-family="Arial" font-size="26" fill="#cfd6e2" text-anchor="middle">${esc(l)}</text>`;
  const inner = `
    <text x="64" y="300" font-family="Arial" font-size="34" font-weight="600" fill="#9fb3cc" letter-spacing="2">QUANTO TI ABBIAMO VISTO IN PISTA</text>
    <text x="64" y="470" font-family="Arial" font-size="56" font-weight="700" fill="#e7ecf5">${esc(apertura).replace(/(.{1,30})(\s|$)/g, '<tspan x="64" dy="66">$1</tspan>')}</text>
    <rect x="64" y="780" width="952" height="300" rx="26" fill="url(#sgAccent)" fill-opacity=".12" stroke="url(#sgAccent)" stroke-opacity=".8" stroke-width="2"/>
    <text x="110" y="880" font-family="Arial" font-size="30" font-weight="700" fill="#a9cdff" letter-spacing="2">PRESENZA ${esc(pct)}</text>
    <text x="110" y="966" font-family="Arial" font-size="68" font-weight="800" fill="#fff">${esc(b ? b.titolo : "—")}</text>
    <text x="110" y="1024" font-family="Arial" font-size="27" fill="#cfd6e2">${st.svolti}/${st.assegnati} allenamenti · diario ${st.diari} volte</text>
    <text x="64" y="1200" font-family="Arial" font-size="31" font-style="italic" fill="#dbe1ec">${esc(b ? b.frase : "").replace(/(.{1,46})(\s|$)/g, '<tspan x="64" dy="46">$1</tspan>')}</text>
    <line x1="64" y1="1392" x2="1016" y2="1392" stroke="url(#sgAccent)" stroke-opacity=".5" stroke-width="3"/>
    ${stat(st.ore + "h", "ore in campo", 220)}${stat(st.km + " km", "percorsi", 540)}${stat(st.tipoTop || "—", "più frequente", 860)}
    <line x1="64" y1="1600" x2="1016" y2="1600" stroke="#ffffff" stroke-opacity=".15" stroke-width="2"/>
    ${st.memorabile ? `<text x="64" y="1664" font-family="Arial" font-size="26" fill="#9fb3cc" letter-spacing="2">DA RICORDARE</text><text x="64" y="1712" font-family="Arial" font-size="34" font-weight="700" fill="#fff">${esc(st.memorabile)}</text>` : ""}
    <text x="64" y="1850" font-family="Arial" font-size="40" font-weight="800" fill="#fff">${nome}</text>
    <text x="1016" y="1850" font-family="Arial" font-size="28" fill="#cfd6e2" text-anchor="end">stagione ${st.start.slice(0, 4)}/${Number(st.start.slice(0, 4)) + 1}</text>`;
  return _wrapSvgBase(inner);
}
function _wrapCardAlterEgoSVG(st, livello) {
  const esc = _wrapEsc, nome = esc(st.a.nome || "");
  const sesso = _wrapSesso(st.a);
  const tab = WRAP_LIVELLI[st.gruppo] || WRAP_LIVELLI.vel;
  const nomi = tab[sesso] || tab.M;
  const haLv = livello >= 1 && livello <= 10;
  const titolo = haLv ? nomi[livello - 1] : "Carta ancora da scoprire";
  const ris = _wrapRisultato(st);
  const col = !haLv ? "#9fb3cc" : (livello <= 2 ? "url(#sgGold)" : (livello <= 4 ? "url(#sgAccent)" : "#e7ecf5"));
  const ring = livello <= 2 ? "url(#sgGold)" : "url(#sgAccent)";
  const discLbl = st.gruppo === "lanci" ? "LANCI" : st.gruppo === "mezzo" ? "MEZZOFONDO" : "VELOCITÀ";
  const foto = (typeof fotoAtleta === "function") ? fotoAtleta(st.a.id) : "";
  // blocco in alto: FOTO dell'atleta (col badge livello) se c'è, altrimenti il cerchio LIVELLO
  let blocco, nameY;
  if (foto) {
    const cx = 540, cy = 560, r = 158, bx = cx + 112, by = cy + 112;
    blocco = `<clipPath id="wfoto"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
      <circle cx="${cx}" cy="${cy}" r="${r + 7}" fill="none" stroke="${ring}" stroke-width="7" stroke-opacity=".9"/>
      <image clip-path="url(#wfoto)" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" xlink:href="${foto}" href="${foto}"/>
      ${haLv ? `<circle cx="${bx}" cy="${by}" r="58" fill="#0a0c12" stroke="${ring}" stroke-width="5"/><text x="${bx}" y="${by + 20}" font-family="Arial" font-size="58" font-weight="800" fill="#fff" text-anchor="middle">${livello}</text>`
        : `<circle cx="${bx}" cy="${by}" r="52" fill="#0a0c12" stroke="#9fb3cc" stroke-width="4"/><text x="${bx}" y="${by + 18}" font-size="48" text-anchor="middle">🔒</text>`}
      ${haLv ? `<text x="${cx}" y="${cy - r - 20}" font-family="Arial" font-size="30" fill="#cfd6e2" text-anchor="middle" letter-spacing="3">LIVELLO ${livello}</text>` : ""}`;
    nameY = 860;
  } else {
    blocco = haLv ? `<circle cx="540" cy="640" r="150" fill="none" stroke="${ring}" stroke-width="5" stroke-opacity=".7"/>
      <text x="540" y="600" font-family="Arial" font-size="40" fill="#cfd6e2" text-anchor="middle">LIVELLO</text>
      <text x="540" y="730" font-family="Arial" font-size="150" font-weight="800" fill="#fff" text-anchor="middle">${livello}</text>`
      : `<text x="540" y="650" font-family="Arial" font-size="120" text-anchor="middle">🔒</text>`;
    nameY = 980;
  }
  const inner = `
    <text x="64" y="300" font-family="Arial" font-size="34" font-weight="600" fill="#9fb3cc" letter-spacing="2">IL TUO ALTER EGO · ${discLbl}</text>
    ${blocco}
    <text x="540" y="${nameY}" font-family="Arial" font-size="${titolo.length > 24 ? 52 : 64}" font-weight="800" fill="${col}" text-anchor="middle">${esc(titolo).replace(/(.{1,26})(\s|$)/g, '<tspan x="540" dy="70">$1</tspan>')}</text>
    ${ris ? `<rect x="64" y="1300" width="952" height="150" rx="22" fill="#ffffff" fill-opacity=".06" stroke="#ffffff" stroke-opacity=".14"/>
      <text x="540" y="1392" font-family="Arial" font-size="34" font-weight="700" fill="#fff" text-anchor="middle">${esc(ris)}</text>` :
      `<text x="540" y="1392" font-family="Arial" font-size="28" fill="#9fb3cc" text-anchor="middle">${haLv ? "" : "Imposta il livello dal pannello per svelare la carta."}</text>`}
    <text x="64" y="1850" font-family="Arial" font-size="40" font-weight="800" fill="#fff">${nome}</text>
    <text x="1016" y="1850" font-family="Arial" font-size="28" fill="#cfd6e2" text-anchor="end">Metis Wrapped</text>`;
  return _wrapSvgBase(inner);
}

// ---- condivisione: SVG → canvas → immagine → share sheet (o fallback scarica) ----
function _wrapShare(svg, filebase) {
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1920;
    const ctx = cv.getContext("2d"); ctx.fillStyle = "#0a0c12"; ctx.fillRect(0, 0, 1080, 1920);
    ctx.drawImage(img, 0, 0, 1080, 1920); URL.revokeObjectURL(url);
    cv.toBlob(async (b) => {
      if (!b) { alert("Non riesco a creare l'immagine."); return; }
      const file = new File([b], (filebase || "metis-wrapped") + ".jpg", { type: "image/jpeg" });
      try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "Metis Wrapped", text: "La mia stagione con Metis 🏃" }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
      const durl = cv.toDataURL("image/jpeg", 0.92);
      const out = document.getElementById("wrapOut");
      if (out) out.innerHTML = `<p class="et" style="margin:10px 0 8px">Tieni premuto sull'immagine per salvarla, poi condividila.</p><img src="${durl}" style="width:100%;border-radius:14px;display:block"><a class="btn btn-2" style="display:block;text-align:center;margin-top:10px;text-decoration:none" href="${durl}" download="${(filebase || "metis-wrapped")}.jpg">⬇ Scarica</a>`;
    }, "image/jpeg", 0.92);
  };
  img.onerror = () => { URL.revokeObjectURL(url); alert("Non riesco a generare l'immagine."); };
  img.src = url;
}
function wrapCondividi(quale) {
  const st = _wrapStats(wrapState.atletaRif); if (!st) return;
  const svg = quale === "ego" ? _wrapCardAlterEgoSVG(st, _wrapLivelloCalc(st).livello) : _wrapCardPresenzaSVG(st);
  _wrapShare(svg, "metis-wrapped-" + (quale === "ego" ? "alterego" : "presenza") + "-" + String(st.a.nome || "").toLowerCase().replace(/\s+/g, "-"));
}

// ======================= VISTA (allenatore) =======================
function vistaWrapped() {
  const stagione = _wrapSeasonStart().slice(0, 4);
  const sel = `
    <div class="card"><h3>🎉 Metis Wrapped</h3>
      <p class="et" style="margin-top:2px">La stagione <b>${stagione}/${Number(stagione) + 1}</b> (dal 1° settembre) in numeri, con due carte da condividere: <b>presenza</b> e <b>alter ego</b>. Solo per i tecnici.</p></div>
    <div class="card"><label class="lab">Atleta</label>
      <select onchange="setWrapAtleta(this.value)" style="margin-top:6px"><option value="">— scegli —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${wrapState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select></div>`;
  const atl = DEMO.atleti.find(x => x.id === wrapState.atletaRif);
  if (!atl) return sel + `<div class="card"><p class="et">Scegli un atleta per vedere il suo Wrapped.</p></div>`;
  const st = _wrapStats(atl.id);
  const b = _wrapBanda(st.presenzaPct);
  const sesso = _wrapSesso(atl);

  // numeri
  const numeri = `<div class="card"><p class="sez" style="margin-top:0">La stagione in numeri · ${atl.nome}</p>
    <div class="rp-grid">
      <div class="rp-cell"><div class="rp-k">Presenza</div><div style="font-size:26px;font-weight:800">${st.presenzaPct != null ? st.presenzaPct + "%" : "—"}</div><div class="rp-s">${st.svolti}/${st.assegnati} allenamenti${b ? " · " + b.titolo : ""}</div></div>
      <div class="rp-cell"><div class="rp-k">Diario</div><div style="font-size:26px;font-weight:800">${st.diari}</div><div class="rp-s">compilati</div></div>
      <div class="rp-cell"><div class="rp-k">Ore in campo</div><div style="font-size:26px;font-weight:800">${st.ore}h</div><div class="rp-s">tipo più frequente: ${st.tipoTop || "—"}</div></div>
      <div class="rp-cell"><div class="rp-k">${st.gruppo === "lanci" ? "Lanci" : "Km"}</div><div style="font-size:26px;font-weight:800">${st.gruppo === "lanci" ? st.nLanci : st.km + " km"}</div><div class="rp-s">${st.gruppo === "lanci" ? "registrati" : "percorsi (ripetute + corse)"}</div></div>
    </div>
    ${st.ripVeloci.length ? `<p class="et" style="margin:10px 0 4px"><b>Ripetute più veloci</b></p><div class="p-scroll"><table class="ptab" style="min-width:0"><thead><tr><th>Dist</th><th>Tempo</th><th>Data</th></tr></thead><tbody>${st.ripVeloci.map(r => `<tr><td>${r.dist} m</td><td class="pauto"><b>${_wrapT(r.tempo)}</b></td><td>${_wrapDaraIT(r.data)}</td></tr>`).join("")}</tbody></table></div>` : ""}
    ${st.lanciBest.length ? `<p class="et" style="margin:10px 0 4px"><b>Migliori lanci</b></p><div class="p-scroll"><table class="ptab" style="min-width:0"><thead><tr><th>Attrezzo</th><th>Misura</th><th>Data</th></tr></thead><tbody>${st.lanciBest.map(l => `<tr><td>${_wrapEsc(l.mezzo)}${l.kg ? " " + l.kg + "kg" : ""}</td><td class="pauto"><b>${l.misura} m</b></td><td>${_wrapDaraIT(l.data)}</td></tr>`).join("")}</tbody></table></div>` : ""}
  </div>`;

  // Carta 1
  const card1 = `<div class="card"><p class="sez" style="margin-top:0">Carta 1 · Presenza</p>
    <div style="max-width:300px;margin:0 auto 10px;border-radius:16px;overflow:hidden;box-shadow:0 10px 28px rgba(0,0,0,.45)">${_wrapCardPresenzaSVG(st)}</div>
    <button class="btn" onclick="wrapCondividi('presenza')">📲 Condividi la Carta 1</button></div>`;

  // Carta 2 — livello AUTOMATICO (manuale override > soglie > relativo al gruppo)
  const lvc = _wrapLivelloCalc(st), lv = lvc.livello, ev = lvc.ev;
  const fonteLbl = lvc.fonte === "manuale" ? "scelto a mano" : lvc.fonte === "soglie" ? "dalle soglie" : lvc.fonte === "gruppo" ? "relativo al gruppo" : "—";
  const man = _wrapLv(atl.id);
  const manOpts = `<option value="0" ${man === 0 ? "selected" : ""}>— automatico —</option>` + Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<option value="${n}" ${man === n ? "selected" : ""}>Livello ${n}${n === 1 ? " (top)" : ""}</option>`).join("");
  let sogliaEd = "";
  if (ev) {
    const key = ev.disc + "|" + sesso + "|" + _wrapCategoria(atl) + "|" + ev.evento;
    const sg = (DEMO.wrapSoglie && DEMO.wrapSoglie[key]) || {};
    const unit = ev.disc === "lanci" ? "m" : "s", kEsc = key.replace(/'/g, "\\'");
    sogliaEd = `<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)">
      <label class="lab">Soglie livelli · ${_wrapEsc(ev.label)} · ${_wrapEsc(_wrapCategoria(atl))} · ${sesso}</label>
      <p class="et" style="margin:4px 0 6px;color:var(--txt3)">Imposta il riferimento del <b>Livello 1</b> (top) e del <b>Livello 10</b>: i livelli in mezzo si calcolano da soli e valgono per <b>tutti</b> gli atleti di questa categoria/sesso/evento.</p>
      <div class="griglia2">
        <div><label class="lab">Livello 1 (${unit})</label><input id="wsg1" inputmode="decimal" value="${sg.l1 != null ? sg.l1 : ""}" placeholder="${ev.disc === "lanci" ? "es. 55" : "es. 11.5"}" style="margin-top:4px"></div>
        <div><label class="lab">Livello 10 (${unit})</label><input id="wsg10" inputmode="decimal" value="${sg.l10 != null ? sg.l10 : ""}" placeholder="${ev.disc === "lanci" ? "es. 30" : "es. 15"}" style="margin-top:4px"></div>
      </div>
      <button class="btn btn-2" style="width:auto;padding:7px 12px;margin-top:8px" onclick="setWrapSoglia('${kEsc}', document.getElementById('wsg1').value, document.getElementById('wsg10').value)">💾 Salva soglie</button>
      ${(DEMO.wrapSoglie && DEMO.wrapSoglie[key]) ? `<button class="btn btn-2" style="width:auto;padding:7px 12px;margin-top:8px;margin-left:6px" onclick="setWrapSoglia('${kEsc}','','')">✕ togli</button>` : ""}
    </div>`;
  }
  const card2 = `<div class="card"><p class="sez" style="margin-top:0">Carta 2 · Alter ego</p>
    <div class="griglia2">
      <div><label class="lab">Sesso (per i nomi)</label><select onchange="setWrapSesso(this.value)" style="margin-top:6px"><option value="">auto (${sesso})</option><option value="M" ${wrapState.sesso === "M" ? "selected" : ""}>Maschile</option><option value="F" ${wrapState.sesso === "F" ? "selected" : ""}>Femminile</option></select></div>
      <div><label class="lab">Livello <span style="color:var(--txt3)">(override)</span></label><select onchange="setWrapLv('${atl.id}',this.value)" style="margin-top:6px">${manOpts}</select></div>
    </div>
    <p class="et" style="margin:8px 0 0">Livello: <b>${lv > 0 ? lv + " · " + _wrapEsc((WRAP_LIVELLI[st.gruppo] || WRAP_LIVELLI.vel)[sesso][lv - 1]) : "— da scoprire —"}</b> ${lv > 0 ? `<span style="color:var(--txt3)">(${fonteLbl})</span>` : (ev ? `<span style="color:var(--txt3)">imposta le soglie qui sotto, o scegli un livello a mano</span>` : "<span style='color:var(--txt3)'>manca il risultato di riferimento per questa specialità</span>")}</p>
    ${sogliaEd}
    <div style="max-width:300px;margin:12px auto 10px;border-radius:16px;overflow:hidden;box-shadow:0 10px 28px rgba(0,0,0,.45)">${_wrapCardAlterEgoSVG(st, lv)}</div>
    <button class="btn" onclick="wrapCondividi('ego')">📲 Condividi la Carta 2</button></div>`;

  return sel + numeri + card1 + card2 + `<div id="wrapOut"></div>`;
}

// ======================= VISTA ATLETA (il proprio Wrapped) =======================
function vistaWrappedAtleta() {
  const aid = S.utente && S.utente.atletaId;
  const st = aid ? _wrapStats(aid) : null;
  if (!st || !_wrapVisibile()) return `<button class="indietro" onclick="vai('oggi')">‹ Oggi</button><div class="card"><h3>🎉 Metis Wrapped</h3><p class="et">Il tuo Wrapped non è disponibile.</p></div>`;
  const lv = _wrapLivelloCalc(st, true).livello;
  const intro = `<div class="card" style="background:linear-gradient(135deg,#7b3fe4,#4d8df0);color:#fff;border:0"><h3 style="color:#fff;margin:0">🎉 Il tuo Metis Wrapped</h3><p class="et" style="color:#fff;opacity:.92;margin-top:3px">La tua stagione ${st.start.slice(0, 4)}/${Number(st.start.slice(0, 4)) + 1}. Disponibile fino al 31 dicembre.</p></div>`;
  const c1 = `<div class="card"><p class="sez" style="margin-top:0">La tua presenza</p><div style="max-width:320px;margin:0 auto 10px;border-radius:16px;overflow:hidden;box-shadow:0 10px 28px rgba(0,0,0,.45)">${_wrapCardPresenzaSVG(st)}</div><button class="btn" onclick="wrapCondividiAtleta('presenza')">📲 Condividi</button></div>`;
  const c2 = `<div class="card"><p class="sez" style="margin-top:0">Il tuo alter ego</p><div style="max-width:320px;margin:0 auto 10px;border-radius:16px;overflow:hidden;box-shadow:0 10px 28px rgba(0,0,0,.45)">${_wrapCardAlterEgoSVG(st, lv)}</div><button class="btn" onclick="wrapCondividiAtleta('ego')">📲 Condividi</button></div>`;
  return `<button class="indietro" onclick="vai('oggi')">‹ Oggi</button>${intro}${c1}${c2}<div id="wrapOut"></div>`;
}
function wrapCondividiAtleta(quale) {
  const aid = S.utente && S.utente.atletaId; const st = aid ? _wrapStats(aid) : null; if (!st) return;
  const svg = quale === "ego" ? _wrapCardAlterEgoSVG(st, _wrapLivelloCalc(st, true).livello) : _wrapCardPresenzaSVG(st);
  _wrapShare(svg, "metis-wrapped-" + (quale === "ego" ? "alterego" : "presenza"));
}
// banner per la schermata "Oggi" dell'atleta (link al Wrapped), finché è nel periodo (fino al 31 dic)
function wrapBannerAtleta() {
  if (!_wrapVisibile()) return "";
  if (!(S.utente && S.utente.ruolo === "atleta" && S.utente.atletaId)) return "";
  return `<div class="card" style="cursor:pointer;border:0;background:linear-gradient(135deg,#7b3fe4,#4d8df0)" onclick="vai('wrapped')">
    <div style="display:flex;align-items:center;gap:12px">
      <span style="font-size:30px">🎉</span>
      <div style="flex:1"><p style="margin:0;font-weight:800;color:#fff;font-size:16px">È arrivato il tuo Metis Wrapped!</p>
        <p class="et" style="margin:2px 0 0;color:#fff;opacity:.92">La tua stagione in numeri + 2 carte da condividere. Tocca per aprirlo.</p></div>
      <span style="color:#fff;font-size:22px">›</span>
    </div></div>`;
}
