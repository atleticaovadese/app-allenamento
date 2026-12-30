// Programma PISTA — editor delle sedute in pista (fedele al foglio Excel).
// Mesociclo → 4 giorni → 4 settimane. Il coach scrive contenuto/distanza/n°/rec/%vel;
// il TEMPO richiesto e la m/s escono da soli dal PB e dal coefficiente della distanza.
// Tempo = PB × coeff(distanza) / (%vel/100)   ·   m/s = distanza / tempo
// Volume seduta = somma(distanza × n°).

const PISTA_PROFILI = ["60m M", "60m F", "100m M", "100m F", "100m F Master", "200m M", "200m F", "400m"];
const PISTA_COEFF = {
  // profili 60 m: stessa curva velocità dei 100 m, ma RI-RIFERITA ai 60 m (coeff 1.0 a 60) → le % di lavoro
  // si calcolano sul PB dei 60 m. (60m M = curva "100m M" ÷ 0.6565 · 60m F = curva "100m F" ÷ 0.6419)
  "60m M": { 20: 0.4494, 30: 0.6073, 40: 0.7415, 50: 0.8723, 60: 1.0, 70: 1.1279, 80: 1.2574, 90: 1.3887, 100: 1.5232, 120: 1.7805, 150: 2.1709 },
  "60m F": { 20: 0.4387, 30: 0.5928, 40: 0.7303, 50: 0.8666, 60: 1.0, 70: 1.1362, 80: 1.2753, 90: 1.4158, 100: 1.5579, 120: 1.9068, 150: 2.4303 },
  "100m M": { 20: 0.295, 30: 0.3987, 40: 0.4868, 50: 0.5727, 60: 0.6565, 70: 0.7405, 80: 0.8255, 90: 0.9117, 100: 1.0, 120: 1.1689, 150: 1.4252 },
  "100m F": { 20: 0.2816, 30: 0.3805, 40: 0.4688, 50: 0.5563, 60: 0.6419, 70: 0.7293, 80: 0.8186, 90: 0.9088, 100: 1.0, 120: 1.224, 150: 1.56, 180: 1.896, 200: 2.12, 220: 2.2838, 250: 2.592, 300: 3.1057 },
  "100m F Master": { 20: 0.2654, 30: 0.3587, 40: 0.4478, 50: 0.5365, 60: 0.6253, 70: 0.7156, 80: 0.8067, 90: 0.8997, 100: 1.0, 120: 1.1747, 150: 1.4479 },
  "200m M": { 20: 0.149, 30: 0.2013, 40: 0.2471, 50: 0.2913, 60: 0.3364, 70: 0.381, 80: 0.4262, 90: 0.4719, 100: 0.5176, 120: 0.6111, 150: 0.7513, 180: 0.9005, 200: 1.0 },
  "200m F": { 20: 0.1448, 30: 0.1957, 40: 0.2402, 50: 0.2832, 60: 0.3286, 70: 0.3734, 80: 0.4188, 90: 0.4648, 100: 0.5107, 120: 0.6053, 150: 0.7471, 180: 0.8988, 200: 1.0 },
  "400m": { 50: 0.1403, 100: 0.2508, 150: 0.3642, 200: 0.4816, 250: 0.6021, 300: 0.7261, 350: 0.8574, 400: 1.0 }
};

// una riga di pista "conta" (= genera seduta E va nell'aderenza) secondo il gruppo.
// DEVE restare allineata ai filtri dei tre generatori (velocità / mezzo / lanci).
function _rigaValidaPista(r, gruppo) {
  if (!r) return false;
  if (r.fk) return (Array.isArray(r.fkBlocchi) && r.fkBlocchi.length > 0) || !!(r.contenuto && String(r.contenuto).trim());   // fartlek: blocchi veloce/piano a tempo
  if (r.seg) return Number(r.segSec) > 0 || Number(r.n) > 0 || !!(r.contenuto && String(r.contenuto).trim());   // segment run: corri a TEMPO, misuri i metri
  if (gruppo === "lanci") return r.corsa ? (Number(r.n) > 0 && Number(r.dist) > 0) : !!(r.mezzo && Number(r.n) > 0);   // corsa: n × metri
  if (r.salti && gruppo !== "mezzo") return Number(r.n) > 0;   // SALTI (saltatori): conta il n° di salti, la rincorsa è facoltativa
  // mezzo: minuti O distanza (anche serie compatta "2x4x150") O anche solo del testo nel "Contenuto"
  if (gruppo === "mezzo") return Number(r.distanza) > 0 || (typeof _mzSet === "function" && !!_mzSet(r.distanza)) || Number(r.min) > 0 || !!(r.contenuto && String(r.contenuto).trim());
  // scala di distanze (es. 50-60 / 40-50-60): è lavoro esplicito, vale anche senza n° (= 1 blocco)
  if (typeof _scalaDist === "function" && _scalaDist(r.distanza)) return true;
  return !!(r.distanza && Number(r.n) > 0);   // velocità / salti (distanza singola: serve il n°)
}
function rigaVuota() { return { contenuto: "", distanza: "", n: "", rec: "", perc: "" }; }
function settVuota() { return { righe: [rigaVuota()], nota: "" }; }
function giornoVuoto() { return { giornoSett: "", risc: {}, settimane: [settVuota(), settVuota(), settVuota(), settVuota()] }; }

// ===================== GIORNO IN BICI (velocità, mezzofondo, lanci) =====================
// Un giorno intero di bicicletta: righe a TEMPO con tipo di lavoro, zona RPE e battiti (FC).
// La disciplina non cambia: è un giorno "cross-training" (infortunato o lavoro aerobico in bici).
const BICI_TIPI = ["continuo", "fartlek", "progressivo", "salite", "recupero"];
function _biciDefRiga() { return { bici: true, contenuto: "", bMin: "", bTipo: "continuo", bRpe: "", bFc: "", rec: "" }; }
function _giornoPistaCorrente() {
  const p = (typeof pistaInit === "function") ? pistaInit() : null;
  const m = p && p.mesocicli && p.mesocicli[S.pistaMeso];
  return m && m.giorni && m.giorni[S.pistaGiorno];
}
function toggleBiciGiorno() {
  const g = _giornoPistaCorrente(); if (!g) return;
  g.bici = !g.bici;
  if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen();
  if (typeof savePista === "function") savePista();
  disegna(); window.scrollTo(0, 0);
}
function _toggleBiciGiornoHTML(g) {
  const on = !!(g && g.bici);
  return `<label class="check" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)">
    <input type="checkbox" ${on ? "checked" : ""} onchange="toggleBiciGiorno()">
    <span>🚴 <b>Giorno in bici</b> — tutto il giorno diventa bicicletta (minuti · tipo · RPE · battiti). Per l'infortunato o per una seduta aerobica in bici.</span>
  </label>`;
}
function biciAddRiga(s) {
  const g = _giornoPistaCorrente(); if (!g || !g.settimane || !g.settimane[s]) return;
  (g.settimane[s].righe = g.settimane[s].righe || []).push(_biciDefRiga());
  if (typeof savePista === "function") savePista(); disegna();
}
// tutte le settimane del giorno in bici (una card per settimana) — rimpiazza la tabella corsa/lanci
function _settimaneBiciGiorno(m, g, listaSett) {
  const esc = v => String(v == null ? "" : v).replace(/"/g, "&quot;");
  const optSel = (val, arr) => arr.map(x => `<option value="${esc(x)}" ${String(val) === String(x) ? "selected" : ""}>${x}</option>`).join("");
  return listaSett.map((sett, s) => {
    const scar = (typeof isScaricoIdx === "function") ? isScaricoIdx(m, s) : false;
    const nota = (sett.nota || "").trim();
    const righe = (sett.righe || []).map((r, i) => `<tr>
        <td><input value="${esc(r.contenuto)}" placeholder="es. fondo lungo" oninput="setPistaRigaVal(${s},${i},'contenuto',this.value)" style="min-width:120px"></td>
        <td><input inputmode="numeric" value="${esc(r.bMin)}" placeholder="min" oninput="setPistaRigaVal(${s},${i},'bMin',this.value)" style="width:56px;min-width:56px"></td>
        <td><select onchange="setPistaRiga(${s},${i},'bTipo',this.value)">${optSel(r.bTipo || "continuo", BICI_TIPI)}</select></td>
        <td><input inputmode="decimal" value="${esc(r.bRpe)}" placeholder="RPE" oninput="setPistaRigaVal(${s},${i},'bRpe',this.value)" style="width:54px;min-width:54px"></td>
        <td><input value="${esc(r.bFc)}" placeholder="es. 130-150" oninput="setPistaRigaVal(${s},${i},'bFc',this.value)" style="width:90px;min-width:90px"></td>
        <td><input value="${esc(r.rec)}" placeholder="rec" oninput="setPistaRigaVal(${s},${i},'rec',this.value)" style="width:62px;min-width:62px"></td>
        <td><button class="chiudi" style="font-size:14px" onclick="pistaDelRiga(${s},${i})" aria-label="Rimuovi">✕</button></td>
      </tr>`).join("");
    return `<div class="card"${scar ? ' style="border-color:rgba(240,168,60,.45)"' : ""}>
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
        <p style="font-weight:600;font-size:13px;margin:0">Settimana ${s + 1}</p>
        <span class="pill" style="background:rgba(77,154,255,.15);color:var(--blu)">🚴 Bici</span>
        ${scar ? `<span class="pill p-giallo">scarico</span>` : ""}
      </div>
      <div class="p-scroll"><table class="ptab pista-w">
        <thead><tr><th>Contenuto / focus</th><th>Min</th><th>Tipo</th><th>RPE</th><th>Battiti (FC)</th><th>Rec</th><th></th></tr></thead>
        <tbody>${righe}</tbody>
      </table></div>
      <div style="margin-top:8px"><button class="btn btn-2" style="width:auto;padding:8px 14px" onclick="biciAddRiga(${s})">＋ riga</button></div>
      <button class="btn btn-2" style="margin-top:8px;text-align:left;font-size:13px" onclick="apriNotaSeduta(${s})">📋 ${nota ? "Focus: " + (nota.length > 42 ? nota.slice(0, 42) + "…" : nota) : "Focus del giorno (lo vede l'atleta)"}</button>
    </div>`;
  }).join("");
}

// ===================== SUPERFICIE strada / trail (mezzofondo) =====================
// Flag per giorno: pista/campo · strada · trail. Se strada/trail → dislivello D+/D- (obiettivo del coach,
// oppure lasciati vuoti e segnati dall'atleta a fine seduta col resoconto del percorso — Parte 2).
function setSuperficieGiorno(val) {
  const g = _giornoPistaCorrente(); if (!g) return;
  g.superficie = val || "";
  if (typeof savePista === "function") savePista();
  disegna();
}
function setDislivelloGiorno(campo, val) {
  const g = _giornoPistaCorrente(); if (!g) return;
  g[campo] = val;   // dPos / dNeg
  if (typeof savePista === "function") savePista();
}
function _trailGiornoHTML(g) {
  const sup = (g && g.superficie) || "";
  const seg = (v, l) => `<button class="btn ${sup === v ? "" : "btn-2"}" style="width:auto;padding:7px 12px" onclick="setSuperficieGiorno('${v}')">${l}</button>`;
  const campi = (sup === "trail" || sup === "strada") ? `<div class="griglia2" style="margin-top:10px">
      <div><label class="lab">Dislivello + (m) <span style="color:var(--txt3)">obiettivo</span></label>
        <input inputmode="numeric" value="${(g.dPos || "")}" placeholder="es. 300" oninput="setDislivelloGiorno('dPos',this.value)" style="margin-top:4px"></div>
      <div><label class="lab">Dislivello − (m)</label>
        <input inputmode="numeric" value="${(g.dNeg || "")}" placeholder="es. 300" oninput="setDislivelloGiorno('dNeg',this.value)" style="margin-top:4px"></div>
    </div>
    <p class="et" style="margin-top:6px;color:var(--txt3)">Puoi lasciarli vuoti: a fine allenamento l'atleta segna il dislivello reale e com'era il percorso.</p>` : "";
  return `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)">
    <label class="lab" style="display:block">Superficie</label>
    <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">
      ${seg("", "Pista / campo")}${seg("strada", "🛣 Strada")}${seg("trail", "⛰ Trail")}
    </div>${campi}
  </div>`;
}

// riscaldamento del giorno: 4 COLONNE (mobilità / attivazione / andature / ostacoli) nell'ordine scelto dal coach.
// g.risc = { ordine: [k, ...], mobilita: { on, prot, voci: [...] }, ... }
//   voci = esercizi del giorno, nell'ordine in cui si fanno · prot = routine salvata da cui vengono (se non modificata).
//   Dati vecchi (senza voci): gli esercizi si leggono dalla routine «prot», come prima.
const RISC_TIPI_PISTA = [["attivazione", "Attivazione"], ["mobilita", "Mobilità"], ["andature", "Andature"], ["ostacoli", "Ostacoli"]];
const RISC_ORDINE_DEF = ["mobilita", "attivazione", "andature", "ostacoli"];
const RISC_ICONA = { mobilita: "🧘", attivazione: "🔥", andature: "🏃", ostacoli: "🚧" };
function _riscLab(k) { const x = RISC_TIPI_PISTA.find(t => t[0] === k); return x ? x[1] : k; }
function riscInit(g) {
  if (!g.risc) g.risc = {};
  RISC_TIPI_PISTA.forEach(([k]) => { if (!g.risc[k]) g.risc[k] = { on: false, prot: "" }; });
  return g.risc;
}
// ordine delle colonne del giorno (default: mobilità → attivazione → andature → ostacoli)
function riscOrdine(g) {
  const ok = k => RISC_TIPI_PISTA.some(t => t[0] === k);
  const o = (g && g.risc && Array.isArray(g.risc.ordine)) ? g.risc.ordine.filter((k, i, a) => ok(k) && a.indexOf(k) === i) : [];
  RISC_ORDINE_DEF.forEach(k => { if (o.indexOf(k) < 0) o.push(k); });
  return o;
}
// esercizi di una colonna: quelli scritti nel giorno; per i dati vecchi quelli della routine scelta
function riscVoci(g, k) {
  const c = g && g.risc && g.risc[k];
  if (!c || !c.on) return [];
  if (Array.isArray(c.voci)) return c.voci;
  return (c.prot && DEMO.schede && Array.isArray(DEMO.schede[c.prot])) ? DEMO.schede[c.prot] : [];
}
function _riscNomeCol(c, k) { return (c && c.prot) || _riscLab(k); }
function routineDiTipo(label) {
  const st = DEMO.schedeTipo || {};
  return Object.keys(DEMO.schede || {}).filter(n => (st[n] || "") === label);
}
function giornoCorrente() { return pistaInit().mesocicli[S.pistaMeso].giorni[S.pistaGiorno]; }
// giorno "corrente" per il riscaldamento: pista o palestra, in base alla schermata aperta
function riscGiorno() {
  if (S.vista === "palestra" && typeof palestraInit === "function")
    return palestraInit().mesocicli[S.palMeso].giorni[S.palGiorno];
  return giornoCorrente();
}
function _salvaRisc() { if (typeof salvaCustom === "function") salvaCustom(); }
// ridisegna il foglio tenendo la posizione di scorrimento (lista lunga di esercizi)
function _foglioRidisegna(html, inCima) {
  const f = document.querySelector("#velo .foglio"), top = f ? f.scrollTop : 0;
  mostraFoglio(html);
  const f2 = document.querySelector("#velo .foglio");
  if (f2) f2.scrollTop = inCima ? 0 : top;
}

// ---- foglio: elenco delle 4 colonne (ordine + riassunto) oppure una colonna aperta ----
function apriRiscPista(inCima) {
  const g = riscGiorno(), risc = riscInit(g);
  if (S._riscCol && risc[S._riscCol]) { _foglioRidisegna(_riscColHTML(g, S._riscCol), inCima); return; }
  S._riscCol = null;
  const ord = riscOrdine(g);
  const esc = v => (typeof escH === "function") ? escH(v) : String(v == null ? "" : v);
  const btnFr = (on, txt, fn, tit) => `<button type="button" ${on ? `onclick="${fn}"` : "disabled"} title="${tit}" style="width:30px;height:26px;padding:0;border-radius:7px;border:1px solid var(--line2);background:var(--card2);color:var(--txt);font-size:12px;cursor:${on ? "pointer" : "default"};opacity:${on ? 1 : .3}">${txt}</button>`;
  const cards = ord.map((k, i) => {
    const c = risc[k], voci = riscVoci(g, k), n = voci.length;
    const anteprima = n ? voci.slice(0, 3).map(esc).join(" · ") + (n > 3 ? ` · +${n - 3}` : "") : (c.on ? "solo il nome (nessun esercizio)" : "vuota: tocca per scegliere gli esercizi");
    return `<div class="card" style="padding:10px 12px;margin-bottom:8px;display:flex;gap:10px;align-items:center${n ? ";border-color:rgba(77,154,255,.45)" : ""}">
      <div style="display:flex;flex-direction:column;gap:4px">${btnFr(i > 0, "▲", `riscSpostaCol('${k}',-1)`, "Sposta prima")}${btnFr(i < ord.length - 1, "▼", `riscSpostaCol('${k}',1)`, "Sposta dopo")}</div>
      <div style="flex:1;min-width:0;cursor:pointer" onclick="apriRiscCol('${k}')">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><b style="font-size:15px">${i + 1}. ${RISC_ICONA[k] || ""} ${_riscLab(k)}</b>
          ${n ? `<span class="pill p-blu" style="font-size:11px;padding:1px 7px">${n} esercizi</span>` : ""}
          ${c.prot ? `<span class="et" style="margin:0">routine «${esc(c.prot)}»</span>` : ""}</div>
        <p class="et" style="margin:4px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${anteprima}</p>
      </div>
      <span class="freccia" style="cursor:pointer" onclick="apriRiscCol('${k}')">›</span>
    </div>`;
  }).join("");
  _foglioRidisegna(`
    <div class="foglio-top"><h3>Riscaldamento del giorno</h3>
      <button class="chiudi" onclick="chiudiRiscPista()" aria-label="Chiudi">✕</button></div>
    <p class="et" style="margin-bottom:10px">Tocca una colonna per scegliere gli esercizi (o caricare una routine salvata). Con <b>▲ ▼</b> decidi l'<b>ordine</b>: l'atleta parte dalla colonna n° 1. Le colonne vuote non compaiono.</p>
    ${cards}
    <button class="btn" style="margin-top:6px" onclick="chiudiRiscPista()">✓ Fatto</button>`, inCima);
}
function riscSpostaCol(k, d) {
  const g = riscGiorno(), risc = riscInit(g), o = riscOrdine(g), i = o.indexOf(k), j = i + d;
  if (i < 0 || j < 0 || j >= o.length) return;
  o.splice(i, 1); o.splice(j, 0, k);
  risc.ordine = o; _salvaRisc(); apriRiscPista();
}
function apriRiscCol(k) {
  const g = riscGiorno(), c = riscInit(g)[k];
  if (c && !Array.isArray(c.voci)) c.voci = riscVoci(g, k).slice();   // dati vecchi: copio gli esercizi della routine nel giorno
  S._riscCol = k; S._riscQ = ""; S._riscQR = "";
  apriRiscPista(true);
}
function riscTornaColonne() { S._riscCol = null; apriRiscPista(true); }
function chiudiRiscPista() { S._riscCol = null; chiudiScheda(); disegna(); }

// gruppi di esercizi della libreria per la colonna (+ quelli scritti a mano nelle routine salvate di quel tipo)
function _riscGruppi(k) {
  const lab = _riscLab(k);
  let gr = [];
  try { gr = (typeof eserciziTipo === "function" ? eserciziTipo(lab) : []) || []; } catch (e) { gr = []; }
  const noti = {}; gr.forEach(x => (x.items || []).forEach(it => { noti[it.n] = 1; }));
  const tuoi = [];
  routineDiTipo(lab).forEach(n => (DEMO.schede[n] || []).forEach(v => { const s = String(v).trim(); if (s && !noti[s] && tuoi.indexOf(s) < 0) tuoi.push(s); }));
  if (tuoi.length) gr = gr.concat([{ cat: "✍️ Scritti da te", items: tuoi.map(n => ({ n })) }]);
  return gr;
}
// posizione "di categoria" (per le andature: mobility drills → basic taps → running drills → starting point)
function _riscRank(k) {
  const rank = {};
  _riscGruppi(k).forEach((gr, ci) => (gr.items || []).forEach((it, ii) => { if (rank[it.n] === undefined) rank[it.n] = ci * 1000 + ii; }));
  return v => { if (rank[v] !== undefined) return rank[v]; let b = 1e9; Object.keys(rank).forEach(n => { if (String(v).indexOf(n + " ") === 0 && rank[n] < b) b = rank[n]; }); return b; };
}
function _riscHa(voci, nome) { return voci.findIndex(v => v === nome || String(v).indexOf(nome + " ") === 0); }

function _riscColHTML(g, k) {
  const c = riscInit(g)[k], voci = Array.isArray(c.voci) ? c.voci : [], lab = _riscLab(k);
  const esc = v => (typeof escH === "function") ? escH(v) : String(v == null ? "" : v);
  const ej = v => (typeof escJ === "function") ? escJ(v) : String(v).replace(/'/g, "\\'");
  const mini = "width:28px;height:28px;flex:none;padding:0;border-radius:7px;border:1px solid var(--line2);background:var(--card2);color:var(--txt);font-size:12px;cursor:pointer";
  const righe = voci.map((v, i) => `<div style="display:flex;gap:6px;align-items:center;padding:5px 0;border-bottom:1px solid var(--line)">
      <span class="et" style="margin:0;width:20px;text-align:right;flex:none">${i + 1}.</span>
      <input value="${esc(v)}" onchange="riscColSetVoce(${i},this.value)" title="Puoi aggiungere la dose, es. «2×10» o «20 m»" style="flex:1;min-width:0;padding:7px 9px">
      <button type="button" style="${mini}${i ? "" : ";opacity:.3"}" ${i ? `onclick="riscColSposta(${i},-1)"` : "disabled"} title="Su">▲</button>
      <button type="button" style="${mini}${i < voci.length - 1 ? "" : ";opacity:.3"}" ${i < voci.length - 1 ? `onclick="riscColSposta(${i},1)"` : "disabled"} title="Giù">▼</button>
      <button class="chiudi" style="font-size:14px;flex:none" onclick="riscColTogli(${i})" aria-label="Togli">✕</button>
    </div>`).join("");
  // routine salvate di questo tipo (cerca per nome)
  const st = DEMO.schedeTipo || {};
  const rout = Object.keys(DEMO.schede || {}).filter(n => (st[n] || "") === lab || !st[n]);
  const listaR = rout.map(n => `<div class="rfR" data-n="${esc(n.toLowerCase())}" style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--line)">
      <div style="flex:1;min-width:0"><b>${esc(n)}</b>${c.prot === n ? ' <span class="pill p-blu" style="font-size:10.5px;padding:1px 6px">in uso</span>' : ""}
        <p class="et" style="margin:2px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${(DEMO.schede[n] || []).length} esercizi · ${(DEMO.schede[n] || []).slice(0, 3).map(esc).join(" · ")}</p></div>
      <button class="btn btn-2" style="width:auto;padding:6px 12px;font-size:13px;flex:none" onclick="riscColCarica('${ej(n)}')">Carica</button>
    </div>`).join("");
  // libreria divisa per zona/categoria (tocca per aggiungere/togliere)
  const gruppi = _riscGruppi(k), aperte = S._riscZone || {};
  const zone = gruppi.map((gr, zi) => {
    const scelti = gr.items.filter(it => _riscHa(voci, it.n) >= 0).length;
    const op = !!aperte[k + "|" + gr.cat];
    const items = gr.items.map(it => {
      const on = _riscHa(voci, it.n) >= 0;
      return `<div class="rfE" data-n="${esc(String(it.n).toLowerCase())}" onclick="riscColToggle('${ej(it.n)}')" style="display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid var(--line);cursor:pointer${on ? ";background:var(--blu-bg)" : ""}">
          <span style="font-size:16px;color:${on ? "var(--blu)" : "var(--txt3)"};flex:none">${on ? "☑" : "☐"}</span><span style="flex:1">${esc(it.n)}</span>${it.v ? '<span class="et" style="margin:0;flex:none">▶</span>' : ""}</div>`;
    }).join("");
    return `<div class="rfZ" data-z="${esc(String(gr.cat).toLowerCase())}" style="border:1px solid var(--line);border-radius:10px;margin-bottom:6px;overflow:hidden">
      <div onclick="riscZona('${ej(k + "|" + gr.cat)}')" style="display:flex;align-items:center;gap:8px;padding:9px 10px;cursor:pointer;background:var(--card2)">
        <span style="flex:none">${op ? "▾" : "▸"}</span><b style="flex:1;font-size:13.5px">${esc(gr.cat)}</b>
        ${scelti ? `<span class="pill p-blu" style="font-size:10.5px;padding:1px 6px">${scelti} scelti</span>` : ""}<span class="et" style="margin:0">${gr.items.length}</span></div>
      <div class="rfB" data-op="${op ? 1 : 0}" style="padding:0 8px;display:${op ? "block" : "none"}">${items}</div>
    </div>`;
  }).join("");
  return `
    <div class="foglio-top"><button class="chiudi" onclick="riscTornaColonne()" aria-label="Indietro">‹</button>
      <h3 style="flex:1;text-align:center">${RISC_ICONA[k] || ""} ${lab}</h3>
      <button class="chiudi" onclick="chiudiRiscPista()" aria-label="Chiudi">✕</button></div>

    <div class="card" style="padding:10px 12px;margin-bottom:10px;border-color:rgba(77,154,255,.45)">
      <p style="font-weight:600;margin:0 0 4px">Esercizi di oggi (${voci.length})${c.prot ? ` <span class="et" style="margin:0">· dalla routine «${esc(c.prot)}»</span>` : ""}</p>
      ${voci.length ? righe : `<p class="et" style="margin:6px 0">Ancora nessun esercizio: sceglili dalla libreria qui sotto, carica una routine salvata o scrivili.</p>`}
      <div style="display:flex;gap:8px;margin-top:10px">
        <input id="rcNuova" placeholder="Esercizio non in lista (scrivilo)" style="flex:1" onkeydown="if(event.key==='Enter'){riscColScrivi();}">
        <button class="btn btn-2" style="width:auto;padding:0 16px" onclick="riscColScrivi()">＋</button></div>
      ${voci.length ? `<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center">
        <input id="rcNome" value="${esc(c.prot || "")}" placeholder="Nome routine (es. ${lab} sprint)" style="flex:1;min-width:150px">
        <button class="btn btn-2" style="width:auto;padding:8px 12px" onclick="riscColSalvaRoutine()">💾 Salva routine</button></div>
        <p class="et" style="margin:6px 0 0">Salvala con un nome: la ritrovi in «Routine salvate» e la carichi in un tocco negli altri giorni.</p>
        <button class="btn btn-2" style="width:auto;padding:6px 11px;font-size:12px;margin-top:8px;color:var(--rosso);border-color:rgba(255,107,107,.4)" onclick="riscColSvuota()">🗑 Svuota colonna</button>` : ""}
    </div>

    <p style="font-weight:600;margin:4px 0 6px">📁 Routine salvate · ${lab} (${rout.length})</p>
    ${rout.length ? `${rout.length > 4 ? `<input placeholder="🔍 Cerca una routine" value="${esc(S._riscQR || "")}" oninput="S._riscQR=this.value;_riscFiltraR(this.value)" style="margin-bottom:4px">` : ""}
      <div id="rcRout">${listaR}</div>` : `<p class="et" style="margin:0 0 6px">Nessuna routine di ${lab.toLowerCase()} salvata: costruisci la colonna e premi «💾 Salva routine».</p>`}

    <p style="font-weight:600;margin:16px 0 6px">📚 Libreria · ${lab} <span class="et" style="margin:0">(tocca per aggiungere/togliere)</span></p>
    <input id="rcCerca" placeholder="🔍 Cerca un esercizio" value="${esc(S._riscQ || "")}" oninput="S._riscQ=this.value;_riscFiltra(this.value)" style="margin-bottom:8px">
    <div id="rcLib">${zone || `<p class="et">Nessun esercizio in libreria per questo tipo: scrivili a mano.</p>`}</div>
    <button class="btn" style="margin-top:12px" onclick="riscTornaColonne()">✓ Fatto · torna alle colonne</button>`;
}
// dopo il ridisegno: riapplica le ricerche scritte
function _riscRiapplica() { if (S._riscQ) _riscFiltra(S._riscQ); if (S._riscQR) _riscFiltraR(S._riscQR); }
function _riscFiltra(q) {
  q = String(q || "").trim().toLowerCase();
  document.querySelectorAll("#rcLib .rfZ").forEach(z => {
    let vis = 0;
    const zonaOk = !!q && (z.dataset.z || "").indexOf(q) >= 0;   // cerca anche per zona (es. «torac» → tutta la colonna toracica)
    z.querySelectorAll(".rfE").forEach(e => { const ok = !q || zonaOk || e.dataset.n.indexOf(q) >= 0; e.style.display = ok ? "flex" : "none"; if (ok) vis++; });
    const b = z.querySelector(".rfB");
    z.style.display = (!q || vis) ? "" : "none";
    if (b) b.style.display = q ? (vis ? "block" : "none") : (b.dataset.op === "1" ? "block" : "none");
  });
}
function _riscFiltraR(q) {
  q = String(q || "").trim().toLowerCase();
  document.querySelectorAll("#rcRout .rfR").forEach(e => { e.style.display = (!q || e.dataset.n.indexOf(q) >= 0) ? "flex" : "none"; });
}
function _riscColCambia(azz) {   // dopo ogni modifica: aggiorna on/prot, salva, ridisegna
  const g = riscGiorno(), c = riscInit(g)[S._riscCol];
  if (!c) return;
  c.voci = (c.voci || []).filter(v => String(v).trim());
  c.on = c.voci.length > 0;
  if (azz !== false) c.prot = "";   // modificata → non è più la routine salvata così com'è
  _salvaRisc(); apriRiscPista(); _riscRiapplica();
}
function _riscColVoci() { const c = riscInit(riscGiorno())[S._riscCol]; if (!Array.isArray(c.voci)) c.voci = []; return c.voci; }
function riscZona(key) { S._riscZone = S._riscZone || {}; S._riscZone[key] = !S._riscZone[key]; apriRiscPista(); _riscRiapplica(); }
function riscColToggle(nome) {
  const voci = _riscColVoci(), i = _riscHa(voci, nome);
  if (i >= 0) voci.splice(i, 1);
  else if (S._riscCol === "andature") {   // andature: entrano già al posto giusto (mobility drills → basic taps → running drills → starting point)
    const rk = _riscRank("andature"), r = rk(nome), pos = voci.findIndex(v => rk(v) > r);
    if (pos < 0) voci.push(nome); else voci.splice(pos, 0, nome);
  } else voci.push(nome);
  _riscColCambia();
}
function riscColScrivi() {
  const el = document.getElementById("rcNuova"), v = ((el && el.value) || "").trim();
  if (!v) return;
  _riscColVoci().push(v); _riscColCambia();
}
function riscColSetVoce(i, v) { const voci = _riscColVoci(); if (i < 0 || i >= voci.length) return; voci[i] = String(v || "").trim(); _riscColCambia(); }
function riscColSposta(i, d) { const voci = _riscColVoci(), j = i + d; if (j < 0 || j >= voci.length) return; const x = voci.splice(i, 1)[0]; voci.splice(j, 0, x); _riscColCambia(); }
function riscColTogli(i) { const voci = _riscColVoci(); if (i < 0 || i >= voci.length) return; voci.splice(i, 1); _riscColCambia(); }
function riscColSvuota() { if (typeof confirm === "function" && !confirm("Togliere tutti gli esercizi di questa colonna?")) return; const c = riscInit(riscGiorno())[S._riscCol]; c.voci = []; _riscColCambia(); }
function riscColCarica(nome) {
  const src = DEMO.schede && DEMO.schede[nome];
  if (!Array.isArray(src)) return;
  const c = riscInit(riscGiorno())[S._riscCol];
  if ((c.voci || []).length && c.prot !== nome && typeof confirm === "function" && !confirm(`Sostituire i ${c.voci.length} esercizi di oggi con la routine «${nome}»?`)) return;
  c.voci = src.slice(); c.prot = nome;
  _riscColCambia(false);
}
function riscColSalvaRoutine() {
  const k = S._riscCol, c = riscInit(riscGiorno())[k], voci = (c.voci || []).filter(v => String(v).trim());
  const nome = (((document.getElementById("rcNome") || {}).value) || "").trim();
  if (!voci.length) { alert("Aggiungi almeno un esercizio."); return; }
  if (!nome) { alert("Scrivi il nome della routine."); return; }
  DEMO.schede = DEMO.schede || {}; DEMO.schedeTipo = DEMO.schedeTipo || {};
  if (DEMO.schede[nome] && c.prot !== nome && typeof confirm === "function" && !confirm(`Esiste già una routine chiamata «${nome}». Sostituirla?`)) return;
  DEMO.schede[nome] = voci.slice();
  DEMO.schedeTipo[nome] = _riscLab(k);
  c.prot = nome;
  _riscColCambia(false);
  if (typeof alert === "function") alert(`✓ Routine «${nome}» salvata. La ritrovi qui in «Routine salvate» (e in Programma → Riscaldamento).`);
}

function riscRiassunto(g) {
  const risc = riscInit(g), esc = v => (typeof escH === "function") ? escH(v) : String(v == null ? "" : v);
  const att = riscOrdine(g).filter(k => risc[k].on);
  return att.length ? att.map(k => { const n = riscVoci(g, k).length; return `${_riscLab(k)}${risc[k].prot ? " (" + esc(risc[k].prot) + ")" : n ? " (" + n + ")" : ""}`; }).join(" → ") : "non impostato";
}
// colonne attive del giorno → lista che l'atleta vede nella seduta (ogni voce apribile), nell'ordine scelto.
// Vale per pista velocità, palestra, mezzofondo e lanci (stessa struttura g.risc).
function riscLista(g) {
  const risc = (g && g.risc) || {};
  return riscOrdine(g).filter(k => risc[k] && risc[k].on).map(k => _riscNomeCol(risc[k], k));
}
// esercizi di ogni colonna (per la seduta dell'atleta): { nome colonna: [esercizi] }
function riscVociMap(g) {
  const risc = (g && g.risc) || {}, out = {};
  riscOrdine(g).forEach(k => { if (risc[k] && risc[k].on) out[_riscNomeCol(risc[k], k)] = riscVoci(g, k).slice(); });
  return out;
}

// ---------- pliometria / policoncorrenza (dopo il riscaldamento) — condivisa vel + mezzo + lanci ----------
// Ogni riga: { es, tipo: "balzi"|"lanci", int: "bassa"|"media"|"alta", serie, modo, q, rec }.
// BALZI si contano in contatti a terra (balzi / ostacoli) o in metri; LANCI (palla medica, policoncorrenza) in n° di lanci.
const PLIO_MODI = [["balzi", "balzi"], ["metri", "m"], ["ostacoli", "ostacoli"], ["lanci", "lanci"]];
const PLIO_INT = [["bassa", "Bassa", "#7bc043"], ["media", "Media", "#e6a83c"], ["alta", "Alta", "#e05a5a"]];
function _plioModoLab(m) { const x = PLIO_MODI.find(p => p[0] === m); return x ? x[1] : (m || ""); }
function plioInit(g) { if (!g.plio) g.plio = []; return g.plio; }
function _plioEsc(v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
function _plioNum(v) { const n = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isNaN(n) ? 0 : n; }
// dalla LIBRERIA Pliometria: tipo e intensità tipici dell'esercizio (gruppo 1 = estensivo, 5 = shock, med ball = lanci)
function _plioLibInfo(nome) {
  const lib = (typeof LIBRERIE !== "undefined" && LIBRERIE.pliometria) || [];
  const k = String(nome || "").trim().toLowerCase(); if (!k) return null;
  const x = lib.find(e => String(e.n).toLowerCase() === k); if (!x) return null;
  const g = String(x.g || "");
  if (/med ball|policoncorrenza/i.test(g)) return { tipo: "lanci", int: "media" };
  if (/^1\.|estensiv/i.test(g)) return { tipo: "balzi", int: "bassa" };
  if (/^5\.|shock|intensiv/i.test(g)) return { tipo: "balzi", int: "alta" };
  return { tipo: "balzi", int: "media" };
}
// tipo della riga (le righe vecchie non l'hanno: lo deduco da libreria / nome)
function plioTipo(r) {
  if (!r) return "balzi";
  if (r.tipo === "lanci" || r.tipo === "balzi") return r.tipo;
  if (r.modo === "lanci") return "lanci";
  const i = _plioLibInfo(r.es); if (i) return i.tipo;
  return /lanci|lancio|palla|med\s?ball|throw|toss|scoop|slam/i.test(r.es || "") ? "lanci" : "balzi";
}
function plioInt(r) { if (r && r.int) return r.int; const i = _plioLibInfo(r && r.es); return i ? i.int : ""; }
// volume di una riga: contatti a terra, metri di balzi, lanci
function plioVolRiga(r) {
  const out = { contatti: 0, metri: 0, lanci: 0 };
  if (!r || !r.es) return out;
  const q = _plioNum(r.q); if (!q) return out;
  const tot = (_plioNum(r.serie) || 1) * q;
  if (plioTipo(r) === "lanci") out.lanci = tot;
  else if (r.modo === "metri") out.metri = tot;
  else out.contatti = tot;
  return out;
}
// totali di un elenco di righe (+ contatti per intensità)
function plioTotali(lista) {
  const t = { contatti: 0, metri: 0, lanci: 0, perInt: { bassa: 0, media: 0, alta: 0, "": 0 } };
  (lista || []).forEach(r => { const v = plioVolRiga(r); t.contatti += v.contatti; t.metri += v.metri; t.lanci += v.lanci; t.perInt[plioInt(r) || ""] += v.contatti; });
  return t;
}
function plioTotTxt(t, conInt) {
  const p = [];
  if (t.contatti) {
    const det = conInt ? PLIO_INT.filter(([k]) => t.perInt[k]).map(([k, l]) => l.toLowerCase() + " " + t.perInt[k]) : [];
    p.push(`<b>${t.contatti}</b> contatti${det.length > 1 ? " (" + det.join(" · ") + ")" : det.length === 1 ? " · intensità " + det[0].split(" ")[0] : ""}`);
  }
  if (t.metri) p.push(`<b>${t.metri}</b> m di balzi`);
  if (t.lanci) p.push(`<b>${t.lanci}</b> lanci`);
  return p.join(" · ");
}
function plioRiassunto(g) {
  const p = (g.plio || []).filter(r => r.es);
  if (!p.length) return "non impostata";
  const t = plioTotali(p), tot = plioTotTxt(t, false).replace(/<\/?b>/g, "");
  return p.map(r => r.es).join(" · ") + (tot ? " — " + tot : "");
}
function _plioIntBadge(k) {
  const x = PLIO_INT.find(p => p[0] === k); if (!x) return "";
  return `<span style="display:inline-block;font-size:11px;font-weight:600;padding:1px 7px;border-radius:9px;background:${x[2]}22;color:${x[2]};border:1px solid ${x[2]}55">${x[1]}</span>`;
}
// descrizione di una riga (report / seduta)
function plioTxt(r) {
  const q = (r.q || r.serie) ? (r.serie ? r.serie + "×" : "") + (r.q || "") + " " + _plioModoLab(plioTipo(r) === "lanci" ? "lanci" : r.modo) : "";
  const it = plioInt(r);
  return r.es + (q ? " — " + q.trim() : "") + (it ? " · " + it : "") + (r.rec ? " · rec " + r.rec : "");
}
function apriPlio() {
  const g = riscGiorno(), plio = plioInit(g);   // riscGiorno = giorno attivo (pista o palestra)
  const lib = (typeof LIBRERIE !== "undefined" && LIBRERIE.pliometria) || [];
  const isLanciLib = x => /med ball|policoncorrenza/i.test(String(x.g || ""));
  _datalistEsercizi("plio-balzi", lib.filter(x => !isLanciLib(x)).map(x => x.n));
  _datalistEsercizi("plio-lanci", lib.filter(isLanciLib).map(x => x.n));
  const optInt = sel => `<option value="">—</option>` + PLIO_INT.map(([k, l]) => `<option value="${k}" ${sel === k ? "selected" : ""}>${l}</option>`).join("");
  const optModo = sel => PLIO_MODI.filter(([k]) => k !== "lanci").map(([k]) => `<option value="${k}" ${sel === k ? "selected" : ""}>${k}</option>`).join("");
  const riga = (r, i, tipo) => {
    const it = plioInt(r), col = (PLIO_INT.find(p => p[0] === it) || [])[2];
    return `<tr>
      <td>${_campoEsercizio(r.es, tipo === "lanci" ? "plio-lanci" : "plio-balzi", `setPlioEs(${i},this.value)`, "min-width:130px;width:100%")}</td>
      <td><select onchange="setPlioRiga(${i},'int',this.value)" style="width:88px${col ? ";border-color:" + col + ";color:" + col : ""}">${optInt(it)}</select></td>
      <td><input inputmode="numeric" value="${_plioEsc(r.serie)}" placeholder="n°" oninput="setPlioRigaVal(${i},'serie',this.value)" style="width:52px"></td>
      ${tipo === "lanci" ? `<td class="et" style="text-align:center">lanci</td>` : `<td><select onchange="setPlioRiga(${i},'modo',this.value)" style="width:96px">${optModo(r.modo || "balzi")}</select></td>`}
      <td><input inputmode="numeric" value="${_plioEsc(r.q)}" placeholder="n°" oninput="setPlioRigaVal(${i},'q',this.value)" style="width:58px"></td>
      <td><input value="${_plioEsc(r.rec)}" placeholder="rec" oninput="setPlioRigaVal(${i},'rec',this.value)" style="width:64px"></td>
      <td><button class="chiudi" style="font-size:14px" onclick="plioDelRiga(${i})" aria-label="Rimuovi">✕</button></td>
    </tr>`;
  };
  const sezione = (tipo, titolo, sotto, esempio) => {
    const idx = plio.map((r, i) => i).filter(i => plioTipo(plio[i]) === tipo);
    const t = plioTotali(idx.map(i => plio[i]));
    return `<div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--line)">
      <p style="font-weight:600;margin:0">${titolo}</p>
      <p class="et" style="margin:2px 0 8px">${sotto}<br><i>${esempio}</i></p>
      ${idx.length ? `<div class="p-scroll"><table class="ptab pista-w">
        <thead><tr><th>Esercizio</th><th>Intensità</th><th>Serie</th><th>Conta</th><th>Quantità</th><th>Rec</th><th></th></tr></thead>
        <tbody>${idx.map(i => riga(plio[i], i, tipo)).join("")}</tbody></table></div>` : ""}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px">
        <button class="btn btn-2" style="width:auto;padding:8px 14px" onclick="plioAddRiga('${tipo}')">＋ ${tipo === "lanci" ? "lancio" : "balzo"}</button>
        <span class="et" id="plioTot-${tipo}">${plioTotTxt(t, true) ? "Totale: " + plioTotTxt(t, true) : ""}</span></div>
    </div>`;
  };
  mostraFoglio(`
    <div class="foglio-top"><h3>Pliometria / policoncorrenza</h3>
      <button class="chiudi" onclick="chiudiPlio()" aria-label="Chiudi">✕</button></div>
    <p class="et" style="margin-bottom:4px">Da fare <b>dopo il riscaldamento</b>. I <b>balzi</b> si contano in contatti a terra (o metri), i <b>lanci</b> a parte: così vedi il volume vero di ognuno. Scegli l'esercizio dalla libreria (o scrivilo): l'intensità si mette da sola, la puoi cambiare.</p>
    <details style="margin:0 0 4px"><summary style="cursor:pointer;color:var(--blu);font-size:13px;font-weight:600">ℹ️ Come dosare la pliometria (spiegazione)</summary>${typeof guidaPliometriaHTML === "function" ? guidaPliometriaHTML() : ""}</details>
    ${sezione("balzi", "🦘 Balzi (pliometria)", "Bassa = estensivi (skip, pogo, corda) · Media = balzi orizzontali/verticali, ostacoli · Alta = shock (drop/depth jump).", "Es: Pogo 3×20 balzi bassa · Balzi tra ostacoli 4×8 ostacoli media · Bounding 4×30 m · Drop jump 4×6 alta")}
    ${sezione("lanci", "🏐 Lanci (palla medica / policoncorrenza)", "Si contano i lanci. Bassa = palla leggera, tecnica · Media = lanci esplosivi · Alta = massimali / palla pesante.", "Es: Lancio dorsale 4×5 · Lancio frontale dal petto 3×8 · Slam 3×6")}
    <div class="card" id="plioTot-all" style="margin:14px 0 0;padding:10px 12px">${_plioTotSeduta(plio)}</div>`);
}
// riquadro totale seduta + avvisi di dosaggio
function _plioTotSeduta(plio) {
  const t = plioTotali(plio), txt = plioTotTxt(t, true);
  if (!txt) return `<p class="et" style="margin:0;color:var(--txt3)">Aggiungi balzi o lanci: qui vedi il totale della seduta.</p>`;
  const avviso = t.contatti > 140 ? `<p class="et" style="margin:8px 0 0;color:var(--rosso)">⚠ ${t.contatti} contatti: sopra i ~140 a seduta. Va bene solo se sono quasi tutti a bassa intensità (estensivi).</p>`
    : (t.perInt.alta > 60 ? `<p class="et" style="margin:8px 0 0;color:var(--ambra,#e6a83c)">⚠ ${t.perInt.alta} contatti ad alta intensità: per lo shock di solito si sta sotto i ~40-60.</p>` : "");
  return `<p class="et" style="margin:0">Seduta: ${txt}</p>${avviso}`;
}
// aggiorna i totali SENZA ridisegnare il foglio (così non si perde il campo in cui stai scrivendo)
function _plioAggiornaTot() {
  try {
    const plio = plioInit(riscGiorno());
    ["balzi", "lanci"].forEach(tipo => {
      const el = document.getElementById("plioTot-" + tipo); if (!el) return;
      const txt = plioTotTxt(plioTotali(plio.filter(r => plioTipo(r) === tipo)), true);
      el.innerHTML = txt ? "Totale: " + txt : "";
    });
    const all = document.getElementById("plioTot-all"); if (all) all.innerHTML = _plioTotSeduta(plio);
  } catch (e) { }
}
function plioAddRiga(tipo) {
  tipo = tipo === "lanci" ? "lanci" : "balzi";
  plioInit(riscGiorno()).push({ es: "", tipo, int: "", serie: "", modo: tipo === "lanci" ? "lanci" : "balzi", q: "", rec: "" });
  if (typeof salvaCustom === "function") salvaCustom(); apriPlio();
}
// esercizio scelto: se è in libreria metto l'intensità tipica (solo se non già scelta)
function setPlioEs(i, v) {
  const r = plioInit(riscGiorno())[i]; if (!r) return;
  r.es = v; if (!r.tipo) r.tipo = plioTipo(r);
  const inf = _plioLibInfo(v); if (inf && !r.int) r.int = inf.int;
  if (typeof salvaCustom === "function") salvaCustom(); apriPlio();
}
function plioDelRiga(i) { const p = plioInit(riscGiorno()); if (i >= 0 && i < p.length) p.splice(i, 1); if (typeof salvaCustom === "function") salvaCustom(); apriPlio(); }
function setPlioRiga(i, campo, v) { const r = plioInit(riscGiorno())[i]; if (!r) return; if (!r.tipo) r.tipo = plioTipo(r); r[campo] = v; if (typeof salvaCustom === "function") salvaCustom(); apriPlio(); }
function setPlioRigaVal(i, campo, v) { const r = plioInit(riscGiorno())[i]; if (!r) return; if (!r.tipo) r.tipo = plioTipo(r); r[campo] = v; if (typeof salvaCustom === "function") salvaCustom(); _plioAggiornaTot(); }
function chiudiPlio() { chiudiScheda(); disegna(); }
// blocco pliometria nella seduta dell'atleta (dopo il riscaldamento): balzi e lanci separati, intensità, totali
function bloccoPliometria(s) {
  const p = (s.plio || []).filter(r => r.es);
  if (!p.length) return "";
  const riga = (r, ultimo) => {
    const tipo = plioTipo(r), q = (r.q || r.serie) ? (r.serie ? r.serie + "×" : "") + (r.q || "") + " " + _plioModoLab(tipo === "lanci" ? "lanci" : r.modo) : "";
    return `<div style="padding:6px 0${ultimo ? "" : ";border-bottom:1px solid var(--line)"};display:flex;justify-content:space-between;gap:8px;align-items:baseline">
      <div style="min-width:0"><b>${_plioEsc(r.es)}</b>${q ? ` <span class="et">${_plioEsc(q.trim())}${r.rec ? " · rec " + _plioEsc(r.rec) : ""}</span>` : ""}</div>${_plioIntBadge(plioInt(r))}</div>`;
  };
  const gruppo = (tipo, titolo) => {
    const g = p.filter(r => plioTipo(r) === tipo); if (!g.length) return "";
    return `<p class="et" style="margin:8px 0 2px;font-weight:600">${titolo}</p>${g.map((r, i) => riga(r, i === g.length - 1)).join("")}`;
  };
  const tot = plioTotTxt(plioTotali(p), true);
  return `<div class="card"><p class="et" style="margin-bottom:2px">Pliometria / policoncorrenza (dopo il riscaldamento)</p>
    ${gruppo("balzi", "🦘 Balzi")}${gruppo("lanci", "🏐 Lanci")}
    ${tot ? `<p class="et" style="margin:8px 0 0;color:var(--txt3)">Totale: ${tot}</p>` : ""}</div>`;
}

// Guida alla PLIOMETRIA (spiegazione + come dosarla). Usata nella libreria Pliometria e nella finestra di programmazione.
function guidaPliometriaHTML() {
  const sez = (t, c) => `<div style="margin-top:10px"><p style="font-weight:600;margin:0 0 3px;font-size:13px">${t}</p>${c}</div>`;
  const ul = items => `<ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.6">${items.map(i => `<li>${i}</li>`).join("")}</ul>`;
  return `
    ${sez("Cos'è", `<p style="font-size:13.5px;line-height:1.6;margin:0">Sfrutta il <b>ciclo allungamento-accorciamento</b> (SSC): il muscolo si carica nell'ammortizzazione (fase eccentrica) e restituisce energia nella spinta (concentrica). Allena <b>forza esplosiva, reattività e rigidità</b> (stiffness) — chiave per accelerazione, velocità e salti.</p>`)}
    ${sez("I tipi (dal meno al più intenso)", ul([
    "<b>Estensiva / basso impatto</b>: skip, hops sul posto, corda, balzi bassi — tanti contatti, bassa intensità (fase generale, tecnica, tessuti).",
    "<b>Intensiva</b>: balzi orizzontali, tra ostacoli, bounding (balzi alternati), salti verticali (CMJ) — media-alta intensità.",
    "<b>Shock / reattiva</b>: drop/depth jump, rimbalzi rapidi, ostacoli alti — massima intensità, contatto a terra brevissimo: serve una base di forza."])) }
    ${sez("Come dosarla", ul([
    "<b>Contatti a terra per seduta</b> (il vero indice di volume): principiante ~60-100 · intermedio ~100-120 · avanzato ~120-140 (fino a ~200 solo in lavoro estensivo a bassa intensità).",
    "<b>Regola d'oro</b>: più è alta l'intensità, <b>meno</b> contatti. Estensiva = tanti contatti, shock = pochi.",
    "<b>Serie × ripetizioni</b>: in genere 3-6 × 4-10 per esercizio (drop jump 3-5 × 4-6 · hops estensivi 3-4 × 10-20).",
    "<b>Recupero ampio</b> (1-3′ tra le serie intense): è lavoro di <b>qualità</b>, si fa freschi e reattivi — non stanchi.",
    "<b>Frequenza</b>: 1-3 sedute a settimana secondo fase e intensità; 48-72h tra le sedute intense.",
    "<b>Quando</b>: dopo il riscaldamento, a inizio seduta (da freschi), prima della forza pesante o della velocità."])) }
    ${sez("Progressione e sicurezza", ul([
    "Progredisci: bilaterale → monolaterale · basso → alto · orizzontale → verticale · estensivo → shock. Prima aumenta i contatti (volume), poi l'intensità/altezza.",
    "<b>Superficie</b> elastica ma stabile (erba, pista, tappetino sottile); evita il cemento sui volumi alti.",
    "<b>Prerequisiti</b>: base di forza + buona <b>tecnica di atterraggio</b> (ammortizza, ginocchia allineate). Per i depth jump alti serve forza (indicativamente ~1.5× peso corporeo nello squat).",
    "<b>Stop</b> quando il contatto a terra si allunga o la tecnica cala: è arrivata la fatica, la qualità è finita."])) }`;
}

// ---------- CORE STABILITY (addominali, isometrie, anti-rotazioni…) — come la pliometria, con tendina esercizi ----------
// gli esercizi arrivano dalla LIBRERIA Sala (categorie "Core - ..."), nell'ordine e raggruppati; fallback se la libreria manca
const CORE_FALLBACK = ["Plank / Side plank", "Hollow hold", "Dead bug", "Bird dog", "Pallof press", "Suitcase carry", "Crunch", "Russian twist", "Hanging leg raise"];
// ---- CAMPO ESERCIZIO "scrivi o scegli": <input> + <datalist> → si può SCRIVERE per filtrare (si arriva prima)
// oppure aprire e scorrere tutta la lista; il testo libero è ammesso (niente più "✎ Altro"). ----
// dlId: id del <datalist> condiviso (uno per lista, da inserire una volta nella pagina/foglio). onCommitJS usa this.value.
function _campoEsercizio(valore, dlId, onCommitJS, style) {
  const v = String(valore == null ? "" : valore).replace(/"/g, "&quot;");
  // autocomplete CUSTOM (niente <datalist> nativo: su telefono non si vede bene). La tendina filtrata esce scrivendo.
  return `<input class="ac-in" value="${v}" placeholder="scrivi o scegli…" autocomplete="off" spellcheck="false" data-ac="${dlId}" oninput="_acShow(this)" onfocus="_acShow(this)" onkeydown="_acKey(event,this)" onblur="_acBlur(this)" onchange="${onCommitJS}" style="${style || ""}">`;
}
function _datalistEsercizi(dlId, nomi) {
  // registra i nomi per l'autocomplete custom (la tendina si costruisce da qui, non dal <datalist>)
  const seen = {}, clean = [];
  (nomi || []).forEach(n => { const k = String(n); if (n && !seen[k]) { seen[k] = 1; clean.push(String(n)); } });
  try { if (typeof window !== "undefined") { window._acLists = window._acLists || {}; window._acLists[dlId] = clean; } } catch (e) { }
  return "";   // niente <datalist> nativo
}
// ---------- Autocomplete esercizi: tendina filtrata mentre scrivi, comoda da toccare sul telefono ----------
function _acBox() {
  let b = document.getElementById("ac-box");
  if (!b) {
    b = document.createElement("div"); b.id = "ac-box"; b.className = "ac-box"; b.style.display = "none";
    document.body.appendChild(b);
    window.addEventListener("scroll", _acHide, true);
    window.addEventListener("resize", _acHide);
  }
  return b;
}
function _acHide() { const b = document.getElementById("ac-box"); if (b) b.style.display = "none"; if (typeof window !== "undefined") window._acInput = null; }
function _acBlur() { setTimeout(_acHide, 220); }   // ritardo: lascia il tempo al tocco sulla voce
function _acShow(input) {
  try {
    const names = (window._acLists && window._acLists[input.getAttribute("data-ac")]) || [];
    if (!names.length) return;
    const q = String(input.value || "").trim().toLowerCase();
    let m = names;
    if (q) { const st = [], inc = []; names.forEach(n => { const l = n.toLowerCase(); if (l.indexOf(q) === 0) st.push(n); else if (l.indexOf(q) >= 0) inc.push(n); }); m = st.concat(inc); }
    m = m.slice(0, 40);
    if (!m.length) { _acHide(); return; }
    window._acInput = input; window._acActive = 0;
    const b = _acBox();
    b.innerHTML = m.map((n, i) => `<div class="ac-opt${i === 0 ? " on" : ""}" data-v="${String(n).replace(/"/g, "&quot;")}" onmousedown="_acPick(event)">${String(n).replace(/</g, "&lt;")}</div>`).join("");
    const r = input.getBoundingClientRect();
    b.style.left = Math.round(r.left) + "px";
    b.style.top = Math.round(r.bottom + 2) + "px";
    b.style.minWidth = Math.round(r.width) + "px";
    b.style.display = "block";
  } catch (e) { }
}
function _acPick(ev) {
  if (ev && ev.preventDefault) ev.preventDefault();   // mousedown: non far perdere il focus prima del commit
  const el = ev.currentTarget || ev.target;
  const name = el ? (el.getAttribute("data-v") || el.textContent) : null;
  const input = window._acInput; _acHide();
  if (input && name != null) { input.value = name; if (typeof input.onchange === "function") input.onchange.call(input); }
}
function _acKey(ev, input) {
  const b = document.getElementById("ac-box");
  if (!b || b.style.display === "none") return;
  const opts = b.querySelectorAll(".ac-opt");
  if (ev.key === "Escape") { _acHide(); return; }
  if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
    ev.preventDefault();
    let a = (window._acActive || 0) + (ev.key === "ArrowDown" ? 1 : -1);
    if (a < 0) a = opts.length - 1; if (a >= opts.length) a = 0;
    window._acActive = a;
    opts.forEach((o, i) => o.classList.toggle("on", i === a));
    if (opts[a]) opts[a].scrollIntoView({ block: "nearest" });
  } else if (ev.key === "Enter") {
    const a = window._acActive || 0;
    if (opts[a]) { ev.preventDefault(); input.value = opts[a].getAttribute("data-v"); _acHide(); if (typeof input.onchange === "function") input.onchange.call(input); }
  }
}

function _coreLibVoci() {
  const sala = (typeof LIBRERIE !== "undefined" && LIBRERIE.sala) ? LIBRERIE.sala : [];
  const core = sala.filter(x => String(x.g || "").toUpperCase().startsWith("CORE"));
  return core.length ? core : CORE_FALLBACK.map(n => ({ g: "Core", n }));
}
const CORE_MODI = [["rip", "× rip"], ["sec", "sec (isometria)"], ["lato", "× per lato"]];
function _coreModoLab(m) { const x = CORE_MODI.find(p => p[0] === m); return x ? x[1] : (m || ""); }
function coreInit(g) { if (!g.core) g.core = []; return g.core; }
function coreRiassunto(g) { const p = (g.core || []).filter(r => r.es); return p.length ? p.map(r => r.es).join(" · ") : "non impostata"; }
function coreTxt(r) {
  const q = (r.q || r.serie) ? (r.serie ? r.serie + "×" : "") + (r.q || "") + " " + _coreModoLab(r.modo || "rip") : "";
  return r.es + (q ? " — " + q.trim() : "") + (r.rec ? " · rec " + r.rec : "");
}
function _optCoreEs(val) {
  const esc = x => String(x).replace(/"/g, "&quot;");
  const voci = _coreLibVoci(), nomi = voci.map(v => v.n);
  let h = `<option value="">— scegli —</option>`;
  if (val && nomi.indexOf(val) < 0) h += `<option value="${esc(val)}" selected>${esc(val)}</option>`;   // valore personalizzato già impostato
  let curG = null;
  voci.forEach(v => {
    if (v.g !== curG) { if (curG !== null) h += `</optgroup>`; h += `<optgroup label="${esc(v.g)}">`; curG = v.g; }
    h += `<option value="${esc(v.n)}" ${val === v.n ? "selected" : ""}>${esc(v.n)}</option>`;
  });
  if (curG !== null) h += `</optgroup>`;
  return h + `<option value="__altro__">✎ Altro (scrivi a mano)…</option>`;
}
function apriCore() {
  const g = riscGiorno(), core = coreInit(g);
  const optModo = sel => CORE_MODI.map(([k, l]) => `<option value="${k}" ${sel === k ? "selected" : ""}>${l}</option>`).join("");
  const rows = core.map((r, i) => `<tr>
      <td>${_campoEsercizio(r.es || "", "dl-core", "setCoreEsercizio(" + i + ",this.value)", "min-width:150px")}</td>
      <td><input inputmode="numeric" value="${r.serie || ""}" placeholder="serie" oninput="setCoreRigaVal(${i},'serie',this.value)" style="min-width:52px"></td>
      <td><input inputmode="numeric" value="${r.q || ""}" placeholder="quant." oninput="setCoreRigaVal(${i},'q',this.value)" style="min-width:58px"></td>
      <td><select onchange="setCoreRiga(${i},'modo',this.value)">${optModo(r.modo || "rip")}</select></td>
      <td><input value="${(r.rec || "").replace(/"/g, "&quot;")}" placeholder="rec" oninput="setCoreRigaVal(${i},'rec',this.value)" style="min-width:56px"></td>
      <td><button class="chiudi" style="font-size:14px" onclick="coreDelRiga(${i})" aria-label="Rimuovi">✕</button></td>
    </tr>`).join("");
  const esc = x => String(x == null ? "" : x).replace(/"/g, "&quot;");
  const nomiR = Object.keys(DEMO.coreRoutine || {});
  const barraRoutine = `<div class="card" style="padding:10px 12px;margin-bottom:10px;border-color:rgba(77,154,255,.4)">
      <label class="lab">Routine di core salvate <span style="color:var(--txt3)">(creale una volta, riusale)</span></label>
      <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;align-items:center">
        <select onchange="if(this.value){caricaCoreRoutine(this.value);}" style="flex:1;min-width:150px">
          <option value="">＋ Carica una routine…</option>${nomiR.map(n => `<option value="${esc(n)}">${n}</option>`).join("")}</select>
        <button class="btn btn-2" style="width:auto;padding:8px 12px" onclick="salvaCoreRoutine()">💾 Salva come routine</button>
      </div>
      ${nomiR.length ? `<p class="et" style="margin:8px 0 0">Salvate: ${nomiR.map((n, i) => `<b>${n}</b> <button class="chiudi" style="font-size:11px" onclick="eliminaCoreRoutine(${i})" aria-label="Elimina">✕</button>`).join(" · ")}</p>` : ""}
    </div>`;
  mostraFoglio(`
    <div class="foglio-top"><h3>Core stability</h3>
      <button class="chiudi" onclick="chiudiCore()" aria-label="Chiudi">✕</button></div>
    ${barraRoutine}
    <p class="et" style="margin-bottom:8px">Addominali, isometrie, anti-rotazioni… Scegli l'esercizio dalla tendina, poi <b>serie</b> e <b>quantità</b> (ripetizioni, <b>secondi</b> di tenuta per le isometrie, o <b>per lato</b>).<br>Es: <i>Plank 3 × 40 sec · Pallof press 3 × 12 per lato · Crunch 4 × 15 rip</i></p>
    <div class="p-scroll"><table class="ptab pista-w">
      <thead><tr><th>Esercizio</th><th>Serie</th><th>Quantità</th><th>Tipo</th><th>Rec</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    ${_datalistEsercizi("dl-core", _coreLibVoci().map(v => v.n))}
    <button class="btn btn-2" style="width:auto;padding:8px 14px;margin-top:10px" onclick="coreAddRiga()">＋ esercizio</button>`);
}
function coreAddRiga() { coreInit(riscGiorno()).push({ es: "", serie: "", q: "", modo: "rip", rec: "" }); if (typeof salvaCustom === "function") salvaCustom(); apriCore(); }
function coreDelRiga(i) { const p = coreInit(riscGiorno()); if (i >= 0 && i < p.length) p.splice(i, 1); if (typeof salvaCustom === "function") salvaCustom(); apriCore(); }
function setCoreRiga(i, campo, v) { coreInit(riscGiorno())[i][campo] = v; if (typeof salvaCustom === "function") salvaCustom(); apriCore(); }
function setCoreRigaVal(i, campo, v) { coreInit(riscGiorno())[i][campo] = v; if (typeof salvaCustom === "function") salvaCustom(); }
function setCoreEsercizio(i, val) {
  if (val === "__altro__") { const t = (typeof prompt === "function") ? prompt("Nome dell'esercizio core (scrivilo a mano):", "") : ""; if (t && t.trim()) { coreInit(riscGiorno())[i].es = t.trim(); if (typeof salvaCustom === "function") salvaCustom(); } apriCore(); return; }
  coreInit(riscGiorno())[i].es = val; if (typeof salvaCustom === "function") salvaCustom(); apriCore();
}
function chiudiCore() { chiudiScheda(); disegna(); }
// ---- ROUTINE di CORE riusabili (DEMO.coreRoutine = { nome: [ {es,serie,q,modo,rec}, ... ] }) ----
// così non si ricercano gli esercizi ogni volta: si costruisce una volta, si salva, si ricarica nei giorni.
function salvaCoreRoutine() {
  const g = riscGiorno();
  const righe = (coreInit(g) || []).filter(r => r.es && String(r.es).trim());
  if (!righe.length) { alert("Aggiungi almeno un esercizio prima di salvare la routine."); return; }
  const nome = (typeof prompt === "function") ? (prompt("Nome della routine di core (es. «Core base», «Anti-rotazione»):", "") || "").trim() : "";
  if (!nome) return;
  DEMO.coreRoutine = DEMO.coreRoutine || {};
  if (DEMO.coreRoutine[nome] && typeof confirm === "function" && !confirm(`Esiste già «${nome}». Sovrascrivere?`)) return;
  DEMO.coreRoutine[nome] = JSON.parse(JSON.stringify(righe));
  if (typeof salvaCustom === "function") salvaCustom();
  alert(`Routine di core «${nome}» salvata. La ritrovi nel menu «Carica una routine».`);
  apriCore();
}
function caricaCoreRoutine(nome) {
  const src = DEMO.coreRoutine && DEMO.coreRoutine[nome];
  if (!src) return;
  const g = riscGiorno();
  g.core = JSON.parse(JSON.stringify(src));
  if (typeof salvaCustom === "function") salvaCustom();
  apriCore();
}
function eliminaCoreRoutine(i) {
  const nomi = Object.keys(DEMO.coreRoutine || {});
  const nome = nomi[i]; if (!nome) return;
  if (typeof confirm === "function" && !confirm(`Eliminare la routine di core «${nome}»? (i giorni dove l'hai già usata non cambiano)`)) return;
  delete DEMO.coreRoutine[nome];
  if (typeof salvaCustom === "function") salvaCustom();
  apriCore();
}
function bloccoCore(s) {
  const p = (s.core || []).filter(r => r.es);
  if (!p.length) return "";
  return `<div class="card"><p class="et" style="margin-bottom:6px">Core stability</p>
    ${p.map(r => `<div style="padding:5px 0${r === p[p.length - 1] ? "" : ";border-bottom:1px solid var(--line)"}"><b>${r.es}</b>${(r.q || r.serie) ? ` <span class="et">${(r.serie ? r.serie + "×" : "") + (r.q || "") + " " + _coreModoLab(r.modo || "rip")}${r.rec ? " · rec " + r.rec : ""}</span>` : ""}</div>`).join("")}</div>`;
}

// ---------- ESERCIZI SPECIALI (velocità, salti, ostacoli) — finestra come la pliometria; pesca dalla libreria «Esercizi speciali» ----------
const _SPEC_CATS = ["Velocità", "Lungo", "Triplo", "Alto", "Asta", "Ostacoli"];
const SPEC_MODI = [["m", "metri"], ["rip", "× rip"]];
function _specModoLab(m) { const x = SPEC_MODI.find(p => p[0] === m); return x ? x[1] : (m || ""); }
function _specVoci() {
  const out = [];
  _SPEC_CATS.forEach(cat => {
    if (typeof esBuiltinCat === "function") esBuiltinCat(cat).forEach(e => out.push({ g: cat, n: e[1] }));
    (DEMO.eserciziSpec || []).filter(x => x.cat === cat).forEach(x => out.push({ g: cat, n: x.nome }));
  });
  return out;
}
function specialiInit(g) { if (!g.speciali) g.speciali = []; return g.speciali; }
function specialiRiassunto(g) { const p = (g.speciali || []).filter(r => r.es); return p.length ? p.map(r => r.es).join(" · ") : "non impostata"; }
function specialiTxt(r) {
  const q = (r.q || r.serie) ? (r.serie ? r.serie + "×" : "") + (r.q || "") + " " + _specModoLab(r.modo || "m") : "";
  return r.es + (q ? " — " + q.trim() : "") + (r.rec ? " · rec " + r.rec : "");
}
function _optSpecEs(val) {
  const esc = x => String(x).replace(/"/g, "&quot;");
  const voci = _specVoci(), nomi = voci.map(v => v.n);
  let h = `<option value="">— scegli —</option>`;
  if (val && nomi.indexOf(val) < 0) h += `<option value="${esc(val)}" selected>${esc(val)}</option>`;
  let curG = null;
  voci.forEach(v => {
    if (v.g !== curG) { if (curG !== null) h += `</optgroup>`; h += `<optgroup label="${esc(v.g)}">`; curG = v.g; }
    h += `<option value="${esc(v.n)}" ${val === v.n ? "selected" : ""}>${esc(v.n)}</option>`;
  });
  if (curG !== null) h += `</optgroup>`;
  return h + `<option value="__altro__">✎ Altro (scrivi a mano)…</option>`;
}
function apriSpeciali() {
  const g = riscGiorno(), spec = specialiInit(g);
  const optModo = sel => SPEC_MODI.map(([k, l]) => `<option value="${k}" ${sel === k ? "selected" : ""}>${l}</option>`).join("");
  const rows = spec.map((r, i) => `<tr>
      <td>${_campoEsercizio(r.es || "", "dl-spec", "setSpecialiEsercizio(" + i + ",this.value)", "min-width:150px")}</td>
      <td><input inputmode="numeric" value="${r.serie || ""}" placeholder="serie" oninput="setSpecialiRigaVal(${i},'serie',this.value)" style="min-width:52px"></td>
      <td><input inputmode="numeric" value="${r.q || ""}" placeholder="quant." oninput="setSpecialiRigaVal(${i},'q',this.value)" style="min-width:58px"></td>
      <td><select onchange="setSpecialiRiga(${i},'modo',this.value)">${optModo(r.modo || "m")}</select></td>
      <td><input value="${(r.rec || "").replace(/"/g, "&quot;")}" placeholder="rec" oninput="setSpecialiRigaVal(${i},'rec',this.value)" style="min-width:56px"></td>
      <td><button class="chiudi" style="font-size:14px" onclick="specialiDelRiga(${i})" aria-label="Rimuovi">✕</button></td>
    </tr>`).join("");
  mostraFoglio(`
    <div class="foglio-top"><h3>Esercizi speciali</h3>
      <button class="chiudi" onclick="chiudiSpeciali()" aria-label="Chiudi">✕</button></div>
    <p class="et" style="margin-bottom:8px">Andature, balzi, tecnica di salto e ostacoli. Scegli l'esercizio dalla tendina (velocità, lungo, triplo, alto, asta, ostacoli), poi <b>serie</b> e <b>quantità</b> in <b>metri</b> o <b>ripetizioni</b>.<br>Es: <i>Corsa balzata 4 × 30 m · Skip A 4 × 20 m · Gamba di attacco 3 × 8 rip</i>. Aggiungine di tuoi in <b>Programma → Esercizi speciali</b>.</p>
    <div class="p-scroll"><table class="ptab pista-w">
      <thead><tr><th>Esercizio</th><th>Serie</th><th>Quantità</th><th>Unità</th><th>Rec</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    ${_datalistEsercizi("dl-spec", _specVoci().map(v => v.n))}
    <button class="btn btn-2" style="width:auto;padding:8px 14px;margin-top:10px" onclick="specialiAddRiga()">＋ esercizio</button>`);
}
function specialiAddRiga() { specialiInit(riscGiorno()).push({ es: "", serie: "", q: "", modo: "m", rec: "" }); if (typeof salvaCustom === "function") salvaCustom(); apriSpeciali(); }
function specialiDelRiga(i) { const p = specialiInit(riscGiorno()); if (i >= 0 && i < p.length) p.splice(i, 1); if (typeof salvaCustom === "function") salvaCustom(); apriSpeciali(); }
function setSpecialiRiga(i, campo, v) { specialiInit(riscGiorno())[i][campo] = v; if (typeof salvaCustom === "function") salvaCustom(); apriSpeciali(); }
function setSpecialiRigaVal(i, campo, v) { specialiInit(riscGiorno())[i][campo] = v; if (typeof salvaCustom === "function") salvaCustom(); }
function setSpecialiEsercizio(i, val) {
  if (val === "__altro__") { const t = (typeof prompt === "function") ? prompt("Nome dell'esercizio speciale (scrivilo a mano):", "") : ""; if (t && t.trim()) { specialiInit(riscGiorno())[i].es = t.trim(); if (typeof salvaCustom === "function") salvaCustom(); } apriSpeciali(); return; }
  specialiInit(riscGiorno())[i].es = val; if (typeof salvaCustom === "function") salvaCustom(); apriSpeciali();
}
function chiudiSpeciali() { chiudiScheda(); disegna(); }
function bloccoSpeciali(s) {
  const p = (s.speciali || []).filter(r => r.es);
  if (!p.length) return "";
  return `<div class="card"><p class="et" style="margin-bottom:6px">Esercizi speciali</p>
    ${p.map(r => `<div style="padding:5px 0${r === p[p.length - 1] ? "" : ";border-bottom:1px solid var(--line)"}"><b>${r.es}</b>${(r.q || r.serie) ? ` <span class="et">${(r.serie ? r.serie + "×" : "") + (r.q || "") + " " + _specModoLab(r.modo || "m")}${r.rec ? " · rec " + r.rec : ""}</span>` : ""}</div>`).join("")}</div>`;
}

// ---------- collegamento al Piano & Picco ----------
function cicloDaLen(len) { return ({ 1: "1", 2: "1+1", 3: "2+1", 4: "3+1", 5: "4+1" })[len] || ""; }
function isoLocale(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function nSettimaneMeso(m) { return (m.ciclo && typeof AD_CICLO !== "undefined" && AD_CICLO[m.ciclo]) ? AD_CICLO[m.ciclo] : 4; }
function isScaricoIdx(m, s) {
  if (!m.ciclo) return false;
  if (m.ciclo === "1") return true;                 // ciclo "1" = tutto scarico
  return s === nSettimaneMeso(m) - 1;               // ultima settimana del ciclo
}
// indice dell'ultima settimana di CARICO (non scarico) di un mesociclo — serve a copiare il blocco successivo
// partendo dal picco di carico (così continuità con 3+1, 2+1, 1+1, ecc.)
function _ultimaSettCarico(m) {
  const n = nSettimaneMeso(m);
  let last = 0;
  for (let s = 0; s < n; s++) if (!isScaricoIdx(m, s)) last = s;
  return last;
}
// clona un mesociclo per il blocco successivo: azzera l'inizio e mette come 1ª settimana l'ULTIMA di carico del precedente
function _cloneMesoPerSuccessivo(src) {
  const clone = JSON.parse(JSON.stringify(src));
  clone.inizio = "";   // il nuovo blocco avrà la sua data d'inizio
  const li = _ultimaSettCarico(src);
  if (li > 0) (clone.giorni || []).forEach(g => {
    if (g.settimane && g.settimane[li]) g.settimane[0] = JSON.parse(JSON.stringify(g.settimane[li]));
  });
  return clone;
}
function settimaneDelGiorno(m, g) {
  const n = nSettimaneMeso(m);
  while (g.settimane.length < n) g.settimane.push(settVuota());
  g.settimane.forEach(s => { if (s.nota === undefined) s.nota = ""; });
  return g.settimane.slice(0, n);
}

// cicli (mesocicli) ricavati dal foglio Piano & Picco
function pistaCicliPiano() {
  // il Piano è per-disciplina: prendi quello del gruppo che si sta programmando
  const p = (typeof pianoDi === "function") ? pianoDi(S.progGruppo || "vel") : DEMO.piano;
  if (!p || !p.inizio || !p.righe || typeof AD_CICLO === "undefined") return [];
  const inizio = new Date(p.inizio + "T00:00:00");
  const res = [];
  let AD = 4, AE = null, label = "";
  for (let i = 0; i < p.nSettimane; i++) {
    const w = p.righe[i] || {};
    if (w.ciclo) { AD = AD_CICLO[w.ciclo] || 4; AE = 0; label = w.ciclo; }
    else { AE = (AE === null ? 0 : (AE + 1) % AD); }
    if (AE === 0) res.push({ startIdx: i, ciclo: label || cicloDaLen(AD), data: new Date(inizio.getFullYear(), inizio.getMonth(), inizio.getDate() + i * 7), blocco: w.blocco || "" });
  }
  res.forEach((c, k) => { c.nWeeks = ((k + 1 < res.length) ? res[k + 1].startIdx : p.nSettimane) - c.startIdx; });
  return res;
}
function setPistaMesoDaPiano(idx) {
  if (idx === "") return;
  const c = pistaCicliPiano()[Number(idx)];
  if (!c) return;
  const m = pistaInit().mesocicli[S.pistaMeso];
  m.ciclo = c.ciclo;
  m.inizio = isoLocale(c.data);
  if (c.blocco && !m.blocco) m.blocco = c.blocco;
  savePista(); disegna();
}

// copia la settimana 1 sulle altre; sulla settimana di scarico taglia il volume del 50% (dimezza le ripetute)
// "finestrella" per-settimana (negli editor di programma): imposta la settimana = come il programma madre
// (solo quando stai scrivendo il programma PERSONALE di un atleta) oppure = copia di un'altra settimana.
// disc: "pal" (palestra) o "pista" (velocità/mezzofondo/lanci). s = indice settimana, n = n° settimane.
function _finestrellaSett(disc, s, n) {
  const personale = !!S.progAtleta;   // S.progAtleta = stai scrivendo il programma di UN atleta
  const fn = disc === "pal" ? "palSettImposta" : "pistaSettImposta";
  let altre = "";
  for (let w = 0; w < n; w++) if (w !== s) altre += `<option value="copy:${w}">= copia Settimana ${w + 1}</option>`;
  if (!personale && !altre) return "";
  return `<select onchange="${fn}(${s},this.value);this.value='';" title="Imposta questa settimana"
      style="margin-left:auto;padding:6px 8px;width:auto;flex:none;font-size:12px">
    <option value="">⚙ Imposta…</option>
    ${personale ? `<option value="madre">= come il programma madre</option>` : ""}
    ${altre}
  </select>`;
}
// la settimana corrispondente nel programma MADRE del gruppo dell'atleta (per "torna al madre" nei programmi personali)
function _settMadre(tipo, wk) {
  if (!S.progAtleta) return null;
  const a = (DEMO.atleti || []).find(x => x.id === S.progAtleta);
  const g = (a && typeof gruppoDi === "function") ? gruppoDi(a) : "vel";
  const madre = tipo === "pista" ? (typeof pistaDi === "function" ? pistaDi(g) : null) : (typeof palDi === "function" ? palDi(g) : null);
  const mi = tipo === "pista" ? S.pistaMeso : S.palMeso, gi = tipo === "pista" ? S.pistaGiorno : S.palGiorno;
  const mm = madre && madre.mesocicli && madre.mesocicli[mi];
  const gg = mm && mm.giorni && mm.giorni[gi];
  return (gg && gg.settimane && gg.settimane[wk]) || null;
}
function _rigaNonVuota(r) { return r && Object.keys(r).some(k => k !== "nota" && r[k] !== "" && r[k] != null); }
// copia PROFONDA di una riga: prima {...r} lasciava condivisi gli array interni (blocchi del fartlek) →
// modificando la settimana 3 cambiavano anche la 1, la 2, la 4… e perfino il programma madre (da "= come il madre").
function _clonaRiga(r) { try { return JSON.parse(JSON.stringify(r || {})); } catch (e) { return { ...r }; } }
// riduce/aumenta il VOLUME di una riga del fattore f (scarico < 1, progressione > 1). Oltre a ripetute (n) e
// minuti (min) ora tocca anche: set compatti nella distanza ("5x1000" → ripetute, "2x4x150" → ripetute della
// serie, "2x250-180" → moltiplicatore), ripetizioni del fartlek (fkRip), minuti di bici (bMin).
// Un valore non numerico (es. n = "3-4") resta com'è invece di diventare NaN.
function _scalaVolumeRiga(nr, f) {
  const sc = v => String(Math.max(1, Math.round(Number(v) * f)));
  const nNum = nr.n !== "" && nr.n != null && Number(nr.n) > 0;
  if (nNum) nr.n = sc(nr.n);
  if (Number(nr.min) > 0) nr.min = sc(nr.min);
  if (Number(nr.fkRip) > 0) nr.fkRip = sc(nr.fkRip);
  if (Number(nr.bMin) > 0) nr.bMin = sc(nr.bMin);
  if (!nNum && typeof nr.distanza === "string") {
    let m = nr.distanza.match(/^(\s*\d+\s*[x×]\s*)(\d+)(\s*[x×]\s*.+)$/i);           // 2x4x150 → 2x2x150
    if (m) nr.distanza = m[1] + sc(m[2]) + m[3];
    else if ((m = nr.distanza.match(/^(\s*)(\d+)(\s*[x×]\s*\S.*)$/i))) nr.distanza = m[1] + sc(m[2]) + m[3];   // 5x1000 · 2x250-180
  }
  return nr;
}
// applica la scelta della finestrella alla settimana `toWk` del giorno corrente (pista/mezzo/lanci)
function pistaSettImposta(toWk, val) {
  if (!val) return;
  const m = pistaInit().mesocicli[S.pistaMeso], g = m.giorni[S.pistaGiorno], n = nSettimaneMeso(m);
  while (g.settimane.length < n) g.settimane.push(settVuota());
  const dst = g.settimane[toWk]; if (!dst) return;
  let src = null, nomeSrc = "";
  if (val === "madre") { src = _settMadre("pista", toWk); nomeSrc = "programma madre"; if (!src) { alert("Il programma madre non ha questa settimana."); return; } }
  else if (val.indexOf("copy:") === 0) { src = g.settimane[Number(val.slice(5))]; nomeSrc = "Settimana " + (Number(val.slice(5)) + 1); }
  if (!src) return;
  if (typeof confirm === "function" && (dst.righe || []).some(_rigaNonVuota) && !confirm(`Sostituire la Settimana ${toWk + 1} con «${nomeSrc}»?\nIl contenuto attuale verrà sostituito.`)) return;
  dst.righe = (src.righe || []).map(_clonaRiga);
  dst.nota = src.nota || "";
  savePista(); disegna();
}
function pistaCopiaSettimana() {
  const m = pistaInit().mesocicli[S.pistaMeso], g = m.giorni[S.pistaGiorno];
  const n = nSettimaneMeso(m);
  while (g.settimane.length < n) g.settimane.push(settVuota());
  const src = g.settimane[0];
  for (let s = 1; s < n; s++) {
    const righe = (src.righe || []).map(_clonaRiga);
    if (isScaricoIdx(m, s)) { const f = scaricoFattore(m); righe.forEach(r => _scalaVolumeRiga(r, f)); }
    g.settimane[s].righe = righe;
    g.settimane[s].nota = src.nota || "";
  }
  savePista(); disegna();
}

// SCARICO: quanto ridurre il volume nella settimana di scarico. Lo decide il tecnico (default 50%).
const SCARICO_PCT = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90];
function scaricoPctVal(m) { const p = Number(m && m.scaricoPct); return (p >= 5 && p <= 90) ? p : 50; }   // % di RIDUZIONE
function scaricoFattore(m) { return (100 - scaricoPctVal(m)) / 100; }                                     // fattore da moltiplicare al volume
// menu a tendina per scegliere lo scarico (handler = setPistaMeso o setPalMeso)
function selScaricoMeso(m, handler) {
  return `<label class="lab">Scarico: riduzione volume nella settimana di scarico</label>
    <select onchange="${handler}('scaricoPct',this.value)" style="margin-top:6px">${SCARICO_PCT.map(o => `<option value="${o}"${scaricoPctVal(m) === o ? " selected" : ""}>−${o}%</option>`).join("")}</select>`;
}

// opzioni % progressione: Volume in passi ampi, Intensità in punti percentuali fini
const PROG_VOL = [5, 10, 15, 20, 30, 40];
const PROG_INT = [2.5, 5, 7.5, 10];
// cambia le opzioni del menu % quando si sceglie Volume o Intensità
function progSwitch(tId, pId) {
  const t = document.getElementById(tId), p = document.getElementById(pId);
  if (!t || !p) return;
  const opts = t.value === "volume" ? PROG_VOL : PROG_INT;
  p.innerHTML = opts.map(o => `<option>${o}</option>`).join("");
}
// progressione: copia la settimana precedente aumentando Volume (ripetute ×%) o Intensità (% vel: +punti)
function applicaProgrPista(s) {
  if (s < 1) return;
  const tSel = document.getElementById("pgt-" + s), pSel = document.getElementById("pgp-" + s);
  const tipo = tSel ? tSel.value : "volume", pct = parseFloat(pSel ? pSel.value : "10");
  const g = giornoCorrente(), prev = g.settimane[s - 1], cur = g.settimane[s];
  // (prima guardava solo n/perc: le settimane di mezzofondo fatte di minuti o set "5x1000" venivano rifiutate)
  if (!prev || !(prev.righe || []).some(_rigaNonVuota)) { alert("Compila prima la settimana precedente."); return; }
  const f = 1 + pct / 100;
  const base = cur.righe || [];
  const curVuota = !base.some(_rigaNonVuota);
  // il valore modificato si calcola dalla settimana precedente; l'ALTRA dimensione (e le modifiche già fatte) restano
  cur.righe = prev.righe.map((pr, i) => {
    const nr = _clonaRiga((!curVuota && base[i]) ? base[i] : pr);
    if (tipo === "volume") {
      const tmp = _scalaVolumeRiga(_clonaRiga(pr), f);
      ["n", "min", "fkRip", "bMin", "distanza"].forEach(k => { if (tmp[k] !== pr[k]) nr[k] = tmp[k]; });
    }
    else { const p = parseFloat(String(pr.perc).replace(",", ".")); if (p > 0) nr.perc = String(Math.min(100, Math.round((p + pct) * 10) / 10)); } // additiva: 85 + 2.5 = 87.5
    return nr;
  });
  if (curVuota) cur.nota = prev.nota || "";
  savePista(); disegna();
}
// scarico: riduce il volume (ripetute) della settimana precedente della % scelta dal tecnico, intensità invariata
function applicaScaricoPista(s) {
  if (s < 1) return;
  const f = scaricoFattore(pistaInit().mesocicli[S.pistaMeso]);
  const g = giornoCorrente(), prev = g.settimane[s - 1], cur = g.settimane[s];
  if (!prev || !(prev.righe || []).some(_rigaNonVuota)) { alert("Compila prima la settimana precedente."); return; }
  cur.righe = prev.righe.map(r => _scalaVolumeRiga(_clonaRiga(r), f));
  cur.nota = prev.nota || "";
  savePista(); disegna();
}

// ---------- nota tecnica del giorno (coach -> atleta) ----------
function apriNotaSeduta(s) {
  const sett = giornoCorrente().settimane[s];
  mostraFoglio(`
    <div class="foglio-top"><h3>Focus del giorno · Settimana ${s + 1}</h3>
      <button class="chiudi" onclick="chiudiNotaSeduta()" aria-label="Chiudi">✕</button></div>
    <p class="et" style="margin-bottom:8px">Scrivi cosa vuoi dall'atleta in questa seduta: compare come <b>«Obiettivi e focus di oggi»</b> nel suo allenamento.</p>
    <textarea rows="5" placeholder="Es. cura l'uscita dai blocchi, spinta bassa nei primi 20 m..." oninput="setNotaSeduta(${s},this.value)">${(sett.nota || "").replace(/</g, "&lt;")}</textarea>`);
}
function setNotaSeduta(s, v) { giornoCorrente().settimane[s].nota = v; savePista(); }
function chiudiNotaSeduta() { chiudiScheda(); disegna(); }
function mesoVuoto() { return { ciclo: "", blocco: "", inizio: "", focus: "", giorni: [giornoVuoto(), giornoVuoto(), giornoVuoto(), giornoVuoto()] }; }
// avviso se il mesociclo non genererà sedute: manca la data d'inizio, oppure oggi è fuori dal periodo.
function _avvisoInizioMeso(m) {
  if (!m) return "";
  if (!m.inizio) return `<div class="card" style="border-color:rgba(240,80,80,.55)"><p class="et" style="margin:0;color:var(--rosso)">⚠️ <b>Manca la data d'inizio</b> del mesociclo: senza, gli atleti <b>non vedono le sedute</b>. Impostala qui sotto in <b>«Inizio Sett. 1»</b>.</p></div>`;
  const n = (typeof nSettimaneMeso === "function") ? nSettimaneMeso(m) : 4;
  const start = new Date(m.inizio + "T00:00:00");
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + n * 7 - 1);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (today < start || today > end) {
    const fmt = d => d.getDate() + " " + ((typeof MESI_IT !== "undefined" ? MESI_IT[d.getMonth()] : "") || (d.getMonth() + 1));
    return `<div class="card" style="border-color:rgba(240,168,60,.5)"><p class="et" style="margin:0;color:var(--ambra,#e6a83c)">ℹ️ Questo mesociclo va dal <b>${fmt(start)}</b> al <b>${fmt(end)}</b>: <b>oggi è fuori</b> da questo periodo, quindi le sedute compaiono all'atleta solo tra quelle date.</p></div>`;
  }
  return "";
}

// TAPPA: programma madre PER DISCIPLINA. DEMO.pista è una mappa { vel:{...}, lanci:{...}, mezzo:{...} }.
function _emptyPista() { return { profilo: "", pbManuale: "", atletaRif: "", mesocicli: [mesoVuoto()] }; }
function pistaDi(g) {
  // migra il vecchio formato singolo (con .mesocicli) → { vel: <vecchio>, lanci:{}, mezzo:{} }
  if (!DEMO.pista || DEMO.pista.mesocicli) {
    const old = (DEMO.pista && DEMO.pista.mesocicli) ? DEMO.pista : null;
    DEMO.pista = { vel: old || _emptyPista(), lanci: _emptyPista(), mezzo: _emptyPista() };
  }
  if (!DEMO.pista[g]) DEMO.pista[g] = _emptyPista();
  return DEMO.pista[g];
}
function pistaInit() {
  // PROGRAMMA PERSONALE dell'atleta: dentro l'editor si lavora su una BOZZA (come il madre); fuori si legge il committed.
  if (S.progAtleta && DEMO.pistaAtleta && DEMO.pistaAtleta[S.progAtleta]) {
    if (S.vista === "pista") {
      DEMO.draftPistaAtleta = DEMO.draftPistaAtleta || {};
      if (!DEMO.draftPistaAtleta[S.progAtleta]) DEMO.draftPistaAtleta[S.progAtleta] = JSON.parse(JSON.stringify(DEMO.pistaAtleta[S.progAtleta]));
      return DEMO.draftPistaAtleta[S.progAtleta];
    }
    return DEMO.pistaAtleta[S.progAtleta];
  }
  const g = S.progGruppo || "vel";
  // MADRE: SOLO dentro l'editor (S.vista "pista") si lavora su una BOZZA in memoria; fuori (generazione, ecc.)
  // si legge sempre il committed → le modifiche non salvate NON toccano gli atleti.
  if (S.vista === "pista") {
    DEMO.draftPista = DEMO.draftPista || {};
    if (!DEMO.draftPista[g]) DEMO.draftPista[g] = JSON.parse(JSON.stringify(pistaDi(g)));
    return DEMO.draftPista[g];
  }
  return pistaDi(g);
}
function savePista() {
  // sia madre sia personale lavorano su BOZZA: nessun salvataggio finché non premi «💾 Salva programma».
}
// ---------- SALVA / ANNULLA (bozza) — vale sia per il MADRE (per gruppo) sia per il PERSONALE (per atleta) ----------
// contesto corrente: dove sta la bozza, la versione viva, dove committare, la chiave undo.
function _progCtx(tipo) {
  const pal = tipo === "palestra";
  if (S.progAtleta) {
    const id = S.progAtleta, store = pal ? "draftPalAtleta" : "draftPistaAtleta", com = pal ? "palAtleta" : "pistaAtleta";
    return {
      perso: true,
      draft: () => (DEMO[store] && DEMO[store][id]),
      clearDraft: () => { if (DEMO[store]) delete DEMO[store][id]; },
      live: () => (DEMO[com] && DEMO[com][id]),
      commit: v => { DEMO[com] = DEMO[com] || {}; DEMO[com][id] = v; },
      undoKey: tipo + ":atl:" + id,
      nome: ((DEMO.atleti || []).find(a => a.id === id) || {}).nome || "atleta"
    };
  }
  const g = S.progGruppo || "vel";
  return {
    perso: false,
    draft: () => (pal ? (DEMO.draftPal && DEMO.draftPal[g]) : (DEMO.draftPista && DEMO.draftPista[g])),
    clearDraft: () => { if (pal) { if (DEMO.draftPal) delete DEMO.draftPal[g]; } else { if (DEMO.draftPista) delete DEMO.draftPista[g]; } },
    live: () => (pal ? (typeof palDi === "function" ? palDi(g) : null) : (typeof pistaDi === "function" ? pistaDi(g) : null)),
    commit: v => { if (pal) DEMO.palestra[g] = v; else DEMO.pista[g] = v; },
    undoKey: tipo + ":" + g,
    nome: null
  };
}
function _bozzaModificata(tipo) { const c = _progCtx(tipo), d = c.draft(), l = c.live(); return !!(d && l && JSON.stringify(d) !== JSON.stringify(l)); }
// ---------- UNDO: salva la versione precedente ad ogni salvataggio (per «Annulla») ----------
function _progUndoLeggi() { try { return JSON.parse(localStorage.getItem("metis_progundo") || "{}"); } catch (e) { return {}; } }
function _progUndoScrivi(o) { try { localStorage.setItem("metis_progundo", JSON.stringify(o)); } catch (e) { /* localStorage pieno/non disp. */ } }
function _haUndo(tipo) { const e = _progUndoLeggi()[_progCtx(tipo).undoKey]; return !!(e && e.prev); }
function salvaProgMadre(tipo, silenzioso) {
  const c = _progCtx(tipo), d = c.draft();
  if (d) {
    // fotografo la versione ATTUALE (prima di questo salvataggio) così si può annullare
    try { const u = _progUndoLeggi(); u[c.undoKey] = { prev: JSON.parse(JSON.stringify(c.live() || { mesocicli: [] })), quando: Date.now() }; _progUndoScrivi(u); } catch (e) { }
    c.commit(JSON.parse(JSON.stringify(d)));
    c.clearDraft();
    if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen();
    if (typeof salvaCustom === "function") salvaCustom();
  }
  S.progSbloccato = false;   // ri-blocca dopo il salvataggio: per modificare ancora serve di nuovo la password
  if (silenzioso) { if (typeof avvisoBreve === "function") avvisoBreve("✓ Programma salvato"); return; }   // salvato uscendo dall'editor
  disegna(); window.scrollTo(0, 0);
  if (typeof alert === "function") alert((c.perso ? "✓ Programma di " + c.nome + " salvato: ora lo vede sul suo calendario." : "✓ Programma salvato: ora è attivo per gli atleti del gruppo che lo seguono.") + "\nPuoi tornare indietro con «↩️ Annulla l'ultimo salvataggio».");
}
// ripristina la versione salvata PRIMA dell'ultimo salvataggio di questo programma
function annullaUltimoSalvataggio(tipo) {
  const c = _progCtx(tipo), u = _progUndoLeggi(), e = u[c.undoKey];
  if (!e || !e.prev) { if (typeof alert === "function") alert("Nessuna modifica da annullare."); return; }
  if (typeof confirm === "function" && !confirm("Ripristinare il programma com'era PRIMA dell'ultimo salvataggio?\nLe modifiche salvate dopo verranno sostituite.")) return;
  c.commit(JSON.parse(JSON.stringify(e.prev)));
  c.clearDraft();
  delete u[c.undoKey]; _progUndoScrivi(u);   // undo singolo: consumato
  if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen();
  if (typeof salvaCustom === "function") salvaCustom();
  disegna(); window.scrollTo(0, 0);
  if (typeof alert === "function") alert("✓ Ripristinata la versione precedente.");
}
function annullaProgMadre(tipo) {
  const c = _progCtx(tipo);
  if (typeof confirm === "function" && !confirm("Annullare le modifiche non salvate?")) return;
  c.clearDraft();
  disegna(); window.scrollTo(0, 0);
}
// barra in fondo all'editor: stato + Salva / Annulla / Annulla-ultimo-salvataggio — sia madre sia personale
function _barraSalvaMadre(tipo) {
  const c = _progCtx(tipo);
  // LUCCHETTO: se il mesociclo è finito, non si salva (né si modifica): prima si preme «Sblocca» (un tocco).
  const mod = _bozzaModificata(tipo);
  // archivio dei terminati: sola lettura (se ci sono modifiche non salvate su altri mesocicli, la barra resta)
  if (!mod && typeof progBloccato === "function" && progBloccato()) return "";
  const undo = _haUndo(tipo);
  return `<div class="card" style="position:sticky;bottom:8px;${mod ? "border-color:var(--verde)" : ""};box-shadow:0 -2px 10px rgba(0,0,0,.15)">
    <p class="et" style="margin:0 0 8px;${mod ? "color:var(--ambra,#e6a83c)" : "color:var(--txt3)"}">${mod ? `✏️ Hai <b>modifiche non salvate</b>: valgono ${c.perso ? "per l'atleta" : "per il gruppo"} solo dopo «Salva». <span style="color:var(--txt3)">(dopo il salvataggio si ri-blocca)</span>` : `Le modifiche ${c.perso ? "al programma di <b>" + String(c.nome).replace(/</g, "&lt;") + "</b>" : "al programma madre del gruppo"} si applicano solo quando premi «💾 Salva programma».`}</p>
    <div style="display:flex;gap:8px">
      <button class="btn" style="flex:1${mod ? "" : ";opacity:.55"}" onclick="salvaProgMadre('${tipo}')">💾 Salva programma</button>
      ${mod ? `<button class="btn btn-2" style="width:auto;padding:10px 14px" onclick="annullaProgMadre('${tipo}')">Annulla</button>` : ""}
    </div>
    ${undo ? `<button class="btn btn-2" style="width:100%;margin-top:8px" onclick="annullaUltimoSalvataggio('${tipo}')">↩️ Annulla l'ultimo salvataggio (torna a prima)</button>` : ""}
  </div>`;
}
// ---- MESOCICLI FINITI: sola lettura, nell'archivio «📦 Mesocicli terminati» (vedi _tabMesoHTML) ----
// mesociclo mostrato nell'editor corrente (pista vel/mezzo/lanci o palestra)
function _mesoShown() {
  const pal = (typeof S !== "undefined" && S.vista === "palestra");
  const prog = pal ? (typeof palestraInit === "function" ? palestraInit() : null) : (typeof pistaInit === "function" ? pistaInit() : null);
  const mi = pal ? S.palMeso : S.pistaMeso;
  return (prog && prog.mesocicli) ? prog.mesocicli[mi || 0] : null;
}
// un mesociclo è "finito" quando l'ultimo allenamento è passato (oggi ≥ inizio + settimane×7)
function _mesoFinito(m) {
  if (!m || !m.inizio) return false;
  const nS = (typeof nSettDi === "function") ? nSettDi(m) : 4;
  const fine = new Date(m.inizio + "T00:00:00"); fine.setDate(fine.getDate() + nS * 7);
  const oggi = new Date(((typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10)) + "T00:00:00");
  return oggi >= fine;
}
// data dell'ULTIMO allenamento del mesociclo (per il messaggio del lucchetto)
function _mesoUltimoGiorno(m) {
  if (!m || !m.inizio) return "";
  const nS = (typeof nSettDi === "function") ? nSettDi(m) : 4;
  const d = new Date(m.inizio + "T00:00:00"); d.setDate(d.getDate() + nS * 7 - 1);
  const iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  return (typeof _dataItBreve === "function") ? _dataItBreve(iso) : iso;
}
// MESOCICLI TERMINATI = ARCHIVIO (v3.53): un mesociclo finito non si modifica più. Esce dalle linguette
// e va nel pulsante «📦 Mesocicli terminati», dove si vede com'era (sola lettura, niente «Sblocca»).
// L'editor si apre sul mesociclo IN CORSO; quelli aggiunti dopo restano accanto, pronti.
function progBloccato() { return _mesoFinito(_mesoShown()); }
function _lk(html) { return progBloccato() ? `<fieldset disabled class="ro-meso" style="border:0;padding:0;margin:0;min-width:0">${html}</fieldset>` : html; }
function _barraLock() { return ""; }   // l'avviso del terminato ora è nel riquadro dell'archivio (_tabMesoHTML)
function _mesoTipo() { return (typeof S !== "undefined" && S.vista === "palestra") ? "palestra" : "pista"; }
function _mcDi(tipo) { const p = tipo === "palestra" ? palestraInit() : pistaInit(); return (p && p.mesocicli) || []; }
function _mesoInCorso(m) { return !!(m && m.inizio && !_mesoFinito(m) && m.inizio <= oggiISO()); }
// quale mesociclo aprire: quello in corso → altrimenti il primo non finito (in preparazione) → -1 = tutti terminati
function _mesoIdxCorrente(mc) {
  let i = mc.findIndex(_mesoInCorso); if (i >= 0) return i;
  return mc.findIndex(m => !_mesoFinito(m));
}
// sistema il mesociclo mostrato: all'apertura (o cambio gruppo/atleta) va su quello in corso; un terminato
// si vede solo dentro l'archivio. Ritorna l'indice (−1 = nessun mesociclo attivo).
function _mesoNormalizza(tipo) {
  const mc = _mcDi(tipo), k = tipo === "palestra" ? "palMeso" : "pistaMeso", kg = tipo === "palestra" ? "palGiorno" : "pistaGiorno";
  S.mesoArch = S.mesoArch || {}; S._mesoCtx = S._mesoCtx || {};
  const ctx = (S.progGruppo || "vel") + "|" + (S.progAtleta || "");
  const nuovoCtx = S._mesoCtx[tipo] !== ctx;
  if (nuovoCtx) { S._mesoCtx[tipo] = ctx; S.mesoArch[tipo] = false; }
  if (S.mesoArch[tipo]) {
    if (_mesoFinito(mc[S[k]])) return S[k];
    const fin = mc.map((m, i) => _mesoFinito(m) ? i : -1).filter(i => i >= 0);
    if (fin.length) { S[k] = fin[fin.length - 1]; S[kg] = 0; return S[k]; }
    S.mesoArch[tipo] = false;
  }
  if (nuovoCtx || !(S[k] >= 0) || S[k] >= mc.length || _mesoFinito(mc[S[k]])) {
    const c = _mesoIdxCorrente(mc);
    if (c !== S[k]) { S[k] = c; S[kg] = 0; }
  }
  return S[k];
}
function mesoArchivio(tipo, on) {
  S.mesoArch = S.mesoArch || {}; S.mesoArch[tipo] = !!on;
  const k = tipo === "palestra" ? "palMeso" : "pistaMeso", kg = tipo === "palestra" ? "palGiorno" : "pistaGiorno", mc = _mcDi(tipo);
  if (on) { const fin = mc.map((m, i) => _mesoFinito(m) ? i : -1).filter(i => i >= 0); if (fin.length) S[k] = fin[fin.length - 1]; }
  else S[k] = _mesoIdxCorrente(mc);
  S[kg] = 0; disegna();
}
function _mesoPeriodo(m) {
  if (!m || !m.inizio) return "da programmare";
  const nS = (typeof nSettDi === "function") ? nSettDi(m) : 4;
  const d = new Date(m.inizio + "T00:00:00"); d.setDate(d.getDate() + nS * 7 - 1);
  const fine = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const f = x => (typeof _dataItBreve === "function") ? _dataItBreve(x) : x;
  return `${f(m.inizio)} → ${f(fine)}`;
}
// linguette dei mesocicli (pista vel/mezzo/lanci e palestra): solo in corso + prossimi; i terminati nel pulsante archivio
function _tabMesoHTML(tipo) {
  const pal = tipo === "palestra", mc = _mcDi(tipo), cur = pal ? S.palMeso : S.pistaMeso;
  const f = pal ? { sel: "selPalMeso", add: "palAddMeso", cp: "palCopiaMesoPrec", del: "palDelMeso" } : { sel: "selMeso", add: "pistaAddMeso", cp: "pistaCopiaMesoPrec", del: "pistaDelMeso" };
  const tutti = mc.map((m, i) => ({ m, i }));
  const fin = tutti.filter(x => _mesoFinito(x.m)), att = tutti.filter(x => !_mesoFinito(x.m));
  const pic = (t, col) => `<span style="display:block;font-size:10.5px;font-weight:400;opacity:.85${col ? ";color:" + col : ""}">${t}</span>`;
  if (S.mesoArch && S.mesoArch[tipo]) {
    const m = mc[cur];
    return `<div class="card" style="border-color:rgba(150,160,185,.55);background:rgba(150,160,185,.06)">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <b style="font-size:14px">📦 Mesocicli terminati</b><span class="et" style="margin:0">· solo da vedere</span>
        <button class="btn btn-2" style="width:auto;padding:7px 12px;font-size:13px;margin-left:auto" onclick="mesoArchivio('${tipo}',false)">← Torna al mesociclo in corso</button>
      </div>
      <div class="tabbar" style="flex-wrap:wrap;margin:10px 0 0">${fin.map(x => `<button class="${x.i === cur ? "on" : ""}" onclick="${f.sel}(${x.i})">Meso ${x.i + 1}${pic(_mesoPeriodo(x.m))}</button>`).join("")}</div>
      ${m ? `<p class="et" style="margin:8px 0 0">🔒 <b>Meso ${cur + 1}</b> (${_mesoPeriodo(m)}) è terminato: lo vedi com'era, ma <b>non si può modificare</b>.</p>` : ""}
    </div>`;
  }
  const tabs = att.map(x => `<button class="${x.i === cur ? "on" : ""}" onclick="${f.sel}(${x.i})">Meso ${x.i + 1}${_mesoInCorso(x.m) ? pic("● in corso", x.i === cur ? "#fff" : "var(--verde)") : pic(x.m.inizio ? "prossimo" : "da programmare")}</button>`).join("");
  const archBtn = fin.length ? `<button class="btn btn-2" style="width:auto;padding:6px 11px;font-size:12px" onclick="mesoArchivio('${tipo}',true)">📦 Mesocicli terminati (${fin.length})</button>` : "";
  const delBtn = cur >= 0 && mc[cur] && !_mesoFinito(mc[cur]) ? `<button class="btn btn-2" style="width:auto;padding:6px 11px;font-size:12px;color:var(--rosso);border-color:rgba(255,107,107,.4)" onclick="${f.del}()">🗑 Cancella Meso ${cur + 1}</button>` : "";
  return `<div class="tabbar" style="flex-wrap:wrap">${tabs}
    <button onclick="${f.add}()" title="Nuovo mesociclo vuoto">＋</button>
    <button onclick="${f.cp}()" title="Nuovo mesociclo copiando l'ultimo">⧉ copia</button></div>
    ${archBtn || delBtn ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 11px">${archBtn}${delBtn}</div>` : ""}`;
}
// tutti i mesocicli sono terminati: niente editor, solo come crearne uno nuovo (e l'archivio)
function _vistaNessunMesoAttivo(tipo) {
  // programma PERSONALE: finché non c'è un mesociclo in corso l'atleta NON vede allenamenti (il madre non gli arriva)
  let pers = "";
  if (S.progAtleta) {
    const a = (DEMO.atleti || []).find(x => x.id === S.progAtleta);
    const r = (a && typeof persFinito === "function") ? persFinito(a, tipo, null, true) : null;
    const nm = a ? String(a.nome).replace(/</g, "&lt;") : "l'atleta";
    pers = `<p class="et" style="margin:8px 0 0;color:var(--rosso)">⚠️ Intanto <b>${nm} non vede allenamenti di ${tipo === "palestra" ? "palestra" : "pista"}</b>: il programma madre del gruppo non arriva a chi ha un programma personale.</p>` +
      (r && !r.prossimo ? `<button class="btn" style="margin-top:10px" onclick="dareMesoMadre('${a.id}','${tipo}')">📥 Prendi il Meso ${r.mi + 1} del madre (in corso, dal ${_dataItBreve(r.mm.inizio)})</button>
        <p class="et" style="margin:6px 0 0;color:var(--txt3)">Lo copia qui, già con le date: poi puoi personalizzarlo.</p>` : "");
  }
  return (typeof selettoreProgGruppo === "function" ? selettoreProgGruppo() : "") + _tabMesoHTML(tipo) +
    `<div class="card" style="border-color:rgba(77,154,255,.4)"><h3 style="margin:0 0 6px">Nessun mesociclo in corso</h3>
      <p class="et" style="margin:0">Tutti i mesocicli sono <b>terminati</b> (li trovi in «📦 Mesocicli terminati»). Crea il prossimo con <b>＋</b> (vuoto) oppure <b>⧉ copia</b> (copia dell'ultimo).</p>${pers}</div>` +
    (typeof _barraSalvaMadre === "function" ? _barraSalvaMadre(tipo) : "");
}

// PB di riferimento: dall'atleta scelto (in base al profilo) oppure scritto a mano.
function pistaPB() {
  const p = pistaInit();
  if (p.atletaRif) {
    const a = DEMO.atleti.find(x => x.id === p.atletaRif);
    if (a && a.scheda) {
      const pr = p.profilo || "";   // profilo non ancora scelto: prima andava in errore
      const md = pr.indexOf("400") === 0 ? 400 : pr.indexOf("200") === 0 ? 200 : pr.indexOf("60") === 0 ? 60 : 100;
      const g = (typeof pbRif === "function") ? (pbRif(a, md, true) || pbRif(a, md, false)) : null;   // PB di gara, poi allenamento
      if (g != null) return g;
    }
  }
  const v = parseFloat(String(p.pbManuale).replace(",", "."));
  return isNaN(v) ? null : v;
}

// coefficiente per una distanza QUALSIASI: chiave esatta se c'è, altrimenti interpola tra le due vicine;
// oltre il massimo della tabella (es. 150 per "100m M") estrapola con la pendenza dell'ultimo tratto → si può
// programmare fino a 400 anche coi profili sprint (il target resta una stima; se l'atleta ha il PB reale, usa quello).
function _coeffDist(co, D) {
  if (!co || !(D > 0)) return null;
  if (co[D] != null) return co[D];
  const ks = Object.keys(co).map(Number).sort((a, b) => a - b);
  if (ks.length < 2) return ks.length ? co[ks[0]] : null;
  const lin = (x0, x1) => co[x0] + (co[x1] - co[x0]) * (D - x0) / (x1 - x0);
  if (D <= ks[0]) return Math.max(0, lin(ks[0], ks[1]));
  if (D >= ks[ks.length - 1]) return lin(ks[ks.length - 2], ks[ks.length - 1]);
  for (let i = 0; i < ks.length - 1; i++) if (D >= ks[i] && D <= ks[i + 1]) return lin(ks[i], ks[i + 1]);
  return null;
}
// distanze sprint fino a 400 (condivisa: editor completo + Adatta). Il tempo si calcola su qualsiasi distanza.
const SPRINT_DIST = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 150, 180, 200, 250, 300, 350, 400];
function optDistPista(val, profilo) {
  const extra = (profilo && typeof PISTA_COEFF !== "undefined" && PISTA_COEFF[profilo]) ? Object.keys(PISTA_COEFF[profilo]).map(Number) : [];
  const arr = Array.from(new Set(SPRINT_DIST.concat(extra))); const v = Number(val);
  if (val !== "" && val != null && !isNaN(v) && arr.indexOf(v) < 0) arr.push(v);
  arr.sort((a, b) => a - b);
  return `<option value="">—</option>` + arr.map(x => `<option value="${x}" ${String(val) === String(x) ? "selected" : ""}>${x}</option>`).join("");
}
// DOPPIO PB: tempo "al 100%" su QUALSIASI distanza da due PB reali (60 e 100), più fedele dei coefficienti sui 150+.
// D>60: ritmo reale del tratto 60→100 (include il decadimento) → lineare oltre il 100. D≤60: forma della curva ancorata al 60.
function _tempoDoppioPB(D, t60, t100, co) {
  if (!(t60 > 0) || !(t100 > 0) || !(t100 > t60) || !(D > 0)) return null;
  // oltre i 150 m l'estrapolazione a velocità costante (quella massima 60→100) ignora il calo di velocità:
  // 200-400 m uscivano troppo veloci (es. 400 m da 11"0 sui 100 → ~41"). Lì si usa la curva della specialità.
  if (D > 150) return null;
  const v = 40 / (t100 - t60);   // m/s medi nel tratto 60→100
  if (!(v > 0)) return null;
  if (D > 60) return t100 + (D - 100) / v;
  const c = co ? _coeffDist(co, D) : null, c60 = co ? _coeffDist(co, 60) : null;
  return (c != null && c60 > 0) ? t60 * c / c60 : t60 * D / 60;
}
// PB 60 e 100 di riferimento del madre: dall'atleta scelto (atletaRif), altrimenti i due manuali pb60/pb100
function _pbDoppiMadre() {
  const p = pistaInit();
  if (p.atletaRif) {
    const a = DEMO.atleti.find(x => x.id === p.atletaRif);
    if (a && typeof pbRif === "function") { const t60 = pbRif(a, 60, true) || pbRif(a, 60, false), t100 = pbRif(a, 100, true) || pbRif(a, 100, false); if (t60 != null && t100 != null) return { t60, t100 }; }
    return null;
  }
  const t60 = parseFloat(String(p.pb60).replace(",", ".")), t100 = parseFloat(String(p.pb100).replace(",", "."));
  return (t60 > 0 && t100 > 0) ? { t60, t100 } : null;
}
function pistaTempo(distanza, perc) {
  const p = pistaInit();
  if (!p.profilo || !distanza || !perc) return null;
  const pc = parseFloat(String(perc).replace(",", ".")); if (!(pc > 0)) return null;
  const co = PISTA_COEFF[p.profilo];
  const dp = _pbDoppiMadre();
  let base = dp ? _tempoDoppioPB(Number(distanza), dp.t60, dp.t100, co) : null;   // doppio PB se disponibile
  if (base == null) {                                                             // altrimenti: PB singolo × coeff (come prima)
    const pb = pistaPB(); if (!pb || !co) return null;
    const coeff = _coeffDist(co, Number(distanza)); if (coeff == null) return null;
    base = pb * coeff;
  }
  return base / (pc / 100);
}

// --- PER ATLETA: il tempo target si calcola sul PB del singolo atleta ---
// PB dell'atleta ESATTAMENTE su una distanza (numero → "60 m"). Prende il MIGLIORE se ce n'è più d'uno.
function pbAtletaDist(atleta, distanza) {
  if (!atleta || !atleta.scheda) return null;
  const label = distanza + " m";
  const tempi = (atleta.scheda.pb || [])
    .filter(r => r[0] === label && r[1] != null && r[1] !== "")
    .map(r => parseFloat(String(r[1]).replace(",", ".")))
    .filter(v => !isNaN(v));
  return tempi.length ? Math.min(...tempi) : null;
}
// PB di RIFERIMENTO per i TARGET: miglior tempo su una distanza, preferendo la GARA (elettronico).
// I tempi di ALLENAMENTO (a mano, spesso imprecisi/errati) NON fissano il target: valgono solo come riserva.
function pbRif(atleta, distanza, soloGara) {
  if (!atleta || !atleta.scheda) return null;
  const label = distanza + " m";
  const tempi = (atleta.scheda.pb || [])
    .filter(r => r[0] === label && r[1] != null && r[1] !== "" && (!soloGara || (r[7] || "gara") === "gara"))
    .map(r => parseFloat(String(r[1]).replace(",", ".")))
    .filter(v => !isNaN(v) && v > 0);
  return tempi.length ? Math.min(...tempi) : null;
}
// tempo "al 100%" dell'atleta sulla distanza D. Si àncora al PB di GARA (reale) e si ri-scala con la CURVA:
// così i target sono monotoni e coerenti tra le distanze (niente 150 più veloce dei 120 per un tempo a mano sbagliato).
function baseAtletaDist(atleta, D, profilo) {
  if (profilo == null) profilo = pistaInit().profilo;  // fallback (editor); in generazione arriva dal programma del gruppo
  const co = profilo ? PISTA_COEFF[profilo] : null;
  // 1) PB di GARA sulla distanza esatta → è un tempo reale: usalo
  const garaD = pbRif(atleta, D, true);
  if (garaD != null) return garaD;
  // 2) DOPPIO PB di GARA (60 e 100): ritmo reale 60→100 (preciso sui 150 e oltre)
  const g60 = pbRif(atleta, 60, true), g100 = pbRif(atleta, 100, true);
  if (g60 != null && g100 != null && g100 > g60) { const b = _tempoDoppioPB(D, g60, g100, co); if (b != null) return b; }
  // 3) curva ancorata al miglior PB di GARA su una distanza-ancora (poi, come riserva, ai tempi di allenamento)
  const cD = co ? _coeffDist(co, D) : null;
  if (cD == null) return null;
  const refDist = profilo.indexOf("400") === 0 ? 400 : profilo.indexOf("200") === 0 ? 200 : profilo.indexOf("60") === 0 ? 60 : 100;
  const ancore = (D <= 60 ? [60, 100, refDist, 150, 200] : [100, refDist, 60, 150, 200, 300]).filter((v, i, a) => a.indexOf(v) === i);
  for (const soloGara of [true, false]) {               // prima i PB di gara, poi (riserva) i tempi di allenamento
    for (const anc of ancore) {
      const cAnc = co ? _coeffDist(co, anc) : null;
      const pbAnc = pbRif(atleta, anc, soloGara);
      if (pbAnc != null && cAnc > 0) return pbAnc * cD / cAnc;   // ri-scalatura sulla curva
    }
  }
  return null;
}
function pistaTempoAtleta(atleta, distanza, perc, profilo) {
  const D = Number(distanza);
  if (!atleta || !D || !perc) return null;
  const base = baseAtletaDist(atleta, D, profilo);
  if (base == null) return null;
  const pc = parseFloat(String(perc).replace(",", ".")); if (!(pc > 0)) return null;
  return base / (pc / 100);   // % di velocità: 95% → tempo = base / 0.95
}
// "scala" di distanze: "40-50-60" (o /,) → [40,50,60]; un solo numero → null (riga normale)
// scala di distanze: "40-50-60" → [40,50,60]. Accetta anche un moltiplicatore davanti
// ("2x250-180" = 2 blocchi della scala 250-180): il "2x" lo toglie qui e lo gestisce _scalaMult.
function _scalaDist(s) {
  if (s == null || s === "") return null;
  s = String(s).trim();
  const mm = s.match(/^(\d+)\s*[x×]\s*\(?([\d.,\s/-]+?)\)?$/);   // "Nx<scala>" → tieni solo la scala
  if (mm) s = mm[2];
  const parts = s.split(/[-\/,]/).map(x => parseFloat(String(x).replace(",", "."))).filter(x => x > 0);
  return parts.length > 1 ? parts : null;
}
// moltiplicatore "Nx" davanti a una scala (es. "2x250-180" → 2); se non c'è, o non è una scala, → 1.
function _scalaMult(s) {
  if (s == null) return 1;
  const mm = String(s).trim().match(/^(\d+)\s*[x×]\s*\(?([\d.,\s/-]+?)\)?$/);
  if (!mm) return 1;
  const mult = parseInt(mm[1], 10);
  const parts = String(mm[2]).split(/[-\/,]/).map(x => parseFloat(String(x).replace(",", "."))).filter(x => x > 0);
  return (mult > 1 && parts.length > 1) ? mult : 1;
}
// n° di SALTI della settimana (righe col flag 🦘): i saltatori contano i salti, non i metri
function saltiSett(sett) { return (sett.righe || []).reduce((t, r) => t + (r && r.salti ? (Number(r.n) || 0) : 0), 0); }
function volumeSett(sett) {
  return (sett.righe || []).reduce((t, r) => {
    if (r && r.salti) return t;   // i salti non sono metri di corsa
    const sc = _scalaDist(r.distanza);
    if (sc) return t + sc.reduce((a, d) => a + d, 0) * (Number(r.n) || 1) * _scalaMult(r.distanza);   // scala: (40+50+60) × blocchi × moltiplicatore
    return t + (Number(r.distanza) || 0) * (Number(r.n) || 0);
  }, 0);
}

// ---------- handlers ----------
function setPistaTop(campo, val) {
  const p = pistaInit(); p[campo] = val;
  if (campo === "atletaRif" && val) p.pbManuale = "";
  savePista(); disegna();
}
// quanti allenamenti risultano GIÀ SVOLTI nel periodo attuale di un mesociclo (per avvisare prima di spostarlo)
function _mesoSvolteCount(m, tipo) {
  if (!m || !m.inizio) return 0;
  const nS = (typeof nSettDi === "function") ? nSettDi(m) : 4;
  const start = new Date(m.inizio + "T00:00:00");
  const fine = new Date(start.getFullYear(), start.getMonth(), start.getDate() + nS * 7 - 1);
  const _iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const dal = m.inizio, al = _iso(fine);
  const atleti = S.progAtleta ? [DEMO.atleti.find(a => a.id === S.progAtleta)].filter(Boolean)
    : (typeof atletiDelGruppo === "function" ? atletiDelGruppo(S.progGruppo || "vel") : (DEMO.atleti || []));
  let n = 0;
  atleti.forEach(a => ((DEMO.seduteSvolte || {})[a.id] || []).forEach(sv => {
    if (sv.tipo === "extra") return;
    if (tipo && sv.tipo !== tipo) return;
    if (sv.data >= dal && sv.data <= al) n++;
  }));
  return n;
}
function setPistaMeso(campo, val) {
  const m = pistaInit().mesocicli[S.pistaMeso];
  if (campo === "inizio" && m.inizio && val && val !== m.inizio) {
    const n = _mesoSvolteCount(m, "pista");
    if (n > 0 && typeof confirm === "function" &&
      !confirm(`⚠️ In questo mesociclo ci sono già ${n} allenament${n === 1 ? "o" : "i"} SVOLT${n === 1 ? "O" : "I"} (blocco dal ${m.inizio}).\n\nSe sposti la data d'inizio, questo blocco “passato” non si vedrà più sul calendario come programma.\nPer un blocco NUOVO usa il pulsante ＋ (crea un nuovo mesociclo) invece di riscrivere questo.\n\nCambiare comunque la data?`)) {
      disegna(); return;   // annullato: l'input torna al valore precedente
    }
  }
  m[campo] = val; savePista(); disegna();
}
function setPistaGiorno(campo, val) { pistaInit().mesocicli[S.pistaMeso].giorni[S.pistaGiorno][campo] = val; savePista(); disegna(); }
function setPistaRiga(s, i, campo, val) { pistaInit().mesocicli[S.pistaMeso].giorni[S.pistaGiorno].settimane[s].righe[i][campo] = val; savePista(); disegna(); }
// versioni "solo stato" (niente disegna): per gli <input> di testo, così non si perde il focus mentre si scrive
function setPistaTopVal(campo, val) { const p = pistaInit(); p[campo] = val; savePista(); }
function setPistaMesoVal(campo, val) { pistaInit().mesocicli[S.pistaMeso][campo] = val; savePista(); }
function setPistaRigaVal(s, i, campo, val) { pistaInit().mesocicli[S.pistaMeso].giorni[S.pistaGiorno].settimane[s].righe[i][campo] = val; savePista(); }
// − / ＋ sul n° di ripetute (velocisti): passo di 1
function pistaStepN(s, i, delta) {
  const r = pistaInit().mesocicli[S.pistaMeso].giorni[S.pistaGiorno].settimane[s].righe[i];
  if (!r) return;
  const cur = parseInt(String(r.n == null ? "" : r.n).replace(/[^\d-]/g, ""), 10) || 0;
  r.n = String(Math.max(1, cur + delta));
  savePista(); disegna();
}
// − / ＋ sulla % velocità (velocisti): passo di 2.5, più comodo che riscriverla ogni volta (il tempo si aggiorna dal PB)
function pistaStepPerc(s, i, delta) {
  const r = pistaInit().mesocicli[S.pistaMeso].giorni[S.pistaGiorno].settimane[s].righe[i];
  if (!r) return;
  const cur = parseFloat(String(r.perc).replace(",", ".")) || 0;
  let v = Math.round((cur + delta) * 10) / 10;
  v = Math.max(0, Math.min(110, v));
  r.perc = String(v);
  savePista(); disegna();
}
function pistaAddRiga(s) { pistaInit().mesocicli[S.pistaMeso].giorni[S.pistaGiorno].settimane[s].righe.push(rigaVuota()); savePista(); disegna(); }
// flag 🦘 SALTI su una riga (saltatori): la riga conta il n° di salti; "Distanza" diventa la rincorsa (facoltativa)
function pistaToggleSalti(s, i) {
  const r = pistaInit().mesocicli[S.pistaMeso].giorni[S.pistaGiorno].settimane[s].righe[i];
  if (!r) return;
  r.salti = !r.salti;
  if (r.salti) { r.seg = false; r.fk = false; }
  savePista(); disegna();
}
// flag 🏃 CORSA su una riga dei lanciatori: la riga conta i METRI (n × distanza) invece dei lanci
function pistaToggleCorsa(s, i) {
  const r = pistaInit().mesocicli[S.pistaMeso].giorni[S.pistaGiorno].settimane[s].righe[i];
  if (!r) return;
  r.corsa = !r.corsa; r._corsaMan = true;   // scelta esplicita del coach: non la cambio più in automatico
  savePista(); disegna();
}
// trasforma una riga in SEGMENT RUN (corri a tempo, misuri i metri) o la riporta a riga normale
function pistaSetSeg(s, i, on) {
  const r = pistaInit().mesocicli[S.pistaMeso].giorni[S.pistaGiorno].settimane[s].righe[i];
  if (!r) return;
  r.seg = !!on;
  if (on) { r.fk = false; if (!r.segSec) r.segSec = "60"; if (!r.n) r.n = "4"; }
  savePista(); disegna();
}
// ---- FARTLEK (strutturato a tempo: blocchi veloce/piano, ripetuti N volte) ----
function _fkRiga(s, i) { return pistaInit().mesocicli[S.pistaMeso].giorni[S.pistaGiorno].settimane[s].righe[i]; }
function pistaSetFk(s, i, on) {
  const r = _fkRiga(s, i); if (!r) return;
  r.fk = !!on;
  if (on) { r.seg = false; if (!Array.isArray(r.fkBlocchi) || !r.fkBlocchi.length) r.fkBlocchi = [{ t: "V", sec: "120" }, { t: "P", sec: "60" }]; if (!r.fkRip) r.fkRip = "6"; }
  savePista(); disegna();
}
function fkAddBlocco(s, i) { const r = _fkRiga(s, i); if (!r) return; r.fkBlocchi = r.fkBlocchi || []; r.fkBlocchi.push({ t: "V", sec: "60" }); savePista(); disegna(); }
function fkDelBlocco(s, i, bi) { const r = _fkRiga(s, i); if (!r || !r.fkBlocchi) return; if (r.fkBlocchi.length > 1) r.fkBlocchi.splice(bi, 1); savePista(); disegna(); }
function fkSetBlocco(s, i, bi, campo, val) { const r = _fkRiga(s, i); if (r && r.fkBlocchi && r.fkBlocchi[bi]) { r.fkBlocchi[bi][campo] = val; savePista(); if (campo === "t") disegna(); } }
function fkSetRip(s, i, val) { const r = _fkRiga(s, i); if (r) { r.fkRip = val; savePista(); } }
function pistaDelRiga(s, i) { const r = pistaInit().mesocicli[S.pistaMeso].giorni[S.pistaGiorno].settimane[s].righe; if (r.length > 1) r.splice(i, 1); savePista(); disegna(); }
function pistaAddMeso() { pistaInit().mesocicli.push(mesoVuoto()); S.pistaMeso = pistaInit().mesocicli.length - 1; S.pistaGiorno = 0; if (S.mesoArch) S.mesoArch.pista = false; savePista(); disegna(); }
// nuovo mesociclo = COPIA dell'ULTIMO mesociclo (il blocco più recente). La data d'inizio si azzera.
function pistaCopiaMesoPrec() {
  const p = pistaInit(), mc = p.mesocicli || [];
  const src = mc[mc.length - 1];
  if (!src) { pistaAddMeso(); return; }
  mc.push(_cloneMesoPerSuccessivo(src));
  S.pistaMeso = mc.length - 1; S.pistaGiorno = 0; if (S.mesoArch) S.mesoArch.pista = false;
  savePista(); disegna();
}
// CANCELLA il mesociclo mostrato — con DOPPIA conferma (per rimediare a mesocicli aggiunti per sbaglio).
// Ne resta sempre almeno uno (vuoto): così l'editor non resta senza e sei "pronto a iniziare col Meso 1".
function pistaDelMeso() {
  const p = pistaInit(), mc = p.mesocicli || [];
  const i = S.pistaMeso, m = mc[i]; if (!m) return;
  const n = i + 1;
  if (typeof confirm === "function") {
    if (!confirm("Cancellare il Mesociclo " + n + " con tutto il suo contenuto?")) return;
    if (!confirm("Confermi DAVVERO? Il Mesociclo " + n + " verrà eliminato e non si può recuperare.")) return;
  }
  mc.splice(i, 1);
  if (!mc.length) mc.push(mesoVuoto());   // ne resta sempre almeno uno: l'editor non può restare senza mesocicli
  S.pistaMeso = _mesoIdxCorrente(mc);   // torna sul mesociclo in corso
  S.pistaGiorno = 0;
  if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen();
  savePista(); disegna();
}
function selMeso(i) { S.pistaMeso = i; S.pistaGiorno = 0; disegna(); }   // cambia mesociclo restando dove sei
function selGiorno(i) { S.pistaGiorno = i; disegna(); }                  // cambia giorno restando dove sei
function pistaAddGiorno() {
  const m = pistaInit().mesocicli[S.pistaMeso];
  if ((m.giorni || []).length >= MAX_GIORNI_PROG) return;   // massimo 12 giorni (anche doppie sedute nello stesso giorno)
  m.giorni.push(giornoVuoto());
  S.pistaGiorno = m.giorni.length - 1;
  savePista(); disegna();   // resto dove sono (prima tornava in cima a ogni giorno aggiunto)
}
function pistaDelGiorno(i) {
  const m = pistaInit().mesocicli[S.pistaMeso];
  if ((m.giorni || []).length <= 1) return;              // ne resta almeno uno
  if (typeof confirm === "function" && !confirm(`Rimuovere il Giorno ${i + 1} e tutto il suo contenuto?`)) return;
  m.giorni.splice(i, 1);
  if (S.pistaGiorno >= m.giorni.length) S.pistaGiorno = m.giorni.length - 1;
  savePista(); disegna();
}
// ---------- COPIA GIORNO: copia tutto il contenuto di un giorno su un altro (stesso mesociclo) ----------
// un giorno ha contenuto reale? (righe compilate o plio/core/speciali) — generico per pista e palestra
function _giornoNonVuoto(g) {
  if (!g) return false;
  if (["plio", "core", "speciali"].some(k => Array.isArray(g[k]) && g[k].some(r => r && r.es))) return true;
  const campi = ["contenuto", "distanza", "n", "mezzo", "perc", "kg", "min", "esercizio", "serie", "rep", "peso", "vbt", "tut", "rec", "recSerie"];
  return (g.settimane || []).some(s => (s.righe || []).some(r => r && campi.some(k => r[k] !== undefined && r[k] !== "" && r[k] !== null)));
}
// menu «copia questo giorno su…» (condiviso da pista vel/mezzo/lanci e palestra)
function _selCopiaGiorno(giorni, curIdx, fnName) {
  if (!giorni || giorni.length < 2) return "";
  const opts = giorni.map((gg, i) => i === curIdx ? "" : `<option value="${i}">Giorno ${i + 1}${gg.giornoSett ? " · " + gg.giornoSett : ""}</option>`).join("");
  return `<label class="lab" style="display:block;margin-top:14px">Copia questo giorno su un altro</label>
    <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">
      <select id="copiaGiornoSel" style="flex:1;min-width:130px">${opts}</select>
      <button class="btn btn-2" style="width:auto;padding:8px 14px" onclick="${fnName}((document.getElementById('copiaGiornoSel')||{}).value)">⧉ Copia</button>
    </div>
    <p class="et" style="margin-top:4px">Copia tutto il contenuto del giorno (riscaldamento, esercizi e tutte le settimane). Il giorno di destinazione mantiene il suo giorno della settimana.</p>`;
}
// pista velocità/mezzo/lanci: condividono pistaInit()/S.pistaMeso/S.pistaGiorno
function copiaGiornoPista(targetIdx) {
  targetIdx = Number(targetIdx);
  const m = pistaInit().mesocicli[S.pistaMeso];
  if (!m || isNaN(targetIdx) || targetIdx === S.pistaGiorno) return;
  const src = m.giorni[S.pistaGiorno], dst = m.giorni[targetIdx];
  if (!src || !dst) return;
  if (_giornoNonVuoto(dst) && typeof confirm === "function"
    && !confirm(`Copiare il Giorno ${S.pistaGiorno + 1} sul Giorno ${targetIdx + 1}?\nIl contenuto attuale del Giorno ${targetIdx + 1} verrà sostituito.`)) return;
  const clone = JSON.parse(JSON.stringify(src));
  clone.giornoSett = dst.giornoSett;   // la destinazione tiene il SUO giorno della settimana
  m.giorni[targetIdx] = clone;
  savePista(); disegna();
  if (typeof alert === "function") alert(`✓ Giorno ${S.pistaGiorno + 1} copiato sul Giorno ${targetIdx + 1}. Ricordati di «Salva programma».`);
}

// tab dei giorni (condivisa da pista velocità/lanci/mezzo): pulsanti + «＋» (fino a 5) + rimuovi il giorno corrente
// giorno della settimana: 7 bottoni al centro. Sotto i giorni già usati da un altro «Giorno» del mesociclo compare G2, G3…
const GG_SETT_BTN = [["lun", "Lun", "lunedì"], ["mar", "Mar", "martedì"], ["mer", "Mer", "mercoledì"], ["gio", "Gio", "giovedì"], ["ven", "Ven", "venerdì"], ["sab", "Sab", "sabato"], ["dom", "Dom", "domenica"]];
function _selGiornoSett(giorni, idx, fn) {
  giorni = giorni || [];
  const val = (giorni[idx] && giorni[idx].giornoSett) || "";
  const usati = {};
  giorni.forEach((x, i) => { if (i !== idx && x && x.giornoSett) usati[x.giornoSett] = (usati[x.giornoSett] ? usati[x.giornoSett] + "·" : "G") + (i + 1); });
  const btn = ([k, l]) => {
    const on = val === k;
    return `<button type="button" onclick="${fn}('giornoSett','${on ? "" : k}')" title="${on ? "Tocca di nuovo per togliere" : "Giorno " + (idx + 1) + " di " + k}" style="flex:1;max-width:52px;min-width:0;height:46px;padding:0;border-radius:10px;border:1px solid ${on ? "var(--blu)" : (usati[k] ? "var(--line2)" : "var(--line)")};background:${on ? "var(--blu)" : "var(--card2)"};color:${on ? "#fff" : "var(--txt)"};font-weight:700;font-size:13px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.15">${l}${usati[k] ? `<span style="font-size:9.5px;font-weight:500;opacity:.7">${usati[k]}</span>` : ""}</button>`;
  };
  const nome = (GG_SETT_BTN.find(x => x[0] === val) || [])[2];
  return `<label class="lab" style="display:block;text-align:center">Giorno della settimana</label>
    <div style="display:flex;justify-content:center;gap:5px;margin-top:8px">${GG_SETT_BTN.map(btn).join("")}</div>
    <p class="et" style="text-align:center;margin:6px 0 0">${nome ? `Il <b>Giorno ${idx + 1}</b> si fa di <b>${nome}</b>` : `Scegli in che giorno si fa il <b>Giorno ${idx + 1}</b>`}</p>`;
}
// quanti giorni può avere un mesociclo (pista e palestra): 12 → anche 7 giorni o doppie sedute
const MAX_GIORNI_PROG = 12;
function tabGiorniPista(m) {
  const n = (m.giorni || []).length;
  const tabs = m.giorni.map((_, i) => `<button class="${i === S.pistaGiorno ? "on" : ""}" onclick="selGiorno(${i})">Giorno ${i + 1}</button>`).join("");
  const ro = progBloccato();
  const add = !ro && n < MAX_GIORNI_PROG ? `<button onclick="pistaAddGiorno()" title="Aggiungi un giorno (massimo ${MAX_GIORNI_PROG})">＋</button>` : "";
  const del = !ro && n > 1 ? `<div style="margin:6px 0 11px"><button class="btn btn-2" style="width:auto;padding:6px 11px;font-size:12px" onclick="pistaDelGiorno(${S.pistaGiorno})">🗑 Rimuovi Giorno ${S.pistaGiorno + 1}</button></div>` : "";
  return `<div class="tabbar" style="flex-wrap:wrap">${tabs}${add}</div>${del}`;
}

// ---------- vista ----------
function vistaProgrammaPista() {
  // se stai programmando per un singolo atleta senza programma personale → prima il prompt di creazione (mai l'editor madre)
  if (S.progAtleta && typeof _gateProgAtleta === "function") { const gate = _gateProgAtleta("pista"); if (gate) return gate; }
  // il gruppo Mezzofondo/Fondo ha un editor dedicato (mezzi, ritmi/km, corsa continua)
  if ((S.progGruppo || "vel") === "mezzo" && typeof vistaProgrammaPistaMezzo === "function") return vistaProgrammaPistaMezzo();
  if ((S.progGruppo || "vel") === "lanci" && typeof vistaProgrammaPistaLanci === "function") return vistaProgrammaPistaLanci();
  const p = pistaInit();
  if (_mesoNormalizza("pista") < 0) return _vistaNessunMesoAttivo("pista");
  const m = p.mesocicli[S.pistaMeso];
  if (S.pistaGiorno >= m.giorni.length) S.pistaGiorno = 0;   // giorno fuori range (es. dopo aver ridotto i giorni)
  const g = m.giorni[S.pistaGiorno];
  const pb = pistaPB();
  // la distanza si scrive a mano (come per il mezzofondo): il tempo target si calcola su QUALSIASI distanza
  // (interpolazione/estrapolazione della curva), non solo sulle distanze "classiche".
  const routineOpt = Object.keys(DEMO.schede || {});
  const optSel = (val, arr, mostraVuoto) => `${mostraVuoto ? '<option value="">—</option>' : ""}${arr.map(x => `<option value="${String(x).replace(/"/g, "&quot;")}" ${String(val) === String(x) ? "selected" : ""}>${x}</option>`).join("")}`;

  // header profilo + PB
  const testa = `
    <div class="card"><h3>Programma Pista</h3>
      <p class="et" style="margin-top:2px">Scrivi contenuto, distanza, n°, recupero e % velocità: il <b>tempo richiesto</b> e la <b>m/s</b> escono da soli dal PB. Il volume è automatico.</p>
      <p class="et" style="margin-top:8px;color:var(--ambra,#e6a83c)">${S.progAtleta ? "⚠️ Programma <b>personale</b>: le modifiche valgono per l'atleta <b>solo dopo</b> «💾 Salva programma» qui in fondo." : "⚠️ Il programma <b>madre</b> vale per gli atleti <b>solo dopo</b> aver premuto «💾 Salva programma» qui in fondo."}</p></div>
    ${S.progAtleta ? "" : `<div class="card" style="border-color:rgba(240,168,60,.55)">
      <p class="et" style="margin:0;color:var(--ambra,#e6a83c)">⚠️ Questo è il <b>programma MADRE del gruppo</b>: le modifiche valgono per <b>TUTTI</b> gli atleti che lo seguono. Per cambiare <b>solo un atleta</b> scegli il suo nome qui sopra in «Programma per», oppure dal suo dettaglio «Adatta contenuto».</p></div>`}
    <div class="card">
      <div class="griglia2">
        <div><label class="lab">Profilo velocità</label>
          <select onchange="setPistaTop('profilo',this.value)" style="margin-top:6px">
            <option value="">—</option>${optSel(p.profilo, PISTA_PROFILI, false)}</select></div>
        <div><label class="lab">Riferimento tempi <span style="color:var(--txt3)">(solo per i tempi, non limita a lui)</span></label>
          <select onchange="setPistaTop('atletaRif',this.value)" style="margin-top:6px">
            <option value="">🎯 Programma madre (PB a mano)</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${p.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select></div>
      </div>
      <div style="margin-top:10px">
        <label class="lab">PB di riferimento (s) ${p.atletaRif ? "<span style='color:var(--txt3)'>(dall'atleta)</span>" : ""}</label>
        <input inputmode="decimal" value="${p.atletaRif ? (pb != null ? pb : "") : (p.pbManuale || "")}" ${p.atletaRif ? "disabled" : ""}
          placeholder="es. 10.90" oninput="setPistaTopVal('pbManuale',this.value)" onchange="disegna()" style="margin-top:6px">
      </div>
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)">
        <label class="lab">🎯 Taratura fine sui 150+ <span style="color:var(--txt3)">(opzionale)</span></label>
        ${p.atletaRif
          ? `<p class="et" style="margin-top:4px">Se l'atleta ha i PB di <b>60 m</b> e <b>100 m</b>, i tempi di ogni distanza (150 compreso) si calcolano sul <b>ritmo reale</b> tra quei due PB — più fedeli dei coefficienti.</p>`
          : `<div class="griglia2" style="margin-top:6px">
              <input inputmode="decimal" value="${p.pb60 || ""}" placeholder="PB 60 m (s)" oninput="setPistaTopVal('pb60',this.value)" onchange="disegna()">
              <input inputmode="decimal" value="${p.pb100 || ""}" placeholder="PB 100 m (s)" oninput="setPistaTopVal('pb100',this.value)" onchange="disegna()">
            </div>
            <p class="et" style="margin-top:6px;color:var(--txt3)">Metti <b>sia 60 che 100</b>: i tempi (150 e oltre) si calcolano sul ritmo reale tra i due → combaciano coi PB. Se lasci vuoto, vale il PB singolo sopra.</p>`}
      </div>
      <p class="et" style="margin-top:8px">${p.profilo ? (_pbDoppiMadre() ? "Tempi calcolati sui <b>due PB (60 + 100)</b>." : (pb != null ? `Tempi target calcolati sul PB ${pb} s.` : "Manca il PB: scrivilo o scegli un atleta.")) : "Scegli il profilo velocità per calcolare i tempi."}</p>
    </div>`;

  // selettore mesociclo (in corso + prossimi; i terminati nell'archivio)
  const tabMeso = _tabMesoHTML("pista");

  const cicli = pistaCicliPiano();
  const nSett = nSettimaneMeso(m);
  const testaMeso = `${typeof _avvisoInizioMeso === "function" ? _avvisoInizioMeso(m) : ""}<div class="card">
      <label class="lab">Mesociclo dal Piano &amp; Picco</label>
      <select onchange="setPistaMesoDaPiano(this.value)" style="margin-top:6px">
        <option value="">— scegli (o imposta a mano) —</option>
        ${cicli.map((c, i) => `<option value="${i}">Ciclo ${c.ciclo} · ${c.nWeeks} sett · dal ${c.data.getDate()} ${MESI_IT[c.data.getMonth()]}</option>`).join("")}
      </select>
      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Ciclo (carico+scarico)</label>
          <select onchange="setPistaMeso('ciclo',this.value)" style="margin-top:6px"><option value="">—</option>${optSel(m.ciclo, (typeof CICLI !== "undefined" ? CICLI : []), false)}</select></div>
        <div><label class="lab">Inizio Sett. 1</label>
          <input type="date" value="${m.inizio || ""}" onchange="setPistaMeso('inizio',this.value)" style="margin-top:6px"></div>
      </div>
      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Blocco</label>
          <select onchange="setPistaMeso('blocco',this.value)" style="margin-top:6px"><option value="">—</option>${optSel(m.blocco, (typeof BLOCCHI !== "undefined" ? BLOCCHI : []), false)}</select></div>
        <div><label class="lab">Focus mesociclo</label>
          <input value="${(m.focus || "").replace(/"/g, "&quot;")}" placeholder="Es. accelerazione" oninput="setPistaMesoVal('focus',this.value)" onchange="disegna()" style="margin-top:6px"></div>
      </div>
      <div style="margin-top:12px">${selScaricoMeso(m, "setPistaMeso")}</div>
      <p class="et" style="margin-top:10px">${m.ciclo ? `<b style="color:var(--txt)">${nSett} settimane</b> (ciclo ${m.ciclo}) · l'ultima è di scarico (−${scaricoPctVal(m)}% volume)` : "Scegli un ciclo (o prendilo dal Piano & Picco) per sapere quante settimane sono e quale è lo scarico."}</p>
    </div>`;

  // selettore giorno
  const tabGiorno = tabGiorniPista(m);

  const testaGiorno = `<div class="card">
      ${_selGiornoSett(m.giorni, S.pistaGiorno, "setPistaGiorno")}
      <label class="lab" style="display:block;margin-top:12px">Riscaldamento</label>
      <button class="btn btn-2" style="margin-top:6px;text-align:left" onclick="apriRiscPista()">${riscRiassunto(g)}</button>
      <label class="lab" style="display:block;margin-top:12px">Pliometria / policoncorrenza</label>
      <button class="btn btn-2" style="margin-top:6px;text-align:left" onclick="apriPlio()">${plioRiassunto(g)}</button>
      <label class="lab" style="display:block;margin-top:12px">Core stability</label>
      <button class="btn btn-2" style="margin-top:6px;text-align:left" onclick="apriCore()">${coreRiassunto(g)}</button>
      <label class="lab" style="display:block;margin-top:12px">Esercizi speciali</label>
      <button class="btn btn-2" style="margin-top:6px;text-align:left" onclick="apriSpeciali()">${specialiRiassunto(g)}</button>
      ${typeof _selCopiaGiorno === "function" ? _selCopiaGiorno(m.giorni, S.pistaGiorno, "copiaGiornoPista") : ""}
      ${typeof _toggleBiciGiornoHTML === "function" ? _toggleBiciGiornoHTML(g) : ""}
    </div>`;

  // le settimane del giorno (numero dal ciclo del mesociclo)
  const listaSett = settimaneDelGiorno(m, g);
  const copiaBtn = listaSett.length > 1
    ? `<button class="btn btn-2" style="margin-bottom:11px" onclick="pistaCopiaSettimana()">⧉ Copia settimana 1 sulle altre${m.ciclo && m.ciclo !== "1" ? ` (scarico −${scaricoPctVal(m)}% auto)` : ""}</button>`
    : "";
  const settimane = (g.bici && typeof _settimaneBiciGiorno === "function") ? _settimaneBiciGiorno(m, g, listaSett) : listaSett.map((sett, s) => {
    const scar = isScaricoIdx(m, s);
    const nota = (sett.nota || "").trim();
    const righe = sett.righe.map((r, i) => {
      const salti = !!r.salti;
      const sc = salti ? null : _scalaDist(r.distanza);
      const t = (sc || salti) ? null : pistaTempo(r.distanza, r.perc);
      const ms = t && r.distanza ? (Number(r.distanza) / t) : null;
      const tCell = salti ? "—" : sc ? sc.map(d => { const tt = pistaTempo(d, r.perc); return tt != null ? tt.toFixed(2) : "—"; }).join("·") : (t != null ? t.toFixed(2) : "—");
      const btnSalti = `<button type="button" onclick="pistaToggleSalti(${s},${i})" title="${salti ? "Riga di SALTI (conta i salti). Tocca per tornare a corsa (metri)" : "Segna come SALTI: conta i salti invece dei metri"}" style="height:30px;padding:0 7px;border-radius:6px;cursor:pointer;font-size:14px;border:1px solid ${salti ? "var(--blu)" : "var(--line2,#2a3550)"};background:${salti ? "rgba(77,154,255,.18)" : "transparent"};opacity:${salti ? 1 : .55}">🦘</button>`;
      return `<tr${salti ? ' style="background:rgba(77,154,255,.06)"' : ""}>
        <td><div style="display:flex;gap:4px;align-items:center">${btnSalti}<input value="${(r.contenuto || "").replace(/"/g, "&quot;")}" placeholder="${salti ? "es. salti in lungo" : "lavoro"}" oninput="setPistaRigaVal(${s},${i},'contenuto',this.value)" style="min-width:120px"></div></td>
        <td><input value="${r.distanza || ""}" placeholder="${salti ? "rincorsa" : "m · o 40-50-60"}" oninput="setPistaRigaVal(${s},${i},'distanza',this.value)" onchange="disegna()" style="min-width:58px" title="${salti ? "Rincorsa (facoltativa): es. 8 passi o 12 m" : "Un numero (60) o una scala di distanze: 40-50-60"}"></td>
        <td>${typeof _stepCell === "function" ? _stepCell(r.n, "n°", "pistaStepN(" + s + "," + i + ",-1)", "pistaStepN(" + s + "," + i + ",1)", "setPistaRigaVal(" + s + "," + i + ",'n',this.value)", "40px") : `<input inputmode="numeric" value="${r.n || ""}" placeholder="n°" oninput="setPistaRigaVal(${s},${i},'n',this.value)" onchange="disegna()" style="min-width:52px">`}</td>
        <td><input value="${(r.rec || "").replace(/"/g, "&quot;")}" placeholder="${sc ? "rec rip" : "rec"}" oninput="setPistaRigaVal(${s},${i},'rec',this.value)" style="min-width:66px">${sc ? `<input value="${(r.recSerie || "").replace(/"/g, "&quot;")}" placeholder="rec blocco" title="Recupero tra un blocco e l'altro" oninput="setPistaRigaVal(${s},${i},'recSerie',this.value)" style="min-width:66px;margin-top:4px">` : ""}</td>
        <td>${salti ? `<span class="et" style="display:block;text-align:center;color:var(--blu);font-weight:600">🦘 salti</span>` : `<div style="display:flex;align-items:center;gap:2px">
          <button type="button" onclick="pistaStepPerc(${s},${i},-2.5)" title="−2.5%" style="width:24px;height:30px;flex:none;padding:0;border:1px solid var(--line2,#2a3550);background:var(--card2,#171c28);color:var(--txt,#e6ebf5);border-radius:6px;font-size:15px;font-weight:700;cursor:pointer">−</button>
          <input inputmode="decimal" value="${r.perc || ""}" placeholder="%" oninput="setPistaRigaVal(${s},${i},'perc',this.value)" onchange="disegna()" style="width:42px;min-width:42px;text-align:center">
          <button type="button" onclick="pistaStepPerc(${s},${i},2.5)" title="+2.5%" style="width:24px;height:30px;flex:none;padding:0;border:1px solid var(--line2,#2a3550);background:var(--card2,#171c28);color:var(--txt,#e6ebf5);border-radius:6px;font-size:15px;font-weight:700;cursor:pointer">＋</button>
        </div>`}</td>
        <td class="pauto">${tCell}</td>
        <td class="pauto">${salti ? "—" : sc ? "scala" : (ms != null ? ms.toFixed(2) : "—")}</td>
        <td><button class="chiudi" style="font-size:14px" onclick="pistaDelRiga(${s},${i})" aria-label="Rimuovi">✕</button></td>
      </tr>`;
    }).join("");
    return `<div class="card"${scar ? ' style="border-color:rgba(240,168,60,.45)"' : ""}>
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
        <p style="font-weight:600;font-size:13px;margin:0">Settimana ${s + 1}</p>
        ${scar ? `<span class="pill p-giallo">scarico −${scaricoPctVal(m)}%</span>` : ""}
        ${typeof _finestrellaSett === "function" ? _finestrellaSett("pista", s, listaSett.length) : ""}
      </div>
      <div class="p-scroll"><table class="ptab pista-w">
        <thead><tr><th>Contenuto</th><th>Distanza</th><th>n°</th><th>Rec</th><th>% vel</th><th>Tempo (s)</th><th>m/s</th><th></th></tr></thead>
        <tbody>${righe}</tbody>
      </table></div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
        <button class="btn btn-2" style="width:auto;padding:8px 14px" onclick="pistaAddRiga(${s})">＋ riga</button>
        <span class="et">Volume: <b style="color:var(--verde);font-size:14px">${volumeSett(sett).toLocaleString("it-IT")} m</b>${saltiSett(sett) ? ` · <b style="color:var(--blu);font-size:14px">🦘 ${saltiSett(sett)} salti</b>` : ""}</span>
      </div>
      ${s === 0 ? `<p class="et" style="margin-top:6px">💡 In <b>Distanza</b> puoi scrivere una <b>scala</b>, es. <b>40-50-60</b>: con n°=3 l'atleta fa 40-50-60 ripetuto 3 volte (volume e tempi calcolati per ogni distanza). Per i <b>saltatori</b> tocca <b>🦘</b> sulla riga: conta i <b>salti</b> (n°) invece dei metri, e in Distanza scrivi la rincorsa.</p>` : ""}
      ${s > 0 && !scar ? `<div style="display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap">
        <span class="et" style="margin:0">↑ da sett. ${s}:</span>
        <select id="pgt-${s}" onchange="progSwitch('pgt-${s}','pgp-${s}')" style="padding:7px 8px;width:auto;flex:none"><option value="volume">Volume</option><option value="intensita">Intensità</option></select>
        <select id="pgp-${s}" style="padding:7px 8px;width:auto;flex:none">${PROG_VOL.map(o => `<option>${o}</option>`).join("")}</select>
        <button class="btn btn-2" style="width:auto;padding:7px 12px" onclick="applicaProgrPista(${s})">+% applica</button>
      </div>` : ""}
      ${s > 0 && scar ? `<button class="btn btn-2" style="margin-top:8px" onclick="applicaScaricoPista(${s})">⬇ Scarico: volume −${scaricoPctVal(m)}% dalla sett. ${s}</button>` : ""}
      <button class="btn btn-2" style="margin-top:8px;text-align:left;font-size:13px" onclick="apriNotaSeduta(${s})">📋 ${nota ? "Focus: " + (nota.length > 42 ? nota.slice(0, 42) + "…" : nota) : "Focus del giorno (lo vede l'atleta)"}</button>
    </div>`;
  }).join("");

  const estendiPersonali = !S.progAtleta ? `<div class="card" style="border-color:rgba(77,154,255,.4)">
      <p class="et" style="margin:0 0 8px">Alcuni atleti hanno un <b>programma personale</b> e NON prendono in automatico i mesocicli del madre. Con questo tasto copi <b>il mesociclo mostrato</b> nei loro programmi — <b>scegli tu quali atleti</b> includere — es. un atleta col meso precedente modificato riparte col madre uguale agli altri.</p>
      <button class="btn btn-2" style="width:auto;padding:8px 14px" onclick="pistaEstendiAiPersonali()">📥 Estendi questo mesociclo agli atleti con programma personale</button>
    </div>` : "";
  return (typeof selettoreProgGruppo === "function" ? selettoreProgGruppo() : "") + (typeof _barraLock === "function" ? _barraLock() : "") + tabMeso + _lk(testa + testaMeso + estendiPersonali + (typeof _cardCopiaMesoDaAtleta === "function" ? _cardCopiaMesoDaAtleta("pista") : "")) + tabGiorno + _lk(testaGiorno + copiaBtn + settimane) + (typeof _barraSalvaMadre === "function" ? _barraSalvaMadre("pista") : "");
}
