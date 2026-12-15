// Report completo dell'atleta, stampabile → PDF (Stampa del browser → Salva come PDF). Nessuna libreria.

function apriReport(id) { S.report = id; disegna(); window.scrollTo(0, 0); }
function chiudiReport() { S.report = null; disegna(); window.scrollTo(0, 0); }

const _REPORT_CSS = `
#app-report{background:#fff;color:#1a1f2b;max-width:840px;margin:0 auto;padding:26px 30px;font-family:Calibri,'Segoe UI',Arial,sans-serif;line-height:1.5;box-shadow:0 2px 14px rgba(0,0,0,.18);border-radius:8px}
#app-report h1{font-size:25px;margin:0 0 2px;color:#2B4C7E}
#app-report h2{font-size:15px;margin:22px 0 8px;color:#2B4C7E;border-bottom:2px solid #2B4C7E;padding-bottom:3px;text-transform:uppercase;letter-spacing:.02em}
#app-report .sub{color:#5a6472;font-size:13px;margin:0 0 3px}
#app-report table{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:4px}
#app-report th{background:#2B4C7E;color:#fff;text-align:left;padding:6px 8px;font-weight:600}
#app-report td{border:1px solid #d7dde7;padding:5px 8px;vertical-align:top}
#app-report tr:nth-child(even) td{background:#f5f8fc}
#app-report .kpi{display:flex;gap:10px;flex-wrap:wrap;margin-top:6px}
#app-report .kpi .box{flex:1;min-width:110px;border:1px solid #d7dde7;border-radius:6px;padding:8px 11px;text-align:center}
#app-report .kpi .k{font-size:10.5px;color:#5a6472;text-transform:uppercase;letter-spacing:.03em}
#app-report .kpi .v{font-size:22px;font-weight:700;margin-top:2px}
#app-report .g{color:#1a7a3a}
#app-report .y{color:#a86800}
#app-report .r{color:#b02a37}
#app-report .note{font-size:12.5px;color:#333;background:#f5f8fc;border-left:3px solid #2B4C7E;padding:6px 10px;margin-top:6px;border-radius:0 4px 4px 0}
#app-report .muted{color:#8a94a3}
#app-report .two{display:flex;gap:22px;flex-wrap:wrap}
#app-report .two>div{flex:1;min-width:280px}
#app-report .foot{margin-top:26px;padding-top:8px;border-top:1px solid #d7dde7;font-size:11px;color:#8a94a3;text-align:center}
#app-report .only-print{display:none}
#app-report .report-nota{width:100%;box-sizing:border-box;font-family:inherit;font-size:13px;line-height:1.5;padding:9px 11px;border:1px solid #cdd6e4;border-radius:6px;margin-top:4px;resize:vertical}
#app-report .cover{background:linear-gradient(135deg,#2B4C7E,#3d6bb0);color:#fff;padding:22px 24px;border-radius:8px;margin-bottom:16px}
#app-report .cover-brand{display:flex;align-items:center;gap:8px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.92}
#app-report .cover-logo{width:22px;height:22px;border-radius:6px;background:#fff;padding:1px}
#app-report .cover-hero{display:flex;align-items:center;gap:16px;margin-top:14px}
#app-report .cover-foto{width:74px;height:74px;border-radius:50%;object-fit:cover;border:3px solid rgba(255,255,255,.85);flex:none}
#app-report .cover-foto-ph{width:74px;height:74px;border-radius:50%;background:rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:700;color:#fff;border:3px solid rgba(255,255,255,.5);flex:none}
#app-report .cover-name{font-size:27px;font-weight:700;line-height:1.1}
#app-report .cover-sub{font-size:14px;opacity:.95;margin-top:4px}
#app-report .cover-meta{margin-top:14px;font-size:11px;opacity:.82;border-top:1px solid rgba(255,255,255,.28);padding-top:9px}
#app-report .print-footer{display:none}
@media print{
  body *{visibility:hidden!important}
  #app-report,#app-report *{visibility:visible!important}
  #app-report{position:absolute;left:0;top:0;width:100%;max-width:none;box-shadow:none;border-radius:0;padding:0}
  .no-print{display:none!important}
  #app-report .only-print{display:block!important}
  #app-report .cover{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  #app-report th,#app-report .cover{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  #app-report .print-footer{display:block;position:fixed;bottom:4mm;left:0;right:0;text-align:center;font-size:8.5px;color:#8a94a3}
  h2{page-break-after:avoid;break-after:avoid}
  tr{page-break-inside:avoid;break-inside:avoid}
  svg,.kpi{page-break-inside:avoid;break-inside:avoid}
  @page{margin:12mm}
}
`;

function _rClsPront(v) { v = parseFloat(v); return isNaN(v) ? "" : (v >= 3.5 ? "g" : v >= 2.5 ? "y" : "r"); }
// ACWR: verde 0.8–1.3 · giallo 1.3–1.5 · ROSSO solo il picco > 1.5. Il carico BASSO (< 0.8) è giallo, non rischio.
function _rClsAcwr(v) { v = parseFloat(v); return isNaN(v) ? "" : (v >= 0.8 && v <= 1.3 ? "g" : (v <= 1.5 ? "y" : "r")); }
function _rClsAder(v) { return v >= 85 ? "g" : v >= 70 ? "y" : "r"; }
function _rDataL(v) { return typeof fmtDataAnno === "function" ? fmtDataAnno(v) : v; }

// un evento è un salto (misura in metri) anche se l'atleta è "velocità"
function _rEvSalto(ev) { return (typeof EV_SALTI !== "undefined" && EV_SALTI.includes(ev)) || /salto|lungo|triplo|asta/i.test(ev || ""); }
// formato risultato per disciplina: velocità "10.96s" / oltre il minuto 1'00"00 · mezzo/fondo min o ore:min:sec.cent · lanci/salti metri
function _rFmtMis(disc, raw, evento) {
  if (raw == null || raw === "") return "";
  const metri = disc === "lanci" || _rEvSalto(evento);
  const n = (typeof parseMisura === "function") ? parseMisura(metri ? "lanci" : disc, raw) : parseFloat(String(raw).replace(",", "."));
  if (n == null || isNaN(n)) return String(raw);
  if (metri) return n.toFixed(2) + " m";
  if (disc === "mezzofondo" || disc === "fondo") {
    const h = Math.floor(n / 3600), rem = n - h * 3600, mm = Math.floor(rem / 60), ss = rem - mm * 60;
    const sw = Math.floor(ss + 1e-6), cc = Math.round((ss - sw) * 100);
    const cs = cc > 0 ? "." + String(cc).padStart(2, "0") : "";
    return (h > 0 ? h + ":" + String(mm).padStart(2, "0") : String(mm)) + ":" + String(sw).padStart(2, "0") + cs;
  }
  // velocità (e default): secondi sotto il minuto, M'SS"cc oltre (es. 400 m)
  if (n < 60) return (Math.round(n * 100) / 100).toFixed(2) + "s";
  const mm = Math.floor(n / 60), ss = n - mm * 60, sw = Math.floor(ss + 1e-6), sc = Math.round((ss - sw) * 100);
  return mm + "'" + String(sw).padStart(2, "0") + "\"" + String(sc).padStart(2, "0");
}

// programma per mesociclo (Pista/Campo + Palestra): settimana-tipo per giorno.
// gOverride = per stampare il programma MADRE di un gruppo (a può essere null → niente grafico salute)
function _rProgrammaMesocicli(a, gOverride, soloMeso, inclusiAtleti) {
  const g = gOverride || ((typeof gruppoDi === "function" && a) ? gruppoDi(a) : "vel");
  const unSoloMeso = (soloMeso != null && soloMeso !== "");   // stampa di un singolo mesociclo
  // inclusiAtleti: null → tutti gli atleti con differenze (comportamento storico); array di id → solo quelli (vuoto = solo madre)
  const _incluso = x => !Array.isArray(inclusiAtleti) || inclusiAtleti.includes(x.id);
  const pista = (typeof pistaDi === "function") ? pistaDi(g) : (DEMO.pista || null);
  const pal = (typeof palDi === "function") ? palDi(g) : (DEMO.palestra || null);
  const esc = t => escH(t);   // testo scritto dal coach: SEMPRE escapato
  const rigaPista = r => {
    if (g === "lanci" && r.corsa) return `🏃 ${r.mezzo || r.contenuto || "corsa"}${r.n && r.dist ? " " + r.n + "×" + r.dist + "m" : ""}${r.rec ? " · rec " + r.rec : ""}`.trim();
    if (g === "lanci") return `${r.mezzo || r.contenuto || ""}${r.kg ? " " + r.kg + "kg" : ""}${r.n ? " ×" + r.n : ""}${r.tipo ? " (" + r.tipo + ")" : ""}${r.rec ? " · rec " + r.rec : ""}`.trim();
    if (r.salti) return `🦘 ${r.contenuto || "salti"}${r.n ? " " + r.n + " salti" : ""}${r.distanza ? " · rincorsa " + r.distanza : ""}${r.rec ? " · rec " + r.rec : ""}`.trim();
    if (g === "mezzo") return `${r.mezzo || r.contenuto || ""}${(Number(r.distanza) > 0) ? " " + (Number(r.n) > 0 ? r.n + "×" : "") + r.distanza + "m" : ""}${r.min ? " " + r.min + "′" : ""}${r.rec ? " · rec " + r.rec : ""}`.trim();
    return `${r.contenuto || ""}${(r.distanza && r.n) ? " " + r.n + "×" + r.distanza + "m" : ""}${r.perc ? " @" + r.perc + "%" : ""}${r.rec ? " · rec " + r.rec : ""}`.trim();
  };
  const rigaPal = r => `${r.esercizio || ""}${(r.serie && r.rep) ? " " + r.serie + "×" + r.rep : ""}${r.perc ? " @" + r.perc + "%" : ""}${r.tut ? " · TUT " + r.tut : ""}${r.rec ? " · rec " + r.rec : ""}`.trim();

  // dettaglio riscaldamento del giorno (mobilità/attivazione/andature/ostacoli attivati, con gli esercizi del protocollo)
  const riscDett = gi => {
    const risc = gi.risc || {};
    const tipi = (typeof RISC_TIPI_PISTA !== "undefined") ? RISC_TIPI_PISTA : [];
    const ord = (typeof riscOrdine === "function") ? riscOrdine(gi).map(k => tipi.find(t => t[0] === k)).filter(Boolean) : tipi;
    const parts = ord.filter(([k]) => risc[k] && risc[k].on).map(([k, label]) => {
      const prot = risc[k].prot || "";
      const es = (typeof riscVoci === "function") ? riscVoci(gi, k) : ((prot && DEMO.schede && DEMO.schede[prot]) ? DEMO.schede[prot] : []);
      return `<div class="rz"><b>${esc(label)}</b>${prot ? " — " + esc(prot) : ""}${es.length ? `<div class="rzes">${es.map(esc).join(" · ")}</div>` : ""}</div>`;
    });
    return parts.length ? `<div class="gsec"><span class="gk">Riscaldamento</span>${parts.join("")}</div>` : "";
  };
  const plioDett = gi => {
    const pl = (gi.plio || []).filter(r => r.es);
    if (!pl.length) return "";
    const txt = pl.map(r => (typeof plioTxt === "function" ? plioTxt(r) : r.es)).map(esc).join(" · ");
    return `<div class="gsec"><span class="gk">Pliometria / policoncorrenza</span><div class="rz">${txt}</div></div>`;
  };
  const coreDett = gi => {
    const cc = (gi.core || []).filter(r => r.es);
    if (!cc.length) return "";
    const txt = cc.map(r => (typeof coreTxt === "function" ? coreTxt(r) : r.es)).map(esc).join(" · ");
    return `<div class="gsec"><span class="gk">Core stability</span><div class="rz">${txt}</div></div>`;
  };
  const specialiDett = gi => {
    const ss = (gi.speciali || []).filter(r => r.es);
    if (!ss.length) return "";
    const txt = ss.map(r => (typeof specialiTxt === "function" ? specialiTxt(r) : r.es)).map(esc).join(" · ");
    return `<div class="gsec"><span class="gk">Esercizi speciali</span><div class="rz">${txt}</div></div>`;
  };
  const _progDi = (x, tipo) => tipo === "palestra" ? ((typeof _progPal === "function") ? _progPal(x) : pal) : ((typeof _progPista === "function") ? _progPista(x) : pista);
  // un atleta è "allineato" al madre per un tipo/mesociclo se ha gli STESSI giorni-settimana e nello stesso ordine
  // (giorni spostati inclusi): se sì → differenze inline nella cella; se no → programma su misura in un blocco a parte.
  const _allineato = (x, tipo, mi, madre) => {
    const prog = _progDi(x, tipo);
    const mm = madre && madre.mesocicli && madre.mesocicli[mi];
    const xm = prog && prog.mesocicli && prog.mesocicli[mi];
    if (!mm) return true;
    if (!xm) return false;
    const wM = (mm.giorni || []).map(gio => gio.giornoSett || "");
    const wX = (xm.giorni || []).map((gio, j) => (typeof giornoSettEff === "function" ? giornoSettEff(x, tipo, j, gio) : gio.giornoSett) || "");
    return JSON.stringify(wM) === JSON.stringify(wX);
  };
  // differenze inline (stessa struttura di giorni): ✳ Nome: cosa fa — SOLO nella stampa di GRUPPO (madre)
  const diffCella = (tipo, mi, giIdx, si, madreRighe) => {
    if (a) return "";   // nel report del singolo atleta non servono le differenze di gruppo
    const atl = (typeof atletiDelGruppo === "function") ? atletiDelGruppo(g).filter(x => !x.bloccato && _incluso(x)) : [];
    if (!atl.length) return "";
    const rf = tipo === "palestra" ? rigaPal : rigaPista;
    const madreProg = tipo === "palestra" ? pal : pista;
    const linee = [];
    atl.forEach(x => {
      if (!_allineato(x, tipo, mi, madreProg)) return;   // giorni diversi → va nel blocco «su misura», non qui
      const eff = (typeof _rDiffRigheAtl === "function") ? _rDiffRigheAtl(x, tipo, _progDi(x, tipo), madreProg, mi, giIdx, si) : madreRighe;
      if (JSON.stringify(eff || []) === JSON.stringify(madreRighe || [])) return;
      const txt = (eff || []).map(rf).filter(Boolean).map(esc).join(" · ") || "riposo";
      linee.push(`<div class="diff-atl">✳ <b>${esc(x.nome)}:</b> ${txt}</div>`);
    });
    return linee.join("");
  };
  // blocco «programma su misura» per un atleta con giorni diversi dal madre (mesociclo mi, un tipo): giorno vero → righe per settimana
  const _blkSuMisura = (x, tipo, mi, rf, madre) => {
    const prog = _progDi(x, tipo);
    const xm = prog && prog.mesocicli && prog.mesocicli[mi];
    if (!xm || !(xm.giorni || []).length) return "";
    const nSett = (typeof nSettimaneMeso === "function") ? nSettimaneMeso(xm) : ((xm.giorni[0].settimane || []).length || 4);
    let giorni = "";
    (xm.giorni || []).forEach((gio, gj) => {
      const wd = (typeof giornoSettEff === "function") ? giornoSettEff(x, tipo, gj, gio) : gio.giornoSett;
      let rows = "";
      for (let si = 0; si < nSett; si++) {
        const ov = (typeof overrideRighe === "function") ? overrideRighe(x, tipo, mi, gj, si) : null;
        const righe = (ov || (gio.settimane && gio.settimane[si] && gio.settimane[si].righe) || []);
        const txt = righe.map(rf).filter(Boolean).map(esc).join(" · ");
        if (txt) rows += `<tr><td class="wk">Sett ${si + 1}</td><td>${txt}</td></tr>`;
      }
      if (rows) giorni += `<div class="gsec"><span class="gk">${esc(wd || ("Giorno " + (gj + 1)))}</span><table class="lavtab"><tbody>${rows}</tbody></table></div>`;
    });
    return giorni ? `<div class="gday" style="border-style:dashed"><h3 class="gtit" style="color:#b45309">✳ ${esc(x.nome)} — programma su misura</h3>${giorni}</div>` : "";
  };
  // lavoro (ripetute) settimana per settimana — così si legge tutto il mesociclo (+ ✳ differenze per atleta nella stampa di gruppo)
  const lavoroDett = (gi, rigaFn, colLabel, m, tipo, mi, giIdx) => {
    const nSett = (typeof nSettimaneMeso === "function" && m) ? nSettimaneMeso(m) : (gi.settimane || []).length;
    const setts = (gi.settimane || []).slice(0, nSett);
    const rows = setts.map((sett, si) => {
      const righe = (sett.righe || []).map(rigaFn).filter(Boolean);
      const diff = diffCella(tipo, mi, giIdx, si, sett.righe || []);
      if (!righe.length && !diff) return "";
      const scar = (typeof isScaricoIdx === "function" && m) ? isScaricoIdx(m, si) : false;
      const cella = (righe.length ? righe.map(r => `<div>${esc(r)}</div>`).join("") : `<span class="muted">— riposo/vuoto</span>`) + diff;
      return `<tr><td class="wk">Sett ${si + 1}${scar ? " ⬇" : ""}</td><td>${cella}</td></tr>`;
    }).filter(Boolean).join("");
    return rows ? `<div class="gsec"><span class="gk">${esc(colLabel)}</span><table class="lavtab"><tbody>${rows}</tbody></table></div>` : "";
  };
  const giornoCard = (gi, idx, rigaFn, colLabel, m, tipo, mi) => {
    const risc = riscDett(gi), plio = plioDett(gi), core = coreDett(gi), spec = specialiDett(gi), lav = lavoroDett(gi, rigaFn, colLabel, m, tipo, mi, idx);
    if (!risc && !plio && !core && !spec && !lav) return "";
    return `<div class="gday"><h3 class="gtit">Giorno ${idx + 1}${gi.giornoSett ? " · " + esc(gi.giornoSett) : ""}</h3>${risc}${plio}${core}${spec}${lav}</div>`;
  };
  const sezione = (titolo, prog, rigaFn, colLavoro, atletaIdGraf, tipo) => {
    if (!prog || !prog.mesocicli || !prog.mesocicli.length) return "";
    let s = "";
    prog.mesocicli.forEach((m, mi) => {
      if (unSoloMeso && mi !== Number(soloMeso)) return;   // stampa solo il mesociclo scelto
      const testa = ["Mesociclo " + (mi + 1), m.blocco || m.ciclo || "", m.inizio ? "dal " + _rDataL(m.inizio) : "", m.focus ? "focus: " + m.focus : ""].filter(Boolean).join(" · ");
      const giorni = (m.giorni || []).map((gi, idx) => giornoCard(gi, idx, rigaFn, colLavoro, m, tipo, mi)).filter(Boolean).join("");
      // atleti con giorni DIVERSI dal madre (es. chi fa pista in altri giorni): blocco «su misura» a parte, col giorno vero
      let suM = "";
      if (!a && typeof atletiDelGruppo === "function") {
        suM = atletiDelGruppo(g).filter(x => !x.bloccato && _incluso(x) && !_allineato(x, tipo, mi, prog))
          .map(x => _blkSuMisura(x, tipo, mi, rigaFn, prog)).filter(Boolean).join("");
      }
      if (!giorni && !suM) return;
      s += `<div class="gmeso"><p class="sub gmt"><b>${testa}</b></p>${giorni}${suM}`;
      s += (atletaIdGraf ? _rGraficoMeso(atletaIdGraf, _rMesoWin(prog.mesocicli, mi)) : "") + `</div>`;
    });
    return s ? `<h2>${titolo}</h2>${s}` : "";
  };
  const css = `<style>
    .gmeso{margin-bottom:14px}
    .gmt{margin:12px 0 6px;font-size:12px;break-after:avoid;page-break-after:avoid}
    .gday{break-inside:avoid;page-break-inside:avoid;border:1px solid #d8dde6;border-radius:8px;padding:9px 11px;margin:8px 0}
    .gtit{margin:0 0 6px;font-size:14px;break-after:avoid;page-break-after:avoid}
    .gsec{margin:6px 0;break-inside:avoid;page-break-inside:avoid}
    .gk{display:block;font-size:10px;letter-spacing:.04em;text-transform:uppercase;color:#7a8496;margin-bottom:2px}
    .rz{font-size:12px;line-height:1.45;margin:1px 0}
    .rzes{font-size:11px;color:#5a6472;margin:1px 0 3px 8px}
    .lavtab{width:100%;border-collapse:collapse;margin-top:2px}
    .lavtab td{border:1px solid #e3e7ee;padding:3px 6px;font-size:12px;vertical-align:top}
    .lavtab td.wk{white-space:nowrap;font-weight:600;color:#2B4C7E;width:64px}
    .diff-atl{font-size:11px;color:#b45309;margin-top:3px;padding-left:2px}
  </style>`;
  const html = sezione(g === "lanci" ? "Programma Campo per mesociclo" : "Programma Pista per mesociclo", pista, rigaPista, g === "lanci" ? "Contenuto / lanci" : "Ripetute in pista", a ? a.id : null, "pista")
    + sezione("Programma Palestra per mesociclo", pal, rigaPal, "Esercizi", null, "palestra");
  return html ? css + html : `<h2>Programma</h2><p class="muted">Nessun programma impostato per questo gruppo.</p>`;
}

// finestra temporale (start/end) del mesociclo i
function _rMesoWin(mesocicli, i) {
  const m = mesocicli[i];
  if (!m || !m.inizio) return null;
  const start = new Date(m.inizio + "T00:00:00");
  const next = mesocicli[i + 1];
  let end;
  if (next && next.inizio) end = new Date(next.inizio + "T00:00:00");
  else { const n = (typeof nSettimaneMeso === "function") ? nSettimaneMeso(m) : 4; end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + n * 7); }
  return { start, end };
}
// grafico salute (prontezza) + n° allenamenti nel periodo di un mesociclo
function _rGraficoMeso(atletaId, win) {
  if (!win) return "";
  const dd = ((DEMO.diariStorico || {})[atletaId] || []).filter(x => { const t = new Date((x.data || "") + "T00:00:00"); return t >= win.start && t < win.end; }).sort((x, y) => x.data < y.data ? -1 : 1);
  const nSed = ((DEMO.seduteSvolte || {})[atletaId] || []).filter(s => { if (s.tipo === "extra") return false; const t = new Date((s.data || "") + "T00:00:00"); return t >= win.start && t < win.end; }).length;
  if (!dd.length) return `<p class="sub muted" style="margin-top:4px">${nSed} allenamenti svolti · nessun diario in questo periodo</p>`;
  const media = (dd.reduce((s, v) => s + (v.prontezza || 0), 0) / dd.length).toFixed(1);
  const bars = dd.slice(-14).map(v => ({ v: v.prontezza != null ? Math.round(v.prontezza * 10) / 10 : 0, lab: (v.data || "").slice(8, 10) + "/" + (v.data || "").slice(5, 7) }));
  return `<p class="sub" style="margin-top:4px">Salute nel mesociclo: prontezza media <b class="${_rClsPront(media)}">${media}/5</b> · <b>${nSed}</b> allenamenti svolti</p>${_svgBars(bars)}`;
}

// sparkline (andamento) di una serie di valori
function _rSpark(vals) {
  if (!vals.length) return "";
  const W = 92, H = 26, min = Math.min(...vals), max = Math.max(...vals), rng = (max - min) || 1;
  const pts = vals.map((v, i) => { const x = vals.length > 1 ? (i / (vals.length - 1)) * (W - 6) + 3 : W / 2; const y = H - 3 - ((v - min) / rng) * (H - 8); return `${x.toFixed(1)},${y.toFixed(1)}`; });
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="flex:none;vertical-align:middle"><polyline points="${pts.join(" ")}" fill="none" stroke="#2B4C7E" stroke-width="1.5"/>${pts.map(p => { const c = p.split(","); return `<circle cx="${c[0]}" cy="${c[1]}" r="1.7" fill="#2B4C7E"/>`; }).join("")}</svg>`;
}
// storico di tutti i test/salti e massimali (progressione nel tempo)
function _rStoricoTestForza(a) {
  const salti = (a.scheda && a.scheda.salti) || [];
  const mx = (a.scheda && a.scheda.massimali) || [];
  const grp = (items, ni, vi, ui, di) => {
    const by = {};
    items.forEach(x => { const n = x[ni], v = parseFloat(String(x[vi]).replace(",", ".")); if (isNaN(v)) return; (by[n] = by[n] || []).push({ v, u: ui != null ? (x[ui] || "") : "kg", d: x[di] || "" }); });
    return by;
  };
  const render = by => Object.keys(by).map(n => {
    const serie = by[n].slice().sort((x, y) => x.d < y.d ? -1 : 1);
    if (!serie.length) return "";
    const first = serie[0], last = serie[serie.length - 1];
    const delta = serie.length > 1 ? Math.round((last.v - first.v) * 100) / 100 : null;
    const higher = last.u !== "s";   // secondi: più basso è meglio; cm/kg/index: più alto è meglio
    const cls = delta == null || delta === 0 ? "" : ((delta > 0) === higher ? "g" : "r");
    return `<tr><td>${n}</td><td>${_rSpark(serie.map(p => p.v))}</td><td>${serie.map(p => `${_rDataL(p.d) || "—"}: <b>${p.v}${last.u ? " " + last.u : ""}</b>`).join(" · ")}</td><td>${delta != null ? `<b class="${cls}">${delta > 0 ? "+" : ""}${delta}${last.u ? " " + last.u : ""}</b>` : "—"}</td></tr>`;
  }).join("");
  const rowsTest = render(grp(salti, 0, 1, 2, 5));
  const rowsForza = render(grp(mx, 0, 1, null, 5));
  if (!rowsTest && !rowsForza) return "";
  let s = `<h2>Storico test e forza</h2>`;
  if (rowsTest) s += `<p class="sub"><b>Test / salti</b></p><table><tr><th>Test</th><th>Andamento</th><th>Valori</th><th>Δ</th></tr>${rowsTest}</table>`;
  if (rowsForza) s += `<p class="sub" style="margin-top:10px"><b>Massimali di forza</b></p><table><tr><th>Esercizio</th><th>Andamento</th><th>Valori</th><th>Δ</th></tr>${rowsForza}</table>`;
  return s;
}

// mini grafico a barre SVG (prontezza ultimi giorni)
function _svgBars(punti) {
  if (!punti.length) return "";
  const W = 460, H = 90, pad = 18, bw = Math.min(46, (W - pad * 2) / punti.length - 6);
  const max = 5;
  const barre = punti.map((p, i) => {
    const x = pad + i * ((W - pad * 2) / punti.length) + 3;
    const h = Math.max(2, (p.v / max) * (H - 30));
    const col = p.v >= 3.5 ? "#2f9e52" : p.v >= 2.5 ? "#d99a00" : "#c0392b";
    return `<rect x="${x.toFixed(0)}" y="${(H - 18 - h).toFixed(0)}" width="${bw.toFixed(0)}" height="${h.toFixed(0)}" fill="${col}" rx="2"/>
      <text x="${(x + bw / 2).toFixed(0)}" y="${(H - 18 - h - 3).toFixed(0)}" font-size="9" fill="#555" text-anchor="middle">${p.v}</text>
      <text x="${(x + bw / 2).toFixed(0)}" y="${H - 5}" font-size="8" fill="#8a94a3" text-anchor="middle">${p.lab}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;margin-top:6px">${barre}</svg>`;
}
// grafico del sonno (ore) con linea della media
function _svgBarsSonno(punti, media) {
  if (!punti.length) return "";
  const W = 460, H = 96, pad = 18, max = 10, base = H - 18;
  const bw = Math.min(46, (W - pad * 2) / punti.length - 6);
  const yFor = h => base - (Math.min(h, max) / max) * (H - 34);
  const barre = punti.map((p, i) => {
    const x = pad + i * ((W - pad * 2) / punti.length) + 3;
    const y = yFor(p.v), hh = Math.max(2, base - y);
    const col = p.v >= media - 0.5 ? "#2f9e52" : "#d99a00";
    return `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${bw.toFixed(0)}" height="${hh.toFixed(0)}" fill="${col}" rx="2"/>
      <text x="${(x + bw / 2).toFixed(0)}" y="${(y - 3).toFixed(0)}" font-size="9" fill="#555" text-anchor="middle">${p.v}</text>
      <text x="${(x + bw / 2).toFixed(0)}" y="${H - 4}" font-size="8" fill="#8a94a3" text-anchor="middle">${p.lab}</text>`;
  }).join("");
  const my = yFor(media);
  const mline = `<line x1="${pad}" y1="${my.toFixed(0)}" x2="${W - pad}" y2="${my.toFixed(0)}" stroke="#2B4C7E" stroke-width="1" stroke-dasharray="4 3"/><text x="${W - pad}" y="${(my - 3).toFixed(0)}" font-size="8" fill="#2B4C7E" text-anchor="end">media ${media.toFixed(1)} h</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;margin-top:6px">${mline}${barre}</svg>`;
}

// (1) sintesi esecutiva: 4-6 bandierine automatiche
function _rExecSummary(a, id, m, ader) {
  const b = [];
  b.push({ lv: ader >= 85 ? "g" : ader >= 70 ? "y" : "r", t: `Aderenza <b>${ader}%</b>` });
  const ac = parseFloat(String(m.acwr).replace(",", "."));
  if (!isNaN(ac)) b.push({ lv: (ac >= 0.8 && ac <= 1.3) ? "g" : (ac <= 1.5 ? "y" : "r"), t: `Carico ACWR <b>${ac.toFixed(2)}</b>${ac > 1.5 ? " (picco)" : ac < 0.8 ? " (basso: scarico o pausa)" : ""}` });
  const storia = ((DEMO.diariStorico || {})[id] || []);
  const pr = storia.slice(0, 14).map(v => v.prontezza).filter(x => x != null);
  if (pr.length) { const mp = pr.reduce((s, x) => s + x, 0) / pr.length; b.push({ lv: mp >= 3.5 ? "g" : mp >= 2.5 ? "y" : "r", t: `Prontezza media <b>${mp.toFixed(1)}/5</b>` }); }
  const son = storia.slice(0, 14).map(v => Number(v.oreSonno)).filter(x => !isNaN(x));
  if (son.length) { const ms = son.reduce((s, x) => s + x, 0) / son.length; b.push({ lv: ms >= 7 ? "g" : "y", t: `Sonno medio <b>${ms.toFixed(1)} h</b>` }); }
  const prev = (typeof sessioniDi === "function") ? sessioniDi(id, "prevenzione")[0] : null;
  if (prev && prev.dati) { const fl = Object.values(prev.dati).map(x => x.asym).filter(a2 => a2 != null); const ro = fl.filter(a2 => a2 > 15).length, gi = fl.filter(a2 => a2 >= 10 && a2 <= 15).length; if (ro || gi) b.push({ lv: ro ? "r" : "y", t: ro ? `${ro} asimmetria/e da correggere` : `${gi} asimmetria/e da tenere d'occhio` }); else if (fl.length) b.push({ lv: "g", t: "Simmetria dx/sx nella norma" }); }
  const inf = (DEMO.infortuni || []).filter(i => i.atleta === id && i.stato !== "Risolto").length;
  if (inf) b.push({ lv: "r", t: `${inf} infortunio/fastidio in corso` });
  if (!b.length) return "";
  const ic = lv => lv === "g" ? "🟢" : lv === "y" ? "🟡" : "🔴";
  const bd = lv => lv === "g" ? "#1a7a3a" : lv === "y" ? "#a86800" : "#b02a37";
  return `<h2>In sintesi</h2><div style="display:flex;flex-wrap:wrap;gap:8px">${b.map(x => `<div style="flex:1;min-width:150px;border:1px solid #d7dde7;border-left:4px solid ${bd(x.lv)};border-radius:6px;padding:7px 10px;font-size:12.5px">${ic(x.lv)} ${x.t}</div>`).join("")}</div>`;
}
// (2) obiettivo vs realtà (dai PB con obiettivo impostato)
function _rObiettivi(a) {
  const disc = a.disciplina, pb = (a.scheda && a.scheda.pb) || [];
  const higher = ev => disc === "lanci" || _rEvSalto(ev);
  const byEv = {};
  // l'"attuale" si confronta col PB di GARA; quello d'allenamento solo se in gara non c'è niente su quella prova
  const evGara = {};
  pb.forEach(p => { if ((p[7] || "gara") === "gara") evGara[p[0]] = true; });
  pb.forEach(p => {
    const ev = p[0], hi = higher(ev), v = parseMisura(hi ? "lanci" : disc, p[1]);
    if (v == null || isNaN(v)) return;
    const ob = (p[4] != null && p[4] !== "") ? parseMisura(hi ? "lanci" : disc, p[4]) : null;
    const o = byEv[ev] = byEv[ev] || { best: null, ob: null, all: !evGara[ev] };
    if (ob != null) o.ob = ob;                                   // l'obiettivo vale da qualunque riga
    if (evGara[ev] && (p[7] || "gara") !== "gara") return;      // c'è la gara: l'allenamento non è "l'attuale"
    o.best = o.best == null ? v : (hi ? Math.max(o.best, v) : Math.min(o.best, v));
  });
  const evs = Object.keys(byEv).filter(ev => byEv[ev].ob != null && byEv[ev].best != null);
  if (!evs.length) return "";
  const rows = evs.map(ev => { const o = byEv[ev], hi = higher(ev); const gap = hi ? o.ob - o.best : o.best - o.ob; const stato = gap <= 0 ? `<b class="g">✓ raggiunto</b>` : `manca <b>${_rFmtMis(disc, Math.abs(gap), ev)}</b>`; return `<tr><td>${ev}</td><td><b>${_rFmtMis(disc, o.best, ev)}</b>${o.all ? " <span class=\"sub\">(allenamento)</span>" : ""}</td><td>${_rFmtMis(disc, o.ob, ev)}</td><td>${stato}</td></tr>`; }).join("");
  return `<h2>Obiettivo vs realtà</h2><table><tr><th>Prova</th><th>Attuale</th><th>Obiettivo</th><th>Stato</th></tr>${rows}</table>`;
}
// (3) prevenzione: ultima sessione asimmetrie
function _rPrevenzione(id) {
  const s = (typeof sessioniDi === "function") ? sessioniDi(id, "prevenzione")[0] : null;
  if (!s || !s.dati) return "";
  const tests = (typeof prevTestsAll === "function") ? prevTestsAll() : (typeof PREV_TESTS !== "undefined" ? PREV_TESTS : []);
  const nameOf = k => { const t = tests.find(x => x.k === k); return t ? t.nome : k; };
  const rows = Object.keys(s.dati).map(k => { const d = s.dati[k], a2 = d.asym; const cls = a2 == null ? "" : a2 > 15 ? "r" : a2 >= 10 ? "y" : "g"; const fl = a2 == null ? "" : a2 > 15 ? "🔴" : a2 >= 10 ? "🟡" : "🟢"; return `<tr><td>${nameOf(k)}</td><td>${d.dx ?? "—"}</td><td>${d.sx ?? "—"}</td><td class="${cls}"><b>${a2 != null ? a2.toFixed(1) + "%" : "—"}</b> ${fl}</td></tr>`; }).join("");
  return `<h2>Prevenzione — asimmetrie dx/sx</h2><p class="sub">Test del ${_rDataL(s.data)} · &gt;15% 🔴 · 10-15% 🟡 · &lt;10% 🟢 (Limb Symmetry Index)</p><table><tr><th>Test</th><th>Dx</th><th>Sx</th><th>Asimmetria</th></tr>${rows}</table>`;
}
// (5) progressione dei PB nel tempo (per evento con >=2 date)
function _rProgressionePB(a) {
  const disc = a.disciplina, pb = (a.scheda && a.scheda.pb) || [];
  const higher = ev => disc === "lanci" || _rEvSalto(ev);
  const byEv = {};
  // gara e allenamento NON si mescolano nella stessa riga (un tempo a mano non è una gara)
  pb.forEach(p => { const ev0 = p[0], v = parseMisura(higher(ev0) ? "lanci" : disc, p[1]); if (v == null || isNaN(v)) return; const k = ev0 + ((p[7] || "gara") === "allenamento" ? " (allenamento)" : " (gara)"); (byEv[k] = byEv[k] || { ev: ev0, s: [] }).s.push({ v, d: p[6] || "" }); });   // p[6] = data ISO (p[2] è un'etichetta "12 gen")
  const rows = Object.keys(byEv).map(k => {
    const ev = byEv[k].ev, lab = k;
    const serie = byEv[k].s.slice().sort((x, y) => x.d < y.d ? -1 : 1);
    if (serie.length < 2) return "";
    const first = serie[0], last = serie[serie.length - 1], hi = higher(ev);
    const better = hi ? last.v > first.v : last.v < first.v, delta = Math.abs(last.v - first.v);
    const cls = last.v === first.v ? "" : better ? "g" : "r";
    return `<tr><td>${lab}</td><td>${_rSpark(serie.map(p => hi ? p.v : -p.v))}</td><td>${serie.map(p => `${_rDataL(p.d) || "—"}: <b>${_rFmtMis(disc, p.v, ev)}</b>`).join(" · ")}</td><td><b class="${cls}">${last.v === first.v ? "=" : better ? "↑" : "↓"} ${_rFmtMis(disc, delta, ev)}</b></td></tr>`;
  }).join("");
  return rows ? `<h2>Progressione PB</h2><table><tr><th>Prova</th><th>Andamento</th><th>Storia</th><th>Δ</th></tr>${rows}</table>` : "";
}
// (7) andamento del peso corporeo (dal diario)
function _rPesoTrend(id) {
  const pts = ((DEMO.diariStorico || {})[id] || []).filter(v => v.peso != null && v.peso !== "" && !isNaN(Number(v.peso)) && _rInPeriodo(v.data)).map(v => ({ v: Number(v.peso), d: v.data })).sort((x, y) => x.d < y.d ? -1 : 1);
  if (pts.length < 2) return "";
  const first = pts[0], last = pts[pts.length - 1], delta = last.v - first.v;
  return `<p class="sub" style="margin-top:10px"><b>Peso corporeo</b> · <b>${last.v} kg</b> (${delta >= 0 ? "+" : ""}${delta.toFixed(1)} kg dal ${_rDataL(first.d)}) &nbsp;${_rSpark(pts.map(p => p.v))}</p>`;
}
// (6) carico e forma nel tempo (sRPE = durata × RPE → carico settimanale + ACWR)
function _rCaricoTrend(id) {
  const sv = ((DEMO.seduteSvolte || {})[id] || []).filter(s => s.data && _rInPeriodo(s.data));
  if (sv.length < 4) return "";
  // settimane CONSECUTIVE (anche quelle senza allenamenti = carico 0): prima le settimane vuote venivano saltate
  // e dopo 3 settimane di stop l'ACWR usciva ~1.0 "verde" invece del picco. Chiave = lunedì in data LOCALE
  // (toISOString dava la domenica prima). Sedute senza RPE: non le invento (prima valevano 60′ × RPE 5).
  const isoL = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const lunDi = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  const byWeek = {};
  sv.forEach(s => { const d = new Date(s.data + "T00:00:00"); if (isNaN(d)) return; const load = (typeof caricoSeduta === "function") ? caricoSeduta(s) : null; if (load == null) return; const key = isoL(lunDi(d)); byWeek[key] = (byWeek[key] || 0) + load; });
  const chiavi = Object.keys(byWeek).sort();
  if (!chiavi.length) return "";
  const weeks = [];
  for (let d = new Date(chiavi[0] + "T00:00:00"), fine = new Date(chiavi[chiavi.length - 1] + "T00:00:00"); d <= fine; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7)) { const k = isoL(d); weeks.push(k); if (byWeek[k] == null) byWeek[k] = 0; }
  if (weeks.length < 3) return "";
  // ACWR = settimana / media delle ultime 4 (compresa): solo con almeno 4 settimane di storia, altrimenti "—"
  const rec = weeks.slice(-9).map(w => { const idx = weeks.indexOf(w); if (idx < 3) return { w, load: byWeek[w], acwr: null }; const cw = weeks.slice(idx - 3, idx + 1).map(k => byWeek[k]); const chronic = cw.reduce((s, x) => s + x, 0) / cw.length; return { w, load: byWeek[w], acwr: chronic > 0 ? byWeek[w] / chronic : null }; });
  const maxL = Math.max(...rec.map(r => r.load)) || 1;
  const W = 460, H = 120, pad = 18, base = H - 26, bw = Math.min(40, (W - pad * 2) / rec.length - 6);
  const acol = a => a == null ? "#8a94a3" : (a >= 0.8 && a <= 1.3) ? "#1a7a3a" : (a <= 1.5) ? "#a86800" : "#b02a37";
  const bars = rec.map((r, i) => { const x = pad + i * ((W - pad * 2) / rec.length) + 3; const bh = Math.max(2, (r.load / maxL) * (base - 16)); return `<rect x="${x.toFixed(0)}" y="${(base - bh).toFixed(0)}" width="${bw.toFixed(0)}" height="${bh.toFixed(0)}" fill="#c7d3e6" rx="2"/>
      <text x="${(x + bw / 2).toFixed(0)}" y="${(base - bh - 3).toFixed(0)}" font-size="8" fill="${acol(r.acwr)}" text-anchor="middle" font-weight="700">${r.acwr != null ? r.acwr.toFixed(2) : "—"}</text>
      <text x="${(x + bw / 2).toFixed(0)}" y="${H - 6}" font-size="7.5" fill="#8a94a3" text-anchor="middle">${r.w.slice(8, 10)}/${r.w.slice(5, 7)}</text>`; }).join("");
  const last = rec[rec.length - 1];
  const cls = last.acwr == null ? "" : (last.acwr >= 0.8 && last.acwr <= 1.3) ? "g" : last.acwr <= 1.5 ? "y" : "r";
  return `<h2>Carico e forma nel tempo</h2>
    <p class="sub">Carico settimanale (sRPE = durata × RPE) con l'<b>ACWR</b> sopra ogni barra (acuto/cronico 4 sett). Zona sicura 0.8–1.3.</p>
    <svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;margin-top:4px">${bars}</svg>
    <p class="sub">Ultima settimana: carico <b>${Math.round(last.load)}</b> u.a. · ACWR <b class="${cls}">${last.acwr != null ? last.acwr.toFixed(2) : "—"}</b>${last.acwr > 1.5 ? " — picco: attenzione" : last.acwr < 0.8 ? " — carico basso" : ""}</p>`;
}
// (9) profilo specifico per disciplina
function _rPerDisciplina(a) {
  const g = (typeof gruppoDi === "function") ? gruppoDi(a) : "vel";
  if (g === "lanci" && typeof pbLanciInfo === "function") {
    const info = pbLanciInfo(a), obi = (typeof obiettivoLanciScheda === "function") ? obiettivoLanciScheda(a) : null, diag = (typeof _profiloAttrDiag === "function") ? _profiloAttrDiag(a) : null;
    if (info.pb == null && !diag && obi == null) return "";
    const rows = [info.pb != null ? ["Personale", info.pb.toFixed(2) + " m" + (info.evento ? " (" + info.evento + ")" : "")] : null, obi != null ? ["Obiettivo", obi.toFixed(2) + " m"] : null, diag ? ["Profilo attrezzo (over/under)", diag.diag] : null].filter(Boolean);
    return `<h2>Profilo lanci</h2><table>${rows.map(r => `<tr><td>${r[0]}</td><td><b>${r[1]}</b></td></tr>`).join("")}</table>`;
  }
  if (g === "mezzo" && typeof ritmiHomeMezzo === "function") {
    const R = ritmiHomeMezzo(a);
    if (!R || (R.soglia === "—" && R.vo2 === "—")) return "";
    return `<h2>Profilo mezzofondo — ritmi target</h2><table><tr><th>Zona</th><th>Ritmo /km</th></tr>
      <tr><td>Facile / lungo</td><td><b>${R.facile}</b></td></tr>
      <tr><td>Soglia</td><td><b>${R.soglia}</b></td></tr>
      <tr><td>VO2max</td><td><b>${R.vo2}</b></td></tr>
      <tr><td>Ritmo gara 5000</td><td><b>${R.gara5}</b></td></tr></table>`;
  }
  return "";
}
// (8) batteria test dall'area Analisi: F-V bilanciere, F-V sprint, RSI/Drop jump, VBT
function _rTestBattery(id) {
  if (typeof sessioniDi !== "function") return "";
  const blocks = [];
  const fv = sessioniDi(id, "fv")[0];
  if (fv && fv.dati) {
    const d = fv.dati;
    blocks.push(`<p class="sub" style="margin-top:8px"><b>Profilo Forza-Velocità (salti · ${_rDataL(fv.data)})</b></p>
      <table><tr><th>F0</th><th>V0</th><th>Pmax</th><th>Pmax/kg</th><th>Squilibrio F-V</th></tr>
      <tr><td>${d.F0 != null ? Math.round(d.F0) + " N" : "—"}</td><td>${d.V0 != null ? d.V0.toFixed(2) + " m/s" : "—"}</td><td>${d.Pmax != null ? Math.round(d.Pmax) + " W" : "—"}</td><td>${d.Pkg != null ? d.Pkg.toFixed(1) + " W/kg" : "—"}</td><td>${d.FVimb != null ? Math.round(d.FVimb) + "% · " + (d.dir || "") : "equilibrato"}</td></tr></table>`);
  }
  const fvs = sessioniDi(id, "fv-sprint")[0];
  if (fvs && fvs.dati) {
    const d = fvs.dati;
    blocks.push(`<p class="sub" style="margin-top:8px"><b>Profilo F-V Sprint (${_rDataL(fvs.data)})</b></p>
      <table><tr><th>F0/kg</th><th>V0</th><th>Pmax/kg</th><th>RF max</th></tr>
      <tr><td>${d.F0kg != null ? d.F0kg.toFixed(1) + " N/kg" : "—"}</td><td>${d.V0 != null ? d.V0.toFixed(2) + " m/s" : "—"}</td><td>${d.Pmaxkg != null ? d.Pmaxkg.toFixed(1) + " W/kg" : "—"}</td><td>${d.RFmax != null ? d.RFmax.toFixed(1) + "%" : "—"}</td></tr></table>`);
  }
  const dj = sessioniDi(id, "dropjump")[0];
  if (dj && dj.dati) {
    const d = dj.dati, cls = d.bestRsi >= 2 ? "g" : d.bestRsi >= 1.5 ? "y" : "r";
    blocks.push(`<p class="sub" style="margin-top:8px"><b>Reattività — Drop Jump / RSI (${_rDataL(dj.data)})</b></p>
      <table><tr><th>RSI migliore</th><th>Caduta ottimale</th></tr><tr><td><b class="${cls}">${d.bestRsi != null ? d.bestRsi.toFixed(2) + " m/s" : "—"}</b></td><td>${d.bestH != null ? d.bestH + " cm" : "—"}</td></tr></table>`);
  }
  const vlog = (DEMO.vbtLog || []).filter(l => l.atletaId === id && l.vbtEseguita != null);
  if (vlog.length) {
    const byEx = {};
    vlog.forEach(l => { const e = l.esercizio || "?"; if (!byEx[e] || (l.data || "") > (byEx[e].data || "")) byEx[e] = { v: Number(l.vbtEseguita), data: l.data, target: l.vbtTarget }; });
    const rows = Object.keys(byEx).map(e => { const o = byEx[e]; return `<tr><td>${e}</td><td><b>${o.v.toFixed(2)} m/s</b></td><td>${(o.target != null && o.target !== "") ? Number(o.target).toFixed(2) + " m/s" : "—"}</td><td>${_rDataL(o.data)}</td></tr>`; }).join("");
    blocks.push(`<p class="sub" style="margin-top:8px"><b>Velocità al bilanciere (VBT) — ultima per esercizio</b></p>
      <table><tr><th>Esercizio</th><th>Eseguita</th><th>Target</th><th>Data</th></tr>${rows}</table>`);
  }
  return blocks.length ? `<h2>Batteria test (Analisi)</h2>${blocks.join("")}` : "";
}
// (4) note dell'allenatore (editabili a schermo, stampate nel PDF)
function setReportNotaVal(id, v) { DEMO.reportNote = DEMO.reportNote || {}; DEMO.reportNote[id] = v; if (typeof salvaCustom === "function") salvaCustom(); }
function _rNoteCoach(id) {
  const nota = ((DEMO.reportNote || {})[id] || "");
  return `<h2>Note dell'allenatore</h2>
    <textarea class="no-print report-nota" rows="3" placeholder="Valutazione, priorità, cosa curare nel prossimo blocco…" oninput="setReportNotaVal('${id}',this.value)" onchange="disegna()">${nota.replace(/</g, "&lt;")}</textarea>
    ${nota ? `<div class="note only-print">${nota.replace(/</g, "&lt;").replace(/\n/g, "<br>")}</div>` : `<p class="muted no-print">Scrivi qui una nota: comparirà nel PDF.</p>`}`;
}

// (11) selettore periodo: filtra le sezioni temporali (diario, sonno, peso, carico, allenamenti)
function setReportPeriodo(p) { S.reportPeriodo = p; disegna(); }
function _rPeriodoCut() {
  const p = S.reportPeriodo || "tutto";
  if (p === "tutto") return null;
  const days = Number(p) || 0; if (!days) return null;
  return new Date(new Date().getTime() - days * 86400000);
}
// data minima ASSOLUTA del report = inizio del primo mesociclo (impostata da _reportBodyHTML): niente presenze
// né allenamenti prima della programmazione reale (evita il "casino" del blocco sovrascritto per errore).
let _rFloorISO = null;
function _rInPeriodo(dataISO) {
  const d = dataISO || "";
  if (_rFloorISO && d && d < _rFloorISO) return false;   // mai prima del primo mesociclo
  const c = _rPeriodoCut(); if (!c) return true;
  const t = new Date(d + "T00:00:00"); return !isNaN(t) && t >= c;
}
function _rPeriodoLabel() { const p = S.reportPeriodo || "tutto"; return p === "tutto" ? "intera stagione" : "ultimi " + p + " giorni"; }

// (12) copertina brandizzata: logo + nome prodotto + foto/placeholder atleta + disciplina + data
function _rCover(a, an, oggi, metaOverride) {
  const brand = (typeof CONFIG !== "undefined" && CONFIG.nome) ? CONFIG.nome : "Metis Performance";
  const src = (typeof fotoAtleta === "function" ? fotoAtleta(a.id) : "") || an.foto || "";
  const foto = src ? `<img class="cover-foto" src="${src}" alt="" onerror="this.style.display='none'">`
    : `<div class="cover-foto-ph">${((a.nome || "?").trim().charAt(0) || "?").toUpperCase()}</div>`;
  const sub = [a.disciplina || "", a.specialita || "", an.categoria || ""].filter(Boolean).join(" · ");
  return `<div class="cover">
    <div class="cover-brand"><img class="cover-logo" src="icon-192.png" alt="" onerror="this.style.display='none'"><span>${brand}</span></div>
    <div class="cover-hero">${foto}
      <div><div class="cover-name">${a.nome}</div><div class="cover-sub">${sub || "&nbsp;"}</div></div>
    </div>
    <div class="cover-meta">${metaOverride ? metaOverride + " · generato il " + oggi : "Report individuale · " + _rPeriodoLabel() + " · generato il " + oggi}</div>
  </div>`;
}

// (10) Punteggio World Athletics — Scoring Tables 2022 (Bojidar/Attila Spiriev), coefficienti VERIFICATI ±1 punto
// TRACK (t = secondi): round(A*(B-t)^2) se t<B, altrimenti 0. FIELD (d = metri): round(a*d^2+b*d+c).
const WA_COEF = {
  "60m":     { M: { A: 68.6203220047, B: 10.69928 }, F: { A: 24.9117754427, B: 13.997652 }, type: "track" }, // indoor
  "100m":    { M: { A: 24.6536929929, B: 16.9953440254 }, F: { A: 9.926600016, B: 21.9940024224 }, type: "track" },
  "200m":    { M: { A: 5.0824183918, B: 35.4930524053 }, F: { A: 2.2421246579, B: 45.4945535153 }, type: "track" },
  "400m":    { M: { A: 1.0210075972, B: 78.9948247446 }, F: { A: 0.3350013982, B: 109.9948164 }, type: "track" },
  "800m":    { M: { A: 0.19800169, B: 181.9947737429 }, F: { A: 0.0687998955, B: 249.9950204174 }, type: "track" },
  "1500m":   { M: { A: 0.0406598378, B: 384.995271393 }, F: { A: 0.0134000092, B: 539.994762721 }, type: "track" },
  "3000m":   { M: { A: 0.0081500119, B: 839.9948111538 }, F: { A: 0.0025389975, B: 1199.9954 }, type: "track" },
  "5000m":   { M: { A: 0.0027780047, B: 1439.9944748965 }, F: { A: 0.0008079992, B: 2099.9956 }, type: "track" },
  "10000m":  { M: { A: 0.0005239998, B: 3149.9953299972 }, F: { A: 0.0001712, B: 4499.9944 }, type: "track" },
  "lungo":     { M: { a: 1.931092873, b: 186.7313473363, c: -479.7064044572 }, F: { a: 1.9581140326, b: 193.6954825441, c: -233.9898865274 }, type: "field" },
  "triplo":    { M: { a: 0.4603666024, b: 90.9697876805, c: -514.9946082624 }, F: { a: 0.4296645887, b: 90.3430418781, c: -231.6675825306 }, type: "field" },
  "alto":      { M: { a: 32.1457081634, b: 745.374682614, c: -705.259733494 }, F: { a: 39.5579087446, b: 831.3655724456, c: -601.5063267489 }, type: "field" },
  "asta":      { M: { a: 3.0457199209, b: 239.6120266961, c: -280.5412229935 }, F: { a: 3.9325797501, b: 275.4896832994, c: -205.1216924619 }, type: "field" },
  "peso":      { M: { a: 0.0423461436, b: 57.9996626593, c: -55.8236102462 }, F: { a: 0.0462143876, b: 60.7550311138, c: -25.9319418889 }, type: "field" },
  "disco":     { M: { a: 0.0040063129, b: 17.892060501, c: -27.187774646 }, F: { a: 0.0040284238, b: 17.9416953835, c: -19.2107481937 }, type: "field" },
  "martello":  { M: { a: 0.0028444951, b: 15.0816273081, c: -21.6890119851 }, F: { a: 0.003096724, b: 15.7301668765, c: -22.6994985433 }, type: "field" },
  "giavellotto": { M: { a: 0.0024031525, b: 13.8411868132, c: -21.0582509535 }, F: { a: 0.0040722745, b: 18.0426160529, c: -18.8429043394 }, type: "field" }
};
// attrezzi standard senior (kg) per cui valgono le tabelle WA
const WA_IMPL = { peso: { M: 7.26, F: 4.0 }, disco: { M: 2.0, F: 1.0 }, martello: { M: 7.26, F: 4.0 }, giavellotto: { M: 0.8, F: 0.6 } };
function _waPoints(key, gender, mark) {
  const e = WA_COEF[key]; if (!e) return null;
  const g = e[gender]; if (!g || mark == null || isNaN(mark)) return null;
  let p = e.type === "track" ? (mark < g.B ? g.A * (g.B - mark) ** 2 : 0) : (g.a * mark * mark + g.b * mark + g.c);
  return Math.max(0, Math.min(1400, Math.round(p)));
}
// mappa un evento PB → {key, kind} oppure null se non supportato
function _waEventKey(evento) {
  const ev = String(evento || "").toLowerCase().trim();
  if (/lungo/.test(ev)) return { key: "lungo", kind: "field" };
  if (/triplo/.test(ev)) return { key: "triplo", kind: "field" };
  if (/alto/.test(ev)) return { key: "alto", kind: "field" };
  if (/asta/.test(ev)) return { key: "asta", kind: "field" };
  if (/peso/.test(ev)) return { key: "peso", kind: "lancio" };
  if (/disco/.test(ev)) return { key: "disco", kind: "lancio" };
  if (/martello/.test(ev)) return { key: "martello", kind: "lancio" };
  if (/giavellotto/.test(ev)) return { key: "giavellotto", kind: "lancio" };
  if (/ostacol|\bhs\b|siepi|marcia|staffett|\d\s*x\s*\d/.test(ev)) return null; // tabelle diverse → escluso
  const m = ev.match(/(\d{2,5})\s*m?/);
  if (m) { const k = m[1] + "m"; if (WA_COEF[k]) return { key: k, kind: "track" }; }
  return null;
}
// sesso dell'atleta: override coach → segnale "ciclo" nel diario → grammatica categoria → default M
function _waSesso(a) {
  if (DEMO.atletaSesso && DEMO.atletaSesso[a.id]) return DEMO.atletaSesso[a.id];
  if (((DEMO.diariStorico || {})[a.id] || []).some(v => v.ciclo)) return "F";
  const cat = ((a.scheda && a.scheda.anagrafica && a.scheda.anagrafica.categoria) || "").toLowerCase();
  if (/allieve|cadette|ragazze|esordienti f|femmin|donne/.test(cat)) return "F";
  if (/allievi|cadetti|ragazzi|maschi|uomini/.test(cat)) return "M";
  return "M";
}
function setWaSesso(id, s) { DEMO.atletaSesso = DEMO.atletaSesso || {}; DEMO.atletaSesso[id] = s; if (typeof salvaCustom === "function") salvaCustom(); disegna(); }
// sezione report: punteggio World Athletics per ogni PB mappabile
function _rWAPoints(a) {
  const gender = _waSesso(a);
  const pb = (a.scheda && a.scheda.pb) || [];
  const best = {}; // key → {mark, key, kind, evento, punti}
  let esclusiImpl = 0;
  pb.forEach(p => {
    if (p[0] == null || p[1] == null || p[1] === "") return;
    if ((p[7] || "gara") !== "gara") return;   // punti WA solo da GARE (i tempi d'allenamento/manuali li gonfiavano)
    const map = _waEventKey(p[0]); if (!map) return;
    const mark = parseMisura(a.disciplina, p[1]); if (mark == null || isNaN(mark)) return;
    if (map.kind === "lancio") { // attrezzo standard per il sesso?
      const kg = (typeof _parseKgAttrezzo === "function") ? _parseKgAttrezzo(p[0]) : null;
      const std = WA_IMPL[map.key] && WA_IMPL[map.key][gender];
      if (kg == null || std == null || Math.abs(kg - std) > 0.06) { esclusiImpl++; return; }
    }
    const pt = _waPoints(map.key, gender, mark); if (pt == null) return;
    const better = map.kind === "track" ? (o => mark < o.mark) : (o => mark > o.mark);
    if (!best[map.key] || better(best[map.key])) best[map.key] = { mark, key: map.key, kind: map.kind, evento: p[0], punti: pt };
  });
  const righe = Object.values(best).sort((x, y) => y.punti - x.punti);
  if (!righe.length && !esclusiImpl) return "";
  const top = righe[0];
  const sesLabel = gender === "F" ? "Femminile" : "Maschile";
  const toggle = `<span class="no-print" style="font-size:12px;color:#5a6472"> · tabella <b>${sesLabel}</b> <button class="btn btn-2" style="width:auto;padding:2px 8px;font-size:11px;display:inline-block" onclick="setWaSesso('${a.id}','${gender === "F" ? "M" : "F"}')">cambia in ${gender === "F" ? "M" : "F"}</button></span>`;
  let h = `<h2>Punteggio World Athletics</h2>
    <p class="sub">Punti dalle <b>Scoring Tables World Athletics 2022</b> (attrezzi standard senior): un punteggio unico e confrontabile tra discipline diverse.${toggle}</p>`;
  if (righe.length) {
    h += `<table><tr><th>Prova</th><th>Risultato</th><th>Punti WA</th></tr>${righe.map(r => {
      const disc = r.kind === "track" ? (r.key === "800m" || r.key === "1500m" || r.key === "3000m" || r.key === "5000m" || r.key === "10000m" ? "mezzofondo" : "velocita") : "lanci";
      return `<tr><td>${r.evento}</td><td>${_rFmtMis(disc, r.mark, r.evento)}</td><td><b>${r.punti}</b></td></tr>`;
    }).join("")}</table>
    <p class="sub" style="margin-top:6px">Migliore: <b>${top.punti} punti</b> (${top.evento}). <span class="muted">Riferimento indicativo: ~1200+ livello internazionale · ~1000 nazionale · ~800 regionale.</span></p>`;
  }
  if (esclusiImpl) h += `<p class="sub muted" style="margin-top:4px">${esclusiImpl} ${esclusiImpl === 1 ? "prova esclusa" : "prove escluse"} (attrezzo non standard per la tabella ${sesLabel.toLowerCase()}).</p>`;
  return h;
}

function _reportBodyHTML(id) {
  const a = DEMO.atleti.find(x => x.id === id);
  if (!a) return "<p>Atleta non trovato.</p>";
  const an = (a.scheda && a.scheda.anagrafica) || {};
  const m = (DEMO.mon || {})[id] || {};
  const oggi = new Date().toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
  const ps = a.presenzeStagione || [0, 0], pm = a.presenzeMese || [0, 0];
  const ader = m.aderenza != null ? m.aderenza : (ps[1] ? Math.round(ps[0] / ps[1] * 100) : 0);
  // PRESENZE del report contate SOLO dal primo mesociclo (non da periodi orfani precedenti → vedi errore "meso 2 su meso 1")
  const primoMeso = (typeof _primoMesoInizio === "function") ? _primoMesoInizio(a) : null;
  _rFloorISO = primoMeso;   // tutte le sezioni temporali del report non vanno prima del primo mesociclo

  // --- intestazione / copertina ---
  let h = _rCover(a, an, oggi);

  // --- anagrafica ---
  const anag = [an.nascita ? "Nascita " + an.nascita : "", an.altezza ? "Altezza " + an.altezza + " cm" : "", an.peso ? "Peso " + an.peso + " kg" : "", an.gambaStacco ? "Lead Leg " + an.gambaStacco : ""].filter(Boolean).join(" · ");
  if (anag) h += `<p class="sub" style="margin-top:8px">${anag}</p>`;

  // --- sintesi esecutiva ---
  h += _rExecSummary(a, id, m, ader);

  // --- stato attuale ---
  h += `<h2>Stato attuale</h2><div class="kpi">
    <div class="box"><div class="k">Prontezza</div><div class="v ${_rClsPront(m.prontezza)}">${m.prontezza || "—"}</div></div>
    <div class="box"><div class="k">ACWR</div><div class="v ${_rClsAcwr(m.acwr)}">${m.acwr || "—"}</div></div>
    <div class="box"><div class="k">Forma (TSB)</div><div class="v">${m.forma || "—"}</div></div>
    <div class="box"><div class="k">Aderenza</div><div class="v ${_rClsAder(ader)}">${ader}%</div></div>
  </div>`;

  // --- PB (gara + allenamento) ---
  const pb = (a.scheda && a.scheda.pb) || [];
  const rankd = t => (typeof rankDist === "function" ? rankDist(t) : 0);
  const colProva = a.disciplina === "lanci" ? "Attrezzo" : (a.disciplina === "mezzofondo" || a.disciplina === "fondo") ? "Distanza" : "Prova";
  const colRis = a.disciplina === "lanci" ? "Misura" : "Tempo";
  const pbRow = p => `<tr><td>${p[0]}</td><td><b>${_rFmtMis(a.disciplina, p[1], p[0])}</b></td><td>${p[2] || ""}</td></tr>`;
  const gara = pb.filter(p => (p[7] || "gara") === "gara").sort((x, y) => rankd(x[0]) - rankd(y[0]));
  const allen = pb.filter(p => p[7] === "allenamento").sort((x, y) => rankd(x[0]) - rankd(y[0]));
  h += `<h2>Personali (PB)</h2><div class="two">
    <div><p class="sub"><b>🏆 In gara</b></p>${gara.length ? `<table><tr><th>${colProva}</th><th>${colRis}</th><th>Data</th></tr>${gara.map(pbRow).join("")}</table>` : `<p class="muted">Nessun PB in gara.</p>`}</div>
    <div><p class="sub"><b>🏋 In allenamento</b></p>${allen.length ? `<table><tr><th>${colProva}</th><th>${colRis}</th><th>Data</th></tr>${allen.map(pbRow).join("")}</table>` : `<p class="muted">Nessun PB in allenamento.</p>`}</div>
  </div>`;

  // --- obiettivo vs realtà ---
  h += _rObiettivi(a);

  // --- punteggio World Athletics ---
  h += _rWAPoints(a);

  // --- progressione PB nel tempo ---
  h += _rProgressionePB(a);

  // --- massimali + test/salti ---
  const mx = (a.scheda && a.scheda.massimali) || [];
  const salti = (a.scheda && a.scheda.salti) || [];
  h += `<div class="two">
    <div><h2>Massimali di forza</h2>${mx.length ? `<table><tr><th>Esercizio</th><th>Kg</th><th>Data</th></tr>${mx.map(x => `<tr><td>${x[0]}</td><td><b>${x[1]}</b></td><td>${x[2] || ""}</td></tr>`).join("")}</table>` : `<p class="muted">Nessun massimale.</p>`}</div>
    <div><h2>Test e salti</h2>${salti.length ? `<table><tr><th>Test</th><th>Valore</th><th>Data</th></tr>${salti.map(x => `<tr><td>${x[0]}</td><td><b>${x[1]}${x[2] ? " " + x[2] : ""}</b></td><td>${x[3] || ""}</td></tr>`).join("")}</table>` : `<p class="muted">Nessun test registrato.</p>`}</div>
  </div>`;

  // --- profilo specifico per disciplina (lanci / mezzofondo) ---
  h += _rPerDisciplina(a);

  // --- storico test e forza (progressione nel tempo) ---
  h += _rStoricoTestForza(a);

  // --- batteria test dall'area Analisi (F-V, RSI, VBT) ---
  h += _rTestBattery(id);

  // --- prevenzione: asimmetrie dx/sx ---
  h += _rPrevenzione(id);

  // --- presenze (SOLO dal primo mesociclo: niente conteggio di periodi orfani precedenti) ---
  const _oggiR = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const svNoExtraR = ((DEMO.seduteSvolte || {})[id] || []).filter(s => s.tipo !== "extra");
  const doneStag = primoMeso ? svNoExtraR.filter(s => s.data >= primoMeso && s.data <= _oggiR).length : (ps[0] || 0);
  const progStag = (primoMeso && typeof contaProgrammate === "function") ? contaProgrammate(a, primoMeso, _oggiR) : (ps[1] || 0);
  const denStag = Math.max(progStag, doneStag);
  const aderStag = denStag ? Math.round(doneStag / denStag * 100) : (doneStag > 0 ? 100 : 0);
  h += `<h2>Presenze</h2><div class="kpi">
    <div class="box"><div class="k">Questo mesociclo</div><div class="v">${pm[0]}/${pm[1]}</div></div>
    <div class="box"><div class="k">Dal primo mesociclo</div><div class="v">${doneStag}/${denStag}</div></div>
    <div class="box"><div class="k">Aderenza</div><div class="v ${_rClsAder(aderStag)}">${aderStag}%</div></div>
  </div>`;
  if (primoMeso) h += `<p class="sub muted">Presenze contate dal <b>${_rDataL(primoMeso)}</b> (inizio del primo mesociclo). Allenamenti svolti prima di questa data non contano come presenze.</p>`;

  // --- salute: diario recente + grafico + infortuni ---
  const storia = ((DEMO.diariStorico || {})[id] || []).filter(v => _rInPeriodo(v.data)).slice().sort((x, y) => x.data < y.data ? 1 : -1);
  h += `<h2>Stato di salute</h2>`;
  if (storia.length) {
    const ult = storia[0];
    h += `<p class="sub">Ultimo diario (${_rDataL(ult.data)}): prontezza <b class="${_rClsPront(ult.prontezza)}">${ult.prontezza != null ? ult.prontezza : "—"}</b> · sonno ${ult.oreSonno != null ? ult.oreSonno + " h" : "—"} · qualità ${ult.sonno_qualita ?? "—"}/5 · serenità ${ult.stress ?? "—"}/5 · dolori ${ult.dolori ?? "—"}/5 · energia ${ult.energia ?? "—"}/5</p>`;
    if (ult.note) h += `<p class="note">"${escH(ult.note)}"</p>`;
    const bars = storia.slice(0, 8).reverse().map(v => ({ v: v.prontezza != null ? Math.round(v.prontezza * 10) / 10 : 0, lab: (v.data || "").slice(8, 10) + "/" + (v.data || "").slice(5, 7) }));
    if (bars.length) h += `<p class="sub" style="margin-top:8px"><b>Prontezza — ultimi giorni</b></p>${_svgBars(bars)}`;
    // --- sonno: media + ultima notte + grafico ---
    const sonnoS = storia.filter(v => v.oreSonno != null && v.oreSonno !== "" && !isNaN(Number(v.oreSonno)));
    if (sonnoS.length) {
      const recS = sonnoS.slice(0, 14);
      const mediaS = recS.reduce((s, v) => s + Number(v.oreSonno), 0) / recS.length;
      const ultimaS = Number(sonnoS[0].oreSonno);
      h += `<p class="sub" style="margin-top:10px"><b>Sonno — ultimi giorni</b> · media <b>${mediaS.toFixed(1)} h</b> (${recS.length} gg) · ultima notte <b>${ultimaS.toFixed(1)} h</b>${mediaS < 7 ? ` <span class="y">(sotto le 7 h)</span>` : ""}</p>`;
      const sbars = sonnoS.slice(0, 10).reverse().map(v => ({ v: Math.round(Number(v.oreSonno) * 10) / 10, lab: (v.data || "").slice(8, 10) + "/" + (v.data || "").slice(5, 7) }));
      h += _svgBarsSonno(sbars, mediaS);
    }
    // peso corporeo
    h += _rPesoTrend(id);
    // giorni con ciclo (se registrati)
    const nCiclo = storia.filter(v => v.ciclo).length;
    if (nCiclo) h += `<p class="sub" style="margin-top:8px">🩸 Ciclo mestruale registrato in <b>${nCiclo}</b> ${nCiclo === 1 ? "giorno" : "giorni"} nel periodo.</p>`;
  } else h += `<p class="muted">Nessun diario registrato.</p>`;
  const inf = (DEMO.infortuni || []).filter(i => (i.atleta === id) && i.stato !== "Risolto");
  if (inf.length) h += `<p class="sub" style="margin-top:8px"><b class="r">Infortuni/fastidi in corso</b></p><table><tr><th>Zona</th><th>Tipo</th><th>Stato</th><th>Dal</th></tr>${inf.map(i => `<tr><td>${escH(i.zona)}${i.lato ? " " + escH(i.lato) : ""}</td><td>${escH(i.tipo || "")}</td><td>${escH(i.stato || "Attivo")}</td><td>${_rDataL(i.dataInizio || i.dal || "")}</td></tr>`).join("")}</table>`;

  // --- allenamenti svolti (le corse EXTRA hanno una sezione a parte, sotto) ---
  const tutteSvolte = ((DEMO.seduteSvolte || {})[id] || []).filter(s => s.tipo !== "extra" && _rInPeriodo(s.data));
  const nSvolte = tutteSvolte.length, nPista = tutteSvolte.filter(s => s.tipo === "pista").length;
  const svolte = tutteSvolte.slice().sort((x, y) => x.data < y.data ? 1 : -1).slice(0, 12);
  h += `<h2>Allenamenti svolti (${nSvolte})</h2>`;
  if (nSvolte) h += `<p class="sub">${nPista} in pista/campo · ${nSvolte - nPista} in palestra${nSvolte > 12 ? " · sotto gli ultimi 12" : ""}</p>`;
  if (svolte.length) {
    h += `<table><tr><th>Data</th><th>Tipo</th><th>Durata · RPE</th><th>Contenuto svolto</th></tr>${svolte.map(_rRigaSvolta).join("")}</table>`;
  } else h += `<p class="muted">Nessun allenamento chiuso ancora dall'atleta.</p>`;

  // --- volume corsa (km FATTI) per mesociclo — solo mezzofondo/fondo (differenza di km tra i blocchi) ---
  if (typeof gruppoDi === "function" && gruppoDi(a) === "mezzo") {
    const perMeso = (typeof kmPerMeso === "function") ? kmPerMeso(a).filter(x => x.km > 0) : [];
    const kmSet = (typeof kmFattiSett === "function") ? kmFattiSett(a) : 0;
    const kmMes = (typeof kmMesoFatti === "function") ? kmMesoFatti(a) : null;
    if (perMeso.length || kmSet) {
      h += `<h2>Volume corsa (km fatti)</h2>`;
      h += `<p class="sub">Questa settimana <b>${kmSet} km</b>${kmMes != null ? ` · mesociclo in corso <b>${kmMes} km</b>` : ""}${(typeof _notaTempiMezzo === "function") ? " · " + _notaTempiMezzo(id) : ""}</p>`;
      if (perMeso.length) {
        const rows = perMeso.map((mm, i) => {
          const prev = i > 0 ? perMeso[i - 1].km : null, delta = prev != null ? Math.round((mm.km - prev) * 10) / 10 : null;
          const col = delta == null ? "" : (delta > 0 ? "g" : (delta < 0 ? "y" : ""));
          return `<tr><td>${mm.nome}${mm.inCorso ? " (in corso)" : ""}</td><td><b>${mm.km} km</b></td><td class="${col}">${delta != null ? (delta > 0 ? "+" : "") + delta + " km" : "—"}</td></tr>`;
        }).join("");
        h += `<table><tr><th>Mesociclo</th><th>Km fatti</th><th>Δ vs precedente</th></tr>${rows}</table>`;
      }
    }
  }

  // --- corse in più (extra) segnate dall'atleta ---
  const extraSv = ((DEMO.seduteSvolte || {})[id] || []).filter(s => s.tipo === "extra" && _rInPeriodo(s.data)).slice().sort((x, y) => x.data < y.data ? 1 : -1);
  if (extraSv.length) {
    const totKm = extraSv.reduce((s, sv) => s + (Number(sv.dati && sv.dati.km) || 0), 0);
    h += `<h2>Corse in più (extra) · ${Math.round(totKm * 10) / 10} km</h2>`;
    h += `<table><tr><th>Data</th><th>Km</th><th>Passo</th><th>D+</th><th>RPE</th><th>Note</th></tr>${extraSv.map(sv => {
      const d = sv.dati || {};
      const passo = (d.passoSec && typeof _mzMMSS === "function") ? _mzMMSS(d.passoSec) + "/km" : "—";
      const disl = (d.dislivello != null && d.dislivello !== "") ? d.dislivello + " m" : "—";
      return `<tr><td>${_rDataL(sv.data)}</td><td><b>${d.km != null ? d.km : "—"}</b></td><td>${passo}</td><td>${disl}</td><td>${sv.rpe != null ? sv.rpe : "—"}</td><td>${escH(d.note || "")}</td></tr>`;
    }).join("")}</table>`;
  }

  // --- carico e forma nel tempo (sRPE + ACWR) ---
  h += _rCaricoTrend(id);

  // --- note dell'allenatore ---
  h += _rNoteCoach(id);

  // --- programma per mesociclo (parte da una nuova pagina) ---
  h += `<div style="page-break-before:always"></div>${_rProgrammaMesocicli(a)}`;

  h += `<div class="foot">Metis Performance · «Chi non pianifica è destinato a fallire.»</div>`;
  // footer ripetuto su ogni pagina in stampa (Chrome: il n° pagina si attiva da "Altre impostazioni › Intestazioni e piè di pagina")
  h += `<div class="print-footer">${(typeof CONFIG !== "undefined" && CONFIG.nome) ? CONFIG.nome : "Metis Performance"} · ${a.nome} · ${oggi}</div>`;
  return h;
}

// ============================================================================
// REPORT DEL MESOCICLO — un singolo mesociclo (selezionabile): allenamenti, tempi, cosa non è stato fatto.
// ============================================================================
// contenuto "svolto" di una seduta (pista: ripetute/tempi/lanci; palestra: esercizi/serie/VBT)
function _rContenutoSvolta(sv) {
  const d = sv.dati || {};
  // tempo: oltre i 60 s in minuti:secondi (es. 1:30.50), sotto in secondi
  const ft = t => (Number(t) >= 60 && typeof _mzMMSSc === "function") ? _mzMMSSc(Number(t)) : Number(t).toFixed(2);
  if (sv.tipo === "pista") return (d.elementi || []).map(e => {
    if (e.salti) { const f = (e.misureSalti || []).filter(v => v != null); return `${e.contenuto ? e.contenuto + " — " : ""}${e.ripetute} salti${f.length ? " (best " + Math.max(...f).toFixed(2) + "m)" : ""}`; }
    if (e.misure) { const f = (e.misure || []).filter(v => v != null); return `${e.mezzo || "lanci"}${e.lanci ? " " + e.lanci + " lanci" : ""}${f.length ? " (best " + Math.max(...f).toFixed(2) + "m)" : ""}`; }
    if (e.min != null) return `${e.mezzo || "continuo"} ${e.min}′`;
    if (e.seg || e.fk) return `${e.contenuto || (e.fk ? "fartlek" : "corsa a tratti")}`;   // prima: "undefined×undefinedm"
    const f = (e.tempi || []).filter(v => v != null); return `${e.contenuto ? e.contenuto + " — " : ""}${_rRipDist(e)}${f.length ? " (" + f.map(ft).join(", ") + ")" : ""}`;
  }).join(" · ");
  return (d.esercizi || []).map(x => { const f = (x.vbt || []).filter(v => v != null); const vm = f.length ? (f.reduce((s, v) => s + v, 0) / f.length).toFixed(2) : null; return `${x.nome} ${x.serie || "?"}×${x.rep || "?"}${x.peso ? "@" + x.peso + "kg" : ""}${vm ? " VBT " + vm : ""}`; }).join(" · ");
}
function _rRigaSvolta(sv) {
  const cont = _rContenutoSvolta(sv);
  return `<tr><td>${_rDataL(sv.data)}</td><td>${sv.tipo === "pista" ? "Pista" : "Palestra"}${sv.fastidi ? ' <span class="r">⚠</span>' : ""}</td><td>${sv.durata_min ? sv.durata_min + "′" : "—"}${sv.rpe ? " · RPE " + sv.rpe : ""}</td><td>${cont ? escH(cont) : "—"}</td></tr>`;
}
function _rDescrElemento(e) {
  if (e.salti) return `${e.contenuto ? e.contenuto + " " : ""}${e.ripetute} salti`;
  if (e.misure) return `${e.mezzo || "lanci"}${e.lanci ? " " + e.lanci + " lanci" : ""}`;
  if (e.min != null) return `${e.mezzo || "continuo"} ${e.min}′`;
  if (e.seg || e.fk) return e.contenuto || (e.fk ? "fartlek" : "corsa a tratti");
  return _rRipDist(e);
}
// "6×60m" senza "undefined": scale (40-50-60) e righe senza ripetute/distanza gestite
function _rRipDist(e) {
  const d = (e.distanza != null && e.distanza !== "" && e.distanza !== 0) ? e.distanza : (Array.isArray(e.distanze) ? e.distanze.join("-") : "");
  const n = (e.ripetute != null && e.ripetute !== "") ? e.ripetute : "";
  if (!d) return n ? n + " rip." : "";
  return (n && !/-/.test(String(d)) ? n + "×" : "") + d + " m";
}
function _rPrevDay(iso) { const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() - 1); return (typeof isoDiData === "function") ? isoDiData(d) : d.toISOString().slice(0, 10); }

// elenco dei mesocicli dell'atleta (unione pista+palestra) come finestre temporali ordinate
function _mesocicliAtleta(a) {
  const prs = [(typeof _progPista === "function") ? _progPista(a) : null, (typeof _progPal === "function") ? _progPal(a) : null];
  const starts = [];
  prs.forEach(p => ((p && p.mesocicli) || []).forEach(m => { if (m.inizio) starts.push(m.inizio); }));
  const uniq = [...new Set(starts)].sort();
  return uniq.map((ini, i) => {
    const start = new Date(ini + "T00:00:00");
    let nome = "", nSett = 0;
    prs.forEach(p => ((p && p.mesocicli) || []).forEach(m => {
      if (m.inizio === ini) { if (!nome) nome = m.blocco || m.ciclo || m.focus || ""; const n = (typeof nSettDi === "function") ? nSettDi(m) : 4; if (n > nSett) nSett = n; }
    }));
    if (!nSett) nSett = 4;
    const end = (i < uniq.length - 1) ? new Date(uniq[i + 1] + "T00:00:00") : new Date(start.getFullYear(), start.getMonth(), start.getDate() + nSett * 7);
    return { idx: i, inizio: ini, startISO: ini, endISO: (typeof isoDiData === "function") ? isoDiData(end) : end.toISOString().slice(0, 10), nSett, nome };
  });
}

function _reportMesoBodyHTML(id, k) {
  const a = DEMO.atleti.find(x => x.id === id);
  if (!a) return "<p>Atleta non trovato.</p>";
  const an = (a.scheda && a.scheda.anagrafica) || {};
  const oggi = new Date().toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
  _rFloorISO = null;
  const mesos = _mesocicliAtleta(a);
  if (!mesos.length) return _rCover(a, an, oggi, "Report del mesociclo") +
    `<h2>Report del mesociclo</h2><p class="muted">Nessun mesociclo con data d'inizio impostata. Imposta i mesocicli nel Programma (Pista/Palestra) per avere questo report.</p>`;
  const mi = Math.min(Math.max(0, k || 0), mesos.length - 1);
  const win = mesos[mi];
  const _oggiISO = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const inWin = iso => iso && iso >= win.startISO && iso < win.endISO;
  const finEff = (win.endISO <= _oggiISO) ? _rPrevDay(win.endISO) : _oggiISO;   // per contaProgrammate/saltati: non oltre oggi né oltre il blocco
  const inCorso = win.endISO > _oggiISO;

  let h = _rCover(a, an, oggi, `Report del mesociclo · Meso ${mi + 1} di ${mesos.length}`);
  h += `<h2>Mesociclo ${mi + 1}${win.nome ? " · " + win.nome : ""}</h2>`;
  h += `<p class="sub">Dal <b>${_rDataL(win.startISO)}</b> al <b>${_rDataL(_rPrevDay(win.endISO))}</b> · ${win.nSett} settimane${inCorso ? ` · <span class="y">in corso</span>` : ""}</p>`;

  const allSv = ((DEMO.seduteSvolte || {})[id] || []);
  const svolteMeso = allSv.filter(s => s.tipo !== "extra" && inWin(s.data)).slice().sort((x, y) => x.data < y.data ? 1 : -1);
  const extraMeso = allSv.filter(s => s.tipo === "extra" && inWin(s.data)).slice().sort((x, y) => x.data < y.data ? 1 : -1);
  const nPista = svolteMeso.filter(s => s.tipo === "pista").length, nPal = svolteMeso.length - nPista;
  const progMeso = (typeof contaProgrammate === "function") ? contaProgrammate(a, win.startISO, finEff) : 0;
  const denMeso = Math.max(progMeso, svolteMeso.length);
  const aderMeso = denMeso ? Math.round(svolteMeso.length / denMeso * 100) : (svolteMeso.length > 0 ? 100 : 0);
  const rpeArr = svolteMeso.filter(s => s.rpe != null).map(s => Number(s.rpe));
  const rpeMed = rpeArr.length ? rpeArr.reduce((s, v) => s + v, 0) / rpeArr.length : null;
  const isMezzo = (typeof gruppoDi === "function") && gruppoDi(a) === "mezzo";
  const kmMeso = (isMezzo && typeof kmFattiPeriodo === "function") ? kmFattiPeriodo(a, win.startISO, finEff) : null;

  // riepilogo
  h += `<h2>Riepilogo</h2><div class="kpi">
    <div class="box"><div class="k">Presenze</div><div class="v ${_rClsAder(aderMeso)}">${svolteMeso.length}/${denMeso}</div></div>
    <div class="box"><div class="k">Aderenza</div><div class="v ${_rClsAder(aderMeso)}">${aderMeso}%</div></div>
    <div class="box"><div class="k">Pista/Campo</div><div class="v">${nPista}</div></div>
    <div class="box"><div class="k">Palestra</div><div class="v">${nPal}</div></div>
    <div class="box"><div class="k">RPE medio</div><div class="v">${rpeMed != null ? rpeMed.toFixed(1) : "—"}</div></div>
    ${kmMeso ? `<div class="box"><div class="k">Km corsi</div><div class="v">${kmMeso}</div></div>` : ""}
  </div>`;

  // allenamenti svolti RAGGRUPPATI per giorno della settimana (tutti i lunedì insieme, ecc.): si legge la progressione settimana per settimana
  h += `<h2>Allenamenti svolti (${svolteMeso.length})</h2>`;
  if (svolteMeso.length) {
    const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
    const _wd = iso => (typeof wdIdx === "function") ? wdIdx(iso) : ((new Date(iso + "T00:00:00").getDay() + 6) % 7);
    const nomiG = (typeof GG_FULL !== "undefined") ? GG_FULL : ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"];
    for (let wd = 0; wd < 7; wd++) {
      const delG = svolteMeso.filter(s => _wd(s.data) === wd).slice().sort((x, y) => x.data < y.data ? -1 : 1);  // cronologico: 1ª settimana → ultima
      if (!delG.length) continue;
      h += `<p class="sub" style="margin-top:10px"><b>${cap(nomiG[wd])}</b> · ${delG.length} ${delG.length === 1 ? "allenamento" : "allenamenti"}</p>
        <table><tr><th>Data</th><th>Tipo</th><th>Durata · RPE</th><th>Contenuto svolto</th></tr>${delG.map(_rRigaSvolta).join("")}</table>`;
    }
  } else h += `<p class="muted">Nessun allenamento chiuso in questo mesociclo.</p>`;

  // NON fatto: allenamenti programmati ma non svolti (saltati) + lavori non completati
  const saltati = [];
  const dcur = new Date(win.startISO + "T00:00:00"), stop = new Date(finEff + "T00:00:00").getTime();
  let guard = 0;
  while (dcur.getTime() <= stop && guard++ < 400) {
    const iso = (typeof isoDiData === "function") ? isoDiData(dcur) : dcur.toISOString().slice(0, 10);
    const prog = (typeof seduteDelGiorno === "function") ? seduteDelGiorno(iso, false, a) : [];
    prog.forEach(s => { if (!allSv.some(sv => sv.data === iso && sv.tipo === s.tipo)) saltati.push({ data: iso, tipo: s.tipo, giorno: s.giorno, riep: (typeof riepilogoSeduta === "function") ? riepilogoSeduta(s) : "" }); });
    dcur.setDate(dcur.getDate() + 1);
  }
  const nonFatti = [];
  svolteMeso.forEach(sv => {
    const d = sv.dati || {};
    (d.elementi || []).forEach(e => { if (e.nonCompletato) nonFatti.push({ data: sv.data, tipo: "Pista", descr: _rDescrElemento(e), fatto: "", nota: e.notaAtleta || "" }); });
    (d.esercizi || []).forEach(x => { if (x.nonCompletato) nonFatti.push({ data: sv.data, tipo: "Palestra", descr: `${x.nome} ${x.serie || "?"}×${x.rep || "?"}`, fatto: (x.serieFatte != null ? `fatte ${x.serieFatte}${x.repFatte != null ? "×" + x.repFatte : ""}` : ""), nota: x.notaAtleta || "" }); });
  });
  if (saltati.length || nonFatti.length) {
    h += `<h2>Non fatto / da recuperare</h2>`;
    if (saltati.length) h += `<p class="sub"><b class="y">Allenamenti programmati ma non svolti</b> · ${saltati.length}</p>
      <table><tr><th>Data</th><th>Tipo</th><th>Giorno</th><th>Era previsto</th></tr>${saltati.map(s => `<tr><td>${_rDataL(s.data)}</td><td>${s.tipo === "pista" ? "Pista" : "Palestra"}</td><td>${s.giorno != null ? "g" + s.giorno : "—"}</td><td>${s.riep || "—"}</td></tr>`).join("")}</table>`;
    if (nonFatti.length) h += `<p class="sub" style="margin-top:8px"><b class="r">Esercizi/ripetute non completati</b> · ${nonFatti.length}</p>
      <table><tr><th>Data</th><th>Tipo</th><th>Lavoro</th><th>Fatto</th><th>Nota atleta</th></tr>${nonFatti.map(n => `<tr><td>${_rDataL(n.data)}</td><td>${n.tipo}</td><td>${escH(n.descr)}</td><td>${n.fatto || "—"}</td><td>${escH(n.nota || "")}</td></tr>`).join("")}</table>`;
  } else if (svolteMeso.length) {
    h += `<h2>Non fatto / da recuperare</h2><p class="muted">Nessun allenamento saltato e nessun lavoro segnato come non completato. 👏</p>`;
  }

  // migliori del mesociclo (pista): best tempo per distanza + best misura per attrezzo
  const best = {};
  svolteMeso.filter(s => s.tipo === "pista").forEach(sv => (sv.dati && sv.dati.elementi || []).forEach(e => {
    if (e.misure) { const f = (e.misure || []).filter(v => v != null).map(Number); if (f.length) { const b = Math.max(...f), key = "L:" + (e.mezzo || "Lanci"); if (!best[key] || b > best[key].val) best[key] = { lab: e.mezzo || "Lanci", val: b, kind: "m" }; } }
    else if (e.min == null && e.distanza) { const f = (e.tempi || []).filter(v => v != null).map(Number); if (f.length) { const b = Math.min(...f), key = "T:" + e.distanza; if (!best[key] || b < best[key].val) best[key] = { lab: e.distanza + " m", val: b, kind: "t" }; } }
  }));
  const bestRows = Object.values(best);
  if (bestRows.length) h += `<h2>Migliori del mesociclo</h2><table><tr><th>Prova</th><th>Migliore</th></tr>${bestRows.map(r => `<tr><td>${r.lab}</td><td><b>${r.kind === "m" ? r.val.toFixed(2) + " m" : (r.val >= 60 && typeof _mzMMSSc === "function" ? _mzMMSSc(r.val) : r.val.toFixed(2) + " s")}</b></td></tr>`).join("")}</table>`;

  // allenamenti in più (extra) nel mesociclo
  if (extraMeso.length) h += `<h2>Allenamenti in più (${extraMeso.length})</h2>
    <table><tr><th>Data</th><th>Tipo</th><th>Dettaglio</th><th>RPE</th></tr>${extraMeso.map(sv => {
      const inf = (typeof _extraInfo === "function") ? _extraInfo(sv) : { icona: "➕", titolo: "In più", riga: "", dettaglio: [] };
      const d = sv.dati || {};
      const testa = [];
      if (d.km != null && d.km !== "") testa.push("<b>" + d.km + " km</b>");
      if (d.dislivello != null && d.dislivello !== "") testa.push(d.dislivello + " m D+");
      const corpo = (inf.dettaglio && inf.dettaglio.length) ? inf.dettaglio.join("<br>") : inf.riga;
      return `<tr><td>${_rDataL(sv.data)}</td><td>${inf.icona} ${inf.titolo}</td><td>${testa.length ? testa.join(" · ") + (corpo ? "<br>" : "") : ""}${corpo || ""}</td><td>${sv.rpe != null ? sv.rpe : "—"}</td></tr>`;
    }).join("")}</table>`;

  // note allenatore
  h += _rNoteCoach(id);
  h += `<div class="foot">${(typeof CONFIG !== "undefined" && CONFIG.nome) ? CONFIG.nome : "Metis Performance"} · Report mesociclo ${mi + 1} · ${a.nome}</div>`;
  h += `<div class="print-footer">${(typeof CONFIG !== "undefined" && CONFIG.nome) ? CONFIG.nome : "Metis Performance"} · ${a.nome} · Meso ${mi + 1} · ${oggi}</div>`;
  return h;
}

function setReportVista(v) { S.reportVista = v; disegna(); window.scrollTo(0, 0); }
function setReportMesoIdx(i) { S.reportMesoIdx = Number(i); disegna(); }
function vistaReportAtleta() {
  const a = DEMO.atleti.find(x => x.id === S.report);
  if (!a) { S.report = null; return typeof vistaAtletaDettaglio === "function" ? vistaAtletaDettaglio() : ""; }
  const vista = S.reportVista || "completo";
  const per = S.reportPeriodo || "tutto";
  const pill = (v, l) => `<button class="btn ${per === v ? "" : "btn-2"}" style="width:auto;padding:7px 12px;font-size:13px" onclick="setReportPeriodo('${v}')">${l}</button>`;
  // mesocicli disponibili per il "Report del mesociclo"
  const mesos = (typeof _mesocicliAtleta === "function") ? _mesocicliAtleta(a) : [];
  let mi = (S.reportMesoIdx != null) ? S.reportMesoIdx : (mesos.length - 1);   // default: mesociclo più recente
  if (mi < 0 || mi >= mesos.length) mi = Math.max(0, mesos.length - 1);
  const modoBtn = (v, l) => `<button class="btn ${vista === v ? "" : "btn-2"}" style="width:auto;padding:8px 14px;font-size:13px" onclick="setReportVista('${v}')">${l}</button>`;
  const mesoPill = (m) => `<button class="btn ${mi === m.idx ? "" : "btn-2"}" style="width:auto;padding:7px 12px;font-size:13px" onclick="setReportMesoIdx(${m.idx})">Meso ${m.idx + 1}${m.nome ? " · " + m.nome : ""}</button>`;
  const body = (vista === "meso")
    ? (mesos.length ? _reportMesoBodyHTML(a.id, mi) : _reportMesoBodyHTML(a.id, 0))
    : _reportBodyHTML(a.id);
  const barraFiltri = (vista === "meso")
    ? `<div class="no-print" style="display:flex;gap:6px;align-items:center;margin-bottom:12px;flex-wrap:wrap">
        <span class="et" style="margin:0 2px 0 0">Mesociclo:</span>${mesos.length ? mesos.map(mesoPill).join("") : `<span class="et" style="color:var(--muted,#8a94a3)">nessun mesociclo impostato</span>`}
        ${mesos.length > 1 ? `<span class="et" style="margin:0 0 0 6px;color:var(--muted,#8a94a3)">Scegli il mesociclo da stampare.</span>` : ""}
      </div>`
    : `<div class="no-print" style="display:flex;gap:6px;align-items:center;margin-bottom:12px;flex-wrap:wrap">
        <span class="et" style="margin:0 2px 0 0">Periodo:</span>${pill("tutto", "Stagione")}${pill("90", "90 giorni")}${pill("180", "180 giorni")}
        <span class="et" style="margin:0 0 0 6px;color:var(--muted,#8a94a3)">Grafici e diario mostrano <b>${_rPeriodoLabel()}</b>.</span>
      </div>`;
  return `<style>${_REPORT_CSS}</style>
    <div class="no-print" style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">
      <button class="btn btn-2" style="width:auto;padding:9px 14px" onclick="chiudiReport()">‹ Indietro</button>
      <button class="btn" style="width:auto;padding:9px 16px" onclick="window.print()">🖨 Stampa / Salva PDF</button>
    </div>
    <div class="no-print" style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">
      ${modoBtn("completo", "📄 Report completo")}${modoBtn("meso", "📆 Report del mesociclo")}
    </div>
    ${barraFiltri}
    <div id="app-report">${body}</div>`;
}

// per validazione/uso esterno: documento HTML autonomo
function _reportStandalone(id) {
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Report ${(DEMO.atleti.find(x => x.id === id) || {}).nome || ""}</title><style>body{margin:0;background:#e9edf2;padding:16px}${_REPORT_CSS}</style></head><body><div id="app-report">${_reportBodyHTML(id)}</div></body></html>`;
}

// righe effettive dell'atleta per (tipo, mesociclo, giorno, settimana): override «Adatta», poi programma personale/madre
function _rDiffRigheAtl(a, tipo, prog, madre, mi, gi, si) {
  const ov = (typeof overrideRighe === "function") ? overrideRighe(a, tipo, mi, gi, si) : null;
  if (ov) return ov;
  const src = (prog && prog !== madre) ? prog : madre;
  const m = src && src.mesocicli && src.mesocicli[mi];
  const g2 = m && m.giorni && m.giorni[gi];
  const s2 = g2 && g2.settimane && g2.settimane[si];
  return (s2 && s2.righe) || [];
}
// ---------- Stampa del programma MADRE di un gruppo (PDF, stesso stile del report) ----------
function apriStampaProgramma(g) { S.stampaProg = g || (S.progGruppo || "vel"); S.stampaProgMeso = null; S.stampaProgAtleti = null; disegna(); window.scrollTo(0, 0); }
function chiudiStampaProgramma() { S.stampaProg = null; S.stampaProgMeso = null; S.stampaProgAtleti = null; disegna(); window.scrollTo(0, 0); }
function setStampaProgMeso(i) { S.stampaProgMeso = (i === "" || i == null) ? null : Number(i); S.stampaProgAtleti = null; disegna(); window.scrollTo(0, 0); }
// selezione atleti da includere nella stampa (accanto al madre): null = tutti, [] = solo madre, [id,...] = scelti
function setStampaProgAtletiTutti(v) { S.stampaProgAtleti = v ? null : []; disegna(); window.scrollTo(0, 0); }
function toggleStampaProgAtleta(id) {
  const base = _atletiDiffGruppo(S.stampaProg || "vel", S.stampaProgMeso).map(x => x.id);
  let sel = Array.isArray(S.stampaProgAtleti) ? S.stampaProgAtleti.slice() : base.slice();   // null (tutti) → parti da tutti i diversi
  sel = sel.includes(id) ? sel.filter(x => x !== id) : sel.concat([id]);
  S.stampaProgAtleti = sel;
  disegna(); window.scrollTo(0, 0);
}
// elenco mesocicli di un gruppo (unione pista+palestra, stessi indici del rendering)
function _mesocicliGruppo(g) {
  const pista = (typeof pistaDi === "function") ? pistaDi(g) : null;
  const pal = (typeof palDi === "function") ? palDi(g) : null;
  const mp = (pista && pista.mesocicli) || [], ml = (pal && pal.mesocicli) || [];
  const n = Math.max(mp.length, ml.length);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = mp[i], b = ml[i], m = a || b || {};
    out.push({ idx: i, nome: m.blocco || m.ciclo || m.focus || "", inizio: (a && a.inizio) || (b && b.inizio) || "" });
  }
  return out;
}
// atleti del gruppo che hanno QUALCHE differenza dal madre (per il selettore di stampa). soloMeso = filtra a un mesociclo
function _atletiDiffGruppo(g, soloMeso) {
  if (typeof atletiDelGruppo !== "function") return [];
  const pista = (typeof pistaDi === "function") ? pistaDi(g) : null;
  const pal = (typeof palDi === "function") ? palDi(g) : null;
  const unSolo = (soloMeso != null && soloMeso !== "");
  const progDi = (x, tipo) => tipo === "palestra" ? ((typeof _progPal === "function") ? _progPal(x) : pal) : ((typeof _progPista === "function") ? _progPista(x) : pista);
  const allineato = (x, tipo, mi, madre) => {
    const prog = progDi(x, tipo);
    const mm = madre && madre.mesocicli && madre.mesocicli[mi];
    const xm = prog && prog.mesocicli && prog.mesocicli[mi];
    if (!mm) return true;
    if (!xm) return false;
    const wM = (mm.giorni || []).map(gio => gio.giornoSett || "");
    const wX = (xm.giorni || []).map((gio, j) => (typeof giornoSettEff === "function" ? giornoSettEff(x, tipo, j, gio) : gio.giornoSett) || "");
    return JSON.stringify(wM) === JSON.stringify(wX);
  };
  const diffInTipo = (x, tipo, madre) => {
    if (!madre || !madre.mesocicli) return false;
    for (let mi = 0; mi < madre.mesocicli.length; mi++) {
      if (unSolo && mi !== Number(soloMeso)) continue;
      const m = madre.mesocicli[mi];
      if (!allineato(x, tipo, mi, madre)) {   // giorni diversi → blocco «su misura» se ha righe
        const xm = (progDi(x, tipo) || {}).mesocicli;
        const xmm = xm && xm[mi];
        if (xmm && (xmm.giorni || []).some(gio => (gio.settimane || []).some(s => (s.righe || []).length))) return true;
        continue;
      }
      const nSett = (typeof nSettimaneMeso === "function") ? nSettimaneMeso(m) : 4;
      const giorni = m.giorni || [];
      for (let gi = 0; gi < giorni.length; gi++) {
        for (let si = 0; si < nSett; si++) {
          const madreR = (giorni[gi].settimane && giorni[gi].settimane[si] && giorni[gi].settimane[si].righe) || [];
          const eff = (typeof _rDiffRigheAtl === "function") ? _rDiffRigheAtl(x, tipo, progDi(x, tipo), madre, mi, gi, si) : madreR;
          if (JSON.stringify(eff || []) !== JSON.stringify(madreR || [])) return true;
        }
      }
    }
    return false;
  };
  return atletiDelGruppo(g).filter(x => !x.bloccato).filter(x => diffInTipo(x, "pista", pista) || diffInTipo(x, "palestra", pal));
}
// Stile dedicato alla stampa del programma (brand Metis: tile scuro del logo + accento blu→verde).
// Selettori con #app-report davanti per battere le regole condivise; color-adjust:exact per stampare gli sfondi.
const _PROG_PRINT_CSS = `
#app-report .prog-print{color:#1a1f2b}
#app-report .prog-print .phead{display:flex;align-items:flex-start;gap:15px}
#app-report .prog-print .phead-logo{width:54px;height:54px;border-radius:14px;background:#0f1115;display:flex;align-items:center;justify-content:center;flex:none;box-shadow:0 3px 10px rgba(15,17,21,.22);-webkit-print-color-adjust:exact;print-color-adjust:exact}
#app-report .prog-print .phead-logo img{width:38px;height:38px;display:block}
#app-report .prog-print .phead-txt{flex:1;min-width:0;padding-top:2px}
#app-report .prog-print .phead-brand{font-size:10.5px;letter-spacing:.24em;font-weight:700;color:#4d8df0;text-transform:uppercase;-webkit-print-color-adjust:exact;print-color-adjust:exact}
#app-report .prog-print .phead-title{font-size:23px;font-weight:800;color:#13233d;line-height:1.12;margin-top:4px;letter-spacing:-.01em}
#app-report .prog-print .phead-sub{font-size:12.5px;color:#5a6472;margin-top:4px}
#app-report .prog-print .phead-date{font-size:10px;color:#9aa3b1;text-align:right;line-height:1.6;flex:none;text-transform:uppercase;letter-spacing:.04em}
#app-report .prog-print .phead-date b{display:block;color:#2b4c7e;font-size:12px;text-transform:none;letter-spacing:0;margin-top:1px}
#app-report .prog-print .phead-rule{height:4px;border-radius:3px;margin:13px 0 4px;background:linear-gradient(90deg,#4d8df0,#4d8df0 42%,#7bc043);-webkit-print-color-adjust:exact;print-color-adjust:exact}
#app-report .prog-print h2{font-size:13px;color:#13233d;border:0;border-left:4px solid #4d8df0;background:linear-gradient(90deg,rgba(77,141,240,.09),rgba(77,141,240,0));padding:4px 0 4px 11px;margin:22px 0 10px;text-transform:uppercase;letter-spacing:.07em;-webkit-print-color-adjust:exact;print-color-adjust:exact}
#app-report .prog-print .gmt{display:inline-block;background:#eef3fb;color:#2b4c7e;border:1px solid #dce7f6;border-radius:999px;padding:3px 13px;font-size:11px;font-weight:700;letter-spacing:.02em;margin:12px 0 8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
#app-report .prog-print .gday{border:1px solid #e3e8f0;border-radius:11px;padding:11px 13px;margin:9px 0;box-shadow:0 1px 3px rgba(20,35,61,.05)}
#app-report .prog-print .gtit{font-size:13.5px;color:#13233d;font-weight:700;margin:0 0 7px}
#app-report .prog-print .gk{color:#8893a6;font-size:9.5px;letter-spacing:.08em}
#app-report .prog-print .lavtab td{border:1px solid #eceff4;padding:4px 9px;font-size:12px}
#app-report .prog-print .lavtab td.wk{background:#f6f9fd;color:#2b4c7e;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}
#app-report .prog-print .diff-atl{background:#fff8ef;border-left:3px solid #e0a63a;border-radius:0 5px 5px 0;padding:3px 9px;margin-top:5px;color:#8a5a12;-webkit-print-color-adjust:exact;print-color-adjust:exact}
#app-report .prog-print .foot{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:28px;padding-top:11px;border-top:1px solid #e6eaf1;color:#9aa3b1;font-size:11px}
#app-report .prog-print .foot-logo{width:16px;height:16px;border-radius:4px}
`;
function vistaStampaProgramma() {
  const g = S.stampaProg || "vel";
  const grp = (typeof GRUPPI_PROG !== "undefined") ? GRUPPI_PROG : [["vel", "Velocisti / Saltatori"], ["lanci", "Lanciatori"], ["mezzo", "Mezzofondo / Fondo"]];
  const nomeG = (grp.find(x => x[0] === g) || [])[1] || g;
  const brand = (typeof CONFIG !== "undefined" && CONFIG.nome) ? CONFIG.nome : "Metis";
  const oggi = new Date().toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
  const mesos = _mesocicliGruppo(g);
  let mi = S.stampaProgMeso;                                   // null = tutti i mesocicli
  if (mi != null && (mi < 0 || mi >= mesos.length)) mi = null; // indice non valido → tutti
  const mSel = (mi != null) ? mesos[mi] : null;
  const sottotit = mSel
    ? `Mesociclo ${mi + 1}${mSel.nome ? " · " + mSel.nome : ""}${mSel.inizio ? " · dal " + _rDataL(mSel.inizio) : ""}`
    : "tutti i mesocicli";
  // atleti col programma diverso dal madre + selezione (null = tutti, [] = solo madre, [id,...] = scelti)
  const diffAtleti = (typeof _atletiDiffGruppo === "function") ? _atletiDiffGruppo(g, mi) : [];
  const selAll = (S.stampaProgAtleti == null);
  const inclusi = selAll ? null : S.stampaProgAtleti;
  const isSel = id => selAll || (Array.isArray(S.stampaProgAtleti) && S.stampaProgAtleti.includes(id));
  const escN = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const nSel = selAll ? diffAtleti.length : diffAtleti.filter(x => isSel(x.id)).length;
  const header = `<div class="phead">
      <div class="phead-logo"><img src="icon-192.png" alt="" onerror="this.parentNode.style.display='none'"></div>
      <div class="phead-txt">
        <div class="phead-brand">${brand}</div>
        <div class="phead-title">Programma — ${nomeG}</div>
        <div class="phead-sub">${sottotit}</div>
      </div>
      <div class="phead-date">stampato il<b>${oggi}</b></div>
    </div>
    <div class="phead-rule"></div>`;
  const body = `<div class="prog-print">${header}
    ${(typeof _rProgrammaMesocicli === "function") ? _rProgrammaMesocicli(null, g, mi, inclusi) : ""}
    <div class="foot"><img src="icon-192.png" class="foot-logo" alt="" onerror="this.style.display='none'"><span>${brand} · «Chi non pianifica è destinato a fallire.»</span></div>
    <div class="print-footer">${brand} · programma ${nomeG}${mSel ? " · meso " + (mi + 1) : ""} · ${oggi}</div>
    </div>`;
  const mesoPill = m => `<button class="btn ${mi === m.idx ? "" : "btn-2"}" style="width:auto;padding:7px 12px;font-size:13px" onclick="setStampaProgMeso(${m.idx})">Meso ${m.idx + 1}${m.nome ? " · " + m.nome : ""}</button>`;
  const atlChip = x => `<button class="btn ${isSel(x.id) ? "" : "btn-2"}" style="width:auto;padding:7px 12px;font-size:13px" onclick="toggleStampaProgAtleta('${x.id}')">${isSel(x.id) ? "✓ " : ""}${escN(x.nome)}</button>`;
  const barraAtleti = diffAtleti.length
    ? `<div class="no-print" style="display:flex;gap:6px;align-items:center;margin-bottom:12px;flex-wrap:wrap">
        <span class="et" style="margin:0 4px 0 0">Atleti col programma diverso:</span>
        <button class="btn ${selAll ? "" : "btn-2"}" style="width:auto;padding:7px 12px;font-size:13px" onclick="setStampaProgAtletiTutti(true)">Tutti</button>
        <button class="btn ${(Array.isArray(S.stampaProgAtleti) && S.stampaProgAtleti.length === 0) ? "" : "btn-2"}" style="width:auto;padding:7px 12px;font-size:13px" onclick="setStampaProgAtletiTutti(false)">Solo madre</button>
        ${diffAtleti.map(atlChip).join("")}
        <span class="et" style="margin:0 0 0 6px;color:var(--muted,#8a94a3)">${nSel} di ${diffAtleti.length} nella stampa</span>
      </div>`
    : `<div class="no-print" style="margin-bottom:12px"><span class="et" style="color:var(--muted,#8a94a3)">Nessun atleta con programma diverso dal madre${mSel ? " in questo mesociclo" : ""}.</span></div>`;
  return `<style>${_REPORT_CSS}${_PROG_PRINT_CSS}</style>
    <div class="no-print" style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">
      <button class="btn btn-2" style="width:auto;padding:9px 14px" onclick="chiudiStampaProgramma()">‹ Indietro</button>
      <button class="btn" style="width:auto;padding:9px 16px" onclick="window.print()">🖨 Stampa / Salva PDF</button>
    </div>
    <div class="no-print" style="display:flex;gap:6px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
      <span class="et" style="margin:0 4px 0 0">Disciplina:</span>
      ${grp.map(([k, l]) => `<button class="btn ${g === k ? "" : "btn-2"}" style="width:auto;padding:7px 12px;font-size:13px" onclick="apriStampaProgramma('${k}')">${l}</button>`).join("")}
    </div>
    <div class="no-print" style="display:flex;gap:6px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
      <span class="et" style="margin:0 4px 0 0">Mesociclo:</span>
      <button class="btn ${mi == null ? "" : "btn-2"}" style="width:auto;padding:7px 12px;font-size:13px" onclick="setStampaProgMeso('')">Tutti</button>
      ${mesos.length ? mesos.map(mesoPill).join("") : `<span class="et" style="color:var(--muted,#8a94a3)">nessun mesociclo impostato</span>`}
    </div>
    ${barraAtleti}
    <p class="no-print et" style="margin-bottom:12px">Il <b>madre</b> è sempre stampato. Scegli il <b>mesociclo</b> e quali <b>atleti col programma diverso</b> aggiungere, poi <b>Stampa</b> → <b>«Salva come PDF»</b>.</p>
    <div id="app-report">${body}</div>`;
}
