// Viste dell'allenatore: squadra, dettaglio atleta, calendario squadra, report.

const STATO = {
  v: ["p-verde", "in regola", "var(--verde)"],
  w: ["p-giallo", "attenzione", "var(--giallo)"],
  r: ["p-rosso", "rischio alto", "var(--rosso)"]
};
const TIPO_CELLA = { pista: "pista", palestra: "palestra", gara: "gara", salto: "salto", bici: "bici" };

function triage(lista) {
  const c = { v: 0, w: 0, r: 0 };
  (lista || DEMO.atleti).forEach(a => { const s = DEMO.mon[a.id]; if (s) c[s.stato]++; });
  return c;
}

// atleti ordinati per urgenza (rosso, giallo, verde)
function ordinaAtleti() {
  const ord = { r: 0, w: 1, v: 2 };
  return [...DEMO.atleti].sort((a, b) => ord[DEMO.mon[a.id].stato] - ord[DEMO.mon[b.id].stato]);
}
function colAcwr(v) { const n = parseFloat(v); return n >= 1.5 ? "var(--rosso)" : n >= 1.3 ? "var(--giallo)" : "var(--verde)"; }
function colProntezza(v) { const n = parseFloat(v); return n >= 3.5 ? "var(--verde)" : n >= 2.5 ? "var(--giallo)" : "var(--rosso)"; }
function nomeAtleta(id) { return (DEMO.atleti.find(a => a.id === id) || {}).nome || id; }
// nome breve "Mario R." robusto anche con una sola parola (evita crash su nomi senza cognome)
function nomeBreve(nome) { const p = String(nome || "").trim().split(/\s+/).filter(Boolean); return p.length >= 2 ? p[0] + " " + p[1][0] + "." : (p[0] || "—"); }

// gruppi per disciplina: si toccano per vedere solo gli atleti di quel gruppo
const GRUPPI = [
  ["vel", "Velocisti / Saltatori", ["velocita", "velocità", "salti", "palestra", "prove", "prove multiple", "combinata"]],
  ["lanci", "Lanciatori", ["lanci"]],
  ["mezzo", "Mezzofondo / Fondo", ["mezzofondo", "fondo", "mezzofondo/fondo"]]
];
function gruppoDi(a) {
  const d = (a.disciplina || "").toLowerCase();
  const g = GRUPPI.find(x => x[2].includes(d));
  return g ? g[0] : "vel"; // default: velocisti/saltatori (il sistema principale)
}
// gruppo di SCHERMO (per i tab e le liste): gli atleti "online" vivono in una scheda a sé, staccati dalla
// disciplina. La disciplina VERA (gruppoDi) resta per programmi, tempi ed editor pista/palestra/mezzo.
function atletaEOnline(a) { const id = a && (a.id || a); return !!(id && DEMO.atletaOnline && DEMO.atletaOnline[id]); }
function gruppoSchermo(a) { return atletaEOnline(a) ? "online" : gruppoDi(a); }
function nomeGruppo(k) { if (k === "online") return "Online"; const g = GRUPPI.find(x => x[0] === k); return g ? g[1] : "Tutti"; }
function atletiDelGruppo(gk) { return DEMO.atleti.filter(a => gruppoSchermo(a) === gk); }
function setGruppo(gk) { S.gruppo = gk; disegna(); }   // cambia scheda restando dove sei
function chipsGruppi() {
  const nOnline = (DEMO.atleti || []).filter(a => atletaEOnline(a)).length;
  const chips = GRUPPI.map(([k, l]) => {
    const n = atletiDelGruppo(k).length;
    return `<button class="${S.gruppo === k ? "on" : ""}" onclick="setGruppo('${k}')">${l}${n ? " · " + n : ""}</button>`;
  });
  if (nOnline) chips.push(`<button class="${S.gruppo === "online" ? "on" : ""}" onclick="setGruppo('online')">💻 Online · ${nOnline}</button>`);
  return `<div class="tabbar" style="margin-bottom:11px">${chips.join("")}</div>`;
}

// testo compatto di una riga di programma (pista vel/lanci/mezzo o palestra) — per la vista "Oggi"
function _txtRigaProg(r, g, tipo) {
  if (!r) return "";
  if (tipo !== "palestra" && (String(r.bMin || "").trim() || (r.bTipo && r.bTipo !== "continuo"))) return `🚴 ${r.contenuto ? r.contenuto + " · " : ""}${r.bMin ? r.bMin + "′ " : ""}${r.bTipo || ""}${r.bRpe ? " · RPE " + r.bRpe : ""}${r.bFc ? " · FC " + r.bFc : ""}${r.rec ? " · rec " + r.rec : ""}`.trim();
  if (tipo === "palestra") return `${r.esercizio || ""}${(r.serie && r.rep) ? " " + r.serie + "×" + r.rep : ""}${r.perc ? " @" + r.perc + "%" : ""}${r.tut ? " · TUT " + r.tut : ""}${r.rec ? " · rec " + r.rec : ""}`.trim();
  if (g === "lanci") return `${r.mezzo || r.contenuto || ""}${r.kg ? " " + r.kg + "kg" : ""}${r.n ? " ×" + r.n : ""}${r.tipo ? " (" + r.tipo + ")" : ""}${r.rec ? " · rec " + r.rec : ""}`.trim();
  if (g === "mezzo") return `${r.mezzo || r.contenuto || ""}${(Number(r.distanza) > 0) ? " " + (Number(r.n) > 0 ? r.n + "×" : "") + r.distanza + "m" : ""}${r.min ? " " + r.min + "′" : ""}${r.rec ? " · rec " + r.rec : ""}`.trim();
  return `${r.contenuto || ""}${(r.distanza && r.n) ? " " + r.n + "×" + r.distanza + "m" : ""}${r.perc ? " @" + r.perc + "%" : ""}${r.rec ? " · rec " + r.rec : ""}`.trim();
}
// giorni del programma MADRE del gruppo che cadono in una data, per un tipo (TUTTI: doppie sedute comprese)
// → [{ giorno, g, righe, nota, focus, bici }]
function _madreGiorniData(gk, tipo, data) {
  const prog = tipo === "palestra" ? ((typeof palDi === "function") ? palDi(gk) : null) : ((typeof pistaDi === "function") ? pistaDi(gk) : null);
  const pa = (prog && typeof mesoAttivo === "function") ? mesoAttivo(prog, data, false) : null;
  if (!pa) return [];
  const wd = GG_ISO[wdIdx(data)], out = [];
  (pa.m.giorni || []).forEach((gi, idx) => {
    if ((gi.giornoSett || "") !== wd) return;
    const sett = gi.settimane && gi.settimane[pa.settIdx];
    const righe = (sett && sett.righe) || [];
    const altro = (typeof riscLista === "function" && riscLista(gi).length) || ["plio", "core", "speciali"].some(k => (gi[k] || []).some(r => r && r.es));
    if (righe.some(r => _txtRigaProg(r, gk, tipo)) || altro) out.push({ giorno: idx + 1, g: gi, righe, nota: (sett && sett.nota) || "", focus: pa.m.focus || "", bici: !!gi.bici });
  });
  return out;
}
// righe del programma MADRE per una data (tutti i giorni di quel giorno della settimana) → {giorno, righe} o null
function _madreRigheOggi(g, tipo, oggi) {
  const gi = _madreGiorniData(g, tipo, oggi).filter(x => x.righe.length);
  if (!gi.length) return null;
  return { giorno: gi[0].giorno, giorni: gi.map(x => x.giorno), righe: gi.reduce((t, x) => t.concat(x.righe), []) };
}
// righe del programma di UN ATLETA per una data (personale/madre + override + modifica di quel giorno), tutti i giorni
function _righeAtletaData(a, data, tipo) {
  if (!a) return [];
  // come seduteDelGiorno: la modifica «solo oggi» sostituisce le sedute del tipo d'origine con la sua (anche di altro tipo)
  const mod = (typeof _modApprovataDi === "function") ? _modApprovataDi(a.id, data) : null;
  const righeMod = (mod && mod.tipo === tipo) ? (mod.righe || []) : [];
  if (mod && (!mod.orig || mod.orig === tipo)) return JSON.parse(JSON.stringify(righeMod));
  const prog = tipo === "palestra" ? _progPal(a) : _progPista(a);
  const pa = (prog && typeof mesoAttivo === "function") ? mesoAttivo(prog, data, false) : null;
  let out = [];
  if (pa) {
    const wd = GG_ISO[wdIdx(data)], mi = (prog.mesocicli || []).indexOf(pa.m);
    (pa.m.giorni || []).forEach((g, gi) => {
      if (giornoSettEff(a, tipo, gi, g, pa.settIdx) !== wd) return;
      const sett = g.settimane && g.settimane[pa.settIdx];
      out = out.concat(overrideRighe(a, tipo, mi, gi, pa.settIdx) || (sett && sett.righe) || []);
    });
  }
  return JSON.parse(JSON.stringify(righeMod.concat(out)));
}
function _escO(v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
// riquadro compatto di UN giorno del madre (riscaldamento in breve, plio/speciali, lavori uno per riga)
function _madreGiornoBox(x, gk, tipo) {
  const g = x.g, risc = (typeof riscLista === "function") ? riscLista(g) : [];
  const n = k => (g[k] || []).filter(r => r && r.es).length;
  const agg = [n("plio") ? `🦘 Pliometria · ${n("plio")}` : "", n("speciali") ? `⚡ Esercizi speciali · ${n("speciali")}` : "", n("core") ? `🧱 Core · ${n("core")}` : ""].filter(Boolean);
  const rr = x.righe.map(r => _txtRigaProg(r, gk, tipo)).filter(Boolean);
  const tit = x.bici ? "🚴 Bici" : tipo === "pista" ? "🏃 Pista" : "🏋 Palestra";
  return `<div class="mg-gio">
    <div class="mg-tit">${tit} · giorno ${x.giorno}</div>
    ${risc.length ? `<div class="mg-sub">🔥 Riscaldamento: ${risc.map(_escO).join(" → ")}</div>` : ""}
    ${agg.length ? `<div class="mg-sub">${agg.join(" · ")}</div>` : ""}
    ${rr.length ? `<ol class="mg-righe">${rr.map(t => `<li>${_escO(t)}</li>`).join("")}</ol>` : ""}
  </div>`;
}
// righe leggibili di una SEDUTA generata (quella che l'atleta vede: tempi dal PB, pesi dal massimale)
function _righeSedutaTxt(s) {
  const T = t => (typeof _riepT === "function") ? _riepT(t) : t;
  const rec = sec => { sec = Math.round(Number(sec) || 0); if (!sec) return ""; const m = Math.floor(sec / 60), r = sec % 60; return m ? m + "′" + (r ? String(r).padStart(2, "0") : "") : r + "″"; };
  if (s.tipo === "palestra") return (s.esercizi || []).filter(x => x && x.nome).map(x => `${x.ss ? "🔗" + x.ss + " " : ""}${x.nome} ${x.serie || "?"}×${x.repTxt || x.rep || "?"}${x.peso ? " @" + x.peso + " kg" : x.percentuale ? " @" + x.percentuale + "%" : ""}${x.tut ? " · TUT " + x.tut : ""}${x.recuperoSec ? " · rec " + rec(x.recuperoSec) : ""}`);
  return (s.elementi || []).map(e => {
    if (!e) return "";
    const c = String(e.contenuto || "").trim();
    if (e.bici) return `🚴 ${c ? c + " · " : ""}${e.min ? e.min + "′ " : ""}${e.tipo || ""}${e.rpe ? " · RPE " + e.rpe : ""}${e.fc ? " · FC " + e.fc : ""}`.trim();
    if (e.seg) return `🏁 ${c || "Segment run"} ${e.segSec || "?"}s × ${e.intervalli || "?"}`;
    if (e.fk) return `🔀 ${c || "Fartlek"}`;
    if (e.salti) return `🦘 ${c || "Salti"} · ${e.ripetute || "?"} salti`;
    if (Array.isArray(e.misure)) return `🥏 ${e.mezzo || c || "Lanci"}${e.kg ? " " + e.kg + " kg" : ""}${e.lanci ? " × " + e.lanci : ""}${e.recupero ? " · rec " + e.recupero : ""}`;
    if (Number(e.min) > 0) return `${e.min}′ ${e.mezzo || c || "corsa continua"}${e.ritmoSecKm && typeof _mzMMSS === "function" ? " · " + _mzMMSS(e.ritmoSecKm) + "/km" : ""}`;
    if (e.scala) return `${c ? c + " " : ""}${e.blocchi || 1}×(${(e.scala || []).join("-")}) m${e.percentuale ? " @" + e.percentuale + "%" : ""}${e.recupero ? " · rec " + e.recupero : ""}`;
    const rd = (e.ripetute && e.distanza) ? `${e.ripetute}×${e.distanza} m` : (e.distanza ? e.distanza + " m" : "");
    const rit = e.ritmoSecKm && typeof _mzMMSS === "function" ? " · " + _mzMMSS(e.ritmoSecKm) + "/km" : "";
    return `${c || e.mezzo || ""} ${rd}${e.percentuale ? " @" + e.percentuale + "%" : ""}${e.target ? " → " + T(e.target) : ""}${rit}${e.recupero ? " · rec " + e.recupero : ""}`.trim();
  }).filter(Boolean);
}
// riscaldamento IN ORDINE con gli esercizi di ogni parte (andature, mobilità…)
function _dettRiscHTML(lista, mappa) {
  if (!lista || !lista.length) return "";
  return `<div class="card"><p class="sez" style="margin-top:0">🔥 Riscaldamento · in ordine</p>
    ${lista.map((n, i) => { const v = (mappa && Array.isArray(mappa[n])) ? mappa[n] : ((DEMO.schede && DEMO.schede[n]) || []);
      return `<div class="md-risc"><b>${i + 1}. ${_escO(n)}</b>${v.length ? `<ol>${v.map(e => `<li>${_escO(e)}</li>`).join("")}</ol>` : `<p class="et" style="margin:2px 0 0">(nessun esercizio elencato)</p>`}</div>`; }).join("")}</div>`;
}
function _dettLavoriHTML(tit, righe) {
  return righe.length ? `<div class="card"><p class="sez" style="margin-top:0">${tit}</p><ol class="mg-righe" style="margin:0">${righe.map(t => `<li>${_escO(t)}</li>`).join("")}</ol></div>` : "";
}
// FOGLIO: programma MADRE completo di un giorno (riscaldamento esercizio per esercizio, plio, speciali, core, lavori)
function apriMadreGiorno(gk, data) {
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  let focusVisto = false;
  const blocchi = ["pista", "palestra"].map(tipo => _madreGiorniData(gk, tipo, data).map(x => {
    const fx = (x.focus && !focusVisto) ? x.focus : ""; if (x.focus) focusVisto = true;
    const g = x.g, tit = x.bici ? "🚴 Bici" : tipo === "pista" ? "🏃 Pista" : "🏋 Palestra";
    const rr = x.righe.map(r => _txtRigaProg(r, gk, tipo)).filter(Boolean);
    return `<p class="sez" style="margin-top:14px">${tit} · giorno ${x.giorno}</p>
      ${fx || x.nota ? `<div class="card" style="padding:10px 12px">${fx ? `<p class="et" style="margin:0">🎯 Focus del mesociclo: <b>${_escO(fx)}</b></p>` : ""}${x.nota ? `<p class="et" style="margin:${fx ? "6px" : "0"} 0 0">📝 ${_escO(x.nota)}</p>` : ""}</div>` : ""}
      ${_dettRiscHTML(typeof riscLista === "function" ? riscLista(g) : [], typeof riscVociMap === "function" ? riscVociMap(g) : null)}
      ${typeof bloccoPliometria === "function" ? bloccoPliometria({ plio: g.plio }) : ""}
      ${typeof bloccoSpeciali === "function" ? bloccoSpeciali({ speciali: g.speciali }) : ""}
      ${typeof bloccoCore === "function" ? bloccoCore({ core: g.core }) : ""}
      ${_dettLavoriHTML(tipo === "palestra" ? "🏋 Esercizi" : x.bici ? "🚴 Bici" : "🏃 Lavori in pista", rr)}`;
  }).join("")).join("");
  mostraFoglio(`<div class="foglio-top"><h3>Programma madre · ${nomeGruppo(gk)}</h3>
      <button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
    <p class="et" style="margin:0">${cap(typeof dataLunga === "function" ? dataLunga(data) : data)} · come lo trova chi segue il programma madre (i tempi e i pesi escono dal PB e dai massimali di ognuno).</p>
    ${blocchi || `<div class="card" style="margin-top:12px"><p class="et" style="margin:0">Riposo: nessun allenamento madre in questo giorno.</p></div>`}`);
}
// FOGLIO: la giornata di UN atleta (quello che vede lui: madre o personale, con le modifiche)
function apriGiornoAtleta(aid, data) {
  const a = (DEMO.atleti || []).find(x => x.id === aid); if (!a) return;
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  let sd = []; try { sd = seduteDelGiorno(data, false, a) || []; } catch (e) { sd = []; }
  const blocchi = sd.map(s => {
    const tit = s.bici ? "🚴 Bici" : s.tipo === "pista" ? "🏃 Pista" : "🏋 Palestra";
    return `<p class="sez" style="margin-top:14px">${tit}${s.giorno ? " · giorno " + s.giorno : ""}${s.daMod ? " · ✏️ modificato solo per oggi" : ""}${s.chiusa ? ` · <span style="color:var(--verde)">✓ chiuso</span>` : ""}</p>
      ${s.focus || s.obiettivi ? `<div class="card" style="padding:10px 12px">${s.focus ? `<p class="et" style="margin:0">🎯 <b>${_escO(s.focus)}</b></p>` : ""}${s.obiettivi ? `<p class="et" style="margin:${s.focus ? "6px" : "0"} 0 0">📝 ${_escO(s.obiettivi)}</p>` : ""}</div>` : ""}
      ${_dettRiscHTML(s.riscaldamento || [], s.riscVoci)}
      ${typeof bloccoPliometria === "function" ? bloccoPliometria(s) : ""}
      ${typeof bloccoSpeciali === "function" ? bloccoSpeciali(s) : ""}
      ${typeof bloccoCore === "function" ? bloccoCore(s) : ""}
      ${_dettLavoriHTML(s.tipo === "palestra" ? "🏋 Esercizi" : s.bici ? "🚴 Bici" : "🏃 Lavori in pista", _righeSedutaTxt(s))}`;
  }).join("");
  mostraFoglio(`<div class="foglio-top"><h3>${_escO(a.nome)}</h3>
      <button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
    <p class="et" style="margin:0">${cap(typeof dataLunga === "function" ? dataLunga(data) : data)} · il suo allenamento, come lo vede l'atleta (tempi dal suo PB, pesi dai suoi massimali).</p>
    ${blocchi || `<div class="card" style="margin-top:12px"><p class="et" style="margin:0">Riposo: nessun allenamento in questo giorno.</p></div>`}
    <button class="btn btn-2" style="margin-top:12px" onclick="chiudiScheda();apriAtleta('${aid}')">Apri la scheda dell'atleta ›</button>`);
}

// ---------- OGGI (allenatore): colpo d'occhio sulla giornata della squadra ----------
function vistaOggiCoach() {
  const oggi = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const dataLbl = (typeof dataLunga === "function") ? cap(dataLunga(oggi)) : oggi;
  const g = S.gruppo || "vel";
  const lista = ((typeof atletiDelGruppo === "function") ? atletiDelGruppo(g) : (DEMO.atleti || [])).slice().sort((x, y) => String(x.nome).localeCompare(String(y.nome)));
  const info = lista.map(a => {
    let prog = [];
    try { prog = (typeof seduteDelGiorno === "function") ? (seduteDelGiorno(oggi, false, a) || []) : []; } catch (e) { prog = []; }
    const svOggi = ((DEMO.seduteSvolte || {})[a.id] || []).filter(s => s.data === oggi);
    const svNorm = svOggi.filter(s => s.tipo !== "extra");
    const extra = svOggi.filter(s => s.tipo === "extra");
    const dObj = ((DEMO.diariStorico || {})[a.id] || []).find(v => v.data === oggi) || null;
    // seduta per seduta (doppie comprese): verde solo se le ha chiuse TUTTE
    const nChiuse = prog.filter(s => s.chiusa).length;
    const fattoTutto = prog.length ? nChiuse === prog.length : svNorm.length > 0;
    return { a, prog, svNorm, extra, diario: !!dObj, dObj, fattoTutto, parz: !fattoTutto && (nChiuse > 0 || svNorm.length > 0) };
  });
  const allena = info.filter(x => x.prog.length || x.svNorm.length);
  const chiusi = allena.filter(x => x.fattoTutto).length;
  const daFare = allena.length - chiusi;
  const diarioN = info.filter(x => x.diario).length;
  const esc = _escO;
  const _pr = x => (typeof _notifPront === "function") ? _notifPront(x.dObj) : null;
  const daGestire = info.filter(x => x.dObj && (x.dObj.fastidi || (_pr(x) != null && _pr(x) < 2.5)));
  // 📭 programma PERSONALE finito mentre il madre continua → quell'atleta non ha più allenamenti (v3.57)
  const finiti = (typeof persFinitiDi === "function") ? persFinitiDi(lista, oggi) : [];
  const nGest = daGestire.length + finiti.length;
  const extraOggi = info.filter(x => x.extra.length);
  const iniz = n => (String(n || "").trim().split(/\s+/).slice(0, 2).map(w => w[0] || "").join("") || "?").toUpperCase();
  const av = (n, cls) => `<span class="av ${cls || ""}">${iniz(n)}</span>`;
  // NOMI: verde = fatto, giallo = da fare (niente più lista lunga da scorrere)
  const chip = (x, ok, coda, click) => `<button class="nm-chip ${ok ? "ok" : "no"}" onclick="${click || `apriAtleta('${x.a.id}')`}">${ok ? "✓ " : ""}${esc(x.a.nome)}${coda || ""}</button>`;
  const legenda = (ok, no) => `<p class="et nm-leg"><span class="nm-dot ok"></span>${ok} · <span class="nm-dot no"></span>${no}</p>`;
  const riposo = info.length - allena.length;
  const allenaHtml = `<p class="sez">🏃 Allenamento · ${chiusi}/${allena.length} completati</p>
    <div class="card">${allena.length
      ? `<div class="nm-chips">${allena.map(x => chip(x, x.fattoTutto, x.parz ? " · ½" : "")).join("")}</div>
        ${legenda("completato", "da fare o non chiuso" + (allena.some(x => x.parz) ? " · ½ = fatta solo una parte" : ""))}
        ${riposo > 0 ? `<p class="et" style="margin:4px 0 0;color:var(--txt3)">Oggi a riposo: ${riposo}</p>` : ""}`
      : `<p class="et" style="margin:0">Nessun allenamento programmato oggi per questo gruppo.</p>`}</div>`;
  const diarioHtml = `<p class="sez">📓 Diario · ${diarioN}/${lista.length} compilati</p>
    <div class="card">${lista.length ? `<div class="nm-chips">${info.map(x => chip(x, x.diario, x.dObj && x.dObj.fastidi ? " 🩹" : "")).join("")}</div>${legenda("compilato", "non ancora")}` : `<p class="et" style="margin:0">Nessun atleta in questo gruppo.</p>`}</div>`;
  const extraHtml = extraOggi.length
    ? `<p class="sez">➕ Allenamenti in più · ${extraOggi.length}</p><div class="card"><div class="nm-chips">${extraOggi.map(x => chip(x, true, " · " + x.extra.map(sv => { const inf = (typeof _extraInfo === "function") ? _extraInfo(sv) : { icona: "➕" }; return inf.icona; }).join(""), `vediExtra('${x.a.id}','${oggi}',null)`)).join("")}</div>
      <p class="et" style="margin:6px 0 0;color:var(--txt3)">Tocca un nome per vedere cosa ha fatto (con la frequenza cardiaca se ha caricato il file).</p></div>`
    : "";

  // --- PROGRAMMA MADRE di OGGI + PERSONALIZZATI (chi oggi ha un programma diverso dal madre) ---
  const online = (g === "online");   // scheda Online: nessun programma madre di gruppo (tutti personali)
  const mGiorni = online ? [] : ["pista", "palestra"].map(tipo => _madreGiorniData(g, tipo, oggi).map(x => ({ tipo, x }))).reduce((t, a) => t.concat(a), []);
  const _rowsTxt = (righe, tipo) => (righe || []).map(r => _txtRigaProg(r, g, tipo)).filter(Boolean);
  const madreRighe = tipo => mGiorni.filter(m => m.tipo === tipo).reduce((t, m) => t.concat(m.x.righe), []);
  const persAtl = [];
  lista.forEach(a => {
    const diffs = [];
    ["pista", "palestra"].forEach(tipo => {
      if (tipo === "pista" && typeof atletaSoloPalestra === "function" && atletaSoloPalestra(a)) return;   // solo palestra: la pista non lo riguarda
      const aTxt = _rowsTxt(_righeAtletaData(a, oggi, tipo), tipo), mTxt = online ? [] : _rowsTxt(madreRighe(tipo), tipo);
      if (!online && JSON.stringify(aTxt) === JSON.stringify(mTxt)) return;   // identico al madre → non è personalizzato
      if (online && !aTxt.length) return;
      diffs.push({ tipo, righe: aTxt, riposo: !aTxt.length && mTxt.length > 0 });
    });
    if (diffs.length) persAtl.push({ a, diffs });
  });
  const segueMadre = online ? 0 : lista.length - persAtl.length;
  const madreHtml = online ? "" : `<p class="sez">📋 Programma madre di oggi · ${nomeGruppo(g)}</p>
    ${mGiorni.length
      ? `<div class="card mg-card" onclick="apriMadreGiorno('${g}','${oggi}')">
          ${mGiorni.map(m => _madreGiornoBox(m.x, g, m.tipo)).join("")}
          <p class="mg-tocca">👆 Tocca per vedere tutto: riscaldamento esercizio per esercizio, pliometria, esercizi speciali e lavori</p></div>
        ${segueMadre > 0 ? `<p class="et" style="margin:-4px 2px 10px;color:var(--txt3)">${segueMadre === 1 ? "Lo segue 1 atleta" : "Lo seguono " + segueMadre + " atleti"}.</p>` : ""}`
      : `<div class="card"><p class="et" style="margin:0">Riposo — nessun allenamento madre oggi per questo gruppo.</p></div>`}`;
  const persHtml = `<p class="sez">✏️ ${online ? "Programmi di oggi (personali)" : "Allenamenti personalizzati oggi"} · ${persAtl.length}</p>
    ${persAtl.length ? persAtl.map(d => `<div class="card mg-card" onclick="apriGiornoAtleta('${d.a.id}','${oggi}')">
        <div class="mg-tit" style="font-size:15px">${esc(d.a.nome)}</div>
        ${d.diffs.map(x => `<div class="mg-gio" style="margin-top:6px"><div class="mg-sub" style="font-weight:600;color:var(--txt)">${x.tipo === "pista" ? "🏃 Pista" : "🏋 Palestra"}</div>
          ${x.righe.length ? `<ol class="mg-righe">${x.righe.map(t => `<li>${esc(t)}</li>`).join("")}</ol>` : `<p class="et" style="margin:2px 0 0">${x.riposo ? "riposo (oggi non fa l'allenamento madre)" : "—"}</p>`}</div>`).join("")}
        <p class="mg-tocca">👆 Tocca per la sua giornata completa</p></div>`).join("")
      : `<div class="card"><p class="et" style="margin:0">${online ? "Nessun atleta online si allena oggi." : "Tutti seguono il programma madre oggi. ✓"}</p></div>`}`;

  // riga "da gestire" (priorità): fastidio / prontezza bassa — in evidenza
  const rigaGest = x => {
    const p = _pr(x);
    const motivi = [x.dObj.fastidi ? "🩹 fastidio oggi" : "", (p != null && p < 2.5) ? "🔋 prontezza bassa " + p.toFixed(1) : ""].filter(Boolean).join(" · ");
    return `<div class="card riga-a oggi-row s-alert" onclick="apriAtleta('${x.a.id}')">${av(x.a.nome, "av-alert")}
      <div style="flex:1;min-width:0"><h3 style="margin:0">${esc(x.a.nome)}</h3><p class="et" style="margin-top:2px;color:var(--rosso)">${motivi}</p></div>
      <span class="freccia">›</span></div>`;
  };
  const pctFatti = allena.length ? Math.round(chiusi / allena.length * 100) : 0;
  const hero = `<div class="card oggi-hero">
    <div class="oggi-head">
      <div><div class="oggi-data">${dataLbl}</div><div class="et" style="margin-top:2px">${nomeGruppo(g)} · ${lista.length} atlet${lista.length === 1 ? "a" : "i"}</div></div>
      <span class="oggi-perc">${allena.length ? pctFatti + "%" : "—"}</span>
    </div>
    <div class="oggi-prog"><div class="oggi-prog-lab"><span>Allenamenti di oggi</span><b>${chiusi}/${allena.length} fatti</b></div>
      <div class="prog-bar"><i style="width:${pctFatti}%"></i></div></div>
    <div class="oggi-mini">
      <div><b style="color:${daFare ? "var(--ambra,#e6a83c)" : "var(--verde)"}">${daFare}</b><span>da fare</span></div>
      <div><b>${diarioN}/${lista.length}</b><span>diario</span></div>
      <div><b style="color:${nGest ? "var(--rosso)" : "var(--verde)"}">${nGest}</b><span>da gestire</span></div>
    </div></div>`;
  const nRiep = (typeof _riepNChiuse === "function") ? _riepNChiuse(g) : 0;
  const ieriRiep = (typeof giornoRiepilogo === "function") && giornoRiepilogo() !== oggi;
  const btnRiep = `<button class="btn btn-2" style="margin-bottom:11px;display:flex;align-items:center;gap:12px;text-align:left;border-color:var(--blu)" onclick="S._riepGiorno=null;apriRiepOggi('${g}')">
      <span style="font-size:24px">📋</span><span style="flex:1"><b style="font-size:15px">Riepilogo ${ieriRiep ? "di ieri" : "di oggi"}</b><br><span class="et" style="margin:0">tempi, esercizi e RPE di chi ha chiuso · ${nRiep} sedut${nRiep === 1 ? "a" : "e"} · anche dei giorni passati</span></span><span class="freccia">›</span></button>`;
  return `${(typeof chipsGruppi === "function") ? chipsGruppi() : ""}
  ${hero}
  ${btnRiep}
  ${(g !== "online" && typeof avviaCronoLive === "function") ? `<button class="btn cl-start" onclick="avviaCronoLive()">⏱ Start allenamento · cronometro di gruppo</button>` : ""}
  ${daGestire.length
      ? `<p class="sez" style="color:var(--rosso)">⚠️ Da gestire oggi · ${daGestire.length}</p>${daGestire.map(rigaGest).join("")}`
      : (finiti.length ? "" : `<div class="card ok-card"><p class="et" style="margin:0;color:var(--verde)">✓ Nessuna criticità oggi: nessun fastidio o prontezza bassa.</p></div>`)}
  ${finiti.length ? `<p class="sez" style="color:var(--rosso)">📭 Senza allenamenti · programma personale finito · ${finiti.length}</p>` +
      finiti.map(r => `<div class="card" style="border-color:rgba(240,80,80,.6)"><p class="et" style="margin:0"><b style="color:var(--txt)">${esc(r.a.nome)}</b> non vede allenamenti di ${r.tipo}: ${persFinitoTesto(r)}.</p>${persFinitoAzioni(r)}</div>`).join("") : ""}
  ${diarioHtml}
  ${allenaHtml}
  ${extraHtml}
  ${madreHtml}
  ${persHtml}`;
}

// ---------- RIEPILOGO DI OGGI (coach): tempi / esercizi + RPE di ogni atleta, a colpo d'occhio ----------
// La "giornata" va dalle 7:00 alle 7:00 del giorno dopo: prima delle 7 si vede ancora ieri (chi chiude tardi la sera
// resta nel riepilogo della sua giornata), alle 7 si azzera e si vedono solo gli allenamenti del nuovo giorno.
const RIEP_ORA_CAMBIO = 7;
function giornoRiepilogo() { const d = new Date(); if (d.getHours() < RIEP_ORA_CAMBIO) d.setDate(d.getDate() - 1); return isoDiData(d); }
function _riepT(t) { const n = Number(t); if (t == null || t === "" || isNaN(n)) return ""; return (n >= 60 && typeof _mzMMSSc === "function") ? _mzMMSSc(n) : n.toFixed(2); }
function _riepEsc(v) { return (typeof escH === "function") ? escH(v) : String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
// righe di una seduta di PISTA: { tit, val, rpe, nc, nota }
function _riepRighePista(sv) {
  const d = sv.dati || {}, out = [];
  const cm = (typeof _fcContinuiSv === "function") ? _fcContinuiSv(sv.atleta_id, sv.data, d.elementi) : {};
  (d.elementi || []).forEach((e, ei) => {
    if (!e) return;
    let tit = "", val = "";
    const cont = String(e.contenuto || "").trim();
    if (e.seg) { const m = (e.misureSeg || []).filter(v => v != null); tit = `${cont || "Segment run"} ${e.segSec || "?"}s×${e.intervalli || m.length}`; val = m.length ? m.join(" · ") + " m" : ""; }
    else if (e.fk) { const bl = (e.fkBlocchi || []).filter(b => b && b.metri != null); tit = cont || "Fartlek"; val = bl.length ? bl.reduce((a, b) => a + Number(b.metri), 0) + " m" : ""; }
    else if (e.scala && Array.isArray(e.distanze)) {
      const perD = {};
      (e.tempi || []).forEach((t, i) => { if (t == null) return; const dd = Number(e.distanze[i]); (perD[dd] = perD[dd] || []).push(_riepT(t)); });
      tit = cont || `${e.blocchi || ""}×(${(e.scala || []).join("-")}) m`;
      val = Object.keys(perD).map(dd => `${dd} m: ${perD[dd].join(" · ")}`).join("  |  ");
    }
    else if (e.salti) { const f = (e.misureSalti || []).filter(v => v != null); tit = `🦘 ${cont || "Salti"} · ${e.ripetute || "?"} salti`; val = f.length ? f.map(v => Number(v).toFixed(2)).join(" · ") + " m" : ""; }
    else if (Array.isArray(e.misure) && e.misure.length) { const f = e.misure.filter(v => v != null); tit = `${e.mezzo || cont || "Lanci"}${e.kg ? " " + e.kg + " kg" : ""}`; val = f.length ? f.map(v => Number(v).toFixed(2)).join(" · ") + " m" : ""; }
    else if (e.min != null && Number(e.min) > 0) {
      const b = cm[ei], mf = b ? Math.max(1, Math.round(b.durata / 60)) : e.minFatti;
      tit = `${mf != null ? mf : e.min}′ ${e.mezzo || cont || "corsa continua"}`;
      if (b) val = `${_fcKm(b.dist)} · ${_fcPassoTxt(_fcPasso(b.durata, b.dist))}`;
      else if (e.volFatto) val = (e.volFatto / 1000).toFixed(2).replace(".", ",") + " km";
    }
    else {
      const f = (e.tempi || []).filter(v => v != null);
      const rd = (e.ripetute && e.distanza) ? `${e.ripetute}×${e.distanza} m` : (e.distanza ? e.distanza + " m" : "");
      tit = [e.corsa ? "🏃 " + (e.mezzo || "Corsa") : (cont || e.mezzo || ""), rd].filter(Boolean).join(" ");
      val = f.map(_riepT).join(" · ");
    }
    if (!tit && !val) return;
    out.push({ tit, val, rpe: e.rpe, nc: e.nonCompletato ? `${e.serieFatte != null ? "fatte " + e.serieFatte + (e.repFatte != null ? "×" + e.repFatte : "") : ""}` : null, nota: e.notaAtleta || "" });
  });
  return out;
}
// righe di una seduta di PALESTRA
function _riepRighePal(sv) {
  const d = sv.dati || {};
  return (d.esercizi || []).filter(x => x && x.nome).map(x => {
    const pw = (x.pesoFatto != null && x.pesoFatto !== "") ? x.pesoFatto : x.peso;
    const f = (x.vbt || []).filter(v => v != null), vmed = f.length ? f.reduce((s, v) => s + v, 0) / f.length : null;
    const val = [`${x.serie || "?"}×${x.rep || "?"}`, pw ? `@${pw} kg` : "", vmed != null ? `VBT ${vmed.toFixed(2)}` : ""].filter(Boolean).join(" ");
    return { tit: (x.ss ? "🔗" + x.ss + " " : "") + x.nome, val, rpe: x.rpe, nc: x.nonCompletato ? `${x.serieFatte != null ? "fatte " + x.serieFatte + (x.repFatte != null ? "×" + x.repFatte : "") : ""}` : null, nota: x.notaAtleta || "" };
  });
}
function _riepColRpe(r) { const n = Number(r); return n >= 8 ? "var(--rosso)" : n >= 6 ? "var(--ambra,#e6a83c)" : "var(--verde)"; }
// card di una seduta chiusa
// riga FC (orologio) per il coach: media delle ripetute e a che FC le ha fatte
function _riepFc(aid, sv) {
  if (!sv || sv.tipo !== "pista" || typeof _fcForDate !== "function") return "";
  const d = _fcForDate(aid, sv.data); if (!d) return "";
  const t = _fcRiassuntoTxt(d, (sv.dati && sv.dati.elementi) || []);
  return t ? `<p style="margin:6px 0 0;font-size:12.5px;line-height:1.45;color:var(--txt2)">${t}</p>` : "";
}
function _riepCard(a, sv, diario) {
  const righe = sv.tipo === "palestra" ? _riepRighePal(sv) : _riepRighePista(sv);
  const nota = String((sv.dati && sv.dati.notaSessione) || "").trim();
  const nc = righe.filter(r => r.nc != null);
  const fastSed = !!sv.fastidi, fastDia = !!(diario && diario.fastidi);
  const allarme = fastSed || fastDia;
  const flag = [fastSed ? `<span style="color:var(--rosso)">⚠ fastidio segnalato</span>` : "", (!fastSed && fastDia) ? `<span style="color:var(--rosso)">🩹 fastidio nel diario</span>` : "",
    nc.length ? `<span style="color:var(--ambra,#e6a83c)">⛔ ${nc.length} non complet${nc.length === 1 ? "o" : "i"}</span>` : ""].filter(Boolean).join(" · ");
  const linee = righe.map(r => `<div style="display:flex;gap:8px;align-items:baseline;padding:4px 0;border-top:1px solid var(--line)">
      <div style="flex:1;min-width:0;line-height:1.35"><span style="color:var(--txt2);font-size:12.5px">${_riepEsc(r.tit)}</span>${r.val ? ` <b style="font-size:13.5px;font-variant-numeric:tabular-nums">${_riepEsc(r.val)}</b>` : ""}
        ${r.nc != null ? `<span style="display:block;font-size:12px;color:var(--ambra,#e6a83c)">⛔ non completato${r.nc ? " (" + _riepEsc(r.nc) + ")" : ""}</span>` : ""}
        ${r.nota ? `<span style="display:block;font-size:12px;color:var(--blu)">💬 ${_riepEsc(r.nota)}</span>` : ""}</div>
      ${(r.rpe != null && r.rpe !== "") ? `<span style="flex:none;font-size:12px;color:${_riepColRpe(r.rpe)}">RPE ${_riepEsc(r.rpe)}</span>` : ""}</div>`).join("");
  return `<div class="card" style="padding:10px 12px;margin-bottom:8px${allarme ? ";border-color:rgba(255,107,107,.6)" : nc.length ? ";border-color:rgba(240,168,60,.55)" : ""}">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
      <b style="flex:1;min-width:0;font-size:15px;cursor:pointer" onclick="chiudiScheda();apriAtleta('${a.id}')">${_riepEsc(a.nome)}${sv.giorno ? ` <span class="et" style="margin:0;font-weight:400">· g${sv.giorno}</span>` : ""}</b>
      ${sv.rpe != null ? `<span style="flex:none;font-weight:700;color:${_riepColRpe(sv.rpe)}">RPE ${_riepEsc(sv.rpe)}</span>` : `<span class="et" style="margin:0">RPE —</span>`}
      ${sv.durata_min ? `<span class="et" style="margin:0;flex:none">${_riepEsc(sv.durata_min)}′</span>` : ""}
    </div>
    ${flag ? `<p style="margin:0 0 4px;font-size:12.5px">${flag}</p>` : ""}
    ${linee || `<p class="et" style="margin:0">Nessun tempo o esercizio segnato.</p>`}
    ${_riepFc(a.id, sv)}
    ${nota ? `<div style="margin-top:6px;padding:6px 9px;border-radius:8px;background:var(--blu-bg);font-size:13px">💬 ${_riepEsc(nota)}</div>` : ""}
  </div>`;
}
function riepGiorno(delta) {
  const d = new Date((S._riepGiorno || giornoRiepilogo()) + "T12:00:00"); d.setDate(d.getDate() + delta);
  const iso = isoDiData(d), max = giornoRiepilogo();
  S._riepGiorno = iso >= max ? null : iso; apriRiepOggi();
}
function riepData(v) { S._riepGiorno = (v && v < giornoRiepilogo()) ? v : null; apriRiepOggi(); }
function apriRiepOggi(gk) {
  const giorno = S._riepGiorno || giornoRiepilogo(), oggi = oggiISO(), corrente = !S._riepGiorno;
  const gruppi = GRUPPI.map(x => [x[0], x[0] === "vel" ? "Velocità" : x[0] === "lanci" ? "Lanci" : "Mezzofondo"]);
  if ((DEMO.atleti || []).some(a => atletaEOnline(a))) gruppi.push(["online", "💻 Online"]);
  gk = gk || S._riepGr || S.gruppo || "vel";
  if (!gruppi.some(x => x[0] === gk)) gk = "vel";
  S._riepGr = gk;
  const lista = atletiDelGruppo(gk).slice().sort((x, y) => String(x.nome).localeCompare(String(y.nome)));
  const dati = lista.map(a => {
    let prog = [];
    try { prog = seduteDelGiorno(giorno, false, a) || []; } catch (e) { prog = []; }
    const sv = ((DEMO.seduteSvolte || {})[a.id] || []).filter(s => s.data === giorno);
    const diario = ((DEMO.diariStorico || {})[a.id] || []).find(v => v.data === giorno) || null;
    const crono = ((DEMO.cronoDaConfermare || {})[a.id] || []).filter(c => c.data === giorno);
    return { a, prog, sv: sv.filter(s => s.tipo !== "extra"), extra: sv.filter(s => s.tipo === "extra"), diario, crono };
  });
  const sez = [["pista", "🏃 Pista"], ["palestra", "🏋 Palestra"]].map(([tipo, lab]) => {
    const fatti = [], daChiudere = [];
    dati.forEach(x => {
      x.sv.filter(s => s.tipo === tipo).forEach(s => fatti.push({ x, s }));
      if (x.prog.some(p => p.tipo === tipo) && !x.sv.some(s => s.tipo === tipo)) daChiudere.push(x);
    });
    if (!fatti.length && !daChiudere.length) return "";
    // prima chi ha un fastidio o qualcosa di non completato
    const peso = f => (f.s.fastidi || (f.x.diario && f.x.diario.fastidi)) ? 0 : ((f.s.tipo === "palestra" ? _riepRighePal(f.s) : _riepRighePista(f.s)).some(r => r.nc != null) ? 1 : 2);
    fatti.sort((p, q) => peso(p) - peso(q));
    const chiudi = daChiudere.length ? `<div class="card" style="padding:10px 12px;margin-bottom:8px;border-style:dashed">
        <p style="margin:0 0 6px;font-weight:600;color:var(--ambra,#e6a83c)">⏳ Non ancora chiuso · ${daChiudere.length}</p>
        ${daChiudere.map(x => `<div style="padding:4px 0;border-top:1px solid var(--line)"><span style="cursor:pointer" onclick="chiudiScheda();apriAtleta('${x.a.id}')">${_riepEsc(x.a.nome)}</span>${x.diario && x.diario.fastidi ? ' <span style="color:var(--rosso);font-size:12.5px">🩹 fastidio nel diario</span>' : ""}
          ${x.crono.filter(c => c.tipo === tipo).map(c => `<span style="display:block;font-size:12.5px;color:var(--txt2)">⏱ cronometro (da confermare): ${_riepEsc(c.contenuto ? c.contenuto + " " : "")}${c.distanza ? c.distanza + " m " : ""}<b>${(c.tempi || []).filter(t => t != null).map(_riepT).join(" · ")}</b></span>`).join("")}</div>`).join("")}
      </div>` : "";
    return `<p class="sez" style="margin-top:14px">${lab} · ${fatti.length} chius${fatti.length === 1 ? "o" : "i"}${daChiudere.length ? ` · ${daChiudere.length} da chiudere` : ""}</p>
      ${fatti.map(f => _riepCard(f.x.a, f.s, f.x.diario)).join("")}${chiudi}`;
  }).join("");
  const extra = dati.filter(x => x.extra.length);
  const extraHtml = extra.length ? `<p class="sez" style="margin-top:14px">➕ Allenamenti in più · ${extra.length}</p>
    <div class="card" style="padding:10px 12px">${extra.map(x => x.extra.map((s, k) => { const inf = (typeof _extraInfo === "function") ? _extraInfo(s) : { icona: "➕", titolo: "In più", riga: "" };
      return `<div style="padding:4px 0;border-top:1px solid var(--line);font-size:13.5px;cursor:pointer" onclick="vediExtra('${x.a.id}','${giorno}',${k})"><b>${_riepEsc(x.a.nome)}</b> · ${inf.icona} ${inf.titolo}${inf.riga ? ` <span class="et" style="margin:0">${inf.riga}</span>` : ""}${s.rpe != null ? ` · <span style="color:${_riepColRpe(s.rpe)}">RPE ${_riepEsc(s.rpe)}</span>` : ""}${s.dati && s.dati.orologio ? " · ⌚ FC" : ""} <span class="freccia">›</span></div>`; }).join("")).join("")}</div>` : "";
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const etich = (typeof dataLunga === "function") ? cap(dataLunga(giorno)) : giorno;
  const ieriD = new Date(oggi + "T12:00:00"); ieriD.setDate(ieriD.getDate() - 1);
  const ieri = giorno !== oggi;
  const titG = giorno === oggi ? "di oggi" : giorno === isoDiData(ieriD) ? "di ieri" : "del " + giorno.slice(8, 10) + "/" + giorno.slice(5, 7);
  const f = document.querySelector("#velo .foglio"), top = f ? f.scrollTop : 0, stesso = S._riepAperto === gk;
  const nav = `<div style="display:flex;gap:6px;align-items:center;margin:0 0 8px;flex-wrap:wrap">
      <button class="btn btn-2" style="width:auto;padding:6px 12px" onclick="riepGiorno(-1)" aria-label="Giorno prima">‹</button>
      <input type="date" value="${giorno}" max="${giornoRiepilogo()}" onchange="riepData(this.value)" style="width:auto;flex:1;min-width:140px;margin:0">
      <button class="btn btn-2" style="width:auto;padding:6px 12px" onclick="riepGiorno(1)" ${corrente ? "disabled" : ""} aria-label="Giorno dopo">›</button>
      ${corrente ? "" : `<button class="btn btn-2" style="width:auto;padding:6px 12px;font-size:12.5px" onclick="riepData('')">Torna a oggi</button>`}</div>`;
  mostraFoglio(`
    <div class="foglio-top"><h3>📋 Riepilogo ${titG}</h3>
      <button class="chiudi" onclick="chiudiRiepOggi()" aria-label="Chiudi">✕</button></div>
    <p class="et" style="margin:0 0 8px">${etich}${corrente ? ` · ${ieri ? `fino alle ${RIEP_ORA_CAMBIO}:00 vedi ancora la giornata di ieri` : `si azzera domani alle ${RIEP_ORA_CAMBIO}:00`}` : " · giorno passato"}</p>
    ${nav}
    <div class="segm segm-wrap" style="margin-bottom:6px">${gruppi.map(([k, l]) => `<button class="${k === gk ? "on" : ""}" onclick="apriRiepOggi('${k}')" style="min-width:90px">${l}</button>`).join("")}</div>
    <button class="btn btn-2" style="width:auto;padding:6px 12px;font-size:12.5px" onclick="aggiornaRiepOggi()">${S._aggiornando ? "⏳ Aggiorno…" : "🔄 Aggiorna (tempi appena chiusi)"}</button>
    ${sez || `<div class="card" style="margin-top:12px"><p class="et" style="margin:0">Nessun allenamento ${titG} per questo gruppo (né chiuso né in programma).</p></div>`}
    ${extraHtml}`);
  S._riepAperto = gk;
  const f2 = document.querySelector("#velo .foglio"); if (f2 && stesso) f2.scrollTop = top;
}
async function aggiornaRiepOggi() {
  if (typeof aggiornaDati === "function") { const p = aggiornaDati(); apriRiepOggi(); await p; }
  if (document.getElementById("velo") && document.getElementById("velo").classList.contains("on")) apriRiepOggi();
}
function chiudiRiepOggi() { S._riepAperto = null; S._riepGiorno = null; chiudiScheda(); }
// numero di sedute chiuse nella giornata del riepilogo (per il bottone in «Oggi»)
function _riepNChiuse(gk) {
  const giorno = giornoRiepilogo();
  return atletiDelGruppo(gk).reduce((n, a) => n + ((DEMO.seduteSvolte || {})[a.id] || []).filter(s => s.data === giorno && s.tipo !== "extra").length, 0);
}

// ---------- squadra (ingresso coach) ----------
function vistaSquadra() {
  const lista = atletiDelGruppo(S.gruppo);
  const t = triage(lista);
  return `
  ${chipsGruppi()}
  <div class="quadri" style="margin-bottom:11px">
    <div class="q" onclick="vai('report')"><div class="k">Da vedere subito</div>
      <div class="v" style="color:var(--rosso)">${t.r}</div></div>
    <div class="q" onclick="vai('report')"><div class="k">Tieni d'occhio</div>
      <div class="v" style="color:var(--giallo)">${t.w}</div></div>
    <div class="q" onclick="vai('report')"><div class="k">In regola</div>
      <div class="v" style="color:var(--verde)">${t.v}</div></div>
  </div>
  <button class="btn btn-2" style="width:auto;padding:9px 14px;margin-bottom:11px" onclick="apriRiepilogoMeso()">📊 Riepilogo mesociclo (PDF)</button>
  ${listaAtleti(lista)}`;
}

function vistaAtleti() {
  if (S.nuovoAtleta) return vistaNuovoAtleta();
  const lista = atletiDelGruppo(S.gruppo);
  return `<div class="card"><h3>Atleti</h3>
    <p class="et" style="margin-top:2px">${nomeGruppo(S.gruppo)} · ${lista.length} di ${DEMO.atleti.length} · tocca per il cruscotto</p></div>
    ${chipsGruppi()}
    <button class="btn" style="margin-bottom:12px" onclick="apriNuovoAtleta()">＋ Nuovo atleta</button>
    ${listaAtleti(lista)}`;
}

// ---------- nuovo atleta (salva nel database) ----------
function apriNuovoAtleta() { S.nuovoAtleta = { disciplina: "velocita" }; disegna(); window.scrollTo(0, 0); }
function chiudiNuovoAtleta() { S.nuovoAtleta = null; disegna(); window.scrollTo(0, 0); }

const CATEGORIE = ["Cadetti/e", "Allievi/e", "Juniores", "Promesse", "Senior", "SM/SF 35", "SM/SF 40", "SM/SF 45", "SM/SF 50"];
// menu a tendina categoria; mantiene un valore fuori lista se già presente
function selCategoria(cur, onchangeExpr) {
  const extra = cur && !CATEGORIE.includes(cur) ? [cur] : [];
  return `<select onchange="${onchangeExpr}" style="margin-top:6px"><option value="">— scegli —</option>${[...CATEGORIE, ...extra].map(c => `<option ${cur === c ? "selected" : ""}>${c}</option>`).join("")}</select>`;
}
const SPEC_DISC = {
  velocita: ["60 m", "100 m", "200 m", "400 m", "60 hs", "100 hs", "110 hs", "400 hs", "Salto in lungo", "Salto in alto", "Salto triplo", "Salto con l'asta"],
  lanci: ["Peso", "Martello", "Disco", "Giavellotto"],
  mezzofondo: ["500 m", "600 m", "800 m", "1000 m", "1200 m", "1500 m", "2000 m", "2000 siepi", "3000 m", "3000 siepi", "5000 m", "10000 m", "Mezza maratona", "Maratona", "5 km strada/campestre", "10 km strada/campestre"],
  prove: ["Decathlon", "Eptathlon", "Pentathlon", "Esathlon", "Prove multiple giovanili"],
  palestra: []
};
function vistaNuovoAtleta() {
  const a = S.nuovoAtleta;
  const disc = [["velocita", "Velocità / Salti"], ["lanci", "Lanci"], ["mezzofondo", "Mezzofondo / Fondo"], ["prove", "Prove multiple"], ["palestra", "Solo palestra"]];
  const spec = SPEC_DISC[a.disciplina] || [];
  return `<button class="indietro" onclick="chiudiNuovoAtleta()">‹ Indietro</button>
    <div class="card"><h3>Nuovo atleta</h3>
      <p class="et" style="margin-top:2px">Si salva nel database e compare nella squadra.</p></div>
    <div class="card">
      <label class="lab">Nome e cognome</label>
      <input value="${(a.nome || "").replace(/"/g, "&quot;")}" placeholder="Es. Giulia Rossi"
        oninput="S.nuovoAtleta.nome=this.value" style="margin-top:6px">

      <label class="lab" style="display:block;margin-top:12px">Disciplina (gruppo)</label>
      <select onchange="S.nuovoAtleta.disciplina=this.value; S.nuovoAtleta.specialita=''; if(this.value==='palestra'){S.nuovoAtleta.online=true;} disegna()" style="margin-top:6px">
        ${disc.map(([k, l]) => `<option value="${k}" ${a.disciplina === k ? "selected" : ""}>${l}</option>`).join("")}
      </select>
      ${a.disciplina === "palestra" ? `<p class="et" style="margin-top:6px">🏋 <b>Solo palestra</b>: dal programma madre riceve solo le sedute di palestra, niente pista.</p>` : ""}
      <label class="check" style="margin-top:10px">
        <input type="checkbox" ${a.online ? "checked" : ""} onchange="S.nuovoAtleta.online=this.checked">
        <span><b>💻 Atleta online</b> (lo segui da remoto): va nella scheda «Online», non tra i velocisti/lanciatori/mezzofondisti.</span>
      </label>

      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Specialità</label>
          ${spec.length
            ? `<select onchange="S.nuovoAtleta.specialita=this.value" style="margin-top:6px"><option value="">— scegli —</option>${spec.map(x => `<option ${a.specialita === x ? "selected" : ""}>${x}</option>`).join("")}</select>`
            : `<input value="${(a.specialita || "").replace(/"/g, "&quot;")}" placeholder="—" oninput="S.nuovoAtleta.specialita=this.value" style="margin-top:6px">`}</div>
        <div><label class="lab">Categoria</label>
          ${selCategoria(a.categoria, "S.nuovoAtleta.categoria=this.value")}</div>
      </div>

      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Data di nascita</label>
          <input type="date" value="${a.data_nascita || ""}"
            oninput="S.nuovoAtleta.data_nascita=this.value" style="margin-top:6px"></div>
        <div><label class="lab">Lead Leg</label>
          <select onchange="S.nuovoAtleta.gamba_stacco=this.value" style="margin-top:6px">
            <option value="">—</option>
            <option value="Destra" ${a.gamba_stacco === "Destra" ? "selected" : ""}>Destra</option>
            <option value="Sinistra" ${a.gamba_stacco === "Sinistra" ? "selected" : ""}>Sinistra</option>
          </select></div>
      </div>

      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Altezza (cm)</label>
          <input inputmode="numeric" value="${a.altezza_cm || ""}" placeholder="178"
            oninput="S.nuovoAtleta.altezza_cm=this.value" style="margin-top:6px"></div>
        <div><label class="lab">Peso (kg)</label>
          <input inputmode="numeric" value="${a.peso_kg || ""}" placeholder="70"
            oninput="S.nuovoAtleta.peso_kg=this.value" style="margin-top:6px"></div>
      </div>

      <label class="lab" style="display:block;margin-top:12px">Email per l'accesso <span style="color:var(--txt3)">(l'atleta si registrerà con questa)</span></label>
      <input type="email" value="${(a.email || "").replace(/"/g, "&quot;")}" placeholder="atleta@esempio.it"
        oninput="S.nuovoAtleta.email=this.value" style="margin-top:6px">
    </div>
    <button class="btn" onclick="salvaNuovoAtleta()">Salva atleta</button>`;
}

async function salvaNuovoAtleta() {
  const a = S.nuovoAtleta;
  if (!(a.nome || "").trim()) { alert("Scrivi almeno il nome dell'atleta."); return; }
  const btn = document.querySelector(".main .btn"); if (btn) { btn.textContent = "Salvataggio…"; btn.disabled = true; }
  const ok = await creaAtleta({
    nome: a.nome.trim(), disciplina: a.disciplina || "velocita", specialita: (a.specialita || "").trim(),
    email: (a.email || "").trim(),
    categoria: (a.categoria || "").trim(), data_nascita: a.data_nascita || null, gamba_stacco: a.gamba_stacco || "",
    altezza_cm: a.altezza_cm ? Number(a.altezza_cm) : null, peso_kg: a.peso_kg ? Number(a.peso_kg) : null
  });
  if (ok && a.online && typeof ok === "string") {   // flag «online» scelto nel modulo
    DEMO.atletaOnline = DEMO.atletaOnline || {}; DEMO.atletaOnline[ok] = true;
    if (typeof salvaCustom === "function") salvaCustom();
  }
  if (ok) { S.nuovoAtleta = null; S.vista = "atleti"; if (a.online) S.gruppo = "online"; disegna(); window.scrollTo(0, 0); }
  else if (btn) { btn.textContent = "Salva atleta"; btn.disabled = false; }
}

// PB dell'atleta sulla SUA specialità (per velocità/lanci)
function _pbSpecDisplay(a) {
  const disc = a.disciplina, spec = (a.specialita || "").trim(), rows = (a.scheda && a.scheda.pb) || [];
  if (!rows.length || !spec) return "";
  const stessa = rows.filter(r => { if (!r) return false; const ev = String(r[0] || ""); return ev === spec || ev.indexOf(spec) === 0; });
  const scelte = (typeof pbPreferGara === "function") ? pbPreferGara(stessa) : stessa;   // gara prima, allenamento solo se manca
  let best = null;
  scelte.forEach(r => {
    if (!r) return;
    const ev = String(r[0] || "");
    if (ev !== spec && ev.indexOf(spec) !== 0) return;         // stessa specialità (o attrezzo che inizia con essa)
    const val = (typeof parseMisura === "function") ? parseMisura(disc, r[1], ev) : Number(r[1]);
    if (val == null || isNaN(val)) return;
    const higher = (typeof pbPiuAltoMeglio === "function") ? pbPiuAltoMeglio(disc, ev) : false;
    if (!best || (higher ? val > best.v : val < best.v)) best = { r, v: val };
  });
  if (!best) return "";
  const evB = String(best.r[0] || "");
  const fmt = (typeof fmtMisura === "function") ? fmtMisura(disc, best.r[1], evB) : best.r[1];
  const all = (typeof pbOrig === "function") && pbOrig(best.r) === "allenamento";
  return (all ? "PB all. " : "PB ") + fmt + ((typeof pbEDistanza === "function" && pbEDistanza(disc, evB)) ? " m" : "");
}
// metrica che "riguarda l'atleta" secondo la disciplina (report squadra adattivo)
function _metricaGruppo(a) {
  if ((typeof gruppoDi === "function" ? gruppoDi(a) : "vel") === "mezzo") {
    const rm = (typeof ritmiHomeMezzo === "function") ? ritmiHomeMezzo(a) : {};
    return (rm.soglia && rm.soglia !== "—") ? "soglia " + rm.soglia + "/km" : "";
  }
  return _pbSpecDisplay(a);
}
function listaAtleti(lista) {
  // ordinati per urgenza: rosso, giallo, verde
  const ord = { r: 0, w: 1, v: 2 };
  const base = lista || DEMO.atleti;
  const arr = [...base].sort((a, b) => ord[DEMO.mon[a.id].stato] - ord[DEMO.mon[b.id].stato]);
  if (!arr.length) return `<div class="card"><p class="et">Nessun atleta in questo gruppo. Aggiungilo da «Atleti» scegliendo la disciplina.</p></div>`;
  return arr.map(a => {
    const s = DEMO.mon[a.id], [, , col] = STATO[s.stato];
    const met = (typeof _metricaGruppo === "function") ? _metricaGruppo(a) : "";
    return `<div class="card riga-a" onclick="apriAtleta('${a.id}')">
      <span class="dot" style="background:${col}"></span>
      <div style="flex:1;min-width:0">
        <h3>${a.nome}</h3>
        <p class="et" style="margin-top:2px">${a.specialita}${met ? " · " + met : ""} · ${s.ultimo} · aderenza ${s.aderenza}%${_haAsimmetria(a.id) ? ` · <span style="color:var(--ambra,#e6a83c)">🦵 asimmetria</span>` : ""}</p>
      </div>
      <span class="freccia">›</span>
    </div>`;
  }).join("");
}

// ---------- dettaglio atleta = cruscotto ----------
function apriAtleta(id) { S.atletaSel = id; S.mostraScheda = false; disegna(); window.scrollTo(0, 0); }
function chiudiAtleta() { S.atletaSel = null; disegna(); }

// ---------- Gestione ALLENATORI (coach): coach attivi + inviti (chi si registra con quell'email diventa coach) ----------
async function caricaAllenatori() {
  try { const { data, error } = await sb.rpc("coach_lista"); if (error) throw error; S.coachData = data || { coaches: [], inviti: [] }; }
  catch (e) { S.coachData = { errore: (e && e.message) || "Errore nel caricamento." }; }
  disegna();
}
async function invitaCoach() {
  const em = ((document.getElementById("coEmail") || {}).value || "").trim();
  const nm = ((document.getElementById("coNome") || {}).value || "").trim();
  if (!em || !nm) { alert("Scrivi nome ed email dell'allenatore."); return; }
  try {
    const { data, error } = await sb.rpc("coach_invita", { p_email: em, p_nome: nm });
    if (error) throw error;
    S.coachData = data;
    alert("✓ Invito creato per " + nm + ".\nOra deve registrarsi nell'app con questa email (o gli crei l'account tu): al primo accesso diventa allenatore.");
    disegna(); window.scrollTo(0, 0);
  } catch (e) { alert("Non riuscito: " + ((e && e.message) || "errore")); }
}
async function revocaInvito(email) {
  if (typeof confirm === "function" && !confirm("Annullare l'invito per " + email + "?")) return;
  try { const { data, error } = await sb.rpc("coach_revoca_invito", { p_email: email }); if (error) throw error; S.coachData = data; disegna(); }
  catch (e) { alert("Non riuscito: " + ((e && e.message) || "errore")); }
}
async function rimuoviCoach(id, nome) {
  if (typeof confirm === "function" && !confirm("Rimuovere l'allenatore " + nome + "? Perderà l'accesso da allenatore (l'account resta, ma senza ruolo).")) return;
  try { const { data, error } = await sb.rpc("coach_rimuovi", { p_id: id }); if (error) throw error; S.coachData = data; disegna(); }
  catch (e) { alert("Non riuscito: " + ((e && e.message) || "errore")); }
}
function vistaAllenatori() {
  if (typeof haDB === "function" && !haDB()) return `<div class="card"><h3>Allenatori</h3>
    <p class="et" style="margin-top:2px">Disponibile solo con l'accesso reale alla società (non nell'anteprima demo).</p></div>`;
  const d = S.coachData;
  if (!d) { if (typeof caricaAllenatori === "function") caricaAllenatori(); return `<div class="card"><h3>Allenatori</h3><p class="et" style="margin-top:2px">Caricamento…</p></div>`; }
  if (d.errore) return `<div class="card"><h3>Allenatori</h3><p class="et" style="color:var(--rosso)">${d.errore}</p></div>`;
  const mail = ((S.utente && S.utente.email) || "").toLowerCase();
  const coaches = d.coaches || [], inviti = d.inviti || [];
  const esc = s => String(s || "").replace(/'/g, "\\'");
  const rowsCoach = coaches.map(c => {
    const io = (c.email || "").toLowerCase() === mail;
    return `<div class="lib-row" style="justify-content:space-between">
      <div style="flex:1;min-width:0"><div style="font-weight:600">${c.nome}${io ? ` <span class="et" style="color:var(--blu)">· tu</span>` : ""}</div>
        <div class="et" style="margin-top:1px">${c.email || ""}</div></div>
      ${io ? "" : `<button class="btn btn-2" style="width:auto;padding:7px 11px;font-size:13px" onclick="rimuoviCoach('${c.id}','${esc(c.nome)}')">Rimuovi</button>`}
    </div>`;
  }).join("");
  const rowsInv = inviti.map(v => `<div class="lib-row" style="justify-content:space-between">
      <div style="flex:1;min-width:0"><div style="font-weight:600">${v.nome} <span class="et" style="color:var(--ambra,#e6a83c)">· in attesa</span></div>
        <div class="et" style="margin-top:1px">${v.email}</div></div>
      <button class="btn btn-2" style="width:auto;padding:7px 11px;font-size:13px" onclick="revocaInvito('${esc(v.email)}')">Annulla</button>
    </div>`).join("");
  return `
  <div class="card"><h3>Allenatori</h3>
    <p class="et" style="margin-top:2px">Aggiungi altri allenatori alla società. Chi inviti diventa allenatore <b>al primo accesso</b>, quando si registra nell'app con l'email che scrivi qui.</p></div>

  <div class="card">
    <h3 style="font-size:16px">➕ Invita un allenatore</h3>
    <label class="lab" style="margin-top:8px">Nome</label>
    <input id="coNome" placeholder="Nome e cognome" style="margin-top:6px">
    <label class="lab" style="display:block;margin-top:10px">Email</label>
    <input id="coEmail" inputmode="email" placeholder="email@esempio.it" style="margin-top:6px">
    <button class="btn" style="margin-top:12px" onclick="invitaCoach()">Crea invito</button>
    <p class="et" style="margin-top:8px;color:var(--txt3)">Poi l'allenatore apre l'app → <b>Registrati</b> con questa email e una password sua → al primo accesso è già allenatore. In alternativa gli crei l'account tu in Supabase (Authentication → Users, con «Auto Confirm»).</p>
  </div>

  <div class="card">
    <p class="et" style="margin:0 0 8px">Allenatori attivi · ${coaches.length}</p>
    ${rowsCoach || `<p class="et">Nessuno.</p>`}
  </div>

  ${inviti.length ? `<div class="card">
    <p class="et" style="margin:0 0 8px">Inviti in attesa · ${inviti.length}</p>
    ${rowsInv}
    <p class="et" style="margin-top:8px;color:var(--txt3)">Diventano allenatori appena si registrano con la loro email.</p>
  </div>` : ""}`;
}

// ---------- NOTIFICHE allenatore: casella avvisi (fastidi/infortuni, cali di condizione, ACWR) ----------
const _NOTIF_LV = { r: "r", w: "y", v: "v" };
function _notifPront(v) {
  if (!v) return null;
  if (typeof v.prontezza === "number") return v.prontezza;
  const p = [v.sonno_qualita, v.stress, v.dolori, v.energia].map(Number).filter(x => !isNaN(x));
  return p.length ? p.reduce((s, x) => s + x, 0) / p.length : null;
}
// fastidio ATTIVO di un atleta (dal diario): il più recente con fastidi=true, entro 45 gg,
// non ancora "spento" (data > fastidiRisolti[atletaId]). Ritorna {data, dove} o null.
// primo giorno dell'episodio di fastidio che arriva fino a `fino` (giorni con fastidio senza pause > 7 giorni)
function _inizioEpisodioFastidio(a, fino) {
  const cutoff = (DEMO.fastidiRisolti || {})[a.id] || "";
  const date = ((DEMO.diariStorico || {})[a.id] || []).filter(v => v.fastidi && v.data && v.data <= fino && (!cutoff || v.data > cutoff)).map(v => v.data).sort().reverse();
  let inizio = fino;
  for (const d of date) {
    if ((new Date(inizio + "T00:00:00") - new Date(d + "T00:00:00")) / 86400000 <= 7) inizio = d < inizio ? d : inizio; else break;
  }
  return inizio;
}
function fastidioAttivoAtleta(a) {
  if (!a) return null;
  const cutoff = (DEMO.fastidiRisolti || {})[a.id] || "";
  const oggiN = new Date();
  let best = null;
  ((DEMO.diariStorico || {})[a.id] || []).forEach(v => {
    if (!v.fastidi || !v.data) return;
    if (Math.round((oggiN - new Date(v.data + "T00:00:00")) / 86400000) > 45) return;
    if (cutoff && v.data <= cutoff) return;           // già segnato come passato
    if (!best || v.data > best.data) best = { data: v.data, dove: v.doveFastidi || "" };
  });
  return best;
}
// "✓ Passato": segna risolti tutti i fastidi dell'atleta fino a oggi (ricompare solo se ne arriva uno nuovo)
function spegniFastidio(atletaId) {
  DEMO.fastidiRisolti = DEMO.fastidiRisolti || {};
  DEMO.fastidiRisolti[atletaId] = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  if (typeof salvaCustom === "function") salvaCustom();
  disegna();
}
// chiave stabile di una notifica: cambia se la situazione cambia (→ ricompare)
function _notifKey(atletaId, tipo, sig) { return atletaId + "|" + tipo + "|" + sig; }
function _hashLeggero(str) { let h = 0; for (let i = 0; i < str.length; i++) { h = (h * 31 + str.charCodeAt(i)) | 0; } return Math.abs(h).toString(36); }
// avvisi IMPORTANTI ("Da gestire", fanno il numero rosso): infortuni/fastidi, calo condizione/prontezza, sforzo alto, carico (monitor), ACWR ALTO.
// Informazioni (non urgenti, ripiegate, niente numero): corsa extra, lavoro non completato, ACWR basso.
const _NOTIF_IMP = { infortunio: 1, fastidio: 1, monitor: 1, prontezza: 1, sforzo: 1, adatta: 1, progfinito: 1 };
function _notifImp(tipo, lv) {
  if (tipo === "acwr") return lv === "r";   // ACWR alto = da gestire; ACWR basso = informazione
  return !!_NOTIF_IMP[tipo];
}
function notificheCoach(includiVisti) {
  const out = [], oggiN = new Date();
  const gg = iso => iso ? Math.round((oggiN - new Date(iso + "T00:00:00")) / 86400000) : 999;
  const sog = (typeof CONFIG !== "undefined" && CONFIG.soglie) ? CONFIG.soglie : { prontezzaBassa: 2.5, acwrAlto: 1.5 };
  const add = (a, tipo, lv, data, testo, sig) => out.push({ atletaId: a.id, nome: a.nome, tipo, lv, data, testo, key: _notifKey(a.id, tipo, sig), imp: _notifImp(tipo, lv) });
  (DEMO.atleti || []).forEach(a => {
    // infortuni/fastidi aperti (sig = id infortunio)
    (DEMO.infortuni || []).filter(i => i.atleta === a.id && (i.stato || "") !== "Risolto").forEach(i => {
      add(a, "infortunio", "r", i.dataInizio || i.dal || "", `Infortunio/fastidio: ${i.zona || "?"}${i.lato ? " " + i.lato : ""}${i.tipo ? " · " + i.tipo : ""} — stato ${i.stato || "attivo"}`, i.id);   // chiave stabile: una volta chiusa non ricompare
    });
    // fastidio ATTIVO dal diario (rispetta il "✓ Passato" degli Infortuni)
    const storia = ((DEMO.diariStorico || {})[a.id] || []).slice().sort((x, y) => x.data < y.data ? 1 : -1);
    const fa = fastidioAttivoAtleta(a);
    // chiave = INIZIO dell'episodio (giorni con fastidio senza pause > 7 gg): chiusa una volta non ricompare ogni
    // giorno, ma un fastidio NUOVO settimane dopo torna a farsi vedere (prima la chiave era fissa → sparito per sempre)
    if (fa) add(a, "fastidio", "y", fa.data, `Fastidio segnalato nel diario${fa.dove ? ": " + fa.dove : ""}`, "att|" + _inizioEpisodioFastidio(a, fa.data));
    // warning già calcolati (sig = testo → cambia se il warning cambia)
    const m = (DEMO.mon || {})[a.id] || {};
    // il promemoria ASIMMETRIE non è un warning di carico: non deve spegnere i controlli di prontezza/ACWR
    const haAlert = (m.alert || []).some(x => x && x[2] !== "asimmetria");
    const sett = iso => { const d = iso ? new Date(iso + "T00:00:00") : new Date(); const lun = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); return lun.getFullYear() + "-" + String(lun.getMonth() + 1).padStart(2, "0") + "-" + String(lun.getDate()).padStart(2, "0"); };
    (m.alert || []).forEach(([lv, t]) => { if (lv === "r" || lv === "w") add(a, "monitor", _NOTIF_LV[lv] || "y", "", t, t.replace(/[\d.,%]+/g, "").replace(/\s+/g, " ").trim()); });   // sig senza numeri: il drift del valore non la fa ricomparire
    // atleti senza warning pre-calcolati: calo condizione + ACWR (sig = valore → ricompare se peggiora)
    if (!haAlert) {
      if (storia.length) {
        const p = _notifPront(storia[0]);
        // chiave per SETTIMANA: letta una volta non ricompare ogni giorno, ma la settimana dopo sì (prima: mai più)
        if (p != null && p < sog.prontezzaBassa) add(a, "prontezza", "y", storia[0].data, `Prontezza bassa: ${p.toFixed(1)}/5`, "pr|" + sett(storia[0].data));
        else if (p != null) { const prev = storia.slice(1, 6).map(_notifPront).filter(x => x != null); if (prev.length >= 3) { const med = prev.reduce((s, x) => s + x, 0) / prev.length; if (med - p >= 1.0) add(a, "prontezza", "y", storia[0].data, `Calo di condizione: prontezza ${p.toFixed(1)} (media recente ${med.toFixed(1)})`, "pr|" + sett(storia[0].data)); } }
      }
      const ac = parseFloat(String(m.acwr).replace(",", "."));
      if (!isNaN(ac) && m.acwrOk) {   // solo se l'ACWR è affidabile (~4 settimane, ≥6 sedute): niente falsi allarmi
        if (ac > sog.acwrAlto) add(a, "acwr", "r", "", `ACWR alto ${ac.toFixed(2)}: picco di carico (rischio)`, "alto|" + sett());
        else if (ac < 0.8) add(a, "acwr", "y", "", `ACWR basso ${ac.toFixed(2)}: carico più basso del solito (scarico, pausa o sedute non segnate)`, "basso|" + sett());
      }
    }
    // sedute svolte recenti: sforzo altissimo (RPE > soglia) o lavoro NON completato (dal singolo esercizio/ripetuta)
    const rpeLim = (sog.rpeAlto || 9);
    ((DEMO.seduteSvolte || {})[a.id] || []).forEach(sv => {
      if (gg(sv.data) > 21) return;                       // solo le ultime ~3 settimane
      // allenamento EXTRA (in più) segnato dall'atleta — corsa (mezzofondo) o pista/palestra (velocisti/lanciatori) → notifica
      if (sv.tipo === "extra") {
        const inf = (typeof _extraInfo === "function") ? _extraInfo(sv) : { titolo: "Allenamento in più", riga: "" };
        const key = (sv.dati && (sv.dati.km != null ? sv.dati.km : sv.dati.ambito)) || "";
        add(a, "extra", "y", sv.data, `${inf.titolo} in più${inf.riga ? ": " + inf.riga : ""}${sv.rpe != null ? " · RPE " + sv.rpe : ""}`, "extra|" + sv.data + "|" + key);
        return;
      }
      const items = (sv.dati && (sv.dati.esercizi || sv.dati.elementi)) || [];
      // RPE più alto della seduta: quello dell'intera seduta (obbligatorio in chiusura) o di un singolo lavoro
      let maxRpe = Number(sv.rpe); if (isNaN(maxRpe)) maxRpe = 0;
      let dove = "intera seduta";
      items.forEach(it => {
        const r = Number(it.rpe);
        if (!isNaN(r) && r > maxRpe) { maxRpe = r; dove = "«" + (it.nome || it.mezzo || (it.distanza ? it.ripetute + "×" + it.distanza + "m" : "lavoro")) + "»"; }
      });
      if (maxRpe > rpeLim) add(a, "sforzo", "r", sv.data, `Sforzo altissimo · RPE ${maxRpe} (${dove})`, "rpe|" + sv.data + "|" + maxRpe + "|" + dove);
      // lavori NON completati (uno per esercizio/ripetuta)
      items.forEach(it => {
        if (!it.nonCompletato) return;
        const nome = it.nome || it.mezzo || (it.distanza ? it.ripetute + "×" + it.distanza + "m" : "lavoro");
        const dett = it.serieFatte != null ? ` (fatte ${it.serieFatte}${it.repFatte != null ? "×" + it.repFatte : ""})` : "";
        add(a, "incompleto", "y", sv.data, `Non completato · «${nome}»${dett}${it.notaAtleta ? " — " + it.notaAtleta : ""}`, "nc|" + sv.data + "|" + nome);
      });
    });
    // programma PERSONALE finito mentre il madre continua → non ha più allenamenti (ricompare se cambia il blocco)
    if (typeof persFinitiDi === "function") persFinitiDi([a]).forEach(r => add(a, "progfinito", "r", r.fine || "", `Senza allenamenti di ${r.tipo}: ${persFinitoTesto(r)}. Sistemalo da Programma → ${r.tipo === "palestra" ? "Palestra" : "Pista"} → Singolo atleta (o da Oggi).`, r.tipo + "|" + r.fine + "|" + r.mm.inizio));
    // atleta PRO che ha adattato il proprio programma → notifica al coach (ricompare se cambia qualcosa)
    const adS = DEMO.adattaSelf && DEMO.adattaSelf[a.id];
    if (adS && Object.keys(adS).length) {
      let nSlot = 0;
      try { Object.keys(adS).forEach(t => Object.keys(adS[t]).forEach(gi => { nSlot += Object.keys(adS[t][gi]).length; })); } catch (e) { }
      if (nSlot > 0) add(a, "adatta", "y", "", `Ha adattato il proprio programma · ${nSlot} settiman${nSlot === 1 ? "a" : "e"} modificat${nSlot === 1 ? "a" : "e"}`, nSlot + "|" + _hashLeggero(JSON.stringify(adS)));
    }
  });
  const visti = DEMO.notifVisti || {};
  // solo le 5 categorie richieste (fastidi/infortuni, ACWR, prontezza, RPE, non chiuso): il resto non è una notifica
  const soloCat = out.filter(x => typeof _catNotif !== "function" || _catNotif(x));
  const lista = includiVisti ? soloCat : soloCat.filter(x => !visti[x.key]);
  const rank = { r: 0, y: 1, v: 2 };
  return lista.sort((x, y) => (rank[x.lv] - rank[y.lv]) || (x.data < y.data ? 1 : -1));
}
// "✓ visto": nasconde la notifica SOLO per questo allenatore (tabella notifica_vista) finché la situazione non cambia
async function segnaNotifVista(key) {
  DEMO.notifVisti = DEMO.notifVisti || {}; DEMO.notifVisti[key] = 1; disegna();
  const uid = S.utente && S.utente.id;
  if (sb && uid) { try { await sb.from("notifica_vista").upsert({ profilo_id: uid, chiave: key }, { onConflict: "profilo_id,chiave" }); } catch (e) { /* offline: resta nascosta in locale in questa sessione */ } }
}
async function riattivaNotifiche() {
  DEMO.notifVisti = {}; disegna();
  const uid = S.utente && S.utente.id;
  if (sb && uid) { try { await sb.from("notifica_vista").delete().eq("profilo_id", uid); } catch (e) { /* offline */ } }
}
function _notifNascoste() { return notificheCoach(true).filter(x => (DEMO.notifVisti || {})[x.key]).length; }
// apre/chiude il dettaglio di un atleta nella lista notifiche
function toggleNotifAtleta(id) { S.notifApri = S.notifApri || {}; S.notifApri[id] = !S.notifApri[id]; disegna(); }
// "Letto": segna letti (solo per questo allenatore) TUTTI gli avvisi correnti di un atleta
async function leggiNotifAtleta(atletaId) {
  const keys = notificheCoach().filter(x => x.atletaId === atletaId).map(x => x.key);
  if (!keys.length) return;
  DEMO.notifVisti = DEMO.notifVisti || {}; keys.forEach(k => DEMO.notifVisti[k] = 1);
  if (S.notifApri) delete S.notifApri[atletaId];
  disegna();
  const uid = S.utente && S.utente.id;
  if (sb && uid) { try { await sb.from("notifica_vista").upsert(keys.map(k => ({ profilo_id: uid, chiave: k })), { onConflict: "profilo_id,chiave" }); } catch (e) { /* offline: resta in locale */ } }
}
// storico breve dell'atleta (mostrato aprendo la notifica): ultimo diario, infortuni aperti, ultime sedute
function _storicoBreveAtleta(atletaId) {
  const dl = v => v ? (typeof fmtDataAnno === "function" ? fmtDataAnno(v) : v) : "";
  const sv = ((DEMO.seduteSvolte || {})[atletaId] || []).filter(s => s.tipo !== "extra").slice().sort((x, y) => x.data < y.data ? 1 : -1).slice(0, 6);
  const extra = ((DEMO.seduteSvolte || {})[atletaId] || []).filter(s => s.tipo === "extra").slice().sort((x, y) => x.data < y.data ? 1 : -1).slice(0, 3);
  const inf = (DEMO.infortuni || []).filter(i => i.atleta === atletaId && (i.stato || "") !== "Risolto");
  const diarioUlt = ((DEMO.diariStorico || {})[atletaId] || []).slice().sort((x, y) => x.data < y.data ? 1 : -1)[0];
  let h = `<p class="et" style="margin:12px 0 4px;font-weight:600">📚 Storico recente</p>`;
  if (diarioUlt) { const p = (typeof _notifPront === "function") ? _notifPront(diarioUlt) : null; h += `<p class="et" style="margin:0 0 4px">Ultimo diario ${dl(diarioUlt.data)}: prontezza <b>${p != null ? p.toFixed(1) : "—"}</b>/5${diarioUlt.oreSonno != null ? " · sonno " + diarioUlt.oreSonno + " h" : ""}</p>`; }
  if (inf.length) h += `<p class="et" style="margin:0 0 4px;color:var(--rosso)">🩹 ${inf.map(i => (i.zona || "") + (i.lato ? " " + i.lato : "") + (i.stato ? " · " + i.stato : "")).join(" · ")}</p>`;
  if (extra.length) h += `<p class="et" style="margin:0 0 4px;color:var(--verde)">➕ In più: ${extra.map(s => { const inf = (typeof _extraInfo === "function") ? _extraInfo(s) : { titolo: "allenamento", riga: "" }; return inf.titolo + (inf.riga ? " (" + inf.riga + ")" : ""); }).join(" · ")}</p>`;
  if (sv.length) h += `<div class="p-scroll"><table class="ptab" style="min-width:0"><thead><tr><th>Data</th><th>Tipo</th><th>Dur·RPE</th></tr></thead><tbody>${sv.map(s => `<tr><td>${dl(s.data)}</td><td>${s.tipo === "pista" ? "Pista" : "Palestra"}${s.fastidi ? " ⚠" : ""}</td><td>${s.durata_min ? s.durata_min + "′" : "—"}${s.rpe != null ? " · RPE " + s.rpe : ""}</td></tr>`).join("")}</tbody></table></div>`;
  else h += `<p class="et">Nessuna seduta chiusa di recente.</p>`;
  return h;
}
// segna lette (per questo allenatore) TUTTE le notifiche, o solo le "Informazioni" (soloInfo=true)
async function leggiNotifTutte(soloInfo) {
  const keys = notificheCoach().filter(x => soloInfo ? !x.imp : true).map(x => x.key);
  if (!keys.length) return;
  DEMO.notifVisti = DEMO.notifVisti || {}; keys.forEach(k => DEMO.notifVisti[k] = 1);
  disegna();
  const uid = S.utente && S.utente.id;
  if (sb && uid) { try { await sb.from("notifica_vista").upsert(keys.map(k => ({ profilo_id: uid, chiave: k })), { onConflict: "profilo_id,chiave" }); } catch (e) { /* offline */ } }
}
// ---------- CATEGORIE delle notifiche (per raggrupparle nella vista) ----------
const CAT_NOTIF = [
  { k: "infortuni", nome: "Fastidi / infortuni", ico: "🩹" },
  { k: "acwr", nome: "ACWR", ico: "📈" },
  { k: "prontezza", nome: "Stato prontezza", ico: "🔋" },
  { k: "rpe", nome: "RPE alto", ico: "🥵" },
  { k: "nonchiuso", nome: "Allenamento non chiuso", ico: "⛔" },
  { k: "adatta", nome: "Programma adattato", ico: "✎" },
  { k: "senzaprog", nome: "Senza allenamenti", ico: "📭" }
];
// a quale categoria (tra le 5) appartiene una notifica; null = non si mostra (es. allenamento in più, diario/sedute saltate).
// per 'monitor' (alert testuale) decide dalle parole chiave.
function _catNotif(x) {
  const t = x.tipo, s = (x.testo || "").toLowerCase();
  if (t === "infortunio" || t === "fastidio") return "infortuni";
  if (t === "incompleto") return "nonchiuso";
  if (t === "adatta") return "adatta";
  if (t === "progfinito") return "senzaprog";
  if (t === "sforzo") return "rpe";
  if (t === "prontezza") return "prontezza";
  if (t === "acwr") return "acwr";
  if (t === "monitor") {
    if (/acwr|carico|forma/.test(s)) return "acwr";
    if (/prontezz|condizion/.test(s)) return "prontezza";
    if (/infortun|asimmetr|fastidi|dolor/.test(s)) return "infortuni";
    if (/sforzo|rpe/.test(s)) return "rpe";
    return null;   // es. "sedute saltate", "diario non compilato": fuori dalle 5 → non in notifiche
  }
  return null;   // extra (allenamenti in più) e altro → non in notifiche
}
// "Letto" di tutta UNA categoria per un atleta (segna lette solo le notifiche di quella categoria)
async function leggiNotifCat(atletaId, catKey) {
  const keys = notificheCoach().filter(x => x.atletaId === atletaId && _catNotif(x) === catKey).map(x => x.key);
  if (!keys.length) return;
  DEMO.notifVisti = DEMO.notifVisti || {}; keys.forEach(k => DEMO.notifVisti[k] = 1);
  if (S.notifApri) delete S.notifApri[catKey + ":" + atletaId];
  disegna();
  const uid = S.utente && S.utente.id;
  if (sb && uid) { try { await sb.from("notifica_vista").upsert(keys.map(k => ({ profilo_id: uid, chiave: k })), { onConflict: "profilo_id,chiave" }); } catch (e) { /* offline */ } }
}
// una card per atleta (nome + gravità + «Letto»), apribile → dettaglio + storico. `catKey` = categoria corrente (per "Letto" mirato e apertura indipendente).
function _notifGruppiHTML(list, catKey) {
  const esc = s => String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const dl = v => v ? (typeof fmtDataAnno === "function" ? fmtDataAnno(v) : v) : "";
  const ico = t => ({ infortunio: "🩹", fastidio: "🩹", prontezza: "🔋", acwr: "📈", monitor: "⚠️", sforzo: "🥵", incompleto: "⛔", extra: "🏃", adatta: "✎", progfinito: "📭" })[t] || "•";
  const col = lv => lv === "r" ? "#c0392b" : lv === "y" ? "#d99000" : "#3a9a5a";
  const rankLv = { r: 0, y: 1, v: 2 };
  const perAtl = {};
  list.forEach(x => { (perAtl[x.atletaId] = perAtl[x.atletaId] || { atletaId: x.atletaId, nome: x.nome, items: [] }).items.push(x); });
  const gruppi = Object.keys(perAtl).map(k => { const g = perAtl[k]; g.worst = g.items.reduce((w, it) => Math.min(w, rankLv[it.lv]), 2); return g; })
    .sort((a, b) => (a.worst - b.worst) || String(a.nome).localeCompare(String(b.nome), "it"));
  const apri = S.notifApri || {};
  return gruppi.map(g => {
    const gKey = (catKey ? catKey + ":" : "") + g.atletaId;   // apertura indipendente per categoria
    const nR = g.items.filter(i => i.lv === "r").length, nY = g.items.filter(i => i.lv === "y").length;
    const badge = `${nR ? `<span style="color:${col("r")};font-weight:600">● ${nR}</span>` : ""}${nR && nY ? " · " : ""}${nY ? `<span style="color:${col("y")};font-weight:600">● ${nY}</span>` : ""}`;
    const icons = [...new Set(g.items.map(i => ico(i.tipo)))].join(" ");
    const isOpen = !!apri[gKey];
    const items = g.items.map(x => `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:9px 0;border-top:1px solid var(--line2)">
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;line-height:1.4">${ico(x.tipo)} ${x.testo}</div>
          ${x.data ? `<div class="et" style="margin-top:2px">${dl(x.data)}</div>` : ""}
        </div>
        <button class="btn btn-2" style="width:auto;padding:6px 11px;font-size:13px;flex:none" onclick="segnaNotifVista('${esc(x.key)}')" title="Nascondi solo questo avviso">✓</button>
      </div>`).join("");
    const storico = (typeof _storicoBreveAtleta === "function") ? _storicoBreveAtleta(g.atletaId) : "";
    const lettoCall = catKey ? `leggiNotifCat('${g.atletaId}','${catKey}')` : `leggiNotifAtleta('${g.atletaId}')`;
    return `<div class="card" style="border-left:4px solid ${col(["r", "y", "v"][g.worst])};padding:0">
        <div style="display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer" onclick="toggleNotifAtleta('${gKey}')">
          <span style="font-size:15px;color:var(--txt3);flex:none;width:14px">${isOpen ? "▾" : "▸"}</span>
          <div style="flex:1;min-width:0">
            <b style="font-size:15px">${g.nome}</b>
            <div class="et" style="margin-top:2px">${badge}${badge ? " · " : ""}${g.items.length} avvis${g.items.length === 1 ? "o" : "i"} · ${icons}</div>
          </div>
          <button class="btn btn-2" style="width:auto;padding:7px 14px;font-size:13px;flex:none" onclick="event.stopPropagation();${lettoCall}" title="Segna letti questi avvisi di ${g.nome}">Letto</button>
        </div>
        ${isOpen ? `<div style="padding:0 14px 12px">
          ${items}
          ${storico}
          <button class="btn btn-2" style="width:auto;padding:7px 12px;font-size:13px;margin-top:10px" onclick="apriAtleta('${g.atletaId}')">apri scheda atleta ›</button>
        </div>` : ""}
      </div>`;
  }).join("");
}
function setNotifCat(k) { S.notifCat = k || null; disegna(); }   // filtro per categoria (resta dove sei)
function vistaNotifiche() {
  const list = notificheCoach();
  const imp = list.filter(x => x.imp);
  const crit = imp.filter(x => x.lv === "r").length, warn = imp.filter(x => x.lv === "y").length;
  const nascoste = (typeof _notifNascoste === "function") ? _notifNascoste() : 0;
  const col = lv => lv === "r" ? "#c0392b" : "#d99000";
  const sel = S.notifCat || null;
  const cnt = {}; CAT_NOTIF.forEach(c => cnt[c.k] = 0);
  list.forEach(x => { const c = _catNotif(x); if (cnt[c] != null) cnt[c]++; });
  const chip = (k, label, n) => `<button class="${sel === (k || null) ? "on" : ""}" onclick="setNotifCat('${k || ""}')">${label}${n != null ? " · " + n : ""}</button>`;
  const chips = `<div class="tabbar" style="margin-bottom:11px;flex-wrap:wrap">${chip(null, "Tutte", list.length)}${CAT_NOTIF.map(c => chip(c.k, c.ico + " " + c.nome, cnt[c.k])).join("")}</div>`;
  const intro = `<div class="card"><h3>🔔 Notifiche</h3>
    <p class="et" style="margin-top:2px">Tocca una categoria qui sotto per filtrare. Il numero rosso nel menù conta gli avvisi <b>da gestire</b>.</p>
    <p class="et" style="margin-top:8px">${imp.length ? `<b style="color:${crit ? "#c0392b" : "var(--txt)"}">${imp.length}</b> da gestire · ${crit} critici · ${warn} da tenere d'occhio` : "✓ Niente da gestire al momento."}</p>
    <p class="et" style="margin-top:6px;color:var(--txt3)">Con <b>✓</b> o <b>Letto</b> chiudi l'avviso: <b>non ricompare più</b>, ma resta nello storico dell'atleta (apri la scheda). Per rivederli tutti usa «Rivedi nascosti».</p>
    ${list.length ? `<button class="btn btn-2" style="width:auto;padding:8px 14px;margin-top:10px" onclick="leggiNotifTutte(false)">✓ Segna tutte lette</button>` : ""}
    ${nascoste ? `<button class="btn btn-2" style="width:auto;padding:8px 14px;margin-top:10px${list.length ? ";margin-left:8px" : ""}" onclick="riattivaNotifiche()">↺ Rivedi i ${nascoste} nascosti</button>` : ""}</div>`;
  if (!list.length) return intro + `<div class="card" style="border-left:4px solid #3a9a5a"><p style="margin:0;font-weight:600;color:var(--verde)">✓ Tutto tranquillo</p><p class="et" style="margin-top:2px">Nessun avviso al momento.</p></div>`;
  let h = intro + chips, shown = 0;
  (sel ? CAT_NOTIF.filter(c => c.k === sel) : CAT_NOTIF).forEach(cat => {
    const sub = list.filter(x => _catNotif(x) === cat.k);
    if (!sub.length) return;
    shown++;
    const nR = sub.filter(x => x.lv === "r").length, nY = sub.filter(x => x.lv === "y").length;
    const badge = `${nR ? ` <span style="color:${col("r")}">● ${nR}</span>` : ""}${nY ? ` <span style="color:${col("y")}">● ${nY}</span>` : ""}`;
    h += `<p class="sez">${cat.ico} ${cat.nome} · ${sub.length}${badge}</p>` + _notifGruppiHTML(sub, cat.k);
  });
  if (!shown) h += `<div class="card"><p class="et">Nessun avviso in questa categoria.</p></div>`;
  return h;
}

function vistaAtletaDettaglio() {
  const a = DEMO.atleti.find(x => x.id === S.atletaSel);
  if (!a) { S.atletaSel = null; return typeof vistaSquadra === "function" ? vistaSquadra() : ""; }
  const s = DEMO.mon[a.id] || (typeof monDefault === "function" ? monDefault() : { stato: "v", acwr: "—", forma: "—", prontezza: "—", alert: [], settimana: ["", "", "", "", "", "", ""], done: [0, 0, 0, 0, 0, 0, 0] });
  const [, txt, col] = STATO[s.stato] || STATO.v;

  const avvisi = s.alert.map(([lv, t]) => {
    const c = STATO[lv][2];
    return `<div class="avviso" style="background:${lv === 'v' ? 'var(--verde-bg)' : lv === 'w' ? 'var(--giallo-bg)' : 'var(--rosso-bg)'}">
      <span style="color:${c}">${lv === 'v' ? '▲' : '!'}</span>
      <span style="color:${c};font-size:13px">${t}</span></div>`;
  }).join("");

  // settimana LIVE (riflette subito i programmi) e quadratini cliccabili → aprono l'allenamento del giorno.
  // Giorni con ALLENAMENTO IN PIÙ (corsa extra del mezzofondo O pista/palestra extra): anello verde + ＋ se non c'è seduta programmata.
  const wk = (typeof _settimanaMonReale === "function") ? _settimanaMonReale(a) : s;
  const sett = wk.settimana.map((tp, i) => {
    const ex = wk.extra && wk.extra[i] > 0;
    const exKm = wk.extraKm && wk.extraKm[i] > 0;
    const exTip = ex ? (exKm ? `+${wk.extraKm[i]} km corsi in più` : `${wk.extra[i]} allenament${wk.extra[i] > 1 ? "i" : "o"} in più`) : "";
    const dop = wk.doppio && wk.doppio[i];   // doppio allenamento (pista + palestra)
    const ring = dop ? "box-shadow:0 0 0 2px #e6a83c, 0 0 5px rgba(230,168,60,.6);" : (ex ? "box-shadow:0 0 0 2px var(--verde);" : "");
    const bg = dop ? "background:linear-gradient(135deg,#2f6fd6 0 50%,#5148b0 50% 100%);" : "";
    const dim = wk.done[i] ? "" : (ex ? "" : "nofatto");
    const glyph = wk.done[i] ? "✓" : (ex ? "＋" : (tp === "bici" ? "🚴" : ""));
    const cls = dop ? "" : (tp ? TIPO_CELLA[tp] : "vuoto");
    return `<div class="mini-g">
      <div class="mini-c ${cls} ${dim}" style="${tp ? "cursor:pointer;" : ""}${bg}${ring}"${tp ? ` onclick="apriSedutaCal('${a.id}',${i},'${tp}')"` : ""}${dop ? ` title="Doppio allenamento: pista + palestra"` : (ex ? ` title="${exTip}"` : "")}>${glyph}</div>
      <div class="et" style="text-align:center;font-size:10px">${DEMO.giorniSettimana[i]}</div>
    </div>`;
  }).join("");
  // riquadro Km FATTI settimana + mesociclo, extra a parte (solo mezzofondo/fondo)
  const isMezzoA = (typeof gruppoDi === "function") && gruppoDi(a) === "mezzo";
  const kmSettFA = (isMezzoA && typeof kmFattiSett === "function") ? kmFattiSett(a) : 0;
  const kmMesoFA = (isMezzoA && typeof kmMesoFatti === "function") ? kmMesoFatti(a) : null;
  const kmExA = (isMezzoA && typeof kmExtraSett === "function") ? kmExtraSett(a) : 0;

  return `
  <button class="indietro" onclick="chiudiAtleta()">‹ Squadra</button>
  <div class="card">
    <div style="display:flex;align-items:center;gap:12px">
      ${typeof avatarAtleta === "function" ? avatarAtleta(a) : `<div class="avatar">${a.nome.split(" ").map(x => x[0]).join("")}</div>`}
      <div style="flex:1"><h3>${a.nome}${a.bloccato ? ' <span title="Sola lettura">🔒</span>' : ""}</h3><p class="et" style="margin-top:2px">${a.disciplina} · ${a.specialita}</p></div>
      <span class="pill ${STATO[s.stato][0]}">${txt}</span>
    </div>
  </div>

  ${a.bloccato ? `<div class="card" style="border-color:rgba(230,168,60,.55)"><p class="et" style="margin:0;color:var(--ambra,#e6a83c)">🔒 <b>Scheda dimostrativa in sola lettura</b> — esempio precompilato: non si può modificare né cancellare.</p></div>` : ""}

  ${s.alert.length ? `<div style="margin-bottom:11px">${avvisi}</div>` : ""}

  <div class="quadri" style="margin-bottom:11px">
    <div class="q"><div class="k">ACWR</div><div class="v">${s.acwr}</div></div>
    <div class="q"><div class="k">Forma (TSB)</div><div class="v">${s.forma}</div></div>
    <div class="q"><div class="k">Prontezza</div><div class="v">${s.prontezza}</div></div>
    ${isMezzoA ? `<div class="q"><div class="k">Km fatti (sett.)</div><div class="v">${kmSettFA} km</div><div class="et" style="margin-top:1px">${kmMesoFA != null ? kmMesoFA + " km nel meso" : ""}${kmExA > 0 ? `${kmMesoFA != null ? " · " : ""}<span style="color:var(--verde)">🏃 +${kmExA} extra</span>` : ""}</div></div>` : ""}
  </div>
  ${s.caricoInfo ? `<div class="card" style="border-color:rgba(77,154,255,.4);margin-bottom:11px"><p class="et" style="margin:0;color:var(--blu)">📊 ${s.caricoInfo}</p></div>` : ""}

  <div class="card">
    <p class="et" style="margin-bottom:8px">Ultima settimana</p>
    <div class="mini-week">${sett}</div>
  </div>

  ${(() => { const pg = (typeof prossimaGaraGruppo === "function" && typeof gruppoDi === "function") ? prossimaGaraGruppo(gruppoDi(a)) : DEMO.prossimaGara; return `
  <div class="griglia2" style="margin-bottom:11px">
    <div class="num"><div class="k">Prossima gara</div><div class="v" style="font-size:16px">${pg ? (pg.luogo || pg.gara || "—") : "—"}</div>
      <div class="et">${pg ? "tra " + pg.traSettimane + " sett" : "nessuna in programma"}</div></div>
    <div class="num"><div class="k">Profilo F-V</div><div class="v" style="font-size:15px">${s.fv}</div></div>
  </div>`; })()}

  ${(typeof gruppoDi === "function" && gruppoDi(a) === "mezzo" && typeof cardProfiloMezzo === "function") ? cardProfiloMezzo(a) : ""}
  ${(typeof gruppoDi === "function" && gruppoDi(a) === "mezzo" && typeof cardRitmiMezzo === "function") ? cardRitmiMezzo(a) : ""}
  ${(typeof gruppoDi === "function" && gruppoDi(a) === "lanci" && typeof cardProfiloLanci === "function") ? cardProfiloLanci(a) : ""}

  <div class="card">
    <p class="et" style="margin-bottom:6px">Accesso atleta</p>
    ${a.email
      ? `<p style="font-size:14px"><b>${a.email}</b> ${a.haAccesso ? '<span class="pill p-verde">registrato</span>' : '<span class="pill p-giallo">in attesa</span>'}</p>
         <p class="et" style="margin-top:6px">${a.haAccesso ? "L'atleta ha l'accesso attivo." : "Di' all'atleta di aprire l'app → «Sei un atleta? Registrati» e usare questa email."}</p>`
      : `<p class="et">Nessuna email impostata: l'atleta non può ancora accedere.</p>`}
    <button class="btn btn-2" style="margin-top:10px" onclick="cambiaEmailAtleta('${a.id}')">${a.email ? "Cambia email di accesso" : "Imposta email di accesso"}</button>
  </div>

  ${(() => {
    const pro = (typeof atletaPro === "function") && atletaPro(a.id);
    const haAdatta = !!(DEMO.adattaSelf && DEMO.adattaSelf[a.id] && Object.keys(DEMO.adattaSelf[a.id]).length);
    return `<div class="card">
    <p class="et" style="margin-bottom:6px">Livello Pro</p>
    <label class="check" style="margin:0">
      <input type="checkbox" ${pro ? "checked" : ""} ${a.bloccato ? "disabled" : ""} onchange="togglePro('${a.id}')">
      <span><b>Può adattare il proprio programma</b> — l'atleta cambia/aggiunge esercizi o ripetute dal telefono; tu ricevi la notifica e lo vedi qui.</span>
    </label>
    ${haAdatta ? `<div style="margin-top:10px;padding:9px 11px;border-radius:10px;background:var(--verde-bg);border:1px solid rgba(124,194,67,.4)">
        <p class="et" style="margin:0;color:var(--verde)">✎ Questo atleta ha adattato il suo programma.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
          <button class="btn btn-2" style="width:auto;padding:7px 12px;font-size:13px" onclick="apriAdatta('${a.id}')">Vedi / modifica</button>
          <button class="btn btn-2" style="width:auto;padding:7px 12px;font-size:13px" onclick="azzeraAdattaAtleta('${a.id}')">Azzera i suoi adattamenti</button>
        </div>
      </div>` : (pro ? `<p class="et" style="margin-top:8px;color:var(--txt3)">Attivo: l'atleta può adattare. Non ha ancora modificato nulla.</p>` : "")}
  </div>`;
  })()}

  ${(() => {
    const onl = (typeof atletaEOnline === "function") && atletaEOnline(a.id);
    return `<div class="card">
    <p class="et" style="margin-bottom:6px">Atleta online</p>
    <label class="check" style="margin:0">
      <input type="checkbox" ${onl ? "checked" : ""} ${a.bloccato ? "disabled" : ""} onchange="toggleOnline('${a.id}')">
      <span><b>Lo segui da remoto (online)</b> — finisce nella scheda «💻 Online», staccato dalla sua disciplina. Mantiene disciplina e specialità (${a.disciplina || "—"}) per programmi e tempi; di solito gli costruisci un programma personale.</span>
    </label>
  </div>`;
  })()}

  <div class="card">
    <p class="et" style="margin-bottom:8px">Apri</p>
    <div class="azioni">
      <button class="btn btn-2" onclick="apriSchedaAtleta()">Scheda: dati, PB, massimali, test</button>
      <button class="btn btn-2" onclick="apriModificaDati('${a.id}')">Modifica dati anagrafici</button>
      ${(() => {
        const sog = typeof seduteDelGiorno === "function" ? seduteDelGiorno(oggiISO(), false, a) : [];
        return sog.length
          ? sog.map(s => `<button class="btn btn-2" onclick="apriSeduta('${s.id}')">Seduta di oggi: ${s.tipo === "pista" ? "Pista" : "Palestra"}</button>`).join("")
          : `<button class="btn btn-2" disabled style="opacity:.5">Nessuna seduta oggi</button>`;
      })()}
      <button class="btn btn-2" onclick="vai('pista')">Programma</button>
      <button class="btn btn-2" onclick="apriSpostaGiorni('${a.id}')">Sposta giorni (personalizza)</button>
      <button class="btn btn-2" onclick="apriAdatta('${a.id}')">Adatta contenuto (per lui)</button>
      <button class="btn" onclick="apriSeduteSvolte('${a.id}')">✓ Allenamenti svolti (cosa ha fatto)</button>
      <button class="btn btn-2" onclick="apriReport('${a.id}')">📄 Report completo (PDF)</button>
      <button class="btn btn-2" onclick="vai('diario-c')">Diario</button>
      <button class="btn btn-2" onclick="vai('presenze')">Presenze</button>
    </div>
  </div>

  ${a.haAccesso && a.sospeso ? `<div class="card" style="border-color:rgba(230,168,60,.5);background:rgba(230,168,60,.08)"><p class="et" style="margin:0;color:var(--ambra,#e6a83c)">⏸ <b>Accesso sospeso</b>: ${a.nome} non può entrare nell'app. La scheda e i dati restano. Riattivalo quando vuoi.</p></div>` : ""}
  ${a.haAccesso ? `<button class="btn btn-2" style="margin-bottom:11px;${a.sospeso ? "color:var(--verde);border-color:rgba(124,194,67,.45)" : "color:var(--ambra,#e6a83c);border-color:rgba(230,168,60,.45)"}" onclick="sospendiAccessoUI('${a.id}')">${a.sospeso ? "▶ Riattiva accesso" : "⏸ Sospendi accesso (tieni la scheda)"}</button>` : ""}
  <button class="btn btn-2" style="color:var(--rosso);border-color:rgba(255,107,107,.4)" onclick="eliminaAtletaUI('${a.id}')">🗑 Elimina atleta</button>`;
}
async function sospendiAccessoUI(id) {
  const a = DEMO.atleti.find(x => x.id === id); if (!a) return;
  const nuovo = !a.sospeso;
  if (!confirm(nuovo
    ? `Sospendere l'accesso di ${a.nome}? Non potrà più entrare nell'app, ma la sua scheda e i suoi dati restano. Potrai riattivarlo quando vuoi.`
    : `Riattivare l'accesso di ${a.nome}? Potrà di nuovo entrare nell'app.`)) return;
  if (typeof sospendiAccessoAtleta === "function") { const ok = await sospendiAccessoAtleta(id, nuovo); if (ok) { disegna(); window.scrollTo(0, 0); } }
}
async function eliminaAtletaUI(id) {
  const a = DEMO.atleti.find(x => x.id === id);
  if (!confirm(`Eliminare ${a ? a.nome : "l'atleta"} e tutti i suoi dati (PB, massimali, test, infortuni)?${a && a.haAccesso ? "\nVerrà rimosso anche il suo ACCESSO: non potrà più entrare nell'app." : ""}\nNon è reversibile.`)) return;
  if (typeof eliminaAtleta === "function") { const ok = await eliminaAtleta(id); if (ok) { S.atletaSel = null; S.vista = "atleti"; disegna(); window.scrollTo(0, 0); } }
}
async function cambiaEmailAtleta(id) {
  const a = DEMO.atleti.find(x => x.id === id);
  const em = prompt("Email di accesso dell'atleta (la userà per registrarsi):", (a && a.email) || "");
  if (em === null) return;
  if (typeof impostaEmailAtleta === "function") { const ok = await impostaEmailAtleta(id, em); if (ok) disegna(); }
}

// ---------- calendario squadra ----------
function vistaCalendarioSquadra() {
  const gg = DEMO.giorniSettimana;
  const off = S.calSqOff || 0;
  const lista = (typeof atletiDelGruppo === "function") ? atletiDelGruppo(S.gruppo) : DEMO.atleti;
  const righe = lista.map(a => {
    // calcolo LIVE della settimana (riflette subito le modifiche ai programmi, senza aspettare il reload)
    const s = (typeof _settimanaMonReale === "function") ? _settimanaMonReale(a, off)
      : (DEMO.mon[a.id] || (typeof monDefault === "function" ? monDefault() : { settimana: ["", "", "", "", "", "", ""], done: [0, 0, 0, 0, 0, 0, 0], extra: [0, 0, 0, 0, 0, 0, 0] }));
    const celle = s.settimana.map((tp, i) => {
      const ex = s.extra && s.extra[i] > 0;
      const exKm = s.extraKm && s.extraKm[i] > 0;
      const exTip = ex ? (exKm ? `+${s.extraKm[i]} km corsi in più` : `${s.extra[i]} allenament${s.extra[i] > 1 ? "i" : "o"} in più`) : "";
      const dop = s.doppio && s.doppio[i];   // doppio allenamento (pista + palestra)
      const nS = (s.nSed && s.nSed[i]) || 0;
      const multi = nS >= 2;                  // 2+ sedute lo stesso giorno (anche due piste dopo uno spostamento)
      const ring = (dop || multi) ? "box-shadow:0 0 0 2px #e6a83c, 0 0 6px rgba(230,168,60,.6);" : (ex ? "box-shadow:0 0 0 2px var(--verde);" : "");
      const bg = dop ? "background:linear-gradient(135deg,#2f6fd6 0 50%,#5148b0 50% 100%);" : "";
      const title = dop ? ` title="Doppio allenamento: pista + palestra"` : (multi ? ` title="${nS} sedute in questo giorno"` : (ex ? ` title="${exTip}"` : (tp === "bici" ? ` title="🚴 Giorno in bici"` : "")));
      const testo = multi ? `${s.done[i] ? "✓" : ""}${nS}` : (s.done[i] ? "✓" : (ex ? "＋" : (tp === "bici" ? "🚴" : "")));
      if (tp) return `<div class="cell ${dop ? '' : (TIPO_CELLA[tp] || '')} ${s.done[i] ? '' : (ex ? '' : 'nofatto')}" style="cursor:pointer;${bg}${ring}"${title} onclick="apriSedutaCal('${a.id}',${i},'${tp}',${off})">${testo}</div>`;
      if (ex) return `<div class="cell off" style="cursor:pointer;${ring}"${title} onclick="apriSedutaCal('${a.id}',${i},'extra',${off})">＋</div>`;
      return `<div class="cell off"></div>`;
    }).join("");
    return `<div class="srow">
      <span class="srow-n">${nomeBreve(a.nome)}</span>${celle}</div>`;
  }).join("");
  const isoL = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const now = new Date();
  const lun = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + off * 7);
  const dom = new Date(lun.getFullYear(), lun.getMonth(), lun.getDate() + 6);
  const rangeLbl = `${lun.getDate()} – ${dom.getDate()} ${(typeof MESI_FULL !== "undefined" ? MESI_FULL[dom.getMonth()] : "")}`;
  const settTxt = off === 0 ? "Questa settimana" : (off === -1 ? "Settimana scorsa" : (off < 0 ? off + " settimane" : "+" + off + " settimane"));

  return `
  <div class="card">
    <h3>Calendario squadra</h3>
    <p class="et" style="margin-top:2px">Chi si allena quando</p></div>
  ${typeof chipsGruppi === "function" ? chipsGruppi() : ""}
  <div class="card" style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px">
    <button class="btn btn-2" style="width:auto;padding:8px 14px" onclick="calSqSett(-1)">‹</button>
    <div style="text-align:center"><b>${settTxt}</b><div class="et">${rangeLbl}</div></div>
    <button class="btn btn-2" style="width:auto;padding:8px 14px" onclick="calSqSett(1)">›</button>
  </div>
  <div class="card">
    <p class="et" style="margin-top:0">${nomeGruppo(S.gruppo)} · ${lista.length} atlet${lista.length === 1 ? "a" : "i"}</p>
    <div class="shead"><span></span>${gg.map(g => `<span>${g}</span>`).join("")}</div>
    ${righe}
    <div class="legenda">
      <span><span class="quad" style="background:#2f6fd6"></span> pista</span>
      <span><span class="quad" style="background:#5148b0"></span> palestra</span>
      <span><span class="quad" style="background:#d85a30"></span> gara</span>
      <span>✓ fatto</span>
      <span><span class="quad" style="background:transparent;box-shadow:0 0 0 2px var(--verde)"></span> 🏃 corsa in più</span>
      <span><span class="quad" style="background:linear-gradient(135deg,#2f6fd6 0 50%,#5148b0 50% 100%);box-shadow:0 0 0 2px #e6a83c"></span> doppio (pista+palestra)</span>
      <span><span class="quad" style="background:#2f6fd6;box-shadow:0 0 0 2px #e6a83c"></span> numero = 2+ sedute nel giorno</span>
    </div>
    <p class="et" style="margin-top:8px;color:var(--txt3)">Tocca una casella per aprire l'allenamento di quell'atleta in quel giorno.</p>
  </div>`;
}
function calSqSett(d) { S.calSqOff = (S.calSqOff || 0) + d; disegna(); }   // cambia settimana restando dove sei
// tocco su una casella del calendario squadra → apre la seduta di quell'atleta in quel giorno (settimana con offset)
function apriSedutaCal(atletaId, off, tp, wkOff) {
  const a = DEMO.atleti.find(x => x.id === atletaId); if (!a) return;
  if (tp === "gara") { alert("🏁 Gara in programma per " + a.nome + " in questo giorno."); return; }
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + (Number(wkOff) || 0) * 7);
  const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + Number(off));
  const iso = (typeof isoDiData === "function") ? isoDiData(d) : d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const sd = (typeof seduteDelGiorno === "function") ? seduteDelGiorno(iso, false, a) : [];
  const scelte = sd.filter(x => x.tipo === "pista" || x.tipo === "palestra");
  // allenamenti IN PIÙ segnati dall'atleta quel giorno (quadratino col bordo verde)
  const extra = ((DEMO.seduteSvolte || {})[a.id] || []).filter(sv => sv.tipo === "extra" && sv.data === iso);
  if (extra.length && (tp === "extra" || !scelte.length) && typeof vediExtra === "function") { vediExtra(a.id, iso, null); return; }
  // 2+ sedute lo stesso giorno (pista+palestra, due piste dopo uno spostamento, seduta + allenamento in più) → chiedi quale aprire
  if ((scelte.length >= 2 || (scelte.length && extra.length)) && typeof mostraFoglio === "function") {
    const btns = scelte.map((s, k) => {
      const lab = (s.bici ? "🚴 Bici" : s.tipo === "pista" ? "🏃 Pista" : "🏋 Palestra") + " · giorno " + s.giorno;
      const rie = (typeof riepilogoSeduta === "function") ? riepilogoSeduta(s) : "";
      return `<button class="btn ${k === 0 ? "" : "btn-2"}" style="${k === 0 ? "" : "margin-top:8px;"}text-align:left" onclick="chiudiScheda();apriSeduta('${s.id}')">${lab}${rie ? `<span class="et" style="display:block;color:inherit;opacity:.85">${rie}</span>` : ""}</button>`;
    }).join("") + extra.map((sv, k) => {
      const inf = (typeof _extraInfo === "function") ? _extraInfo(sv) : { icona: "➕", titolo: "Allenamento in più", riga: "" };
      const fc = sv.dati && sv.dati.orologio ? " · ⌚ FC" : "";
      return `<button class="btn btn-2" style="margin-top:8px;text-align:left;border-color:var(--verde)" onclick="vediExtra('${a.id}','${iso}',${k})">➕ ${inf.icona} ${inf.titolo} · in più${fc}${inf.riga ? `<span class="et" style="display:block;color:inherit;opacity:.85">${inf.riga}</span>` : ""}</button>`;
    }).join("");
    const n = scelte.length + extra.length;
    mostraFoglio(`<div class="foglio-top"><h3>${a.nome} · ${n} allenamenti</h3>
        <button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
      <p class="et" style="margin-bottom:10px">Questo giorno ha <b>${scelte.length} ${scelte.length === 1 ? "seduta" : "sedute"}</b>${extra.length ? ` e <b>${extra.length} in più</b> (segnat${extra.length === 1 ? "o" : "i"} dall'atleta)` : ""}. Quale vuoi aprire?</p>${btns}`);
    return;
  }
  const s = sd.find(x => x.tipo === tp) || sd[0];
  if (!s) { alert("Nessun allenamento programmato per " + a.nome + " in questo giorno."); return; }
  if (typeof apriSeduta === "function") apriSeduta(s.id); else { S.seduta = s.id; disegna(); window.scrollTo(0, 0); }
}

// ---------- report della domenica ----------
function vistaReport() {
  const lista = atletiDelGruppo(S.gruppo);
  const r = DEMO.report, t = triage(lista);
  const ord = { r: 0, w: 1, v: 2 };
  const arr = [...lista].sort((a, b) => ord[DEMO.mon[a.id].stato] - ord[DEMO.mon[b.id].stato]);

  // presenze REALI della settimana in corso (Lun→oggi): svolte non-extra / programmate — non dai quadratini
  const oggiStr = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const _n2 = new Date(oggiStr + "T00:00:00");
  const lunISO = (typeof isoDiData === "function") ? isoDiData(new Date(_n2.getFullYear(), _n2.getMonth(), _n2.getDate() - ((_n2.getDay() + 6) % 7))) : oggiStr;
  const schede = arr.map(a => {
    const s = DEMO.mon[a.id];
    const donW = ((DEMO.seduteSvolte || {})[a.id] || []).filter(sv => sv.tipo !== "extra" && sv.data >= lunISO && sv.data <= oggiStr).length;
    const progW = (typeof contaProgrammate === "function") ? contaProgrammate(a, lunISO, oggiStr) : 0;
    const kpi = [["sedute", `${donW}/${Math.max(progW, donW)}`],
      ["prontezza", s.prontezza], ["ACWR", s.acwr], ["aderenza", s.aderenza + "%"]];
    const avvisi = s.alert.map(([lv, tx]) => {
      const c = STATO[lv][2];
      return `<div class="avviso" style="background:${lv === 'v' ? 'var(--verde-bg)' : lv === 'w' ? 'var(--giallo-bg)' : 'var(--rosso-bg)'}">
        <span style="color:${c}">${lv === 'v' ? '▲' : '!'}</span><span style="color:${c};font-size:12px">${tx}</span></div>`;
    }).join("");
    const daFare = r.daFare[a.id];
    return `<div class="card">
      <div style="display:flex;align-items:center;gap:9px;margin-bottom:9px">
        <span class="dot" style="background:${STATO[s.stato][2]}"></span>
        <h3 style="flex:1">${a.nome}</h3><span class="et">${a.specialita}</span></div>
      <div class="kpi4">${kpi.map(([k, v]) => `<div class="num" style="padding:7px 8px">
        <div class="k">${k}</div><div class="v" style="font-size:15px">${v}</div></div>`).join("")}</div>
      <div style="margin-top:8px">${avvisi}</div>
      ${daFare ? `<p style="font-size:12px;color:var(--txt2);margin-top:8px">→ ${daFare}</p>` : ""}
    </div>`;
  }).join("");

  const p = r.positivo;
  const haRiassunto = p && ((p.wins && p.wins.length) || p.pista || p.palestra);
  return `
  <div class="card">
    <h3>Report settimanale</h3>
    <p class="et" style="margin-top:2px">${nomeGruppo(S.gruppo)} · ${r.settimana || _settimanaReport()}</p>
  </div>
  ${chipsGruppi()}
  <div class="quadri" style="margin-bottom:11px">
    <div class="q"><div class="k">Da vedere subito</div><div class="v" style="color:var(--rosso)">${t.r}</div></div>
    <div class="q"><div class="k">Tieni d'occhio</div><div class="v" style="color:var(--giallo)">${t.w}</div></div>
    <div class="q"><div class="k">In regola</div><div class="v" style="color:var(--verde)">${t.v}</div></div>
  </div>

  ${haRiassunto ? `<div class="card" style="border-color:rgba(124,194,67,.4)">
    <p class="et" style="margin-bottom:9px;color:var(--verde)">Come sta andando la squadra</p>
    ${p.pista ? `<p style="font-size:13px;margin-bottom:7px"><b>Pista</b> · <span style="color:var(--txt2)">${p.pista}</span></p>` : ""}
    ${p.palestra ? `<p style="font-size:13px;margin-bottom:10px"><b>Palestra</b> · <span style="color:var(--txt2)">${p.palestra}</span></p>` : ""}
    ${(p.wins || []).map(([n, w]) => `<div style="display:flex;gap:7px;padding:3px 0">
      <span style="color:var(--verde)">▲</span><span style="font-size:13px"><b>${n}</b> <span style="color:var(--txt2)">${w}</span></span></div>`).join("")}
  </div>` : ""}

  <p class="et" style="margin:14px 2px 8px">Atleti per priorità</p>
  ${schede}`;
}
// etichetta della settimana corrente (lun–dom) per il report
function _settimanaReport() {
  const now = new Date(), dow = (now.getDay() + 6) % 7;
  const lun = new Date(now); lun.setDate(now.getDate() - dow);
  const dom = new Date(lun); dom.setDate(lun.getDate() + 6);
  const M = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  return dom.getMonth() === lun.getMonth() ? `${lun.getDate()} – ${dom.getDate()} ${M[dom.getMonth()]}` : `${lun.getDate()} ${M[lun.getMonth()]} – ${dom.getDate()} ${M[dom.getMonth()]}`;
}

// ---------- monitoraggio: carico e forma ----------
function vistaCarico() {
  const righe = ordinaAtleti().map(a => {
    const s = DEMO.mon[a.id];
    return `<div class="card">
      <div style="display:flex;align-items:center;gap:11px;margin-bottom:10px">
        <span class="dot" style="background:${STATO[s.stato][2]}"></span>
        <h3 style="flex:1">${a.nome}</h3><span class="et">${a.specialita}</span></div>
      <div class="quadri">
        <div class="q"><div class="k">ACWR</div><div class="v" style="color:${colAcwr(s.acwr)}">${s.acwr}</div></div>
        <div class="q"><div class="k">Forma (TSB)</div>
          <div class="v" style="color:${parseFloat(s.forma) >= 0 ? 'var(--verde)' : 'var(--giallo)'}">${s.forma}</div></div>
        <div class="q"><div class="k">Prontezza</div><div class="v" style="color:${colProntezza(s.prontezza)}">${s.prontezza}</div></div>
      </div>
      ${s.caricoInfo ? `<p class="et" style="margin:8px 0 0;color:${s.stato === "r" ? "var(--rosso)" : s.stato === "w" ? "var(--giallo)" : "var(--txt3)"}">${s.caricoInfo}</p>` : ""}</div>`;
  }).join("");
  return `<div class="card"><h3>Carico e forma</h3>
    <p class="et" style="margin-top:2px">ACWR, freschezza (TSB) e prontezza di ogni atleta ·
      <button class="link-indietro" onclick="vai('aiuto')">cosa vogliono dire ›</button></p>
    <p class="et" style="margin-top:6px;color:var(--txt3)"><b>ACWR</b> = carico degli ultimi 7 giorni ÷ media settimanale delle ultime 4. <b style="color:var(--rosso)">Rosso</b> solo per un picco (&gt; 1.5), <b style="color:var(--giallo)">giallo</b> tra 1.3 e 1.5. Un ACWR basso (scarico, pausa) non è un rischio. <b>«—»</b> = in raccolta dati (servono ~4 settimane) oppure nessuna seduta segnata da più di 7 giorni.</p></div>
    ${righe}`;
}

// ---------- monitoraggio: infortuni e prevenzione ----------
const ZONE_INF = ["Ischiocrurali", "Polpaccio", "Adduttori", "Quadricipite", "Flessori anca", "Schiena/lombare", "Ginocchio", "Caviglia", "Tendine Achille", "Piede", "Spalla", "Altro"];
const TIPO_INF = ["Muscolare", "Tendineo", "Articolare", "Osseo", "Altro"];
const LATO_INF = ["Dx", "Sx", "Bilaterale"];
const STATO_INF = ["Attivo", "In recupero", "Risolto"];
function pillStato(s) { return s === "Risolto" ? "p-verde" : s === "In recupero" ? "p-giallo" : "p-rosso"; }
function giorniTra(aISO, bISO) { if (!aISO || !bISO) return null; const d = (new Date(bISO) - new Date(aISO)) / 86400000; return isNaN(d) ? null : Math.round(d); }
function durataInf(inf) {
  const oggi = oggiISO();
  if (inf.dataRientro) { const g = giorniTra(inf.dataInizio, inf.dataRientro); return g != null ? `${g} gg` : ""; }
  if (inf.dataInizio) { const g = giorniTra(inf.dataInizio, oggi); return g != null ? `${g} gg (in corso)` : ""; }
  return "";
}

function vistaInfortuni() {
  const righe = (DEMO.infortuni || []).map(inf => {
    const meta = [inf.lato, inf.tipo, inf.gravita ? "gravità " + inf.gravita + "/5" : "", durataInf(inf)].filter(Boolean).join(" · ");
    const dataTxt = inf.dataInizio ? (typeof fmtData === "function" ? fmtData(inf.dataInizio) : inf.dataInizio) : (inf.dal || "");
    return `<div class="card" style="border-color:rgba(240,168,60,.45)">
      <div style="display:flex;justify-content:space-between;align-items:baseline">
        <h3>${nomeAtleta(inf.atleta)}</h3><span class="pill ${pillStato(inf.stato)}">${inf.stato || "Attivo"}</span></div>
      <p style="font-weight:500;margin-top:6px">${inf.zona}${inf.lato ? " " + inf.lato : ""} <span class="et">· dal ${dataTxt}</span></p>
      ${meta ? `<p class="et" style="margin-top:2px">${meta}</p>` : ""}
      ${inf.nota ? `<p style="font-size:14px;line-height:1.6;color:var(--txt2);margin-top:6px">${inf.nota}</p>` : ""}
      <div style="display:flex;gap:8px;margin-top:11px">
        ${inf.stato !== "Risolto" ? `<button class="btn-2" style="flex:1;padding:9px" onclick="risolviInfortunio('${inf.id}')">Segna risolto</button>` : ""}
        <button class="btn-2" style="flex:1;padding:9px;color:var(--rosso)" onclick="eliminaInfortunioUI('${inf.id}')">Elimina</button>
      </div></div>`;
  }).join("");
  const fastidiAttivi = (DEMO.atleti || []).map(a => { const f = (typeof fastidioAttivoAtleta === "function") ? fastidioAttivoAtleta(a) : null; return f ? { a, f } : null; }).filter(Boolean);
  const sezFastidi = fastidiAttivi.length ? `<div class="card" style="border-color:rgba(240,168,60,.45)">
    <p class="et" style="margin-bottom:6px">🩹 Fastidi segnalati dagli atleti (dal diario)</p>
    ${fastidiAttivi.map(({ a, f }) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)">
      <div style="flex:1;min-width:0"><b style="font-size:14px">${a.nome}</b>
        <div class="et" style="margin-top:1px">${f.dove ? f.dove + " · " : ""}${typeof fmtData === "function" ? fmtData(f.data) : f.data}</div></div>
      <button class="btn-2" style="width:auto;padding:7px 11px;font-size:13px" onclick="apriInfortunio('${a.id}','infortuni')">registra</button>
      <button class="btn-2" style="width:auto;padding:7px 11px;font-size:13px;color:var(--verde)" onclick="spegniFastidio('${a.id}')">✓ Passato</button>
    </div>`).join("")}
    <p class="et" style="margin-top:8px;color:var(--txt3)">«✓ Passato» toglie il fastidio da qui e dalle notifiche (torna solo se ne segnala uno nuovo). «Registra» lo trasforma in infortunio col dettaglio.</p></div>` : "";
  return `<div class="card"><h3>Infortuni e prevenzione</h3>
    <p class="et" style="margin-top:2px">Registro infortuni e fastidi: segnala, aggiorna lo stato, tieni la durata.</p></div>
    ${sezFastidi}
    <button class="btn" style="margin-bottom:12px" onclick="apriInfortunio('','infortuni')">＋ Segnala infortunio</button>
    ${righe || `<div class="card"><p class="et">Nessun infortunio segnalato. 💪</p></div>`}`;
}

function apriInfortunio(atletaId, from) {
  S.infortunio = { atletaId: atletaId || "", from: from || "infortuni", zona: "", lato: "", tipo: "", gravita: "", stato: "Attivo", dataInizio: oggiISO(), dataRientro: "", nota: "" };
  disegna(); window.scrollTo(0, 0);
}
function chiudiInfortunio() { const f = S.infortunio && S.infortunio.from; S.infortunio = null; if (f && f !== "seduta") S.vista = f; disegna(); window.scrollTo(0, 0); }

function vistaInfortunioForm() {
  const f = S.infortunio;
  const sel = (arr, cur, campo) => `<select onchange="S.infortunio.${campo}=this.value" style="margin-top:6px"><option value="">—</option>${arr.map(z => `<option ${String(cur) === String(z) ? "selected" : ""}>${z}</option>`).join("")}</select>`;
  return `<button class="indietro" onclick="chiudiInfortunio()">‹ Indietro</button>
    <div class="card"><h3>Segnala infortunio</h3>
      <p class="et" style="margin-top:2px">Si salva nel registro infortuni dell'atleta.</p></div>
    <div class="card">
      <label class="lab">Atleta</label>
      <select onchange="S.infortunio.atletaId=this.value" style="margin-top:6px">
        <option value="">— scegli —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${f.atletaId === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select>
      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Zona</label>${sel(ZONE_INF, f.zona, "zona")}</div>
        <div><label class="lab">Lato</label>${sel(LATO_INF, f.lato, "lato")}</div>
      </div>
      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Tipo</label>${sel(TIPO_INF, f.tipo, "tipo")}</div>
        <div><label class="lab">Gravità (1-5)</label>${sel([1, 2, 3, 4, 5], f.gravita, "gravita")}</div>
      </div>
      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Data inizio</label>
          <input type="date" value="${f.dataInizio || ""}" oninput="S.infortunio.dataInizio=this.value" style="margin-top:6px"></div>
        <div><label class="lab">Rientro (prev./eff.)</label>
          <input type="date" value="${f.dataRientro || ""}" oninput="S.infortunio.dataRientro=this.value" style="margin-top:6px"></div>
      </div>
      <label class="lab" style="display:block;margin-top:12px">Stato</label>
      <select onchange="S.infortunio.stato=this.value" style="margin-top:6px">${STATO_INF.map(z => `<option ${f.stato === z ? "selected" : ""}>${z}</option>`).join("")}</select>
      <label class="lab" style="display:block;margin-top:12px">Causa / cosa fare</label>
      <textarea rows="3" oninput="S.infortunio.nota=this.value" placeholder="Come è successo, indicazioni, cosa fare…" style="margin-top:6px;width:100%">${(f.nota || "").replace(/</g, "&lt;")}</textarea>
    </div>
    <button class="btn" onclick="salvaInfortunio()">Salva nel registro</button>`;
}

async function salvaInfortunio() {
  const f = S.infortunio;
  if (!f.atletaId) { alert("Scegli l'atleta."); return; }
  if (!f.zona) { alert("Scegli la zona."); return; }
  const btn = document.querySelector(".main .btn"); if (btn) { btn.textContent = "Salvataggio…"; btn.disabled = true; }
  const ok = await creaInfortunio(f.atletaId, {
    zona: f.zona, lato: f.lato || null, tipo: f.tipo || null, gravita: f.gravita ? Number(f.gravita) : null,
    stato: f.stato || "Attivo", dataInizio: f.dataInizio || null, dataRientro: f.dataRientro || null, nota: (f.nota || "").trim() || null
  });
  if (ok) { const from = f.from; S.infortunio = null; if (from !== "seduta") S.vista = "infortuni"; disegna(); window.scrollTo(0, 0); }
  else if (btn) { btn.textContent = "Salva nel registro"; btn.disabled = false; }
}

async function risolviInfortunio(id) {
  const inf = (DEMO.infortuni || []).find(x => String(x.id) === String(id));
  if (!inf) return;
  const oggi = oggiISO();
  if (typeof aggiornaInfortunio === "function") await aggiornaInfortunio(id, { stato: "Risolto", data_rientro: oggi, aperto: false });
  inf.stato = "Risolto"; if (!inf.dataRientro) inf.dataRientro = oggi;
  disegna();
}
async function eliminaInfortunioUI(id) {
  if (!confirm("Eliminare questo infortunio dal registro?")) return;
  if (typeof eliminaInfortunio === "function") await eliminaInfortunio(id);
  DEMO.infortuni = (DEMO.infortuni || []).filter(x => String(x.id) !== String(id));
  disegna();
}

// ---------- monitoraggio: PREVENZIONE (test asimmetrie dx/sx = Limb Symmetry Index) ----------
const PREV_TESTS = [
  { k: "ktw", nome: "Caviglia KTW (dorsiflessione)", unita: "cm" },
  { k: "ake", nome: "Hamstring AKE", unita: "°" },
  { k: "hip", nome: "Rotazione interna anca", unita: "°" },
  { k: "hipext", nome: "Rotazione esterna anca", unita: "°", video: "https://www.youtube.com/results?search_query=hip+external+rotation+range+of+motion+test" },
  { k: "pistol", nome: "Pistol squat (controllo, 0-3)", unita: "0-3", video: "https://www.youtube.com/results?search_query=pistol+squat+screen+assessment" },
  { k: "trot", nome: "T-rotation (mobilità toracica)", unita: "°", video: "https://youtu.be/sfwFqp_pLEE" },
  { k: "hop", nome: "Salto monopodalico", unita: "cm" }
];
// tutti i test (fissi + custom del coach) e i correttivi
function prevTestsAll() { return PREV_TESTS.concat(DEMO.prevTestCustom || []); }
function prevEserciziAll() { return PREV_ESERCIZI.concat(DEMO.prevEserciziCustom || []); }
function prevEnsure() { prevTestsAll().forEach(t => { if (!prevState.val[t.k]) prevState.val[t.k] = { dx: "", sx: "" }; }); }
function _prevNota(k) { return PREV_NOTE[k] || "Lavora sul lato debole con mobilità/forza specifica finché la simmetria torna sotto il 10%; ricontrolla a 4-6 settimane."; }
const PREV_ESERCIZI = [
  ["Nordic hamstring", "ischiocrurali · −~50% infortuni", "nordic+hamstring+curl"],
  ["Copenhagen adduction", "adduttori / inguine", "copenhagen+adduction+exercise"],
  ["Calf raise eccentrico", "polpaccio / Achille", "eccentric+calf+raise"],
  ["Core anti-rotazione (Pallof press)", "core", "pallof+press"]
];
// cosa fare quando il test è oltre soglia (per lavorare sul lato debole)
const PREV_NOTE = {
  ktw: "Mobilità caviglia (knee-to-wall, sblocco tibio-tarsica) e soft tissue polpaccio/soleo sul lato rigido, poi rinforzo caviglia. Ricontrolla.",
  ake: "Estensibilità + forza eccentrica ischiocrurali sul lato corto (Nordic mirato, hip hinge) e attivazione prima di correre.",
  hip: "Mobilità anca sul lato limitato (rotazioni interne, 90/90, stretch glutei/piriforme) e controllo del bacino; rivaluta a 4-6 settimane.",
  hipext: "Mobilità in rotazione esterna dell'anca (90/90, stretch adduttori/piriforme) e controllo del bacino sul lato limitato.",
  pistol: "Forza e controllo monopodalico sul lato peggiore (split squat, step-down, mobilità caviglia/anca); cura la dorsiflessione.",
  trot: "Mobilità toracica in rotazione (open book, thread the needle, T-rotation) sul lato rigido; libera la gabbia toracica.",
  hop: "Forza e potenza monopodalica sul lato debole (split squat, step-up, progressione di balzi) finché la simmetria torna sotto il 10%."
};
// esempio pre-compilato su Leonardo (at1): 2 ok, 1 attenzione, 1 bandiera
let prevState = { atletaRif: "at1", editId: null, data: "", val: {
  ktw: { dx: "11", sx: "10" }, ake: { dx: "72", sx: "68" },
  hip: { dx: "38", sx: "30" }, hop: { dx: "185", sx: "165" }
} };
// cambio atleta: azzera l'eventuale modifica in corso e i valori (si ricaricano vuoti), e tiene in sync i Test
function setPrevAtleta(id) {
  prevState.atletaRif = id; prevState.editId = null; prevState.val = {};
  prevState.data = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  if (typeof testState !== "undefined") testState.atletaRif = id;   // stesso atleta anche nella pagina Test
  disegna();
}
function setPrevData(v) { prevState.data = v; }
// dalla pagina Test ("＋ Nuovo test" → Prevenzione): entra in prevenzione CON l'atleta già scelto nei Test
function vaiPrevDaTest() {
  if (typeof testState !== "undefined" && testState.atletaRif) {
    if (prevState.atletaRif !== testState.atletaRif) { prevState.atletaRif = testState.atletaRif; prevState.val = {}; }
    prevState.editId = null;
  }
  if (typeof vai === "function") vai("prevenzione");
}
// riapre una giornata di test salvata per MODIFICARLA (stesso id → il salvataggio aggiorna, non duplica)
function modificaPrevSessione(id) {
  const s = (DEMO.testSessioni || []).find(x => x.id === id);
  if (!s) return;
  prevState.atletaRif = s.atletaId; prevState.editId = id; prevState.data = s.data; prevState.val = {};
  Object.keys(s.dati || {}).forEach(k => { prevState.val[k] = { dx: s.dati[k].dx, sx: s.dati[k].sx }; });
  if (typeof testState !== "undefined") testState.atletaRif = s.atletaId;
  S.vista = "prevenzione"; disegna(); window.scrollTo(0, 0);
}
function annullaModificaPrev() {
  prevState.editId = null; prevState.val = {};
  prevState.data = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  disegna();
}
function setPrevVal(k, lato, v) { prevState.val[k][lato] = v; }
function prevAsym(k) {
  const d = parseFloat(String(prevState.val[k].dx).replace(",", "."));
  const s = parseFloat(String(prevState.val[k].sx).replace(",", "."));
  if (isNaN(d) || isNaN(s) || d <= 0 || s <= 0) return null;
  return Math.abs(d - s) / Math.max(d, s) * 100;
}
function prevColor(a) { return a == null ? "var(--txt3)" : a > 15 ? "var(--rosso)" : a >= 10 ? "var(--giallo)" : "var(--verde)"; }
function prevFlag(a) { return a == null ? "—" : a > 15 ? "🔴 asimmetria" : a >= 10 ? "🟡 attenzione" : "🟢 ok"; }

function vistaPrevenzione() {
  const atl = DEMO.atleti.find(x => x.id === prevState.atletaRif);
  if (!prevState.data) prevState.data = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  prevEnsure();
  const righe = prevTestsAll().map(t => {
    const a = atl ? prevAsym(t.k) : null;
    const vid = t.video ? (/youtu\.be|watch\?v=|\/shorts\//.test(t.video)
      ? ` <button class="vid-ic" style="border:0;background:none;cursor:pointer;padding:0" onclick="apriVideo('${escJ(t.nome)}','${escJ(t.video)}')">▶</button>`
      : ` <a class="vid-ic" href="${urlSicuro(t.video)}" target="_blank" rel="noopener">🔎</a>`) : "";
    const del = String(t.k).indexOf("pc") === 0 ? ` <button class="chiudi" style="font-size:12px" onclick="delPrevTest('${t.k}')" aria-label="Rimuovi">✕</button>` : "";
    return `<tr>
      <td style="text-align:left">${t.nome}${vid}${del}<br><span class="et">${t.unita}</span></td>
      <td><input inputmode="decimal" value="${prevState.val[t.k].dx}" placeholder="dx" oninput="setPrevVal('${t.k}','dx',this.value)" onchange="disegna()" style="min-width:50px"></td>
      <td><input inputmode="decimal" value="${prevState.val[t.k].sx}" placeholder="sx" oninput="setPrevVal('${t.k}','sx',this.value)" onchange="disegna()" style="min-width:50px"></td>
      <td class="pauto" style="color:${prevColor(a)};font-weight:600">${a != null ? a.toFixed(1) + "%" : "—"}</td>
      <td style="color:${prevColor(a)};white-space:nowrap">${prevFlag(a)}</td>
    </tr>`;
  }).join("");
  const flags = atl ? prevTestsAll().map(t => prevAsym(t.k)).filter(a => a != null) : [];
  const nRosse = flags.filter(a => a > 15).length, nGialle = flags.filter(a => a >= 10 && a <= 15).length;
  const stato = !flags.length ? "" : nRosse ? `🔴 ${nRosse} asimmetria da correggere` : nGialle ? `🟡 ${nGialle} da tenere d'occhio` : "🟢 simmetria nella norma";

  return `
  <div class="card"><h3>Prevenzione — test asimmetrie</h3>
    <p class="et" style="margin-top:2px">Confronto destra/sinistra (Limb Symmetry Index). Per ogni test inserisci dx e sx: la % di asimmetria si calcola da sola. Rif.: &gt;15% 🔴 bandiera · 10–15% 🟡 attenzione · &lt;10% 🟢 ok.</p></div>

  <div class="card">
    <div class="griglia2">
      <div><label class="lab">Atleta</label>
        <select onchange="setPrevAtleta(this.value)" style="margin-top:6px">
          <option value="">— scegli —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${prevState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select></div>
      <div><label class="lab">Data del test</label>
        <input type="date" value="${prevState.data || ""}" onchange="setPrevData(this.value)" style="margin-top:6px"></div>
    </div>
    ${prevState.editId ? `<p class="et" style="margin-top:10px;color:var(--blu)">✎ Stai <b>modificando</b> il test del ${(typeof fmtDataAnno === "function") ? fmtDataAnno(prevState.data) : prevState.data}. <button class="link-indietro" style="color:var(--txt3)" onclick="annullaModificaPrev()">annulla e fai un test nuovo</button></p>` : ""}
  </div>

  <div class="card">
    <div class="p-scroll"><table class="ptab pista-w">
      <thead><tr><th style="text-align:left">Test</th><th>Dx</th><th>Sx</th><th>Asimm.</th><th>Esito</th></tr></thead>
      <tbody>${righe}</tbody>
    </table></div>
    ${stato ? `<p style="margin-top:12px;font-weight:600">${stato}</p>` : ""}
    <p class="et" style="margin-top:6px">Misura KTW e salto in cm, AKE e rotazione anca in gradi. Ricontrolla ogni ~8 settimane e confronta.</p>
    ${atl && flags.length ? `<button class="btn btn-2" style="margin-top:12px" onclick="salvaPrevenzione()">${prevState.editId ? "💾 Aggiorna il test" : "💾 Salva il test"}</button>` : (atl ? `<p class="et" style="margin-top:8px">Inserisci i test (dx e sx) per salvarli.</p>` : "")}
    <button class="btn btn-2" style="margin-top:8px;width:auto;padding:8px 14px" onclick="apriAddPrevTest()">＋ Aggiungi test</button>
  </div>

  <div class="card">
    <p class="et" style="margin-bottom:8px">Come si eseguono i test (video)</p>
    ${typeof TEST_COME !== "undefined" ? [0, 1, 2, 5].map(i => { const t = TEST_COME[i]; if (!t) return ""; return `<div class="lib-row" onclick="apriTestVideo(${i})"><div style="flex:1;min-width:0"><div style="font-weight:500">${t[0]}</div><div class="et" style="margin-top:2px;white-space:normal;line-height:1.4">${t[1].length > 80 ? t[1].slice(0, 80) + "…" : t[1]}</div></div><span class="vid-ic">▶</span><span class="freccia">›</span></div>`; }).join("") : ""}
  </div>

  <div class="card">
    <p class="et" style="margin-bottom:8px">Cosa fare</p>
    ${(() => {
      const daFare = atl ? prevTestsAll().filter(t => { const a = prevAsym(t.k); return a != null && a >= 10; }) : [];
      return daFare.length
        ? daFare.map(t => { const a = prevAsym(t.k); return `<div style="margin-bottom:10px">
            <b style="font-size:14px;color:${prevColor(a)}">${t.nome} · ${a.toFixed(1)}%</b>
            <p style="font-size:14px;line-height:1.6;color:var(--txt2);margin-top:2px">${_prevNota(t.k)}</p></div>`; }).join("")
        : `<p class="et">Nessuna asimmetria oltre il 10%: mantieni la prevenzione di base (Nordic, Copenhagen, calf, core 2×/sett).</p>`;
    })()}
  </div>

  <div class="card">
    <p class="et" style="margin-bottom:8px">Rientro graduale &amp; prehab</p>
    <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.65;color:var(--txt2)">
      <li>Rientro solo a <b>dolore assente</b>, forza ~90% del lato sano e gesto tecnico pulito. Carico in progressione, non di colpo.</li>
      <li>Dopo uno stop riparti con volume/intensità bassi (lo Scarico nel Piano &amp; Picco aiuta) e ricontrolla le asimmetrie.</li>
      <li>Prevenzione di base <b>2×/sett</b> nelle zone a rischio del velocista: ischiocrurali, adduttori, polpaccio, core.</li>
    </ul>
  </div>

  <div class="card">
    <p class="et" style="margin-bottom:10px">Esercizi di prevenzione</p>
    ${prevEserciziAll().map((e, i) => { const n = e[0], d = e[1], q = e[2] || ""; const custom = i >= PREV_ESERCIZI.length; const link = /^https?:/.test(q) ? q : ("https://www.youtube.com/results?search_query=" + encodeURIComponent(q || n)); return `<div class="lib-row">
      <div style="flex:1"><b style="font-size:14px">${escH(n)}</b><div class="et" style="margin:2px 0 0">${escH(d || "")}</div></div>
      <a class="vid-ic" href="${urlSicuro(link)}" target="_blank" rel="noopener">${/^https?:/.test(q) ? "▶" : "cerca ▶"}</a>
      ${custom ? `<button class="chiudi" style="font-size:12px;margin-left:6px" onclick="delPrevEs(${i - PREV_ESERCIZI.length})" aria-label="Rimuovi">✕</button>` : ""}
    </div>`; }).join("")}
    <button class="btn btn-2" style="margin-top:10px;width:auto;padding:8px 14px" onclick="apriAddPrevEs()">＋ Aggiungi esercizio di prevenzione</button>
    <p class="et" style="margin-top:10px">Rif.: ACWR (Gabbett) 0.8–1.3 · asimmetria &gt;10–15% = bandiera (Limb Symmetry Index) · Nordic hamstring (meta-analisi van Dyk / Al Attar).</p>
  </div>
  ${atl && typeof bloccoSessioni === "function" ? bloccoSessioni(atl.id, "prevenzione", "Test di prevenzione salvati (tocca ✎ per modificarne uno)", "modificaPrevSessione") : ""}`;
}
function salvaPrevenzione() {
  const a = DEMO.atleti.find(x => x.id === prevState.atletaRif);
  if (!a) { alert("Scegli un atleta."); return; }
  if (typeof atletaBloccato === "function" && atletaBloccato(a.id)) { alert("🔒 Scheda bloccata (esempio dimostrativo): non modificabile."); return; }
  const dati = {}; let n = 0;
  Object.keys(prevState.val || {}).forEach(k => { const asym = prevAsym(k); if (asym != null) { dati[k] = { dx: prevState.val[k].dx, sx: prevState.val[k].sx, asym }; n++; } });
  if (!n) { alert("Inserisci almeno un test (dx e sx)."); return; }
  const data = prevState.data || ((typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10));
  if (prevState.editId && typeof aggiornaSessione === "function") {
    aggiornaSessione(prevState.editId, dati, data);
    prevState.editId = null;
    alert(`Test di prevenzione aggiornato per ${a.nome}.`);
  } else if (typeof salvaSessione === "function") {
    salvaSessione(a.id, "prevenzione", dati, data);
    alert(`Test di prevenzione salvato per ${a.nome} (${(typeof fmtDataAnno === "function") ? fmtDataAnno(data) : data}).`);
  }
  if (typeof _alertAsimmetriaAtleti === "function") _alertAsimmetriaAtleti();   // aggiorna subito il reminder nello stato
  disegna();
}
// blocco "storico prevenzione" per un atleta: ultimo test + selettore per vedere l'andamento di un singolo test.
// Riusato in Analisi→Test (atleta selezionato) e nella scheda Dati/PB. Ritorna "" se non ci sono test salvati.
function blkPrevStorico(atletaId) {
  const ss = (typeof sessioniDi === "function") ? sessioniDi(atletaId, "prevenzione") : [];
  if (!ss.length) return "";
  const tutti = (typeof prevTestsAll === "function") ? prevTestsAll() : [];
  const nomeDi = k => { const t = tutti.find(x => x.k === k); return t ? t.nome : k; };
  const col = a => a == null ? "var(--txt3)" : a > 15 ? "var(--rosso)" : a >= 10 ? "var(--giallo)" : "var(--verde)";
  const dt = d => typeof fmtDataAnno === "function" ? fmtDataAnno(d) : d;
  const ultima = ss[0], ud = ultima.dati || {};
  const rigaU = Object.keys(ud).map(k => { const o = ud[k]; return o ? `<tr><td style="text-align:left">${nomeDi(k)}</td><td class="pauto">${o.dx}/${o.sx}</td><td class="pauto" style="color:${col(o.asym)};font-weight:600">${o.asym != null ? Number(o.asym).toFixed(1) + "%" : "—"}</td></tr>` : ""; }).join("");
  const chiavi = Array.from(new Set(ss.flatMap(s => Object.keys(s.dati || {}))));
  const sel = (S.prevVediTest && chiavi.indexOf(S.prevVediTest) >= 0) ? S.prevVediTest : chiavi[0];
  const seq = ss.slice().reverse().filter(s => s.dati && s.dati[sel]);   // dal più vecchio al più recente
  const storico = seq.slice().reverse().map(s => { const o = s.dati[sel]; return `<tr><td>${dt(s.data)}</td><td class="pauto">${o.dx}</td><td class="pauto">${o.sx}</td><td class="pauto" style="color:${col(o.asym)};font-weight:600">${o.asym != null ? Number(o.asym).toFixed(1) + "%" : "—"}</td></tr>`; }).join("");
  // grafico dell'asimmetria nel tempo (scende = migliora) + "quanto è cambiata" dx/sx incluse
  const pts = seq.map(s => ({ label: dt(s.data), val: s.dati[sel].asym })).filter(p => p.val != null);
  const grafico = (pts.length >= 2 && typeof chartSerie === "function") ? `<p class="et" style="margin:10px 0 2px">Asimmetria nel tempo (meno = meglio)</p>${chartSerie(pts)}` : "";
  let verdetto = "";
  if (seq.length >= 2) {
    const o0 = seq[0].dati[sel], oN = seq[seq.length - 1].dati[sel];
    if (o0.asym != null && oN.asym != null) {
      const d = oN.asym - o0.asym;   // <0 = asimmetria ridotta = meglio
      const dxsx = `dx ${o0.dx}→${oN.dx} · sx ${o0.sx}→${oN.sx}`;
      const range = `${o0.asym.toFixed(1)}% → ${oN.asym.toFixed(1)}%`;
      if (Math.abs(d) < 1) verdetto = `<p class="et" style="margin-top:8px">➡️ Asimmetria <b>stabile</b> intorno al ${oN.asym.toFixed(1)}% · <span style="color:var(--txt3)">${dxsx}</span></p>`;
      else if (d < 0) verdetto = `<p class="et" style="margin-top:8px;color:var(--verde)">✓ Asimmetria <b>ridotta di ${Math.abs(d).toFixed(1)} punti</b> (${range}) · <span style="color:var(--txt3)">${dxsx}</span></p>`;
      else verdetto = `<p class="et" style="margin-top:8px;color:var(--ambra,#e6a83c)">Asimmetria <b>aumentata di ${d.toFixed(1)} punti</b> (${range}) — da tenere d'occhio · <span style="color:var(--txt3)">${dxsx}</span></p>`;
    }
  }
  return `<div class="card">
    <p class="et" style="margin-bottom:8px">🩹 Prevenzione — asimmetrie dx/sx · ultimo test ${dt(ultima.data)}</p>
    <div class="p-scroll"><table class="ptab" style="min-width:0"><thead><tr><th style="text-align:left">Test</th><th>Dx/Sx</th><th>Asimm.</th></tr></thead><tbody>${rigaU}</tbody></table></div>
    ${chiavi.length ? `<label class="lab" style="display:block;margin-top:12px">Andamento nel tempo di un test</label>
    <select onchange="setPrevVediTest(this.value)" style="margin-top:6px">${chiavi.map(k => `<option value="${k}" ${k === sel ? "selected" : ""}>${nomeDi(k)}</option>`).join("")}</select>
    ${grafico}${verdetto}
    <div class="p-scroll" style="margin-top:8px"><table class="ptab" style="min-width:0"><thead><tr><th>Data</th><th>Dx</th><th>Sx</th><th>Asimm.</th></tr></thead><tbody>${storico}</tbody></table></div>` : ""}
    <p class="et" style="margin-top:6px;color:var(--txt3)">&gt;15% 🔴 · 10–15% 🟡 · &lt;10% 🟢 (Limb Symmetry Index)</p>
  </div>`;
}
function setPrevVediTest(k) { S.prevVediTest = k; disegna(); }
// REMINDER asimmetrie: se l'ULTIMO test di prevenzione di un atleta ha asimmetrie (≥10%), lo ricorda nello
// STATO dell'atleta scrivendolo in mon.alert → compare da solo nel cruscotto, nelle notifiche (categoria
// infortuni/prevenzione) e, col pallino, nella home. Idempotente: toglie il vecchio reminder e lo rimette.
function _alertAsimmetriaAtleti() {
  if (!DEMO.mon || !DEMO.atleti) return;
  DEMO.atleti.forEach(a => {
    const m = DEMO.mon[a.id]; if (!m) return;
    m.alert = (m.alert || []).filter(x => !(x && x[2] === "asimmetria"));   // via l'eventuale reminder precedente
    const ss = (typeof sessioniDi === "function") ? sessioniDi(a.id, "prevenzione") : [];
    if (!ss.length) return;
    const d = ss[0].dati || {};
    const tutti = (typeof prevTestsAll === "function") ? prevTestsAll() : [];
    const nomeDi = k => { const t = tutti.find(x => x.k === k); return t ? t.nome : k; };
    // test con asimmetria (nome + %), più gravi prima
    const flagged = Object.keys(d).map(k => ({ k, asym: d[k] && d[k].asym })).filter(x => x.asym != null && x.asym >= 10).sort((x, y) => y.asym - x.asym);
    if (!flagged.length) return;
    const rosse = flagged.filter(x => x.asym > 15), gialle = flagged.filter(x => x.asym >= 10 && x.asym <= 15);
    const dl = (typeof fmtDataAnno === "function") ? fmtDataAnno(ss[0].data) : ss[0].data;
    const elenco = arr => { const l = arr.map(x => `${nomeDi(x.k)} ${Math.round(x.asym)}%`); return l.length > 3 ? l.slice(0, 3).join(", ") + ` e altri ${l.length - 3}` : l.join(", "); };
    const txt = rosse.length
      ? `🦵 Asimmetria da correggere: ${elenco(rosse)}${gialle.length ? ` · da tenere d'occhio: ${elenco(gialle)}` : ""} (prevenzione, ${dl}) — monitora e lavora sul lato debole`
      : `🦵 Asimmetria da tenere d'occhio: ${elenco(gialle)} (prevenzione, ${dl})`;
    m.alert.push(["w", txt, "asimmetria"]);   // "w" = attenzione (giallo); 3° elem = tag per dedup/categoria
    if (rosse.length && m.stato === "v") m.stato = "w";   // porta il semaforo ad "attenzione" sulla home (mai oltre)
  });
}
// true se l'atleta ha il reminder asimmetria attivo (per mostrarlo nella lista home)
function _haAsimmetria(atletaId) {
  const m = DEMO.mon && DEMO.mon[atletaId];
  return !!(m && (m.alert || []).some(x => x && x[2] === "asimmetria"));
}
// ---------- prevenzione: aggiungi/elimina test e esercizi personalizzati ----------
function apriAddPrevTest() {
  mostraFoglio(`<div class="foglio-top"><h3>Nuovo test di prevenzione</h3><button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
    <p class="et" style="margin-bottom:8px">Un test destra/sinistra: l'app calcola da sola l'asimmetria (%). Il video è facoltativo.</p>
    <label class="lab">Nome del test</label>
    <input id="pt-nome" placeholder="es. Y-Balance anteriore" style="margin:6px 0 10px">
    <label class="lab">Unità di misura</label>
    <input id="pt-unita" placeholder="cm · ° · 0-3 …" style="margin:6px 0 10px">
    <label class="lab">Video YouTube (facoltativo)</label>
    <input id="pt-video" placeholder="https://youtu.be/... (o vuoto)" style="margin:6px 0 12px">
    <button class="btn btn-1" onclick="salvaPrevTest()">Salva test</button>`);
}
function salvaPrevTest() {
  const nome = ((document.getElementById("pt-nome") || {}).value || "").trim();
  if (!nome) { alert("Metti il nome del test."); return; }
  const unita = ((document.getElementById("pt-unita") || {}).value || "").trim() || "—";
  const video = ((document.getElementById("pt-video") || {}).value || "").trim();
  DEMO.prevTestCustom = DEMO.prevTestCustom || [];
  const k = "pc" + Date.now();
  DEMO.prevTestCustom.push({ k, nome, unita, video });
  prevState.val[k] = { dx: "", sx: "" };
  if (typeof salvaCustom === "function") salvaCustom();
  chiudiScheda(); disegna();
}
function delPrevTest(k) {
  DEMO.prevTestCustom = (DEMO.prevTestCustom || []).filter(t => t.k !== k);
  if (prevState.val) delete prevState.val[k];
  if (typeof salvaCustom === "function") salvaCustom();
  disegna();
}
function apriAddPrevEs() {
  mostraFoglio(`<div class="foglio-top"><h3>Nuovo esercizio di prevenzione</h3><button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
    <label class="lab">Nome esercizio</label>
    <input id="pe-nome" placeholder="es. Hip airplane" style="margin:6px 0 10px">
    <label class="lab">A cosa serve / zona</label>
    <input id="pe-target" placeholder="es. controllo anca / glutei" style="margin:6px 0 10px">
    <label class="lab">Video YouTube (facoltativo)</label>
    <input id="pe-video" placeholder="https://youtu.be/... (o vuoto)" style="margin:6px 0 12px">
    <button class="btn btn-1" onclick="salvaPrevEs()">Salva esercizio</button>`);
}
function salvaPrevEs() {
  const nome = ((document.getElementById("pe-nome") || {}).value || "").trim();
  if (!nome) { alert("Metti il nome dell'esercizio."); return; }
  const target = ((document.getElementById("pe-target") || {}).value || "").trim();
  const video = ((document.getElementById("pe-video") || {}).value || "").trim();
  DEMO.prevEserciziCustom = DEMO.prevEserciziCustom || [];
  DEMO.prevEserciziCustom.push([nome, target, video]);
  if (typeof salvaCustom === "function") salvaCustom();
  chiudiScheda(); disegna();
}
function delPrevEs(i) {
  DEMO.prevEserciziCustom = DEMO.prevEserciziCustom || [];
  if (i >= 0 && i < DEMO.prevEserciziCustom.length) DEMO.prevEserciziCustom.splice(i, 1);
  if (typeof salvaCustom === "function") salvaCustom();
  disegna();
}

// ---------- monitoraggio: presenze squadra ----------
function vistaPresenzeCoach() {
  const righe = ordinaAtleti().map(a => {
    // aderenza = fatti su programmati NEL MESOCICLO attuale (presenzeMese = finestra mesociclo)
    const ad = a.presenzeMese[1] ? Math.round(a.presenzeMese[0] / a.presenzeMese[1] * 100) : 0;
    const col = ad >= 85 ? "var(--verde)" : ad >= 70 ? "var(--giallo)" : "var(--rosso)";
    return `<div class="card riga-a">
      <div style="flex:1;min-width:0"><h3>${a.nome}</h3>
        <p class="et" style="margin-top:2px">mesociclo ${a.presenzeMese[0]}/${a.presenzeMese[1]} · stagione ${a.presenzeStagione[0]} svolti</p></div>
      <b style="font-size:18px;color:${col}">${ad}%</b></div>`;
  }).join("");
  return `<div class="card"><h3>Presenze squadra</h3>
    <p class="et" style="margin-top:2px">Aderenza nel mesociclo attuale (fatti su programmati)</p></div>
    ${righe}`;
}

// ---------- monitoraggio: diario squadra ----------
function vistaDiarioCoach() {
  const lista = ordinaAtleti();
  const oggiV = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const fattoOggiDi = a => ((DEMO.diariStorico || {})[a.id] || []).some(v => v.data === oggiV);
  const nOggi = lista.filter(fattoOggiDi).length;
  // prima chi NON ha compilato oggi (così vedi subito chi manca), poi per nome
  const righe = lista.slice().sort((a, b) => (fattoOggiDi(a) ? 1 : 0) - (fattoOggiDi(b) ? 1 : 0)).map(a => {
    const d = DEMO.diariCoach[a.id] || {};
    const pr = d.prontezza || DEMO.mon[a.id].prontezza;
    const nGiorni = ((DEMO.diariStorico || {})[a.id] || []).length;
    const oggiOk = fattoOggiDi(a);
    const chipOggi = oggiOk ? `<span style="color:var(--verde);font-weight:600">✓ oggi</span>` : `<span style="color:var(--ambra,#e6a83c);font-weight:600">● oggi da fare</span>`;
    const stato = d.compilato ? `ultimo: ${d.ultimo}` : `<span style="color:var(--rosso)">mai compilato</span>`;
    return `<div class="card es" onclick="apriDiarioAtleta('${a.id}')"${oggiOk ? "" : ' style="border-left:3px solid var(--ambra,#e6a83c)"'}>
      <div style="display:flex;align-items:center;gap:10px">
        <div style="flex:1;min-width:0"><h3>${a.nome}</h3>
          <p class="et" style="margin-top:2px">${chipOggi} · ${stato}${nGiorni ? ` · ${nGiorni} gg` : ""}</p></div>
        <div style="text-align:right"><div class="et">prontezza</div>
          <b style="font-size:18px;color:${colProntezza(pr)}">${pr}</b></div>
        <span class="freccia">›</span></div>
      ${d.compilato && (d.sonno || d.nota) ? `<p class="et" style="margin-top:8px">${d.sonno ? "sonno " + d.sonno + " h" : ""}${d.sonno && d.nota ? " · " : ""}${d.nota || ""}</p>` : ""}
    </div>`;
  }).join("");
  return `<div class="card"><h3>Diario squadra</h3>
    <p class="et" style="margin-top:2px">Prontezza e diario di ogni atleta. Tocca un atleta per vederlo giorno per giorno.</p>
    <p class="et" style="margin-top:8px"><b style="color:${nOggi === lista.length ? "var(--verde)" : "var(--ambra,#e6a83c)"}">${nOggi}/${lista.length}</b> hanno compilato il diario <b>oggi</b>.</p></div>
    ${righe}`;
}
async function apriDiarioAtleta(id) {
  S.diarioAtleta = id; disegna(); window.scrollTo(0, 0);
  if (typeof caricaDiarioCompleto === "function") { const ok = await caricaDiarioCompleto(id); if (ok) disegna(); }   // carica tutta la cronologia dell'atleta
}
function chiudiDiarioAtleta() { S.diarioAtleta = null; S.vista = "diario-c"; disegna(); window.scrollTo(0, 0); }
function vistaDiarioAtleta() {
  const a = DEMO.atleti.find(x => x.id === S.diarioAtleta);
  if (!a) { S.diarioAtleta = null; return vistaDiarioCoach(); }
  const storia = ((DEMO.diariStorico || {})[a.id] || []).slice().sort((x, y) => x.data < y.data ? 1 : -1);
  const dl = v => typeof dataLunga === "function" ? dataLunga(v) : v;
  const giorni = storia.map(v => `<div class="card"${v.ciclo ? ' style="border-color:#e2a0b8;background:rgba(214,74,120,.06)"' : ""}>
      <div style="display:flex;justify-content:space-between;align-items:baseline">
        <h3 style="font-size:16px">${dl(v.data)}${v.ciclo ? ' <span style="color:#c74a78;font-size:13px;font-weight:600">🩸 ciclo</span>' : ""}</h3>
        <div style="text-align:right"><span class="et" style="margin:0">prontezza</span>
          <b style="font-size:17px;margin-left:6px;color:${colProntezza(v.prontezza)}">${v.prontezza != null ? v.prontezza : "—"}</b></div></div>
      <p class="et" style="margin-top:6px">sonno ${v.oreSonno != null ? v.oreSonno + " h" : "—"} · qualità ${v.sonno_qualita ?? "—"}/5 · serenità ${v.stress ?? "—"}/5 · dolori ${v.dolori ?? "—"}/5 · energia ${v.energia ?? "—"}/5</p>
      ${v.fastidi ? `<p class="et" style="color:var(--rosso);margin-top:3px">⚠ fastidio${v.doveFastidi ? ": " + v.doveFastidi : ""}</p>` : ""}
      ${v.peso ? `<p class="et" style="margin-top:3px">peso ${v.peso} kg</p>` : ""}
      ${v.note ? `<p style="font-size:14px;line-height:1.5;margin-top:6px">${v.note}</p>` : ""}
    </div>`).join("");
  const sonno = (typeof _sonnoRiepilogo === "function") ? _sonnoRiepilogo(storia) : "";
  return `<button class="indietro" onclick="chiudiDiarioAtleta()">‹ Diario squadra</button>
    <div class="card"><h3>Diario · ${a.nome}</h3>
      <p class="et" style="margin-top:2px">Giorno per giorno${storia.length ? ` · ${storia.length} inserimenti` : ""}</p></div>
    ${sonno}
    ${giorni || `<div class="card"><p class="et">Nessun diario registrato ancora per ${a.nome}.</p></div>`}`;
}

// ---------- TAPPA 3b: sposta i giorni di un atleta (override sul madre, senza toccarlo) ----------
const GG_LABEL = { lun: "Lunedì", mar: "Martedì", mer: "Mercoledì", gio: "Giovedì", ven: "Venerdì", sab: "Sabato", dom: "Domenica" };
const GG_ORDER = ["lun", "mar", "mer", "gio", "ven", "sab", "dom"];
function apriSpostaGiorni(id) { if (typeof atletaBloccato === "function" && atletaBloccato(id)) { alert("🔒 Scheda bloccata (esempio dimostrativo): non modificabile."); return; } S.spostaGiorni = id; disegna(); window.scrollTo(0, 0); }
function chiudiSpostaGiorni() { S.spostaGiorni = null; disegna(); window.scrollTo(0, 0); }
function _mesoRif(prog) {
  const act = (typeof mesoAttivo === "function") ? mesoAttivo(prog, oggiISO(), true) : null;
  return act ? act.m : ((prog && prog.mesocicli && prog.mesocicli[0]) || null);
}
function setOverrideGiorno(atletaId, tipo, gi, wd) {
  DEMO.overrideGiorni = DEMO.overrideGiorni || {};
  const a = DEMO.overrideGiorni[atletaId] = DEMO.overrideGiorni[atletaId] || {};
  const t = a[tipo] = a[tipo] || {};
  if (wd) t[gi] = wd; else delete t[gi];
  if (Object.keys(t).length === 0) delete a[tipo];
  if (Object.keys(a).length === 0) delete DEMO.overrideGiorni[atletaId];
  if (typeof salvaCustom === "function") salvaCustom();
  disegna();
}
// sposta un giorno SOLO in una settimana specifica (override per-settimana). wd="" = come il madre (sentinella)
function setOverrideGiornoSett(atletaId, tipo, gi, weekIdx, wd) {
  DEMO.overrideGiorniSett = DEMO.overrideGiorniSett || {};
  const a = DEMO.overrideGiorniSett[atletaId] = DEMO.overrideGiorniSett[atletaId] || {};
  const t = a[tipo] = a[tipo] || {};
  const d = t[gi] = t[gi] || {};
  if (wd) d[weekIdx] = wd; else d[weekIdx] = "_madre_";   // esplicitamente "come il madre" per quella settimana
  if (Object.keys(t).length === 0) delete a[tipo];
  if (Object.keys(a).length === 0) delete DEMO.overrideGiorniSett[atletaId];
  if (typeof salvaCustom === "function") salvaCustom();
  disegna();
}
function bloccoSposta(atletaId, tipo, prog) {
  const m = _mesoRif(prog);
  const giorniProg = (m && m.giorni || []).map((g, gi) => ({ g, gi })).filter(x => x.g.giornoSett);
  const titolo = tipo === "pista" ? "🏃 Pista" : "🏋 Palestra";
  if (!giorniProg.length) return `<div class="card"><p class="et" style="margin:0"><b>${titolo}</b> — nessun giorno programmato nel madre.</p></div>`;
  const atl = DEMO.atleti.find(x => x.id === atletaId);
  const nSett = (typeof nSettimaneMeso === "function") ? nSettimaneMeso(m) : ((m.settimane && m.settimane.length) || 4);
  const cols = "display:grid;grid-template-columns:1fr 16px 1.2fr;align-items:center;gap:6px";
  let blocchi = "";
  for (let w = 0; w < nSett; w++) {
    const righe = giorniProg.map(({ g, gi }) => {
      const cur = (typeof giornoSettEff === "function") ? giornoSettEff(atl, tipo, gi, g, w) : g.giornoSett;
      const spostato = cur !== g.giornoSett;
      const selVal = spostato ? cur : "";
      const opts = `<option value="" ${selVal === "" ? "selected" : ""}>Come il madre (${GG_LABEL[g.giornoSett] || g.giornoSett})</option>` +
        GG_ORDER.map(wd => `<option value="${wd}" ${selVal === wd ? "selected" : ""}>${GG_LABEL[wd]}</option>`).join("");
      return `<div style="${cols};padding:6px 0;border-top:1px solid var(--line)">
        <div><b style="font-size:13px">G${gi + 1}</b> <span class="et">${GG_LABEL[g.giornoSett] || g.giornoSett}</span></div>
        <div style="text-align:center;color:${spostato ? "var(--blu)" : "var(--txt3)"}">→</div>
        <div><select style="width:100%;padding:6px 4px${spostato ? ";border-color:var(--blu);color:var(--blu);font-weight:600" : ""}" onchange="setOverrideGiornoSett('${atletaId}','${tipo}',${gi},${w},this.value)">${opts}</select></div>
      </div>`;
    }).join("");
    blocchi += `<div style="margin-top:10px"><p class="et" style="margin:0;font-weight:600;color:var(--txt2)">Settimana ${w + 1}</p>${righe}</div>`;
  }
  return `<div class="card"><p class="et" style="margin-bottom:4px;font-weight:600">${titolo}</p>
    <p class="et" style="margin:0 0 2px;color:var(--txt3)">Per <b>ogni settimana</b> scegli in che giorno fa ciascun allenamento. "Come il madre" = giorno standard.</p>
    ${blocchi}</div>`;
}
function vistaSpostaGiorni() {
  const a = DEMO.atleti.find(x => x.id === S.spostaGiorni);
  if (!a) { S.spostaGiorni = null; return typeof vistaAtletaDettaglio === "function" ? vistaAtletaDettaglio() : ""; }
  return `<button class="indietro" onclick="chiudiSpostaGiorni()">‹ Torna all'atleta</button>
    <div class="card"><h3>Sposta giorni · ${a.nome}</h3>
      <p class="et" style="margin-top:2px">A sinistra i giorni di allenamento dell'atleta, a destra scegli in che giorno della settimana ${a.nome} li fa davvero. Non cambia il programma madre: vale solo per lui. "Come il madre" = giorno standard. Si salva da solo.</p></div>
    ${bloccoSposta(a.id, "pista", typeof _progPista === "function" ? _progPista(a) : (typeof pistaDi === "function" ? pistaDi(gruppoDi(a)) : DEMO.pista))}
    ${bloccoSposta(a.id, "palestra", typeof _progPal === "function" ? _progPal(a) : (typeof palDi === "function" ? palDi(gruppoDi(a)) : DEMO.palestra))}`;
}

// ---------- TAPPA 3c: adatta il CONTENUTO di una seduta per un atleta (override sul madre) ----------
// programma del gruppo dell'atleta che sto adattando (S.adatta)
function _progAdatta(tipo) {
  const a = DEMO.atleti.find(x => x.id === (S.adatta && S.adatta.atletaId));
  // se l'atleta ha un PROGRAMMA PERSONALE (creato da «Programma per»), Adatta parte da quello (non dal madre)
  if (a) {
    if (tipo === "pista" && DEMO.pistaAtleta && DEMO.pistaAtleta[a.id]) return DEMO.pistaAtleta[a.id];
    if (tipo === "palestra" && DEMO.palAtleta && DEMO.palAtleta[a.id]) return DEMO.palAtleta[a.id];
  }
  const g = (a && typeof gruppoDi === "function") ? gruppoDi(a) : "vel";
  return tipo === "pista" ? (typeof pistaDi === "function" ? pistaDi(g) : DEMO.pista) : (typeof palDi === "function" ? palDi(g) : DEMO.palestra);
}
function _giorniSched(tipo) {
  const m = _mesoRif(_progAdatta(tipo));
  return (m && m.giorni || []).map((g, gi) => ({ g, gi })).filter(x => x.g.giornoSett);
}
function _nSettMeso(tipo) {
  const m = _mesoRif(_progAdatta(tipo));
  if (!m) return 4;
  if (typeof nSettimaneMeso === "function") return nSettimaneMeso(m);
  return (m.giorni[0] && m.giorni[0].settimane.length) || 4;
}
function _righeMadre(tipo, gi, wk) {
  const m = _mesoRif(_progAdatta(tipo));
  return (m && m.giorni[gi] && m.giorni[gi].settimane[wk] && m.giorni[gi].settimane[wk].righe) || [];
}
function apriAdatta(atletaId) {
  if (typeof atletaBloccato === "function" && atletaBloccato(atletaId)) { alert("🔒 Scheda bloccata (esempio dimostrativo): non modificabile."); return; }
  const sch = _giorniSched("pista");
  S.adatta = { atletaId, tipo: "pista", gi: sch.length ? sch[0].gi : 0, wk: 0 };
  disegna(); window.scrollTo(0, 0);
}
// voce di menu "Adatta contenuto": scegli l'atleta, poi apre l'editor Adatta (override per lui, non tocca il madre)
function vistaAdattaScegli() {
  const lista = DEMO.atleti || [];
  const opts = lista.map(a => `<option value="${a.id}">${a.nome}${a.bloccato ? " 🔒" : ""}</option>`).join("");
  return `<div class="card"><h3>Adatta contenuto</h3>
      <p class="et" style="margin-top:2px">Scegli un atleta per personalizzare il suo programma (ripetute, %, distanze, carichi) <b>senza toccare il madre</b>.</p></div>
    <div class="card">
      <label class="lab">Atleta</label>
      <select onchange="if(this.value)apriAdatta(this.value)" style="margin-top:6px"><option value="">— scegli l'atleta —</option>${opts}</select>
      <p class="et" style="margin-top:8px;color:var(--txt3)">In alternativa, per riscrivere tutto il programma di un atleta usa <b>Pista/Palestra → «Programma per» → il suo nome</b>.</p>
    </div>`;
}
// rigenera dal programma una seduta in cache (dopo un adattamento): così gli esercizi/ripetute nuovi compaiono subito
function _rigeneraSeduta(sid) {
  if (!sid) return;
  const old = (typeof sedutaDaId === "function") ? sedutaDaId(sid) : null;
  if (!old) return;
  DEMO.seduteGen = (DEMO.seduteGen || []).filter(x => x.id !== sid);   // togli la versione vecchia
  const a = DEMO.atleti.find(x => x.id === old.atletaId);
  if (a && typeof seduteDelGiorno === "function" && old.dataISO) seduteDelGiorno(old.dataISO, false, a);   // rigenera + rimette in cache (riapplica la bozza in corso)
}
function chiudiAdatta() {
  const self = _adattaSelfMode(), fromSed = S.adatta && S.adatta.fromSeduta;
  if (fromSed) _rigeneraSeduta(fromSed);
  S.adatta = null;
  if (fromSed) S.seduta = fromSed;   // torna alla seduta (rigenerata) da cui era partito
  else if (self && S.vista === "mio-programma") S.vista = "oggi";
  disegna(); window.scrollTo(0, 0);
}
// ---- ATLETA PRO: adatta il PROPRIO programma ----
// può farlo solo chi il coach ha reso "pro". Scrive su adattaSelf (tabella atleta_adatta) → il coach lo vede e riceve la notifica.
function _puoAdattareSelf() {
  return !!(S.utente && S.utente.ruolo === "atleta" && S.utente.atletaId && typeof atletaPro === "function" && atletaPro(S.utente.atletaId));
}
// apre l'editor sul PROPRIO programma (dalla voce di menu "Il mio programma")
function apriAdattaSelf() {
  if (!_puoAdattareSelf()) return;
  const sch = _giorniSched("pista");
  S.adatta = { atletaId: S.utente.atletaId, tipo: "pista", gi: sch.length ? sch[0].gi : 0, wk: 0 };
  S.seduta = null; S.menu = false; disegna(); window.scrollTo(0, 0);   // azzera la seduta: il router altrimenti resta su vistaSeduta
}
// apre l'editor sullo SLOT della seduta che l'atleta sta guardando (pulsante "Adatta la seduta")
function apriAdattaDaSeduta(sid) {
  const s = (typeof sedutaDaId === "function") ? sedutaDaId(sid) : null;
  if (!s) return;
  const aid = s.atletaId || (S.utente && S.utente.atletaId);
  const self = (S.utente && S.utente.ruolo === "atleta");
  if (self && !_puoAdattareSelf()) return;
  const tipo = (s._tipoAdatta) || (s.tipo === "palestra" ? "palestra" : "pista");
  S.adatta = { atletaId: aid, tipo: tipo, gi: (s._gi != null ? s._gi : (s.giorno ? s.giorno - 1 : 0)), wk: (s._wk != null ? s._wk : 0), fromSeduta: sid };
  S.seduta = null;   // altrimenti il router (S.seduta prima di S.adatta) resta sulla seduta e l'editor non si apre
  disegna(); window.scrollTo(0, 0);
}
// il coach rende un atleta "pro" (o toglie): lo salva nel bundle (si sincronizza all'atleta)
function togglePro(id) {
  if (typeof atletaBloccato === "function" && atletaBloccato(id)) { alert("🔒 Scheda dimostrativa: non modificabile."); return; }
  DEMO.atletaPro = DEMO.atletaPro || {};
  if (DEMO.atletaPro[id]) delete DEMO.atletaPro[id]; else DEMO.atletaPro[id] = true;
  if (typeof salvaCustom === "function") salvaCustom();
  disegna();
}
function toggleOnline(id) {
  if (typeof atletaBloccato === "function" && atletaBloccato(id)) { alert("🔒 Scheda dimostrativa: non modificabile."); return; }
  DEMO.atletaOnline = DEMO.atletaOnline || {};
  if (DEMO.atletaOnline[id]) delete DEMO.atletaOnline[id]; else DEMO.atletaOnline[id] = true;
  if (typeof salvaCustom === "function") salvaCustom();
  if (S.gruppo === "online" && !Object.keys(DEMO.atletaOnline).length) S.gruppo = "vel";   // tolto l'ultimo online: esci dalla scheda
  disegna();
}
// il coach azzera gli adattamenti fatti dall'atleta (torna al programma del coach/madre)
function azzeraAdattaAtleta(aid) {
  const a = DEMO.atleti.find(x => x.id === aid);
  if (typeof confirm === "function" && !confirm(`Azzerare tutti gli adattamenti che ${a ? a.nome : "l'atleta"} ha fatto al proprio programma?\nTornerà al programma che hai impostato tu.`)) return;
  if (typeof azzeraAdattaAtletaDB === "function") azzeraAdattaAtletaDB(aid);
  else if (DEMO.adattaSelf) delete DEMO.adattaSelf[aid];
  disegna();
}
// da Adatta: apre la modifica LIVE (solo quel giorno, anche cambio pista↔palestra) per la data scelta
function apriModDataAdatta() {
  const s = S.adatta; if (!s) return;
  const d = (document.getElementById("modDataAdatta") || {}).value;
  if (!d) { alert("Scegli prima una data."); return; }
  if (typeof apriModData === "function") apriModData(s.atletaId, d, s.tipo);
}
function setAdattaSel(campo, val) {
  if (campo === "tipo") { S.adatta.tipo = val; const sch = _giorniSched(val); S.adatta.gi = sch.length ? sch[0].gi : 0; S.adatta.wk = 0; }
  else S.adatta[campo] = Number(val);
  disegna(); window.scrollTo(0, 0);
}
// Adatta lavora su TUTTE le settimane di un giorno insieme: ogni handler riceve la settimana (wk).
// L'editor "Adatta" è condiviso: lo usa il COACH (scrive su overrideContenuto, nel bundle della società)
// e l'ATLETA pro su sé stesso (scrive su adattaSelf, tabella atleta_adatta). _adattaRoot() sceglie il contenitore.
function _adattaSelfMode() { return !!(S.utente && S.utente.ruolo === "atleta"); }
function _adattaRoot() {
  if (_adattaSelfMode()) { DEMO.adattaSelf = DEMO.adattaSelf || {}; return DEMO.adattaSelf; }
  DEMO.overrideContenuto = DEMO.overrideContenuto || {}; return DEMO.overrideContenuto;
}
// salva dopo una modifica nell'editor: locale + (coach) bundle via salvaCustom; se è l'atleta, sincronizza la sua riga
function _adattaSalva() {
  if (typeof salvaCustom === "function") salvaCustom();
  if (_adattaSelfMode()) { const aid = S.adatta && S.adatta.atletaId; if (aid && typeof salvaAdattaAtletaDB === "function") salvaAdattaAtletaDB(aid); }
}
// indice del mesociclo mostrato in Adatta (per la disciplina scelta): l'override è legato A QUEL meso (non si trascina sul successivo)
function _adattaMesoIdx() {
  const prog = (typeof _progAdatta === "function") ? _progAdatta(S.adatta.tipo) : null;
  const m = (prog && typeof _mesoRif === "function") ? _mesoRif(prog) : null;
  const i = (prog && prog.mesocicli) ? prog.mesocicli.indexOf(m) : -1;
  return i >= 0 ? i : 0;
}
function _adattaGK() { return _adattaMesoIdx() + "_" + S.adatta.gi; }   // chiave giorno negli override: "<mesoIdx>_<gi>"
// c'è un override nello store (adattaSelf o overrideContenuto) per il meso/giorno/settimana corrente? (con compat chiavi vecchie → solo meso 1)
function _adattaStoreHas(store, aid, tipo, w) {
  const o = store && store[aid] && store[aid][tipo];
  if (!o) return false;
  if (o[_adattaGK()] && o[_adattaGK()][w]) return true;
  if (_adattaMesoIdx() === 0 && o[S.adatta.gi] && o[S.adatta.gi][w]) return true;
  return false;
}
// quando è il COACH a modificare uno slot, "subentra": rimuove l'eventuale adattamento dell'atleta per quello slot (chiave composta)
function _coachPrendeSlot(aid, tipo, gk, wk) {
  if (_adattaSelfMode()) return;
  const r = DEMO.adattaSelf && DEMO.adattaSelf[aid];
  if (r && r[tipo] && r[tipo][gk] && r[tipo][gk][wk] != null) {
    delete r[tipo][gk][wk];
    if (!Object.keys(r[tipo][gk]).length) delete r[tipo][gk];
    if (!Object.keys(r[tipo]).length) delete r[tipo];
    if (!Object.keys(r).length) delete DEMO.adattaSelf[aid];
    if (typeof salvaAdattaAtletaDB === "function") salvaAdattaAtletaDB(aid);   // persisti la rimozione (il coach può scrivere atleta_adatta)
  }
}
function _ensureAdattaRighe(wk) {
  const s = S.adatta;
  const root = _adattaRoot(), gk = _adattaGK(), mi = _adattaMesoIdx();
  const a = root[s.atletaId] = root[s.atletaId] || {};
  const t = a[s.tipo] = a[s.tipo] || {};
  const d = t[gk] = t[gk] || {};
  if (!d[wk]) {
    const atl = DEMO.atleti.find(x => x.id === s.atletaId);
    const seed = (typeof overrideRighe === "function" && overrideRighe(atl, s.tipo, mi, s.gi, wk)) || _righeMadre(s.tipo, s.gi, wk);
    d[wk] = JSON.parse(JSON.stringify(seed || []));
  }
  _coachPrendeSlot(s.atletaId, s.tipo, gk, wk);   // se è il coach a toccare lo slot, subentra lui
  return d[wk];
}
function setAdattaRigaVal(wk, campo, i, val) {
  const righe = _ensureAdattaRighe(wk);
  if (righe[i]) righe[i][campo] = val;
  _adattaSalva();
}
function setAdattaRiga(wk, campo, i, val) { setAdattaRigaVal(wk, campo, i, val); disegna(); }
// esercizio dalla tendina/campo in Adatta: "__altro__" (vecchio select) chiede il nome a mano
function setAdattaEsercizio(wk, i, val) {
  if (val === "__altro__") {
    const t = (typeof prompt === "function") ? prompt("Nome dell'esercizio (scrivilo a mano):", "") : "";
    if (t && t.trim()) setAdattaRiga(wk, "esercizio", i, t.trim()); else disegna();
    return;
  }
  setAdattaRiga(wk, "esercizio", i, val);
}
// peso di riferimento mostrato in grigio in Adatta (ultimo usato / settimana 1 / blocco prec.): usato anche come base dei tasti − / ＋
function _pesoRifAdatta(a, r, wk) {
  const s = S.adatta;
  let p = (a && typeof pesoRifAtleta === "function") ? pesoRifAtleta(a, r, (typeof oggiISO === "function" ? oggiISO() : "")) : null;
  if (p == null && Number(wk) > 0 && typeof _pesoSettPrecAtleta === "function") {   // settimane dopo la 1: eredita dall'ultima settimana precedente col peso
    const m = (typeof _mesoRif === "function" && typeof _progAdatta === "function") ? _mesoRif(_progAdatta(s.tipo)) : null;
    const g = m && m.giorni && m.giorni[s.gi];
    if (g) p = _pesoSettPrecAtleta(a, g, s.gi + 1, r.esercizio, _adattaMesoIdx(), wk);
  }
  return p;
}
// − / ＋ sul peso (±2.5 kg) e sulla % (±2.5), come nella % velocità: si può schiacciare o scrivere a mano
function stepAdattaPeso(wk, i, delta) {
  const s = S.adatta;
  const r = _ensureAdattaRighe(wk)[i]; if (!r) return;
  let cur = parseFloat(String(r.peso).replace(",", "."));
  if (isNaN(cur) || cur === 0) {   // peso vuoto → parti dal valore grigio di riferimento (non da zero)
    const a = DEMO.atleti.find(x => x.id === s.atletaId);
    const rif = _pesoRifAdatta(a, r, wk);
    cur = (rif != null && !isNaN(Number(rif))) ? Number(rif) : 0;
  }
  r.peso = String(Math.max(0, Math.round((cur + delta) * 2) / 2));   // passo 2.5 → mezzi kg
  _adattaSalva(); disegna();
}
function stepAdattaPerc(wk, i, delta) {
  const r = _ensureAdattaRighe(wk)[i]; if (!r) return;
  const cur = parseFloat(String(r.perc).replace(",", ".")) || 0;
  r.perc = String(Math.max(0, Math.min(100, Math.round((cur + delta) * 10) / 10)));
  _adattaSalva(); disegna();
}
// − / ＋ su un campo intero (serie, rep, n°): passo ±1, minimo 1
function stepAdattaNum(wk, i, campo, delta) {
  const r = _ensureAdattaRighe(wk)[i]; if (!r) return;
  const cur = parseInt(String(r[campo] == null ? "" : r[campo]).replace(/[^\d-]/g, ""), 10) || 0;
  r[campo] = String(Math.max(1, cur + delta));
  _adattaSalva(); disegna();
}
// cella con − [input] ＋ (per peso e %): si può schiacciare o scrivere
function _stepCell(value, placeholder, minusJS, plusJS, inputJS, w) {
  const v = (value == null ? "" : String(value)).replace(/"/g, "&quot;");
  const btn = (js, sym) => `<button type="button" onclick="${js}" style="width:24px;height:30px;flex:none;padding:0;border:1px solid var(--line2,#2a3550);background:var(--card2,#171c28);color:var(--txt,#e6ebf5);border-radius:6px;font-size:15px;font-weight:700;cursor:pointer">${sym}</button>`;
  return `<div style="display:flex;align-items:center;gap:2px">${btn(minusJS, "−")}<input inputmode="decimal" value="${v}" placeholder="${placeholder}" oninput="${inputJS}" onchange="disegna()" style="width:${w || "44px"};min-width:${w || "44px"};text-align:center">${btn(plusJS, "＋")}</div>`;
}
function addAdattaRiga(wk) {
  const righe = _ensureAdattaRighe(wk);
  const s = S.adatta, a = DEMO.atleti.find(x => x.id === s.atletaId);
  const gr = (a && typeof gruppoDi === "function") ? gruppoDi(a) : "vel";
  if (s.tipo !== "pista") righe.push({ esercizio: "", serie: "", rep: "", perc: "", rec: "", tut: "", vbt: "", peso: "", ss: "" });
  else if (gr === "mezzo") righe.push({ contenuto: "", mezzo: "", distanza: "", n: "", min: "", rec: "" });
  else righe.push({ contenuto: "", distanza: "", n: "", rec: "", perc: "" });
  _adattaSalva();
  disegna();
}
function delAdattaRiga(wk, i) {
  const righe = _ensureAdattaRighe(wk);
  righe.splice(i, 1);
  _adattaSalva();
  disegna();
}
// copia il contenuto di una settimana (di questo giorno) su TUTTE le altre settimane — per impostare in fretta
function copiaAdattaSuTutte(fromWk) {
  const s = S.adatta; fromWk = Number(fromWk);
  const a = DEMO.atleti.find(x => x.id === s.atletaId);
  const mi = _adattaMesoIdx(), gk = _adattaGK();
  const src = (typeof overrideRighe === "function" && overrideRighe(a, s.tipo, mi, s.gi, fromWk)) || _righeMadre(s.tipo, s.gi, fromWk) || [];
  if (!src.length) { alert("La Settimana " + (fromWk + 1) + " non ha righe da copiare."); return; }
  const nSett = _nSettMeso(s.tipo);
  if (typeof confirm === "function" && !confirm(`Copiare la Settimana ${fromWk + 1} (Giorno ${s.gi + 1}) su tutte le altre settimane di questo giorno?\nSostituisce il loro contenuto attuale.`)) return;
  const root = _adattaRoot();
  const o = root[s.atletaId] = root[s.atletaId] || {};
  const t = o[s.tipo] = o[s.tipo] || {};
  const g = t[gk] = t[gk] || {};
  for (let w = 0; w < nSett; w++) { if (w !== fromWk) { g[w] = JSON.parse(JSON.stringify(src)); _coachPrendeSlot(s.atletaId, s.tipo, gk, w); } }
  _adattaSalva();
  disegna(); window.scrollTo(0, 0);
}
// copia il contenuto di UNA settimana specifica (fromWk) sulla settimana corrente (toWk) — es. "copia la Settimana 1 su questa"
function copiaAdattaDaSett(toWk, fromWk) {
  const s = S.adatta; toWk = Number(toWk); fromWk = Number(fromWk);
  if (isNaN(toWk) || isNaN(fromWk) || toWk === fromWk) return;
  const a = DEMO.atleti.find(x => x.id === s.atletaId);
  const mi = _adattaMesoIdx(), gk = _adattaGK();
  const src = (typeof overrideRighe === "function" && overrideRighe(a, s.tipo, mi, s.gi, fromWk)) || _righeMadre(s.tipo, s.gi, fromWk) || [];
  if (!src.length) { alert("La Settimana " + (fromWk + 1) + " non ha righe da copiare."); return; }
  if (typeof confirm === "function" && !confirm(`Copiare la Settimana ${fromWk + 1} sulla Settimana ${toWk + 1} (Giorno ${s.gi + 1})?\nSostituisce il contenuto attuale della Settimana ${toWk + 1}.`)) return;
  const root = _adattaRoot();
  const o = root[s.atletaId] = root[s.atletaId] || {};
  const t = o[s.tipo] = o[s.tipo] || {};
  const g = t[gk] = t[gk] || {};
  g[toWk] = JSON.parse(JSON.stringify(src));
  _coachPrendeSlot(s.atletaId, s.tipo, gk, toWk);
  _adattaSalva();
  disegna();
}
// azzera UNO slot (settimana) dal contenitore giusto; se è il coach, toglie anche l'adattamento dell'atleta per quello slot
function _adattaCancellaSlot(root, aid, tipo, gi, wk) {
  const o = root && root[aid];
  if (o && o[tipo] && o[tipo][gi]) {
    delete o[tipo][gi][wk];
    if (!Object.keys(o[tipo][gi]).length) delete o[tipo][gi];
    if (!Object.keys(o[tipo]).length) delete o[tipo];
    if (!Object.keys(o).length) delete root[aid];
  }
}
function ripristinaAdatta(wk) {
  const s = S.adatta, gk = _adattaGK(), mi = _adattaMesoIdx();
  _adattaCancellaSlot(_adattaRoot(), s.atletaId, s.tipo, gk, wk);
  if (mi === 0) _adattaCancellaSlot(_adattaRoot(), s.atletaId, s.tipo, s.gi, wk);   // compat: togli anche la chiave vecchia (senza meso)
  if (!_adattaSelfMode()) {   // il coach ripristina = toglie anche l'adatta dell'atleta
    _adattaCancellaSlot(DEMO.adattaSelf || {}, s.atletaId, s.tipo, gk, wk);
    if (mi === 0) _adattaCancellaSlot(DEMO.adattaSelf || {}, s.atletaId, s.tipo, s.gi, wk);
    // ...e lo toglie anche dal database (prima restava lì e ricompariva al prossimo avvio)
    if (typeof salvaAdattaAtletaDB === "function") salvaAdattaAtletaDB(s.atletaId);
  }
  _adattaSalva();
  disegna();
}
function _tabellaAdattaPista(a, wk) {
  const s = S.adatta;
  const righe = (typeof overrideRighe === "function" && overrideRighe(a, s.tipo, _adattaMesoIdx(), s.gi, wk)) || _righeMadre(s.tipo, s.gi, wk) || [];
  const rows = righe.map((r, i) => {
    const t = (typeof pistaTempoAtleta === "function") ? pistaTempoAtleta(a, r.distanza, r.perc) : null;
    const percCell = _stepCell(r.perc, "%", "stepAdattaPerc(" + wk + "," + i + ",-2.5)", "stepAdattaPerc(" + wk + "," + i + ",2.5)", "setAdattaRigaVal(" + wk + ",'perc'," + i + ",this.value)", "42px");
    return `<tr>
      <td><input value="${(r.contenuto || "").replace(/"/g, "&quot;")}" placeholder="lavoro" oninput="setAdattaRigaVal(${wk},'contenuto',${i},this.value)" style="min-width:110px"></td>
      <td><input inputmode="numeric" value="${r.distanza || ""}" placeholder="m" oninput="setAdattaRigaVal(${wk},'distanza',${i},this.value)" onchange="disegna()" style="min-width:58px"></td>
      <td>${_stepCell(r.n, "n°", "stepAdattaNum(" + wk + "," + i + ",'n',-1)", "stepAdattaNum(" + wk + "," + i + ",'n',1)", "setAdattaRigaVal(" + wk + ",'n'," + i + ",this.value)", "40px")}</td>
      <td>${percCell}</td>
      <td><input value="${(r.rec || "").replace(/"/g, "&quot;")}" placeholder="rec" oninput="setAdattaRigaVal(${wk},'rec',${i},this.value)" style="min-width:60px"></td>
      <td class="pauto">${t != null ? t.toFixed(2) : "—"}</td>
      <td><button class="chiudi" style="font-size:14px" onclick="delAdattaRiga(${wk},${i})" aria-label="Rimuovi">✕</button></td>
    </tr>`;
  }).join("");
  return `<div class="p-scroll"><table class="ptab pista-w">
      <thead><tr><th>Contenuto</th><th>Dist.</th><th>n°</th><th>% vel</th><th>Rec</th><th>Tempo</th><th></th></tr></thead>
      <tbody>${rows || `<tr><td colspan="7"><span class="et">Nessuna riga — aggiungine una.</span></td></tr>`}</tbody></table></div>
    <button class="btn btn-2" style="width:auto;padding:8px 14px;margin-top:8px" onclick="addAdattaRiga(${wk})">＋ riga</button>`;
}
function _tabellaAdattaPal(a, wk) {
  const s = S.adatta;
  const righe = (typeof overrideRighe === "function" && overrideRighe(a, s.tipo, _adattaMesoIdx(), s.gi, wk)) || _righeMadre(s.tipo, s.gi, wk) || [];
  const oggiV = (typeof oggiISO === "function") ? oggiISO() : "";
  const rows = righe.map((r, i) => {
    const rmAtl = (typeof massimaleAtleta === "function") ? massimaleAtleta(a, r.esercizio) : null;   // massimale dell'atleta per questo esercizio
    let pesoCell;
    if (rmAtl != null) {
      // ha il massimale → il peso esce da massimale × %1RM (non modificabile a mano)
      const w = (typeof palPesoAtleta === "function") ? palPesoAtleta(a, r) : null;
      pesoCell = `<td class="pauto" title="dal massimale ${rmAtl} kg">${w != null ? w + " kg" : "—"}</td>`;
    } else {
      // niente massimale → peso a mano con − / ＋ (±2.5 kg), che partono dal grigio di riferimento; placeholder = quel riferimento
      const rif = _pesoRifAdatta(a, r, wk);
      pesoCell = `<td>${_stepCell(r.peso, rif != null ? "~" + rif : "kg", "stepAdattaPeso(" + wk + "," + i + ",-2.5)", "stepAdattaPeso(" + wk + "," + i + ",2.5)", "setAdattaRigaVal(" + wk + ",'peso'," + i + ",this.value)", "50px")}</td>`;
    }
    const percCell = _stepCell(r.perc, "%", "stepAdattaPerc(" + wk + "," + i + ",-2.5)", "stepAdattaPerc(" + wk + "," + i + ",2.5)", "setAdattaRigaVal(" + wk + ",'perc'," + i + ",this.value)", "44px");
    const serieCell = _stepCell(r.serie, "s", "stepAdattaNum(" + wk + "," + i + ",'serie',-1)", "stepAdattaNum(" + wk + "," + i + ",'serie',1)", "setAdattaRigaVal(" + wk + ",'serie'," + i + ",this.value)", "34px");
    const repCell = _stepCell(r.rep, "r", "stepAdattaNum(" + wk + "," + i + ",'rep',-1)", "stepAdattaNum(" + wk + "," + i + ",'rep',1)", "setAdattaRigaVal(" + wk + ",'rep'," + i + ",this.value)", "34px");
    return `<tr>
      <td>${typeof _campoEsercizio === "function" ? _campoEsercizio(r.esercizio, "dl-pal", "setAdattaEsercizio(" + wk + "," + i + ",this.value)", "min-width:150px") : `<select onchange="setAdattaEsercizio(${wk},${i},this.value)" style="min-width:150px">${typeof optEsercizioPal === "function" ? optEsercizioPal(r.esercizio) : ""}</select>`}</td>
      <td>${serieCell}</td>
      <td>${repCell}</td>
      <td>${percCell}</td>
      ${pesoCell}
      <td><button class="chiudi" style="font-size:14px" onclick="delAdattaRiga(${wk},${i})" aria-label="Rimuovi">✕</button></td>
    </tr>`;
  }).join("");
  const dlPal = (typeof _datalistEsercizi === "function" && typeof _eserciziSala === "function") ? _datalistEsercizi("dl-pal", _eserciziSala()) : "";
  return `<div class="p-scroll"><table class="ptab pista-w">
      <thead><tr><th>Esercizio</th><th>Serie</th><th>Rep</th><th>%1RM</th><th>Peso</th><th></th></tr></thead>
      <tbody>${rows || `<tr><td colspan="6"><span class="et">Nessuna riga — aggiungine una.</span></td></tr>`}</tbody></table></div>${dlPal}
    <button class="btn btn-2" style="width:auto;padding:8px 14px;margin-top:8px" onclick="addAdattaRiga(${wk})">＋ riga</button>`;
}
// Adatta per il MEZZOFONDO: righe con Mezzo (tendina) + distanza libera + n° + minuti (corsa continua)
function _tabellaAdattaMezzo(a, wk) {
  const s = S.adatta;
  const righe = (typeof overrideRighe === "function" && overrideRighe(a, s.tipo, _adattaMesoIdx(), s.gi, wk)) || _righeMadre(s.tipo, s.gi, wk) || [];
  const MZ = (typeof MZ_MEZZI !== "undefined") ? MZ_MEZZI : [];
  const optMezzo = (val) => `<option value="">—</option>` + MZ.map(x => `<option value="${String(x).replace(/"/g, "&quot;")}" ${String(val) === String(x) ? "selected" : ""}>${x}</option>`).join("");
  const rows = righe.map((r, i) => `<tr>
      <td><input value="${(r.contenuto || "").replace(/"/g, "&quot;")}" placeholder="focus" oninput="setAdattaRigaVal(${wk},'contenuto',${i},this.value)" style="min-width:100px"></td>
      <td><select onchange="setAdattaRiga(${wk},'mezzo',${i},this.value)">${optMezzo(r.mezzo)}</select></td>
      <td><input inputmode="numeric" value="${r.distanza || ""}" placeholder="m" oninput="setAdattaRigaVal(${wk},'distanza',${i},this.value)" onchange="disegna()" style="min-width:56px"></td>
      <td>${_stepCell(r.n, "n°", "stepAdattaNum(" + wk + "," + i + ",'n',-1)", "stepAdattaNum(" + wk + "," + i + ",'n',1)", "setAdattaRigaVal(" + wk + ",'n'," + i + ",this.value)", "40px")}</td>
      <td><input inputmode="numeric" value="${r.min || ""}" placeholder="min" oninput="setAdattaRigaVal(${wk},'min',${i},this.value)" onchange="disegna()" style="min-width:48px"></td>
      <td><input value="${(r.rec || "").replace(/"/g, "&quot;")}" placeholder="rec" oninput="setAdattaRigaVal(${wk},'rec',${i},this.value)" style="min-width:56px"></td>
      <td><button class="chiudi" style="font-size:14px" onclick="delAdattaRiga(${wk},${i})" aria-label="Rimuovi">✕</button></td>
    </tr>`).join("");
  return `<div class="p-scroll"><table class="ptab pista-w">
      <thead><tr><th>Focus</th><th>Mezzo</th><th>Dist (m)</th><th>n°</th><th>Min</th><th>Rec</th><th></th></tr></thead>
      <tbody>${rows || `<tr><td colspan="7"><span class="et">Nessuna riga — aggiungine una.</span></td></tr>`}</tbody></table></div>
    <button class="btn btn-2" style="width:auto;padding:8px 14px;margin-top:8px" onclick="addAdattaRiga(${wk})">＋ riga</button>`;
}
function vistaAdatta() {
  const s = S.adatta;
  const a = DEMO.atleti.find(x => x.id === s.atletaId);
  if (!a) { S.adatta = null; return typeof vistaAtletaDettaglio === "function" ? vistaAtletaDettaglio() : ""; }
  const sch = _giorniSched(s.tipo);
  if (sch.length && !sch.some(x => x.gi === s.gi)) s.gi = sch[0].gi;
  const nSett = _nSettMeso(s.tipo);
  const grA = (typeof gruppoDi === "function") ? gruppoDi(a) : "vel";
  const canEditA = !(s.tipo === "pista" && grA === "lanci");
  const mesoRif = (typeof _mesoRif === "function") ? _mesoRif((typeof _progAdatta === "function") ? _progAdatta(s.tipo) : null) : null;
  const tipoTab = `<div class="tabbar">
    <button class="${s.tipo === "pista" ? "on" : ""}" onclick="setAdattaSel('tipo','pista')">Pista</button>
    <button class="${s.tipo === "palestra" ? "on" : ""}" onclick="setAdattaSel('tipo','palestra')">Palestra</button></div>`;
  const selGiorno = !sch.length ? "" : `<div class="card">
      <label class="lab">Giorno</label>
      <select onchange="setAdattaSel('gi',this.value)" style="margin-top:6px">${sch.map(x => `<option value="${x.gi}" ${x.gi === s.gi ? "selected" : ""}>Giorno ${x.gi + 1} (${GG_LABEL[x.g.giornoSett] || x.g.giornoSett})</option>`).join("")}</select>
      <p class="et" style="margin-top:6px;color:var(--txt3)">Sotto vedi <b>tutte le settimane</b> di questo giorno: modificale al volo. ✏️ = settimana già personalizzata per ${a.nome}.</p>
    </div>`;
  // corpo: una card per ogni settimana del giorno scelto (tutte insieme)
  let corpo;
  if (!sch.length) corpo = `<div class="card"><p class="et">Nessun giorno programmato in ${s.tipo} nel madre. Imposta prima il programma.</p></div>`;
  else if (!canEditA) corpo = `<div class="card"><p class="et">Per i <b>lanciatori</b> l'adattamento fine (attrezzi, kg, tipi) si fa dall'editor completo: <b>Programma → Pista → «Programma per» → ${a.nome}</b>.</p></div>`;
  else corpo = Array.from({ length: nSett }, (_, w) => {
    const daAtleta = _adattaStoreHas(DEMO.adattaSelf, a.id, s.tipo, w);
    const hasOv = !!overrideRighe(a, s.tipo, _adattaMesoIdx(), s.gi, w);
    const scar = (typeof isScaricoIdx === "function" && mesoRif) ? isScaricoIdx(mesoRif, w) : false;
    const tab = s.tipo !== "pista" ? _tabellaAdattaPal(a, w) : grA === "mezzo" ? _tabellaAdattaMezzo(a, w) : _tabellaAdattaPista(a, w);
    const altre = Array.from({ length: nSett }, (_, x) => x).filter(x => x !== w);
    const copiaDaUI = altre.length ? `<div style="display:flex;gap:6px;align-items:center;margin-bottom:8px;flex-wrap:wrap">
        <span class="et" style="margin:0">Copia qui da:</span>
        <select id="cpFrom${w}" style="width:auto;padding:6px 8px">${altre.map(x => `<option value="${x}">Settimana ${x + 1}${overrideRighe(a, s.tipo, _adattaMesoIdx(), s.gi, x) ? " ✏️" : ""}</option>`).join("")}</select>
        <button class="btn btn-2" style="width:auto;padding:6px 10px;font-size:12px" onclick="copiaAdattaDaSett(${w}, (document.getElementById('cpFrom${w}')||{}).value)">📋 copia</button>
      </div>` : "";
    return `<div class="card"${scar ? ' style="border-color:rgba(240,168,60,.45)"' : ""}>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
        <p style="font-weight:600;font-size:13px;margin:0">Settimana ${w + 1}${scar ? ` <span class="pill p-giallo">scarico</span>` : ""} ${daAtleta ? `<span class="et" style="color:var(--verde)">✎ ${_adattaSelfMode() ? "tuo" : "atleta"}</span>` : hasOv ? `<span class="et" style="color:var(--blu)">✏️ personalizzato</span>` : `<span class="et" style="color:var(--txt3)">come il madre</span>`}</p>
        <div style="display:flex;gap:6px">
          <button class="btn btn-2" style="width:auto;padding:6px 10px;font-size:12px" onclick="copiaAdattaSuTutte(${w})" title="Copia questa settimana su tutte le altre">⧉ su tutte</button>
          ${hasOv ? `<button class="btn btn-2" style="width:auto;padding:6px 10px;font-size:12px" onclick="ripristinaAdatta(${w})">↺ madre</button>` : ""}
        </div>
      </div>${copiaDaUI}${tab}</div>`;
  }).join("");
  const notaPal = (s.tipo === "palestra" && sch.length && canEditA) ? `<p class="et" style="margin:0 0 4px;color:var(--txt3)">💡 Peso a mano (se manca il massimale) o con − / ＋ (±2.5 kg). Scrivilo nella Settimana 1: le altre lo useranno in automatico. Con «⧉ su tutte» copi una settimana sulle altre.</p>` : "";
  const self = _adattaSelfMode();
  const testa = self
    ? `<button class="indietro" onclick="chiudiAdatta()">‹ Indietro</button>
       <div class="card"><h3>Il mio programma</h3>
         <p class="et" style="margin-top:2px">Qui puoi <b>adattare il tuo allenamento</b>: cambia esercizi/ripetute, %, distanze o carichi. Le modifiche si salvano da sole e arrivano al tuo allenatore.</p></div>`
    : `<button class="indietro" onclick="chiudiAdatta()">‹ Torna all'atleta</button>
       <div class="card"><h3>Adatta contenuto · ${a.nome}</h3>
         <p class="et" style="margin-top:2px">Cambia ripetute, %, distanze o carichi solo per ${a.nome}, senza toccare il madre. Tempi e pesi restano calcolati sui suoi PB. Si salva da solo.</p></div>`;
  // avviso al coach quando l'atleta ha adattato di suo
  const haAdattaAtleta = !self && !!(DEMO.adattaSelf && DEMO.adattaSelf[a.id] && Object.keys(DEMO.adattaSelf[a.id]).length);
  const bannerAtleta = haAdattaAtleta
    ? `<div class="card" style="border-color:rgba(124,194,67,.45);background:var(--verde-bg)"><p class="et" style="margin:0;color:var(--verde)">✎ <b>${a.nome} ha adattato questo programma.</b> Vedi sotto le settimane con «✎ atleta». Se modifichi tu una settimana, prendi il controllo di quella (sostituisce la sua). «Azzera» completo dalla scheda atleta.</p></div>`
    : "";
  // la "modifica live singolo giorno" è una funzione da COACH: non si mostra all'atleta
  const modLive = self ? "" : `<div class="card" style="border-color:rgba(77,154,255,.35)">
      <p class="et" style="margin:0 0 6px"><b>Modifica un singolo giorno (live)</b> — cambia il lavoro o passa <b>pista↔palestra</b> solo per una data, senza toccare il programma.</p>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <input type="date" id="modDataAdatta" value="${typeof oggiISO === "function" ? oggiISO() : ""}" style="width:auto;padding:8px">
        <button class="btn btn-2" style="width:auto;padding:8px 14px" onclick="apriModDataAdatta()">✏️ Modifica quel giorno →</button>
      </div></div>`;
  return `${testa}
    ${bannerAtleta}
    ${modLive}
    ${tipoTab}
    ${selGiorno}
    ${notaPal}
    ${corpo}`;
}

// ===========================================================================
// ADATTA DI GRUPPO — una riga per atleta, per uno slot (gruppo · tipo · meso · giorno · settimana).
// Scrive un OVERRIDE PERSONALE per ogni atleta (overrideContenuto), come l'Adatta, ma tutti nella stessa schermata.
// Vale per gli atleti che SEGUONO il madre (chi ha un programma personale si modifica dal suo Adatta).
// ===========================================================================
function _agProg() { const s = S.adattaGruppo; return s.tipo === "palestra" ? (typeof palDi === "function" ? palDi(s.gruppo) : DEMO.palestra) : (typeof pistaDi === "function" ? pistaDi(s.gruppo) : DEMO.pista); }
function _agMeso() { const p = _agProg(); return p && p.mesocicli && p.mesocicli[S.adattaGruppo.mi]; }
function _agGiorniSched() { const m = _agMeso(); return (m && m.giorni || []).map((g, gi) => ({ g, gi })).filter(x => x.g.giornoSett); }
function _agNSett() { const m = _agMeso(); if (!m) return 4; return (typeof nSettimaneMeso === "function") ? nSettimaneMeso(m) : ((m.giorni[0] && m.giorni[0].settimane.length) || 4); }
function _agRigheMadre(gi, wk) { const m = _agMeso(); return (m && m.giorni[gi] && m.giorni[gi].settimane[wk] && m.giorni[gi].settimane[wk].righe) || []; }
// righe BASE di un atleta per lo slot: il suo programma personale se ce l'ha, altrimenti il madre del gruppo
function _agRigheBase(a, gi, wk) {
  const s = S.adattaGruppo;
  const prog = s.tipo === "palestra" ? (typeof _progPal === "function" ? _progPal(a) : _agProg()) : (typeof _progPista === "function" ? _progPista(a) : _agProg());
  const m = prog && prog.mesocicli && prog.mesocicli[s.mi];
  return (m && m.giorni && m.giorni[gi] && m.giorni[gi].settimane && m.giorni[gi].settimane[wk] && m.giorni[gi].settimane[wk].righe) || [];
}
function _agGK() { const s = S.adattaGruppo; return s.mi + "_" + s.gi; }
// l'atleta segue il madre per questo tipo? (no programma personale, ed è assegnato al madre)
function _agSeguiMadre(a, tipo) {
  if (typeof programmaAssegnatoA === "function" && !programmaAssegnatoA(a.id)) return false;
  return !_agHaPersonale(a, tipo);
}
function _agHaPersonale(a, tipo) {
  return tipo === "palestra"
    ? !!(DEMO.palAtleta && DEMO.palAtleta[a.id] && (DEMO.palAtleta[a.id].mesocicli || []).length)
    : !!(DEMO.pistaAtleta && DEMO.pistaAtleta[a.id] && (DEMO.pistaAtleta[a.id].mesocicli || []).length);
}
function _agInit() {
  if (!S.adattaGruppo) S.adattaGruppo = { gruppo: ((S.gruppo && S.gruppo !== "online") ? S.gruppo : "vel"), tipo: "palestra", mi: 0, gi: 0, wk: 0 };   // Adatta gruppo lavora sul madre: mai "online"
  const s = S.adattaGruppo, prog = _agProg(), nM = (prog && prog.mesocicli || []).length;
  if (s.mi >= nM) s.mi = Math.max(0, nM - 1);
  const sch = _agGiorniSched();
  if (sch.length && !sch.some(x => x.gi === s.gi)) s.gi = sch[0].gi;
  const nS = _agNSett(); if (s.wk >= nS) s.wk = 0;
}
function setAg(campo, val) {
  const s = S.adattaGruppo;
  if (campo === "gruppo") { s.gruppo = val; s.mi = 0; s.gi = 0; s.wk = 0; }
  else if (campo === "tipo") { s.tipo = val; s.gi = 0; s.wk = 0; }
  else s[campo] = Number(val);
  _agInit();
  disegna(); window.scrollTo(0, 0);
}
function _agSalva() { if (typeof salvaCustom === "function") salvaCustom(); }
// righe della settimana corrente SENZA modificare nulla (per controllare/chiedere prima di copiare:
// _agEnsure crea lo slot e toglie l'adattamento dell'atleta → non va chiamato se poi il coach annulla)
function _agRigheCorrenti(aid) {
  const s = S.adattaGruppo, gk = _agGK();
  const d = (((DEMO.overrideContenuto || {})[aid] || {})[s.tipo] || {})[gk];
  if (d && d[s.wk]) return d[s.wk];
  const atl = DEMO.atleti.find(x => x.id === aid);
  return (typeof overrideRighe === "function" && overrideRighe(atl, s.tipo, s.mi, s.gi, s.wk)) || _agRigheBase(atl, s.gi, s.wk) || [];
}
function _agEnsure(aid) {
  const s = S.adattaGruppo, wk = s.wk, gk = _agGK();
  DEMO.overrideContenuto = DEMO.overrideContenuto || {};
  const root = DEMO.overrideContenuto;
  const o = root[aid] = root[aid] || {}, t = o[s.tipo] = o[s.tipo] || {}, d = t[gk] = t[gk] || {};
  if (!d[wk]) {
    const atl = DEMO.atleti.find(x => x.id === aid);
    const seed = (typeof overrideRighe === "function" && overrideRighe(atl, s.tipo, s.mi, s.gi, wk)) || _agRigheBase(atl, s.gi, wk);
    d[wk] = JSON.parse(JSON.stringify(seed || []));
  }
  if (typeof _coachPrendeSlot === "function") _coachPrendeSlot(aid, s.tipo, gk, wk);   // il coach subentra sull'adattamento dell'atleta
  return d[wk];
}
function setAgRigaVal(aid, campo, i, val) { const r = _agEnsure(aid); if (r[i]) r[i][campo] = val; _agSalva(); }
function setAgRiga(aid, campo, i, val) { setAgRigaVal(aid, campo, i, val); disegna(); }
function setAgEsercizio(aid, i, val) {
  if (val === "__altro__") { const t = (typeof prompt === "function") ? prompt("Nome dell'esercizio (scrivilo a mano):", "") : ""; if (t && t.trim()) setAgRiga(aid, "esercizio", i, t.trim()); else disegna(); return; }
  setAgRiga(aid, "esercizio", i, val);
}
function _agPesoRif(a, r, wk) {
  const s = S.adattaGruppo;
  wk = (wk == null) ? s.wk : wk;
  let p = (a && typeof pesoRifAtleta === "function") ? pesoRifAtleta(a, r, (typeof oggiISO === "function" ? oggiISO() : "")) : null;
  if (p == null && Number(wk) > 0 && typeof _pesoSettPrecAtleta === "function") {
    const m = _agMeso(), g = m && m.giorni && m.giorni[s.gi];
    if (g) p = _pesoSettPrecAtleta(a, g, s.gi + 1, r.esercizio, s.mi, wk);
  }
  return p;
}
// peso EFFETTIVO usato da un atleta in una settimana per un esercizio: % → massimale×%, peso scritto a mano,
// altrimenti il riferimento grigio (ultimo peso usato / settimana precedente / blocco prec.). Per «copia pesi».
function _agPesoEffWk(a, r, wk) {
  let p = (typeof palPesoAtleta === "function") ? palPesoAtleta(a, r) : (typeof palPeso === "function" ? palPeso(r) : null);
  if (p != null) return p;
  return _agPesoRif(a, r, wk);
}
function stepAgPeso(aid, i, delta) {
  const r = _agEnsure(aid)[i]; if (!r) return;
  let cur = parseFloat(String(r.peso).replace(",", "."));
  if (isNaN(cur) || cur === 0) { const a = DEMO.atleti.find(x => x.id === aid); const rif = _agPesoRif(a, r); cur = (rif != null && !isNaN(Number(rif))) ? Number(rif) : 0; }
  r.peso = String(Math.max(0, Math.round((cur + delta) * 2) / 2));
  _agSalva(); disegna();
}
function stepAgPerc(aid, i, delta) { const r = _agEnsure(aid)[i]; if (!r) return; const cur = parseFloat(String(r.perc).replace(",", ".")) || 0; r.perc = String(Math.max(0, Math.min(100, Math.round((cur + delta) * 10) / 10))); _agSalva(); disegna(); }
function stepAgNum(aid, campo, i, delta) { const r = _agEnsure(aid)[i]; if (!r) return; const cur = parseInt(String(r[campo] == null ? "" : r[campo]).replace(/[^\d-]/g, ""), 10) || 0; r[campo] = String(Math.max(1, cur + delta)); _agSalva(); disegna(); }
function addAgRiga(aid) {
  const s = S.adattaGruppo, righe = _agEnsure(aid);
  if (s.tipo !== "pista") righe.push({ esercizio: "", serie: "", rep: "", perc: "", rec: "", tut: "", vbt: "", peso: "", ss: "" });
  else if (s.gruppo === "mezzo") righe.push({ contenuto: "", mezzo: "", distanza: "", n: "", min: "", rec: "" });
  else righe.push({ contenuto: "", distanza: "", n: "", rec: "", perc: "" });
  _agSalva(); disegna();
}
function delAgRiga(aid, i) { const righe = _agEnsure(aid); righe.splice(i, 1); _agSalva(); disegna(); }
function ripristinaAg(aid) {
  const s = S.adattaGruppo, gk = _agGK();
  if (typeof _adattaCancellaSlot === "function") {
    _adattaCancellaSlot(DEMO.overrideContenuto || {}, aid, s.tipo, gk, s.wk);
    if (s.mi === 0) _adattaCancellaSlot(DEMO.overrideContenuto || {}, aid, s.tipo, s.gi, s.wk);   // compat chiave vecchia (solo meso 1)
    _adattaCancellaSlot(DEMO.adattaSelf || {}, aid, s.tipo, gk, s.wk);
    if (s.mi === 0) _adattaCancellaSlot(DEMO.adattaSelf || {}, aid, s.tipo, s.gi, s.wk);
    if (typeof salvaAdattaAtletaDB === "function") salvaAdattaAtletaDB(aid);
  }
  _agSalva(); disegna();
}
function copiaAgSuTutte(aid) {
  const s = S.adattaGruppo, gk = _agGK(), nSett = _agNSett();
  if (!_agRigheCorrenti(aid).length) { alert("Nessuna riga da copiare in questa settimana."); return; }
  if (typeof confirm === "function" && !confirm(`Copiare la Settimana ${s.wk + 1} di ${(DEMO.atleti.find(x => x.id === aid) || {}).nome || "questo atleta"} su TUTTE le settimane di questo giorno?`)) { disegna(); return; }
  const src = _agEnsure(aid);   // solo dopo la conferma
  const g = DEMO.overrideContenuto[aid][s.tipo][gk];
  for (let w = 0; w < nSett; w++) { if (w !== s.wk) { g[w] = JSON.parse(JSON.stringify(src)); if (typeof _coachPrendeSlot === "function") _coachPrendeSlot(aid, s.tipo, gk, w); } }
  _agSalva(); disegna();
}
// dalla tendina "⧉ copia su…": "all" = tutte; un numero = copia QUESTA settimana fino alla settimana scelta (in avanti)
function copiaAgScegli(aid, val) {
  if (val === "" || val == null) { disegna(); return; }
  if (val === "all") { copiaAgSuTutte(aid); return; }
  copiaAgFinoA(aid, Number(val));
}
// copia la settimana corrente sulle settimane successive, fino a toWk (incluso, indici 0-based)
function copiaAgFinoA(aid, toWk) {
  toWk = Number(toWk);
  const s = S.adattaGruppo, gk = _agGK(), nSett = _agNSett();
  if (!(toWk > s.wk)) { disegna(); return; }
  if (toWk >= nSett) toWk = nSett - 1;
  if (!_agRigheCorrenti(aid).length) { alert("Nessuna riga da copiare in questa settimana."); disegna(); return; }
  const nomeA = (DEMO.atleti.find(x => x.id === aid) || {}).nome || "questo atleta";
  const quante = toWk - s.wk;
  if (typeof confirm === "function" && !confirm(`Copiare la Settimana ${s.wk + 1} di ${nomeA} sulle ${quante === 1 ? "prossima settimana" : "prossime " + quante + " settimane"} (fino alla Settimana ${toWk + 1})?\nSostituisce il loro contenuto.`)) { disegna(); return; }
  const src = _agEnsure(aid);   // solo dopo la conferma
  const g = DEMO.overrideContenuto[aid][s.tipo][gk];
  for (let w = s.wk + 1; w <= toWk; w++) { g[w] = JSON.parse(JSON.stringify(src)); if (typeof _coachPrendeSlot === "function") _coachPrendeSlot(aid, s.tipo, gk, w); }
  _agSalva(); disegna();
}
// copia nella settimana corrente le righe della settimana PRECEDENTE (per un atleta): riporta lo stesso lavoro/carico,
// poi basta ritoccare i pesi. Riempie davvero le caselle (non è il grigio automatico). Niente da fare nella settimana 1.
function copiaAgDaPrec(aid) {
  const s = S.adattaGruppo;
  if (Number(s.wk) <= 0) { alert("Sei nella Settimana 1: non c'è una precedente da copiare."); return; }
  const a = DEMO.atleti.find(x => x.id === aid);
  const prev = (typeof overrideRighe === "function" && overrideRighe(a, s.tipo, s.mi, s.gi, s.wk - 1)) || _agRigheBase(a, s.gi, s.wk - 1) || [];
  if (!prev.length) { alert("La Settimana " + s.wk + " (precedente) non ha righe da copiare."); return; }
  const gk = _agGK();
  DEMO.overrideContenuto = DEMO.overrideContenuto || {};
  const root = DEMO.overrideContenuto;
  const o = root[aid] = root[aid] || {}, t = o[s.tipo] = o[s.tipo] || {}, d = t[gk] = t[gk] || {};
  d[s.wk] = JSON.parse(JSON.stringify(prev));
  if (typeof _coachPrendeSlot === "function") _coachPrendeSlot(aid, s.tipo, gk, s.wk);
  _agSalva(); disegna();
}
// come sopra ma per TUTTI gli atleti mostrati (segue-madre + personali): comodo per "parti dalla precedente e poi alzo i pesi"
function copiaAgDaPrecTutti() {
  const s = S.adattaGruppo;
  if (Number(s.wk) <= 0) { alert("Sei nella Settimana 1: non c'è una precedente da copiare."); return; }
  const atl = (typeof atletiDelGruppo === "function") ? atletiDelGruppo(s.gruppo).filter(a => !a.bloccato && (_agSeguiMadre(a, s.tipo) || _agHaPersonale(a, s.tipo))) : [];
  if (!atl.length) return;
  if (typeof confirm === "function" && !confirm(`Copiare la Settimana ${s.wk} (precedente) nella Settimana ${s.wk + 1} per TUTTI gli atleti (${atl.length})?\nSostituisce il contenuto attuale della Settimana ${s.wk + 1}.`)) return;
  const gk = _agGK();
  DEMO.overrideContenuto = DEMO.overrideContenuto || {};
  atl.forEach(a => {
    const prev = (typeof overrideRighe === "function" && overrideRighe(a, s.tipo, s.mi, s.gi, s.wk - 1)) || _agRigheBase(a, s.gi, s.wk - 1) || [];
    if (!prev.length) return;
    const root = DEMO.overrideContenuto, o = root[a.id] = root[a.id] || {}, t = o[s.tipo] = o[s.tipo] || {}, dd = t[gk] = t[gk] || {};
    dd[s.wk] = JSON.parse(JSON.stringify(prev));
    if (typeof _coachPrendeSlot === "function") _coachPrendeSlot(a.id, s.tipo, gk, s.wk);
  });
  _agSalva(); disegna();
}
// COPIA PESI dalla settimana precedente (solo PALESTRA, solo esercizi SENZA %): mantiene serie/rep/% della
// settimana corrente e aggiorna SOLO il peso con quello EFFETTIVO usato la settimana prima (bianco se scritto,
// grigio se ereditato). La % resta calcolata dal madre (priorità alla %). Ritorna quanti pesi ha copiato.
function _copiaPesiUno(a) {
  const s = S.adattaGruppo, prevWk = s.wk - 1;
  const prevRighe = (typeof overrideRighe === "function" && overrideRighe(a, "palestra", s.mi, s.gi, prevWk)) || _agRigheBase(a, s.gi, prevWk) || [];
  const curBase = (typeof overrideRighe === "function" && overrideRighe(a, "palestra", s.mi, s.gi, s.wk)) || _agRigheBase(a, s.gi, s.wk) || [];
  const cur = JSON.parse(JSON.stringify(curBase));
  let n = 0;
  cur.forEach(r => {
    if ((parseFloat(String(r.perc).replace(",", ".")) || 0) > 0) return;   // ha la % → non la tocco
    const rp = prevRighe.find(x => x && (x.esercizio || "") === (r.esercizio || ""));
    if (!rp) return;
    const eff = _agPesoEffWk(a, rp, prevWk);
    if (eff != null) { r.peso = String(eff); n++; }
  });
  if (!n) return 0;
  const gk = _agGK();
  DEMO.overrideContenuto = DEMO.overrideContenuto || {};
  const root = DEMO.overrideContenuto, o = root[a.id] = root[a.id] || {}, t = o["palestra"] = o["palestra"] || {}, d = t[gk] = t[gk] || {};
  d[s.wk] = cur;
  if (typeof _coachPrendeSlot === "function") _coachPrendeSlot(a.id, "palestra", gk, s.wk);
  return n;
}
function copiaAgPesi(aid) {
  const s = S.adattaGruppo;
  if (s.tipo !== "palestra") { copiaAgDaPrec(aid); return; }           // in pista non ci sono pesi → copia tutto il lavoro
  if (Number(s.wk) <= 0) { alert("Sei nella Settimana 1: non c'è una precedente."); return; }
  const a = DEMO.atleti.find(x => x.id === aid);
  const n = _copiaPesiUno(a);
  if (!n) { alert("Nessun peso da copiare: gli esercizi hanno la % (resta calcolata) o manca un peso di riferimento nella settimana precedente."); return; }
  _agSalva(); disegna();
}
function copiaAgPesiTutti() {
  const s = S.adattaGruppo;
  if (s.tipo !== "palestra") { copiaAgDaPrecTutti(); return; }
  if (Number(s.wk) <= 0) { alert("Sei nella Settimana 1: non c'è una precedente."); return; }
  const atl = (typeof atletiDelGruppo === "function") ? atletiDelGruppo(s.gruppo).filter(a => !a.bloccato && (_agSeguiMadre(a, "palestra") || _agHaPersonale(a, "palestra"))) : [];
  if (!atl.length) return;
  if (typeof confirm === "function" && !confirm(`Copiare i PESI (solo esercizi senza %) dalla Settimana ${s.wk} alla Settimana ${s.wk + 1}, per tutti gli atleti (${atl.length})?\nSerie, ripetizioni e % restano come sono.`)) return;
  atl.forEach(a => _copiaPesiUno(a));
  _agSalva(); disegna();
}
// tabelle per atleta (scrivono su overrideContenuto[aid] per lo slot corrente)
function _agTabPal(a) {
  const s = S.adattaGruppo, wk = s.wk;
  const righe = (typeof overrideRighe === "function" && overrideRighe(a, s.tipo, s.mi, s.gi, wk)) || _agRigheBase(a, s.gi, wk) || [];
  const rows = righe.map((r, i) => {
    const rmAtl = (typeof massimaleAtleta === "function") ? massimaleAtleta(a, r.esercizio) : null;
    let pesoCell;
    if (rmAtl != null) { const w = (typeof palPesoAtleta === "function") ? palPesoAtleta(a, r) : null; pesoCell = `<td class="pauto" title="dal massimale ${rmAtl} kg">${w != null ? w + " kg" : "—"}</td>`; }
    else { const rif = _agPesoRif(a, r); pesoCell = `<td>${_stepCell(r.peso, rif != null ? "~" + rif : "kg", "stepAgPeso('" + a.id + "'," + i + ",-2.5)", "stepAgPeso('" + a.id + "'," + i + ",2.5)", "setAgRigaVal('" + a.id + "','peso'," + i + ",this.value)", "50px")}</td>`; }
    const percCell = _stepCell(r.perc, "%", "stepAgPerc('" + a.id + "'," + i + ",-2.5)", "stepAgPerc('" + a.id + "'," + i + ",2.5)", "setAgRigaVal('" + a.id + "','perc'," + i + ",this.value)", "44px");
    const serieCell = _stepCell(r.serie, "s", "stepAgNum('" + a.id + "','serie'," + i + ",-1)", "stepAgNum('" + a.id + "','serie'," + i + ",1)", "setAgRigaVal('" + a.id + "','serie'," + i + ",this.value)", "34px");
    const repCell = _stepCell(r.rep, "r", "stepAgNum('" + a.id + "','rep'," + i + ",-1)", "stepAgNum('" + a.id + "','rep'," + i + ",1)", "setAgRigaVal('" + a.id + "','rep'," + i + ",this.value)", "34px");
    return `<tr>
      <td>${typeof _campoEsercizio === "function" ? _campoEsercizio(r.esercizio, "dl-pal-g", "setAgEsercizio('" + a.id + "'," + i + ",this.value)", "min-width:150px") : `<select onchange="setAgEsercizio('${a.id}',${i},this.value)" style="min-width:150px">${typeof optEsercizioPal === "function" ? optEsercizioPal(r.esercizio) : ""}</select>`}</td>
      <td>${serieCell}</td><td>${repCell}</td><td>${percCell}</td>${pesoCell}
      <td><button class="chiudi" style="font-size:14px" onclick="delAgRiga('${a.id}',${i})" aria-label="Rimuovi">✕</button></td></tr>`;
  }).join("");
  return `<div class="p-scroll"><table class="ptab pista-w">
    <thead><tr><th>Esercizio</th><th>Serie</th><th>Rep</th><th>%1RM</th><th>Peso</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="6"><span class="et">Nessuna riga.</span></td></tr>`}</tbody></table></div>
    <button class="btn btn-2" style="width:auto;padding:7px 12px;margin-top:6px" onclick="addAgRiga('${a.id}')">＋ riga</button>`;
}
function _agTabPista(a) {
  const s = S.adattaGruppo, wk = s.wk;
  const righe = (typeof overrideRighe === "function" && overrideRighe(a, s.tipo, s.mi, s.gi, wk)) || _agRigheBase(a, s.gi, wk) || [];
  const rows = righe.map((r, i) => {
    const t = (typeof pistaTempoAtleta === "function") ? pistaTempoAtleta(a, r.distanza, r.perc) : null;
    const percCell = _stepCell(r.perc, "%", "stepAgPerc('" + a.id + "'," + i + ",-2.5)", "stepAgPerc('" + a.id + "'," + i + ",2.5)", "setAgRigaVal('" + a.id + "','perc'," + i + ",this.value)", "42px");
    return `<tr>
      <td><input value="${(r.contenuto || "").replace(/"/g, "&quot;")}" placeholder="lavoro" oninput="setAgRigaVal('${a.id}','contenuto',${i},this.value)" style="min-width:110px"></td>
      <td><input inputmode="numeric" value="${r.distanza || ""}" placeholder="m" oninput="setAgRigaVal('${a.id}','distanza',${i},this.value)" onchange="disegna()" style="min-width:58px"></td>
      <td>${_stepCell(r.n, "n°", "stepAgNum('" + a.id + "','n'," + i + ",-1)", "stepAgNum('" + a.id + "','n'," + i + ",1)", "setAgRigaVal('" + a.id + "','n'," + i + ",this.value)", "40px")}</td>
      <td>${percCell}</td>
      <td><input value="${(r.rec || "").replace(/"/g, "&quot;")}" placeholder="rec" oninput="setAgRigaVal('${a.id}','rec',${i},this.value)" style="min-width:60px"></td>
      <td class="pauto">${t != null ? t.toFixed(2) : "—"}</td>
      <td><button class="chiudi" style="font-size:14px" onclick="delAgRiga('${a.id}',${i})" aria-label="Rimuovi">✕</button></td></tr>`;
  }).join("");
  return `<div class="p-scroll"><table class="ptab pista-w">
    <thead><tr><th>Contenuto</th><th>Dist.</th><th>n°</th><th>% vel</th><th>Rec</th><th>Tempo</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="7"><span class="et">Nessuna riga.</span></td></tr>`}</tbody></table></div>
    <button class="btn btn-2" style="width:auto;padding:7px 12px;margin-top:6px" onclick="addAgRiga('${a.id}')">＋ riga</button>`;
}
function _agTabMezzo(a) {
  const s = S.adattaGruppo, wk = s.wk;
  const righe = (typeof overrideRighe === "function" && overrideRighe(a, s.tipo, s.mi, s.gi, wk)) || _agRigheBase(a, s.gi, wk) || [];
  const MZ = (typeof MZ_MEZZI !== "undefined") ? MZ_MEZZI : [];
  const optMezzo = (val) => `<option value="">—</option>` + MZ.map(x => `<option value="${String(x).replace(/"/g, "&quot;")}" ${String(val) === String(x) ? "selected" : ""}>${x}</option>`).join("");
  const rows = righe.map((r, i) => `<tr>
    <td><input value="${(r.contenuto || "").replace(/"/g, "&quot;")}" placeholder="focus" oninput="setAgRigaVal('${a.id}','contenuto',${i},this.value)" style="min-width:100px"></td>
    <td><select onchange="setAgRiga('${a.id}','mezzo',${i},this.value)">${optMezzo(r.mezzo)}</select></td>
    <td><input inputmode="numeric" value="${r.distanza || ""}" placeholder="m" oninput="setAgRigaVal('${a.id}','distanza',${i},this.value)" onchange="disegna()" style="min-width:56px"></td>
    <td>${_stepCell(r.n, "n°", "stepAgNum('" + a.id + "','n'," + i + ",-1)", "stepAgNum('" + a.id + "','n'," + i + ",1)", "setAgRigaVal('" + a.id + "','n'," + i + ",this.value)", "40px")}</td>
    <td><input inputmode="numeric" value="${r.min || ""}" placeholder="min" oninput="setAgRigaVal('${a.id}','min',${i},this.value)" onchange="disegna()" style="min-width:48px"></td>
    <td><input value="${(r.rec || "").replace(/"/g, "&quot;")}" placeholder="rec" oninput="setAgRigaVal('${a.id}','rec',${i},this.value)" style="min-width:56px"></td>
    <td><button class="chiudi" style="font-size:14px" onclick="delAgRiga('${a.id}',${i})" aria-label="Rimuovi">✕</button></td></tr>`).join("");
  return `<div class="p-scroll"><table class="ptab pista-w">
    <thead><tr><th>Focus</th><th>Mezzo</th><th>Dist (m)</th><th>n°</th><th>Min</th><th>Rec</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="7"><span class="et">Nessuna riga.</span></td></tr>`}</tbody></table></div>
    <button class="btn btn-2" style="width:auto;padding:7px 12px;margin-top:6px" onclick="addAgRiga('${a.id}')">＋ riga</button>`;
}
function vistaAdattaGruppo() {
  _agInit();
  const s = S.adattaGruppo;
  const GR = (typeof GRUPPI_PROG !== "undefined") ? GRUPPI_PROG : [["vel", "Velocisti / Saltatori"], ["lanci", "Lanciatori"], ["mezzo", "Mezzofondo / Fondo"]];
  const prog = _agProg(), mesos = (prog && prog.mesocicli) || [];
  const sch = _agGiorniSched(), nSett = _agNSett();
  const canEdit = !(s.tipo === "pista" && s.gruppo === "lanci");
  const atl = (typeof atletiDelGruppo === "function") ? atletiDelGruppo(s.gruppo).filter(a => !a.bloccato) : [];
  const seguono = atl.filter(a => _agSeguiMadre(a, s.tipo));
  const personali = atl.filter(a => _agHaPersonale(a, s.tipo));
  const grpBtns = GR.map(([k, l]) => `<button class="btn ${s.gruppo === k ? "" : "btn-2"}" style="width:auto;padding:7px 12px;font-size:13px" onclick="setAg('gruppo','${k}')">${l}</button>`).join("");
  const tipoTab = `<div class="tabbar"><button class="${s.tipo === "pista" ? "on" : ""}" onclick="setAg('tipo','pista')">Pista</button><button class="${s.tipo === "palestra" ? "on" : ""}" onclick="setAg('tipo','palestra')">Palestra</button></div>`;
  const mesoSel = mesos.length ? `<select onchange="setAg('mi',this.value)">${mesos.map((m, i) => `<option value="${i}" ${i === s.mi ? "selected" : ""}>Meso ${i + 1}${(m.blocco || m.ciclo) ? " · " + (m.blocco || m.ciclo) : ""}</option>`).join("")}</select>` : `<span class="et">nessun mesociclo</span>`;
  const giornoSel = sch.length ? `<select onchange="setAg('gi',this.value)">${sch.map(x => `<option value="${x.gi}" ${x.gi === s.gi ? "selected" : ""}>Giorno ${x.gi + 1}${x.g.giornoSett ? " · " + (GG_LABEL[x.g.giornoSett] || x.g.giornoSett) : ""}</option>`).join("")}</select>` : `<span class="et">nessun giorno</span>`;
  const settPills = Array.from({ length: nSett }, (_, w) => `<button class="btn ${w === s.wk ? "" : "btn-2"}" style="width:auto;padding:6px 11px;font-size:13px" onclick="setAg('wk',${w})">Sett ${w + 1}${(typeof isScaricoIdx === "function" && _agMeso() && isScaricoIdx(_agMeso(), w)) ? " ⬇" : ""}</button>`).join("");
  let corpo;
  if (!mesos.length) corpo = `<div class="card"><p class="et">Nessun mesociclo impostato in ${s.tipo} per questo gruppo. Crealo prima da <b>Programma → ${s.tipo === "palestra" ? "Palestra" : "Pista"}</b>.</p></div>`;
  else if (!sch.length) corpo = `<div class="card"><p class="et">Nessun giorno programmato in questo mesociclo.</p></div>`;
  else if (!canEdit) corpo = `<div class="card"><p class="et">Per i <b>lanciatori</b> la pista (attrezzi, kg, tipi) si modifica dall'editor completo: <b>Programma → Pista → «Programma per» → atleta</b>. Qui puoi sistemare la <b>Palestra</b> (cambia tipo sopra).</p></div>`;
  else {
    const tabFn = s.tipo !== "pista" ? _agTabPal : (s.gruppo === "mezzo" ? _agTabMezzo : _agTabPista);
    // prima chi segue il madre, poi (riquadro GIALLO) chi ha un programma personale
    const ordinati = seguono.concat(personali);
    const cardAtleta = a => {
      const pers = _agHaPersonale(a, s.tipo);
      const hasOv = !!(typeof overrideRighe === "function" && overrideRighe(a, s.tipo, s.mi, s.gi, s.wk));
      const badge = pers
        ? `<span class="et" style="color:#b45309">◆ programma personale${hasOv ? " · ✏️ ritoccato" : ""}</span>`
        : (hasOv ? `<span class="et" style="color:var(--blu)">✏️ personalizzato</span>` : `<span class="et" style="color:var(--txt3)">come il madre</span>`);
      const stile = pers ? ' style="border-color:rgba(240,168,60,.55);background:rgba(240,168,60,.06)"' : "";
      const _nS = (typeof _agNSett === "function") ? _agNSett() : 4;
      let _fwd = ""; for (let k = s.wk + 1; k < _nS; k++) _fwd += `<option value="${k}">fino alla Sett. ${k + 1}</option>`;
      const copiaSel = `<select class="ag-copia" onchange="copiaAgScegli('${a.id}',this.value);this.value='';" title="Copia questa settimana su più settimane del giorno"><option value="">⧉ copia su…</option><option value="all">tutte le settimane</option>${_fwd}</select>`;
      return `<div class="card"${stile}>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap">
          <p style="font-weight:600;font-size:14px;margin:0">${a.nome} ${badge}</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${s.wk > 0 ? (s.tipo === "palestra"
              ? `<button class="btn btn-2" style="width:auto;padding:5px 9px;font-size:12px" onclick="copiaAgPesi('${a.id}')" title="Copia i PESI della settimana precedente, solo dove non c'è %. Serie, rip. e % non si toccano.">📋 copia pesi ←</button>`
              : `<button class="btn btn-2" style="width:auto;padding:5px 9px;font-size:12px" onclick="copiaAgDaPrec('${a.id}')" title="Riporta qui il lavoro della settimana precedente, poi ritocca">📋 ← sett. prec.</button>`) : ""}
            ${copiaSel}
            ${hasOv ? `<button class="btn btn-2" style="width:auto;padding:5px 9px;font-size:12px" onclick="ripristinaAg('${a.id}')">↺ ${pers ? "suo prog." : "madre"}</button>` : ""}
          </div>
        </div>${tabFn(a)}</div>`;
    };
    const cards = ordinati.length ? ordinati.map(cardAtleta).join("") : `<div class="card"><p class="et">Nessun atleta in questo gruppo.</p></div>`;
    const dl = (typeof _datalistEsercizi === "function" && typeof _eserciziSala === "function" && s.tipo === "palestra") ? _datalistEsercizi("dl-pal-g", _eserciziSala()) : "";
    corpo = cards + dl;
  }
  const notaPal = (canEdit && sch.length) ? `<p class="et" style="margin:0 0 4px;color:var(--txt3)">💡 ${s.tipo === "palestra"
    ? `Con <b>«📋 copia pesi ←»</b> (dalla Settimana 2) riporti i <b>pesi</b> della settimana prima <b>solo dove non c'è la %</b> (la % resta calcolata dal madre; serie e ripetizioni non si toccano): poi ti basta <b>alzare i carichi</b>.`
    : `Con <b>«📋 ← sett. prec.»</b> (dalla Settimana 2) riporti il lavoro della settimana prima, poi ritocchi.`} Con <b>«⧉ copia su…»</b> scegli se copiare questa settimana su <b>tutte</b> o solo fino a una certa settimana.</p>` : "";
  const copiaTuttiBtn = (canEdit && sch.length && s.wk > 0) ? `<button class="btn btn-2" style="width:auto;padding:6px 11px;font-size:12px;margin-top:8px" onclick="${s.tipo === "palestra" ? "copiaAgPesiTutti()" : "copiaAgDaPrecTutti()"}" title="${s.tipo === "palestra" ? "Copia i pesi (senza %) della settimana precedente, per tutti gli atleti" : "Riporta la settimana precedente in questa, per tutti gli atleti"}">📋 ${s.tipo === "palestra" ? `Copia i pesi della Settimana ${s.wk} in tutti` : `Copia la Settimana ${s.wk} in tutti`} → poi ritocco</button>` : "";
  return `<button class="indietro" onclick="vai('adatta')">‹ Indietro</button>
    <div class="card"><h3>Adatta di gruppo</h3>
      <p class="et" style="margin-top:2px">Scegli <b>gruppo · tipo · mesociclo · giorno · settimana</b>: sotto compaiono <b>tutti gli atleti</b> con quel lavoro, uno per riga. Chi ha un <b style="color:#b45309">programma personale</b> è nel riquadro <b style="color:#b45309">giallo</b>. Modifica carichi/esercizi di ognuno (override personale, non tocca il madre). Si salva da solo.</p></div>
    <div class="card" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="et" style="margin:0 4px 0 0">Gruppo:</span>${grpBtns}</div>
    ${tipoTab}
    <div class="card">
      <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end">
        <div><label class="lab">Mesociclo</label><div style="margin-top:4px">${mesoSel}</div></div>
        <div><label class="lab">Giorno</label><div style="margin-top:4px">${giornoSel}</div></div>
      </div>
      <div style="margin-top:10px"><label class="lab">Settimana</label><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">${settPills}</div></div>
      ${copiaTuttiBtn}
    </div>
    ${notaPal}
    ${corpo}`;
}

// ---------- TAPPA 4: allenamenti SVOLTI da un atleta (cronologia) ----------
function apriSeduteSvolte(id) { S.sedSvolte = id; disegna(); window.scrollTo(0, 0); }
function chiudiSeduteSvolte() { S.sedSvolte = null; disegna(); window.scrollTo(0, 0); }
// card di UN allenamento svolto (condivisa coach + atleta): mostra tempi/misure, RPE e "non chiuse"
function _cardSvolta(sv, opts) {
  // data con il giorno della settimana: es. "Lunedì 21 settembre"
  const dl = v => { if (typeof dataLunga === "function") { const s = dataLunga(v); return s ? s.charAt(0).toUpperCase() + s.slice(1) : v; } return typeof fmtDataAnno === "function" ? fmtDataAnno(v) : v; };
  const d = sv.dati || {};
  // allenamento EXTRA (in più) segnato dall'atleta: corsa (mezzofondo) o pista/palestra (velocisti/lanciatori)
  if (sv.tipo === "extra") {
    const inf = (typeof _extraInfo === "function") ? _extraInfo(sv) : { icona: "➕", titolo: "Allenamento in più", riga: "", dettaglio: [] };
    const d = sv.dati || {};
    const testa = [];
    if (d.km != null && d.km !== "") testa.push(`<b>${d.km} km</b>`);
    if (d.dislivello != null && d.dislivello !== "") testa.push(`${d.dislivello} m D+`);
    if (sv.durata_min) testa.push(`~${sv.durata_min}′`);
    const dett = (inf.dettaglio && inf.dettaglio.length)
      ? `<div style="margin-top:6px">${inf.dettaglio.map(r => `<div class="et" style="margin:2px 0">• ${r}</div>`).join("")}</div>`
      : (inf.riga ? `<p class="et" style="margin-top:6px">${inf.riga}</p>` : "");
    return `<div class="card" style="border-color:rgba(124,194,67,.5)">
      <div style="display:flex;justify-content:space-between;align-items:baseline">
        <h3 style="font-size:16px">${dl(sv.data)} · ${inf.icona} ${inf.titolo} <span class="et" style="font-weight:400">· in più</span></h3>
        <span class="et">${sv.rpe != null ? "RPE " + sv.rpe : ""}</span></div>
      ${testa.length ? `<p class="et" style="margin-top:6px">${testa.join(" · ")}</p>` : ""}
      ${dett}
      ${!(opts && opts.conFc) && typeof _fcExtraRiga === "function" ? _fcExtraRiga(sv) : ""}
    </div>`;
  }
  const esito = it => {
    const parts = [];
    if (it.rpe != null && it.rpe !== "") parts.push(`RPE ${it.rpe}`);
    if (it.nonCompletato) parts.push(`⛔ non chiuso${it.serieFatte != null ? ` (${it.serieFatte}${it.repFatte != null ? "×" + it.repFatte : ""})` : ""}${it.notaAtleta ? " — " + it.notaAtleta : ""}`);
    return parts.length ? `<div class="et" style="color:${it.nonCompletato ? "var(--rosso)" : "var(--txt3)"}">${parts.join(" · ")}</div>` : "";
  };
  const riga = (titolo, meta, sub, valore, col, it) =>
    `<div class="riga" style="align-items:baseline"><div style="flex:1;min-width:0"><b>${titolo}</b>${meta ? ` <span class="et">${meta}</span>` : ""}
      ${sub ? `<div class="et">${sub}</div>` : ""}${esito(it)}</div>${valore ? `<b style="color:${col || "var(--txt2)"}">${valore}</b>` : ""}</div>`;
  let corpo = "";
  if (sv.tipo === "pista") {
    corpo = (d.elementi || []).map(e => {
      // segment run: corri a tempo, metri misurati per intervallo (il migliore è il più lungo)
      if (e.seg) {
        const mis = (e.misureSeg || []).filter(v => v != null);
        const tot = mis.reduce((a, b) => a + Number(b), 0), best = mis.length ? Math.max.apply(null, mis) : null;
        return riga(`🏁 ${e.contenuto || "Segment run"}`, `${e.segSec}s × ${e.intervalli || mis.length}`, mis.length ? `metri ${mis.join(" · ")}` : "—", tot ? tot + " m" : "", "var(--blu)", e);
      }
      // fartlek: blocchi veloce/piano, metri misurati per blocco
      if (e.fk) {
        const bl = (e.fkBlocchi || []), con = bl.filter(b => b && b.metri != null);
        const tot = con.reduce((a, b) => a + Number(b.metri), 0);
        const dett = con.length ? con.map(b => `${b.tipo === "veloce" ? "▲" : "▽"}${b.sec}s ${b.metri}m`).join(" · ") : "—";
        return riga(`🔀 ${e.contenuto || "Fartlek"}`, `${bl.length} blocchi`, dett, tot ? tot + " m" : "", "var(--ambra,#e6a83c)", e);
      }
      // scala di distanze (40-50-60 × n): tempi raggruppati per distanza
      if (e.scala && Array.isArray(e.distanze)) {
        const perD = {};
        (e.tempi || []).forEach((t, i) => { if (t == null) return; const d = Number(e.distanze[i]); (perD[d] = perD[d] || []).push(Number(t)); });
        const dett = Object.keys(perD).map(d => `${d}m: ${perD[d].map(t => t.toFixed(2)).join("·")}`).join(" · ") || "—";
        const titolo = (e.contenuto ? String(e.contenuto).replace(/&/g, "&amp;").replace(/</g, "&lt;") : "") || `${e.blocchi}×(${(e.scala || []).join("-")})`;
        return riga(titolo, `${e.blocchi}×(${(e.scala || []).join("-")}) m`, dett, "", "var(--txt2)", e);
      }
      // SALTI (saltatori): n° salti + misure facoltative (la migliore è la più lunga)
      if (e.salti) {
        const f = (e.misureSalti || []).filter(v => v != null), best = f.length ? Math.max(...f) : null;
        const tit = e.contenuto ? String(e.contenuto).replace(/&/g, "&amp;").replace(/</g, "&lt;") : "Salti";
        return riga(`🦘 ${tit}`, `${e.ripetute} salti${e.rincorsa ? " · rincorsa " + String(e.rincorsa).replace(/</g, "&lt;") : ""}`, f.length ? "misure " + f.map(m => Number(m).toFixed(2)).join(" · ") : "", best != null ? best.toFixed(2) + " m" : "", "var(--blu)", e);
      }
      // CORSA dei lanciatori: n × metri con i tempi (sprint)
      if (e.corsa) {
        const f = (e.tempi || []).filter(v => v != null), best = f.length ? Math.min(...f) : null;
        return riga(`🏃 ${e.mezzo || "Corsa"}`, `${e.ripetute}×${e.distanza} m`, f.length ? "tempi " + f.map(t => Number(t).toFixed(2)).join(" · ") : "", best != null ? best.toFixed(2) : "", "var(--verde)", e);
      }
      // lanci: misure in metri (il migliore è il più lungo)
      if (e.misure && e.misure.length) {
        const f = e.misure.filter(v => v != null), best = f.length ? Math.max(...f) : null;
        return riga(e.mezzo || "Lanci", e.lanci ? e.lanci + " lanci" : "", f.length ? "misure " + f.map(m => Number(m).toFixed(2)).join(" · ") : "—", best != null ? best.toFixed(2) + " m" : "", "var(--verde)", e);
      }
      const isMezzo = !!e.mezzo, cont = e.min != null && Number(e.min) > 0;
      if (cont) {
        const b = (typeof _fcContinuiSv === "function") ? _fcContinuiSv(sv.atleta_id, sv.data, d.elementi)[(d.elementi || []).indexOf(e)] : null;
        const mf = b ? Math.max(1, Math.round(b.durata / 60)) : e.minFatti;
        return riga(`${mf != null ? mf : e.min}′ ${e.mezzo || "continuo"}`, mf != null && mf !== Number(e.min) ? `previsti ${e.min}′` : "", b ? `⌚ ${_fcKm(b.dist)} · ${_fcPassoTxt(_fcPasso(b.durata, b.dist))}${b.hrMedia != null ? " · FC media " + b.hrMedia : ""}` : "", "", "", e);
      }
      const f = (e.tempi || []).filter(v => v != null);
      const fmtT = t => (isMezzo || Number(t) >= 60) && typeof _mzMMSSc === "function" ? _mzMMSSc(Number(t)) : Number(t).toFixed(2);
      const tstr = f.length ? f.map(fmtT).join(" · ") : "—", best = f.length ? Math.min(...f) : null;
      const col = (best != null && e.target != null) ? (best <= e.target ? "var(--verde)" : "var(--rosso)") : "var(--txt2)";
      const bestStr = best != null ? fmtT(best) : "";
      const contTxt = e.contenuto ? String(e.contenuto).replace(/&/g, "&amp;").replace(/</g, "&lt;") : "";
      const titolo = contTxt || `${e.ripetute}×${e.distanza} m`;
      const metaR = [contTxt ? `${e.ripetute}×${e.distanza} m` : "", e.percentuale ? e.percentuale + "%" : ""].filter(Boolean).join(" · ");
      return riga(titolo, metaR, `tempi ${tstr}${e.target != null ? ` · obiettivo ${Number(e.target).toFixed(2)}` : ""}`, bestStr, col, e);
    }).join("");
  } else {
    corpo = (d.esercizi || []).map(x => {
      const f = (x.vbt || []).filter(v => v != null), vmed = f.length ? f.reduce((s, v) => s + v, 0) / f.length : null;
      const pw = (x.pesoFatto != null && x.pesoFatto !== "") ? x.pesoFatto : x.peso;   // peso usato dall'atleta se segnato
      const meta = `${x.serie || "?"}×${x.rep || "?"}${pw ? ` @${pw} kg${(x.pesoFatto != null && x.pesoFatto !== "") ? " (usato)" : ""}` : ""}`;
      const titoloEs = (x.ss ? `🔗${x.ss} ` : "") + x.nome;
      return riga(titoloEs, meta, vmed != null ? `VBT ${vmed.toFixed(2)} m/s${x.vbtTarget ? ` · target ${x.vbtTarget}` : ""}` : "", "", "", x);
    }).join("");
  }
  return `<div class="card">
    <div style="display:flex;justify-content:space-between;align-items:baseline">
      <h3 style="font-size:16px">${dl(sv.data)} · ${sv.tipo === "pista" ? "Pista" : "Palestra"}${sv.giorno ? " · g" + sv.giorno : ""}${sv.tipo === "pista" && sv.atleta_id && DEMO.fcSedute && DEMO.fcSedute[sv.atleta_id] && DEMO.fcSedute[sv.atleta_id][sv.data] ? ` <span title="frequenza cardiaca caricata" style="font-size:13px">❤️</span>` : ""}</h3>
      <span class="et">${sv.durata_min ? sv.durata_min + "′" : ""}${sv.rpe ? " · RPE " + sv.rpe : ""}</span></div>
    ${sv.fastidi ? `<p class="et" style="color:var(--rosso);margin-top:4px">⚠ fastidio segnalato</p>` : ""}
    <div style="margin-top:8px">${corpo || `<span class="et">Nessun dato inserito.</span>`}</div>
    ${typeof _riepFc === "function" ? _riepFc(sv.atleta_id, sv) : ""}
    ${d.notaSessione ? `<div style="margin-top:8px;padding:9px 11px;border-radius:10px;background:var(--blu-bg);border:1px solid rgba(77,154,255,.3)"><p class="et" style="margin:0 0 3px;color:var(--blu)">💬 Sensazioni dell'atleta</p><p style="margin:0;font-size:14px;line-height:1.5">${String(sv.dati.notaSessione).replace(/</g, "&lt;")}</p></div>` : ""}
  </div>`;
}
function vistaSeduteSvolte() {
  const a = DEMO.atleti.find(x => x.id === S.sedSvolte);
  if (!a) { S.sedSvolte = null; return typeof vistaAtletaDettaglio === "function" ? vistaAtletaDettaglio() : ""; }
  const lista = (((DEMO.seduteSvolte || {})[a.id]) || []).slice().sort((x, y) => x.data < y.data ? 1 : -1);
  // ogni card è toccabile → riapre la seduta dell'atleta per correggere pesi / tempi / RPE
  const cards = lista.map(sv => sv.tipo === "extra"
    ? `<div style="cursor:pointer" onclick="vediExtra('${a.id}','${sv.data}',${typeof _extraIdx === "function" ? _extraIdx(a.id, sv) : 0})">${_cardSvolta(sv)}</div>`   // in più: si apre in sola lettura (con la FC)
    : `<div style="cursor:pointer" onclick="apriSedutaSvoltaCoach('${a.id}','${sv.data}','${sv.tipo}',${sv.giorno != null ? sv.giorno : "null"})">${_cardSvolta(sv)}</div>`).join("");
  return `<button class="indietro" onclick="chiudiSeduteSvolte()">‹ Torna all'atleta</button>
    <div class="card"><h3>Allenamenti svolti · ${a.nome}</h3>
      <p class="et" style="margin-top:2px">Cosa ha davvero fatto, dal più recente${lista.length ? ` · ${lista.length} sedute` : ""}. <b>Tocca una seduta</b> per correggere pesi, tempi o RPE.</p></div>
    ${cards || `<div class="card"><p class="et">Nessun allenamento chiuso ancora da ${a.nome}. Compaiono qui quando l'atleta chiude una seduta.</p></div>`}`;
}
// riapre la seduta svolta di UN atleta specifico (dal coach), rigenerandola col programma + i dati inseriti
function apriSedutaSvoltaCoach(atletaId, dataISO, tipo, giorno) {
  const a = (DEMO.atleti || []).find(x => x.id === atletaId);
  if (!a) return;
  const sd = (typeof seduteDelGiorno === "function") ? seduteDelGiorno(dataISO, false, a) : [];
  const s = sd.find(x => x.tipo === tipo && (giorno == null || x.giorno === giorno)) || sd.find(x => x.tipo === tipo);
  if (!s) { alert("Questo allenamento non è più modificabile (il programma di quel giorno è cambiato). I dati salvati restano comunque visibili qui."); return; }
  if (typeof apriSeduta === "function") apriSeduta(s.id); else { S.seduta = s.id; disegna(); }
}

// ---------- monitoraggio: SCREENING (performance + carico) settimana / mesociclo ----------
let screeningState = { atletaRif: "" };
function setScreeningAtleta(id) { screeningState.atletaRif = id; disegna(); }

// commento automatico dello screening: presenza, volume, tempi, RPE, prontezza, carico, VBT — con avviso "pochi dati"
function _commentoScreening(atleta, giorni, ctx) {
  if (!atleta) return "";
  const id = atleta.id;
  const oggiS = oggiISO();
  const dalS = ctx.dalS || isoDiData(new Date(Date.now() - giorni * 86400000));
  const prog = (typeof contaProgrammate === "function") ? contaProgrammate(atleta, dalS, oggiS) : 0;
  const sedute = ctx.sedute, m = ctx.m || {};
  const isMezzo = (typeof gruppoDi === "function") && gruppoDi(atleta) === "mezzo";
  // la % ha senso solo se il programma copre tutto il periodo: se i svolti superano i previsti,
  // vuol dire che per parte del periodo il programma non c'è (es. blocco riscritto) → niente % ingannevole.
  const progOk = prog >= sedute;
  const pct = (prog > 0 && progOk) ? Math.round(sedute / prog * 100) : null;
  const perido = giorni <= 7 ? "questa settimana" : "nel mesociclo";
  const bits = [];
  if (sedute === 0) bits.push(`Nessun allenamento svolto ${perido}${prog > 0 ? ` (ne erano previsti ${prog})` : ""}.`);
  else {
    if (pct != null) bits.push(`Presenza <b>${sedute}/${prog}</b> ${perido} (${pct}%${pct >= 85 ? ", ottima costanza" : pct >= 70 ? ", buona" : ", sotto l'obiettivo"}).`);
    else bits.push(`<b>${sedute}</b> allenament${sedute === 1 ? "o" : "i"} svolt${sedute === 1 ? "o" : "i"} ${perido}.`);
    if (isMezzo) { const km = (typeof kmFattiPeriodo === "function") ? kmFattiPeriodo(atleta, dalS, oggiS) : 0; if (km) bits.push(`Volume <b>${km} km</b> di corsa.`); }
    else if (ctx.volume) bits.push(`Volume pista <b>${ctx.volume >= 1000 ? (ctx.volume / 1000).toFixed(1) + " km" : ctx.volume + " m"}</b>.`);
    // distanze percorse seduta per seduta e come stanno andando (dalle ripetute cronometrate)
    const perSess = {};
    (DEMO.pistaLog || []).filter(l => l.atletaId === id && l.data >= dalS && l.data <= oggiS && l.volume).forEach(l => { perSess[l.data] = (perSess[l.data] || 0) + l.volume; });
    const vv = Object.keys(perSess).sort().map(k => perSess[k]);
    if (vv.length >= 2) {
      const fk = mt => mt >= 1000 ? (Math.round(mt / 100) / 10) + " km" : Math.round(mt) + " m";
      const primo = vv[0], ultimo = vv[vv.length - 1], media = vv.reduce((s, x) => s + x, 0) / vv.length;
      const tr = ultimo > primo * 1.05 ? "in aumento ⬆" : ultimo < primo * 0.95 ? "in calo ⬇" : "stabili";
      bits.push(`Distanze per seduta ${tr} (dalla prima ${fk(primo)} all'ultima ${fk(ultimo)}, media ${fk(media)}).`);
    }
    if (ctx.distLen > 0) bits.push(`Tempi ${ctx.mig > ctx.peg ? "in miglioramento 🟢" : ctx.peg > ctx.mig ? "in calo 🔴" : "stabili 🟡"}${isMezzo && typeof _notaTempiMezzo === "function" && _notaTempiMezzo(id) ? " (" + _notaTempiMezzo(id) + ")" : ""}.`);
    else if (isMezzo && typeof _notaTempiMezzo === "function" && _notaTempiMezzo(id)) bits.push(`Tempi: ${_notaTempiMezzo(id)}.`);
    if (ctx.avgRpe != null) bits.push(`RPE medio <b>${ctx.avgRpe.toFixed(1)}</b>${ctx.avgRpe >= 8 ? " (carico percepito alto 🥵)" : ctx.avgRpe <= 4 ? " (leggero)" : " (nella norma)"}.`);
    if (m.prontezza && m.prontezza !== "—") { const p = parseFloat(m.prontezza); bits.push(`Prontezza <b>${m.prontezza}</b>${!isNaN(p) ? (p >= 3.5 ? " (buona)" : p >= 2.5 ? " (media)" : " (bassa ⚠)") : ""}.`); }
    if (m.acwr && m.acwr !== "—") { const ac = parseFloat(m.acwr); bits.push(`Carico ACWR <b>${m.acwr}</b>${!isNaN(ac) ? (ac > 1.5 ? " (in salita rapida ⚠)" : ac >= 0.8 && ac <= 1.3 ? " (ottimale)" : ac < 0.8 ? " (in calo)" : "") : ""}${m.forma ? `, forma ${m.forma}` : ""}.`); }
    if (ctx.dVbt != null) bits.push(`VBT ${ctx.dVbt >= 0 ? "in aumento" : "in calo"} (${ctx.dVbt >= 0 ? "+" : ""}${ctx.dVbt.toFixed(2)} m/s).`);
  }
  // --- VERDETTO D'INSIEME: l'atleta sta migliorando? (confronto col periodo precedente di pari durata) ---
  const _1g = 86400000;
  const giorniWin = Math.max(1, Math.round((new Date(oggiS + "T00:00:00") - new Date(dalS + "T00:00:00")) / _1g));
  const prevDal = isoDiData(new Date(new Date(dalS + "T00:00:00").getTime() - giorniWin * _1g));
  const svAll = (DEMO.seduteSvolte && DEMO.seduteSvolte[id]) || [];
  const prevSed = svAll.filter(s => s.tipo !== "extra" && s.data >= prevDal && s.data < dalS).length;
  let score = 0; const perche = [];
  if (ctx.distLen > 0) { if (ctx.mig > ctx.peg) { score++; perche.push("tempi in miglioramento"); } else if (ctx.peg > ctx.mig) { score--; perche.push("tempi in calo"); } }
  if (ctx.dVbt != null) { if (ctx.dVbt >= 0.03) { score++; perche.push("velocità (VBT) in aumento"); } else if (ctx.dVbt <= -0.03) { score--; perche.push("velocità (VBT) in calo"); } }
  if (sedute !== prevSed && (sedute > 0 || prevSed > 0)) {
    if (sedute > prevSed) { score += 0.5; perche.push(`più costante del periodo prima (${prevSed}→${sedute} allenamenti)`); }
    else { score -= 0.5; perche.push(`meno costante del periodo prima (${prevSed}→${sedute} allenamenti)`); }
  }
  const _acwrN = parseFloat(m.acwr); if (!isNaN(_acwrN) && _acwrN > 1.5 && m.acwrOk) { score -= 0.5; perche.push("carico in salita rapida (ACWR alto ⚠)"); }
  const _prN = parseFloat(m.prontezza); if (!isNaN(_prN) && _prN < 2.5) { score -= 0.5; perche.push("prontezza bassa ⚠"); }
  const pochiDati = sedute < 6;
  let verd;
  if (pochiDati) verd = { ic: "⏳", txt: "Dati ancora pochi per un giudizio", col: "#7a8496" };
  else if (score >= 1) verd = { ic: "📈", txt: "In miglioramento", col: "#1a7a3a" };
  else if (score <= -1) verd = { ic: "📉", txt: "In calo — da monitorare", col: "#b02a37" };
  else verd = { ic: "➡️", txt: "Sta tenendo (stabile)", col: "#a86800" };
  const nota = pochiDati ? `<p class="et" style="margin:6px 0 0;color:var(--txt3)">⏳ Pochi dati: servono ~4 settimane (≥6 sedute) per un giudizio affidabile su tempi, RPE e carico.</p>` : "";
  return `<div class="card" style="border-color:rgba(77,154,255,.4);background:var(--blu-bg)">
    <p class="et" style="margin:0 0 4px;color:var(--blu);font-weight:600">🧭 Come sta andando (${giorni <= 7 ? "settimana" : "mesociclo"})</p>
    <p style="margin:0 0 6px"><span style="font-weight:700;color:${verd.col}">${verd.ic} ${verd.txt}</span>${perche.length ? ` <span class="et" style="color:var(--txt2)">— ${perche.join(", ")}</span>` : ""}</p>
    <p style="margin:0;font-size:13px;line-height:1.55">${bits.join(" ")}</p>${nota}</div>`;
}
function bloccoScreening(atletaId, giorni, titolo, dalOverride) {
  const atleta = (DEMO.atleti || []).find(x => x.id === atletaId);
  const oggiISO = isoDiData(new Date());
  const dalISO = dalOverride || isoDiData(new Date(Date.now() - giorni * 86400000));
  const inWin = d => d && d >= dalISO && d <= oggiISO;
  const pista = (DEMO.pistaLog || []).filter(l => l.atletaId === atletaId && inWin(l.data));
  const pistaPrima = (DEMO.pistaLog || []).filter(l => l.atletaId === atletaId && l.data < dalISO);
  const vbt = (DEMO.vbtLog || []).filter(l => l.atletaId === atletaId && l.vbtEseguita != null && inWin(l.data));
  const vbtPrima = (DEMO.vbtLog || []).filter(l => l.atletaId === atletaId && l.vbtEseguita != null && l.data < dalISO);
  const gare = (DEMO.risultatiGara || []).filter(r => r.atletaId === atletaId && inWin(r.data));

  // presenze REALI del periodo = sedute chiuse (seduta_svolta), non solo quelle con tempi/VBT segnati (no corse extra)
  const sedute = ((DEMO.seduteSvolte || {})[atletaId] || []).filter(sv => sv.tipo !== "extra" && inWin(sv.data)).length;
  const volume = pista.reduce((s, x) => s + (x.volume || 0), 0);
  const dist = [...new Set(pista.map(x => x.distanza))].sort((a, b) => a - b);
  let mig = 0, peg = 0;
  const righeTempi = dist.map(d => {
    const win = pista.filter(x => x.distanza === d).map(x => x.tempo).filter(t => t > 0);
    const prima = pistaPrima.filter(x => x.distanza === d).map(x => x.tempo).filter(t => t > 0);
    const best = win.length ? Math.min(...win) : null, bestPrima = prima.length ? Math.min(...prima) : null;
    const delta = (best != null && bestPrima != null) ? best - bestPrima : null;
    if (delta != null) { if (delta < 0) mig++; else if (delta > 0) peg++; }
    const col = delta == null ? "var(--txt3)" : delta < 0 ? "var(--verde)" : delta > 0 ? "var(--rosso)" : "var(--txt2)";
    return `<tr><td>${d} m</td><td class="pauto">${best != null ? (typeof fmtTempoPista === "function" ? fmtTempoPista(best, atleta) : best.toFixed(2)) : "—"}</td><td style="color:${col}">${delta != null ? (delta > 0 ? "+" : "") + delta.toFixed(2) + " s" : "—"}</td></tr>`;
  }).join("");
  const vMedia = vbt.length ? vbt.reduce((s, x) => s + x.vbtEseguita, 0) / vbt.length : null;
  const vPrima = vbtPrima.length ? vbtPrima.reduce((s, x) => s + x.vbtEseguita, 0) / vbtPrima.length : null;
  const dVbt = (vMedia != null && vPrima != null) ? vMedia - vPrima : null;
  const m = (DEMO.mon || {})[atletaId] || {};
  // RPE medio del periodo (sedute chiuse, no extra) per il commento automatico
  const svRpe = ((DEMO.seduteSvolte || {})[atletaId] || []).filter(sv => sv.tipo !== "extra" && inWin(sv.data) && sv.rpe != null);
  const avgRpe = svRpe.length ? svRpe.reduce((s, sv) => s + Number(sv.rpe), 0) / svRpe.length : null;
  const commento = (typeof _commentoScreening === "function") ? _commentoScreening(atleta, giorni, { sedute, volume, mig, peg, distLen: dist.length, dVbt, m, avgRpe, dalS: dalISO, isMeso: !!dalOverride }) : "";

  const perf = sedute === 0 ? "🕓 nessun allenamento nel periodo"
    : dist.length === 0 ? `✅ ${sedute} allenament${sedute === 1 ? "o" : "i"} svolt${sedute === 1 ? "o" : "i"} (nessun tempo cronometrato)`
      : mig > peg ? "🟢 tempi in miglioramento" : peg > mig ? "🔴 tempi in calo" : "🟡 tempi stabili";
  const caricoTxt = m.acwr ? `ACWR ${m.acwr} · forma ${m.forma || "—"} · prontezza ${m.prontezza || "—"}` : "—";

  return `${commento}<div class="card">
    <div style="display:flex;justify-content:space-between;align-items:baseline">
      <p class="et" style="margin:0">${titolo}</p><span class="et">${dalOverride ? "dal " + (typeof fmtData === "function" ? fmtData(dalOverride) : dalOverride) : "ultimi " + giorni + " giorni"}</span></div>
    <div style="display:flex;gap:8px;margin:12px 0 4px">
      ${[["Sedute", sedute], ["Volume pista", volume ? (volume >= 1000 ? (volume / 1000).toFixed(1) + " km" : volume + " m") : "—"], ["VBT media", vMedia != null ? vMedia.toFixed(2) : "—"], ["Gare", gare.length]]
        .map(([l, v]) => `<div style="flex:1;background:var(--card2);border-radius:12px;padding:10px 4px;text-align:center"><p class="et" style="margin:0 0 2px">${l}</p><b style="font-size:16px">${v}</b></div>`).join("")}
    </div>
    ${dist.length ? `<p class="et" style="margin:10px 0 4px">Tempi per distanza (best · variazione vs prima)</p>
      <table class="ptab" style="min-width:0"><thead><tr><th>Distanza</th><th>Best</th><th>Δ</th></tr></thead><tbody>${righeTempi}</tbody></table>` : ""}
    ${gare.length ? `<p class="et" style="margin:10px 0 4px">🏁 Gare nel periodo</p>
      <table class="ptab" style="min-width:0"><thead><tr><th>Data</th><th>Prova</th><th>Tempo</th><th>Pos.</th></tr></thead>
      <tbody>${gare.slice().sort((a, b) => (a.data < b.data ? 1 : -1)).map(g => `<tr><td>${typeof fmtDataAnno === "function" ? fmtDataAnno(g.data) : g.data}</td><td>${g.distanza}${g.gara ? " · " + g.gara : ""}</td><td class="pauto">${g.tempo}</td><td>${g.posizione || "—"}</td></tr>`).join("")}</tbody></table>` : ""}
    <p style="margin-top:12px;font-weight:600">${perf}${dVbt != null ? ` · VBT ${dVbt >= 0 ? "+" : ""}${dVbt.toFixed(2)} m/s` : ""}</p>
    <p class="et" style="margin-top:6px">Carico: <b style="color:${typeof colAcwr === "function" && m.acwr ? colAcwr(m.acwr) : "var(--txt2)"}">${caricoTxt}</b></p>
    ${m.alert && m.alert.length ? `<p class="et" style="margin-top:4px">${m.alert.map(a => a[1]).join(" · ")}</p>` : ""}
  </div>`;
}

function vistaScreening() {
  const atl = DEMO.atleti.find(x => x.id === screeningState.atletaRif);
  return `
  <div class="card"><h3>Screening</h3>
    <p class="et" style="margin-top:2px">Come sta andando l'atleta: tempi e ripetute (performance) + carico e freschezza, sulla settimana e sul mesociclo.</p></div>
  <div class="card">
    <label class="lab">Atleta</label>
    <select onchange="setScreeningAtleta(this.value)" style="margin-top:6px">
      <option value="">— scegli —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${screeningState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select>
  </div>
  ${atl ? `<button class="btn btn-2" style="margin-bottom:11px" onclick="apriSeduteSvolte('${atl.id}')">✓ Vedi gli allenamenti svolti da ${atl.nome}</button>
    <p class="sez">Settimana</p>${bloccoScreening(atl.id, 7, "Questa settimana")}
    <p class="sez">Mesociclo</p>${bloccoScreening(atl.id, 28, "Mesociclo attuale", (typeof _mesoInizioAtleta === "function" && _mesoInizioAtleta(atl)) || null)}`
    : `<div class="card"><p class="et">Scegli un atleta per vedere lo screening.</p></div>`}`;
}
