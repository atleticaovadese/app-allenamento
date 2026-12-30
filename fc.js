// ============================================================================
//  IMPORT FREQUENZA CARDIACA (orologio) — l'atleta carica il file dell'attività
//  (.TCX / .GPX, esportato da Garmin/COROS/Strava/app) e Metis mostra la FC su
//  TUTTA la seduta coi GIRI dell'orologio: tocca una ripetuta → tempo, salita FC,
//  e quanto scende nel recupero successivo. Formati: .FIT (binario), .TCX, .GPX.
// ============================================================================

function _fcEsc(t) { return String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
function _fcMMSS(sec) {
  if (sec == null || isNaN(sec)) return "—"; sec = Math.round(Number(sec));
  const m = Math.floor(sec / 60), s = sec % 60; return (m > 0 ? m + "'" : "") + String(s).padStart(m > 0 ? 2 : 1, "0") + (m > 0 ? "" : "\"");
}
function _fcMetri(m) { if (m == null) return "—"; m = Math.round(m); return m >= 1000 ? (m / 1000).toFixed(2).replace(/\.?0+$/, "") + " km" : m + " m"; }

// ---- parser TCX / GPX → { points:[{t(ms),hr,dist}], laps:[{...}], durataTot, hrMedia, hrMax } ----
function _fcParse(text) {
  text = String(text || "");
  let doc;
  try { doc = new DOMParser().parseFromString(text, "application/xml"); } catch (e) { return { error: "File non leggibile." }; }
  if (doc.getElementsByTagName("parsererror").length) return { error: "File non valido (XML). Esporta di nuovo in TCX o GPX." };
  const isTcx = doc.getElementsByTagName("Trackpoint").length > 0;
  const isGpx = doc.getElementsByTagName("trkpt").length > 0;
  if (!isTcx && !isGpx) {
    if (/\.fit$/i.test(text) || doc.documentElement == null) return { error: "Il .FIT (binario) non è ancora supportato: dall'app dell'orologio esporta in TCX o GPX." };
    return { error: "Formato non riconosciuto. Serve un file TCX o GPX (il FIT arriverà)." };
  }
  const toMs = s => { const d = Date.parse(String(s || "").trim()); return isNaN(d) ? null : d; };
  const lapsRaw = [];
  if (isTcx) {
    const lapEls = Array.prototype.slice.call(doc.getElementsByTagName("Lap"));
    (lapEls.length ? lapEls : [doc]).forEach(lapEl => {
      const tps = Array.prototype.slice.call(lapEl.getElementsByTagName("Trackpoint")).map(tp => {
        const tm = toMs((tp.getElementsByTagName("Time")[0] || {}).textContent);
        const hrEl = tp.getElementsByTagName("HeartRateBpm")[0];
        const hr = hrEl ? Number(((hrEl.getElementsByTagName("Value")[0]) || hrEl).textContent) : null;
        const dEl = tp.getElementsByTagName("DistanceMeters")[0];
        return { tm, hr: hr > 0 ? hr : null, dist: dEl ? Number(dEl.textContent) : null };
      }).filter(p => p.tm != null);
      const totEl = lapEl.getElementsByTagName("TotalTimeSeconds")[0];
      const distEl = (lapEl.children && Array.prototype.slice.call(lapEl.children).find(c => c.tagName === "DistanceMeters")) || null;
      lapsRaw.push({ tps, tot: totEl ? Number(totEl.textContent) : null, distTot: distEl ? Number(distEl.textContent) : null });
    });
  } else {
    const segs = Array.prototype.slice.call(doc.getElementsByTagName("trkseg"));
    // GPX non ha la distanza: la calcolo dalle coordinate (formula di Haversine), così il riconoscimento
    // delle ripetute via GPS funziona anche con i file GPX (prima la distanza era sempre vuota)
    const R = 6371000, rad = x => x * Math.PI / 180;
    let distCum = 0, prev = null;
    (segs.length ? segs : [doc]).forEach(seg => {
      const tps = Array.prototype.slice.call(seg.getElementsByTagName("trkpt")).map(tp => {
        const tm = toMs((tp.getElementsByTagName("time")[0] || {}).textContent);
        let hr = null; const ext = tp.getElementsByTagName("extensions")[0];
        if (ext) { const all = ext.getElementsByTagName("*"); for (let i = 0; i < all.length; i++) { if ((all[i].localName || all[i].nodeName.replace(/^.*:/, "")).toLowerCase() === "hr") { hr = Number(all[i].textContent); break; } } }
        const lat = parseFloat(tp.getAttribute("lat")), lon = parseFloat(tp.getAttribute("lon"));
        let dist = null;
        if (!isNaN(lat) && !isNaN(lon)) {
          if (prev) { const dLa = rad(lat - prev.lat), dLo = rad(lon - prev.lon); const a = Math.sin(dLa / 2) ** 2 + Math.cos(rad(prev.lat)) * Math.cos(rad(lat)) * Math.sin(dLo / 2) ** 2; distCum += 2 * R * Math.asin(Math.min(1, Math.sqrt(a))); }
          prev = { lat, lon }; dist = Math.round(distCum * 10) / 10;
        }
        return { tm, hr: hr > 0 ? hr : null, dist };
      }).filter(p => p.tm != null);
      lapsRaw.push({ tps, tot: null, distTot: null });
    });
  }
  let t0 = null;
  lapsRaw.forEach(l => l.tps.forEach(p => { if (t0 == null || p.tm < t0) t0 = p.tm; }));
  if (t0 == null) return { error: "Nessun punto con orario nel file." };
  const points = [], laps = [];
  lapsRaw.forEach((l, i) => {
    if (!l.tps.length) return;
    const lp = l.tps.map(p => ({ t: p.tm - t0, hr: p.hr, dist: p.dist }));
    lp.forEach(p => points.push(p));
    const hrs = lp.map(p => p.hr).filter(h => h != null && h > 0);
    const tStart = lp[0].t, tEnd = lp[lp.length - 1].t;
    let distanza = l.distTot;
    if (distanza == null) { const dv = lp.map(p => p.dist).filter(d => d != null); if (dv.length >= 2) distanza = Math.round(dv[dv.length - 1] - dv[0]); }
    laps.push({ i, tStart, tEnd, durata: l.tot != null ? l.tot : Math.round((tEnd - tStart) / 1000), distanza: distanza, hrMedia: hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null, hrMax: hrs.length ? Math.max.apply(null, hrs) : null, hrInizio: hrs.length ? hrs[0] : null, hrFine: hrs.length ? hrs[hrs.length - 1] : null });
  });
  if (!points.length) return { error: "Nessun dato di frequenza cardiaca nel file." };
  points.sort((a, b) => a.t - b.t);
  const allHr = points.map(p => p.hr).filter(h => h != null && h > 0);
  if (!allHr.length) return { error: "Nel file non c'è la frequenza cardiaca (l'orologio/fascia non l'ha registrata)." };   // prima: grafico pieno di Infinity
  return { points, laps, durataTot: Math.round(points[points.length - 1].t / 1000), hrMedia: allHr.length ? Math.round(allHr.reduce((a, b) => a + b, 0) / allHr.length) : null, hrMax: allHr.length ? Math.max.apply(null, allHr) : null, nFc: allHr.length, start: t0 };
}

// ---- parser .FIT (binario Garmin/COROS/ecc.) → stessa struttura di _fcParse ----
function _fitParse(buffer) {
  try {
    const dv = new DataView(buffer), len = dv.byteLength;
    if (len < 14) return { error: "File .FIT troppo corto o non valido." };
    const headerSize = dv.getUint8(0);
    const sig = String.fromCharCode(dv.getUint8(8), dv.getUint8(9), dv.getUint8(10), dv.getUint8(11));
    if (sig !== ".FIT") return { error: "Non sembra un file .FIT valido. Esporta in TCX/GPX o riprova." };
    const dataSize = dv.getUint32(4, true);
    const dataEnd = Math.min(headerSize + dataSize, len - 2);   // ultimi 2 byte = CRC
    const SIZES = [1, 1, 1, 2, 2, 4, 4, 1, 4, 8, 1, 2, 4, 1, 8, 8, 8];   // per numero base-type (0..16)
    const INVAL = { 0: 0xFF, 1: 0x7F, 2: 0xFF, 3: 0x7FFF, 4: 0xFFFF, 5: 0x7FFFFFFF, 6: 0xFFFFFFFF, 10: 0, 11: 0, 12: 0, 13: 0xFF };
    const rdField = (pos, baseType, littleEndian) => {
      const t = baseType & 0x1f; let v;
      switch (t) {
        case 0: case 2: case 10: case 13: v = dv.getUint8(pos); break;
        case 1: v = dv.getInt8(pos); break;
        case 3: v = dv.getInt16(pos, littleEndian); break;
        case 4: case 11: v = dv.getUint16(pos, littleEndian); break;
        case 5: v = dv.getInt32(pos, littleEndian); break;
        case 6: case 12: v = dv.getUint32(pos, littleEndian); break;
        case 8: v = dv.getFloat32(pos, littleEndian); break;
        case 9: v = dv.getFloat64(pos, littleEndian); break;
        default: return null;   // stringhe / 64-bit: non servono qui
      }
      if (INVAL[t] != null && v === INVAL[t]) return null;
      return v;
    };
    const defs = {}, records = [], lapsFit = [];
    let pos = headerSize, lastTs = null;
    const readMsg = (p, def) => {
      const vals = {};
      for (let k = 0; k < def.fields.length; k++) { const f = def.fields[k]; if (f.num >= 0 && f.size <= 8) vals[f.num] = rdField(p, f.baseType, def.le); p += f.size; }
      return { p, vals };
    };
    const onMsg = (g, vals) => {
      if (vals[253] != null) lastTs = vals[253];
      if (g === 20) {   // record
        const ts = vals[253] != null ? vals[253] : lastTs;
        if (ts == null) return;
        const hr = (vals[3] != null && vals[3] > 0) ? vals[3] : null;
        const dist = vals[5] != null ? vals[5] / 100 : null;
        records.push({ ts, hr, dist });
      } else if (g === 19) {   // lap
        lapsFit.push({ start: vals[2] != null ? vals[2] : null, end: vals[253] != null ? vals[253] : null, timer: vals[7] != null ? vals[7] / 1000 : (vals[8] != null ? vals[8] / 1000 : null), dist: vals[9] != null ? vals[9] / 100 : null, avgHr: (vals[15] != null && vals[15] > 0) ? vals[15] : null, maxHr: (vals[16] != null && vals[16] > 0) ? vals[16] : null });
      }
    };
    let guard = 0;
    while (pos < dataEnd && guard++ < 2000000) {
      const h = dv.getUint8(pos); pos++;
      if (h & 0x80) {                     // DATO con header COMPRESSO (timestamp relativo): va controllato PRIMA del bit 0x40,
        const lt = (h >> 5) & 0x3;        // che qui fa parte del tipo locale (prima un tipo 2/3 veniva letto come definizione)
        const def = defs[lt]; if (!def) break;
        const off = h & 0x1f;
        if (lastTs != null) { let ts = (lastTs & ~0x1f) + off; if (off < (lastTs & 0x1f)) ts += 0x20; lastTs = ts; }
        const r = readMsg(pos, def); pos = r.p;
        if (r.vals[253] == null && lastTs != null) r.vals[253] = lastTs;
        onMsg(def.g, r.vals);
      } else if (h & 0x40) {              // DEFINIZIONE
        const lt = h & 0x0f, hasDev = (h & 0x20) !== 0;
        pos++;                            // reserved
        const le = dv.getUint8(pos) === 0; pos++;
        const g = dv.getUint16(pos, le); pos += 2;
        const n = dv.getUint8(pos); pos++;
        const fields = [];
        for (let f = 0; f < n; f++) { fields.push({ num: dv.getUint8(pos), size: dv.getUint8(pos + 1), baseType: dv.getUint8(pos + 2) }); pos += 3; }
        if (hasDev) { const nd = dv.getUint8(pos); pos++; for (let f = 0; f < nd; f++) { fields.push({ num: -1, size: dv.getUint8(pos + 1), baseType: 0x0d }); pos += 3; } }
        defs[lt] = { le, g, fields };
      } else {                            // DATO (header normale)
        const lt = h & 0x0f;
        const def = defs[lt]; if (!def) break;
        const r = readMsg(pos, def); pos = r.p; onMsg(def.g, r.vals);
      }
    }
    if (!records.length || !records.some(r => r.hr != null)) return { error: "Nel file .FIT non c'è la frequenza cardiaca (l'orologio/fascia non l'ha registrata)." };
    let t0 = null; records.forEach(r => { if (t0 == null || r.ts < t0) t0 = r.ts; });
    const points = records.map(r => ({ t: (r.ts - t0) * 1000, hr: r.hr, dist: r.dist })).sort((a, b) => a.t - b.t);
    const laps = [];
    const mk = (i, s, e, timer, dist, avgHr, maxHr) => {
      const inLap = records.filter(r => r.ts >= s && r.ts <= e);
      const hrs = inLap.map(r => r.hr).filter(x => x != null && x > 0);
      const dv2 = inLap.map(r => r.dist).filter(x => x != null);
      let di = dist; if (di == null && dv2.length >= 2) di = Math.round(dv2[dv2.length - 1] - dv2[0]);
      laps.push({ i: i, tStart: (s - t0) * 1000, tEnd: (e - t0) * 1000, durata: timer != null ? Math.round(timer) : Math.round(e - s), distanza: di != null ? Math.round(di) : null, hrMedia: avgHr != null ? avgHr : (hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null), hrMax: maxHr != null ? maxHr : (hrs.length ? Math.max.apply(null, hrs) : null), hrInizio: hrs.length ? hrs[0] : null, hrFine: hrs.length ? hrs[hrs.length - 1] : null });
    };
    const lapsOk = lapsFit.filter(L => L.start != null && L.end != null && L.end >= L.start);
    if (lapsOk.length) { lapsOk.sort((a, b) => a.start - b.start).forEach((L, i) => mk(i, L.start, L.end, L.timer, L.dist, L.avgHr, L.maxHr)); }
    else { const s = records[0].ts, e = records[records.length - 1].ts; mk(0, s, e, e - s, null, null, null); }
    const allHr = points.map(p => p.hr).filter(h => h != null && h > 0);
    return { points, laps, durataTot: Math.round(points[points.length - 1].t / 1000), hrMedia: allHr.length ? Math.round(allHr.reduce((a, b) => a + b, 0) / allHr.length) : null, hrMax: allHr.length ? Math.max.apply(null, allHr) : null, nFc: allHr.length, start: (t0 + 631065600) * 1000 };   // FIT: secondi dal 31/12/1989
  } catch (e) { return { error: "Non riesco a leggere il .FIT (" + (e && e.message ? e.message : "errore") + "). Prova a esportare in TCX o GPX." }; }
}

// riduce i punti (per salvarla leggera) tenendo i giri interi
function _fcDownsample(data, maxPts) {
  if (!data || data.error) return data;
  maxPts = maxPts || 400;
  const p = data.points, rnd = x => (x == null ? null : Math.round(x));
  let out;
  if (p.length > maxPts) {
    const step = Math.ceil(p.length / maxPts); out = [];
    for (let i = 0; i < p.length; i += step) out.push({ t: Math.round(p[i].t), hr: rnd(p[i].hr), dist: rnd(p[i].dist) });
    const last = p[p.length - 1]; if (out.length && out[out.length - 1].t !== Math.round(last.t)) out.push({ t: Math.round(last.t), hr: rnd(last.hr), dist: rnd(last.dist) });
  } else out = p.map(x => ({ t: Math.round(x.t), hr: rnd(x.hr), dist: rnd(x.dist) }));
  data.points = out;
  return data;
}
function caricaFileFc(input) {
  const file = input && input.files && input.files[0]; if (!file) return;
  const isFit = /\.fit$/i.test(file.name || "");
  const r = new FileReader();
  r.onload = e => {
    const data = isFit ? _fitParse(e.target.result) : _fcParse(String(e.target.result || ""));
    if (data.error) { alert(data.error); return; }
    _fcDownsample(data);
    S.fcImport = data; S.fcSel = null; S.fcNome = file.name; disegna(); window.scrollTo(0, 0);
  };
  r.onerror = () => alert("Non riesco a leggere il file.");
  if (isFit) r.readAsArrayBuffer(file); else r.readAsText(file);
}
function fcReset() { S.fcImport = null; S.fcSel = null; S.fcNome = null; disegna(); }
function fcSel(i) { S.fcSel = (S.fcSel === i ? null : i); disegna(); }
async function salvaFcSu() {
  const d = S.fcImport; if (!d) return;
  const aid = S.utente && S.utente.atletaId; if (!aid) { alert("Per legarla a una giornata devi essere l'atleta. (Il coach la rivede nella seduta.)"); return; }
  const inp = document.getElementById("fcData"); const data = inp ? inp.value : null;
  if (!data) { alert("Scegli la data della seduta."); return; }
  if (typeof salvaFcDB === "function") { const ok = await salvaFcDB(aid, data, d); if (ok) { alert("✓ Frequenza cardiaca salvata sulla giornata del " + data + ": la trovi dentro la seduta."); disegna(); } }
}

// =====================================================================================
// ALLENAMENTO IN PIÙ + file dell'orologio (v3.54)
// · modulo VUOTO + file → lo compilo io dal file (km, passo, durata, data, corsa continua, ripetute) e l'atleta conferma
// · modulo già SCRITTO + file → uso quello che ha scritto: riconosco le SUE ripetute e metto i tempi dove mancano
// Il file si salva DENTRO l'extra in dati.orologio (NON dati.fc: quel nome identifica le righe-FC della giornata).
// =====================================================================================
function _fcMediana(a) { a = (a || []).filter(x => x != null && isFinite(x)).slice().sort((x, y) => x - y); if (!a.length) return null; const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
function _isoLocale(ms) { const d = new Date(ms); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function _arrDist(m) { return m < 1000 ? Math.round(m / 50) * 50 : Math.round(m / 100) * 100; }   // 487 → 500 · 1012 → 1000
function _fcDistAt(P, t) { let best = null, bd = Infinity; for (const p of P) { if (p.dist == null) continue; const dd = Math.abs(p.t - t); if (dd < bd) { bd = dd; best = p.dist; } } return best; }
function _fcDistTot(data) {
  const sL = (data.laps || []).reduce((a, L) => a + (L.distanza > 0 ? L.distanza : 0), 0);
  if (sL > 0) return sL;
  const dv = (data.points || []).map(p => p.dist).filter(x => x != null);
  return dv.length >= 2 ? Math.max.apply(null, dv) - Math.min.apply(null, dv) : 0;
}
// STRUTTURA dal file senza sapere cosa doveva fare: ripetute (giri veloci con recuperi più lenti in mezzo,
// oppure tratti veloci dal GPS) raggruppate per distanza, + tratti di corsa continua.
function _fcStrutturaLibera(data) {
  const P = data.points || [], vel = x => x.dur > 0 ? x.dist / x.dur : 0;
  let seg = [], fonte = null;
  const L = (data.laps || []).filter(l => l.distanza > 0 && l.durata > 0).map(l => ({ tS: l.tStart, tE: l.tEnd, dist: l.distanza, dur: l.durata }));
  if (L.length >= 3) {
    const vMax = Math.max.apply(null, L.map(vel));
    const work = L.map(x => vel(x) >= vMax * 0.8 && x.dur >= 8 && x.dur <= 1200);
    // servono recuperi più lenti TRA i giri veloci (sennò sono i giri automatici di una corsa normale)
    let alterna = false;
    for (let i = 1; i < L.length - 1; i++) if (!work[i] && work.slice(0, i).some(Boolean) && work.slice(i + 1).some(Boolean)) { alterna = true; break; }
    const vW = _fcMediana(L.filter((x, i) => work[i]).map(vel)), vR = _fcMediana(L.filter((x, i) => !work[i]).map(vel));
    if (work.filter(Boolean).length >= 2 && alterna && vR != null && vR <= vW * 0.85) { seg = L.filter((x, i) => work[i]); fonte = "giri"; }
  }
  if (!seg.length) {
    const g = _fcSegmentiVeloci(P).map(x => ({ tS: x.tS, tE: x.tE, dist: x.dist, dur: (x.tE - x.tS) / 1000 })).filter(x => x.dur >= 8 && x.dur <= 1200 && x.dist > 0);
    if (g.length >= 2) {
      const gaps = [];
      for (let i = 1; i < g.length; i++) { const a = _fcDistAt(P, g[i - 1].tE), b = _fcDistAt(P, g[i].tS), dt = (g[i].tS - g[i - 1].tE) / 1000; if (a != null && b != null && dt > 0) gaps.push((b - a) / dt); }
      if (gaps.length && _fcMediana(gaps) <= _fcMediana(g.map(vel)) * 0.75) { seg = g; fonte = "gps"; }
    }
  }
  const gruppi = [];
  seg.forEach(x => { const dR = _arrDist(x.dist), last = gruppi[gruppi.length - 1]; if (last && last.dist === dR) last.rip.push(x); else gruppi.push({ dist: dR, rip: [x] }); });
  gruppi.forEach(gr => {
    const gaps = []; for (let i = 1; i < gr.rip.length; i++) gaps.push((gr.rip[i].tS - gr.rip[i - 1].tE) / 1000);
    // recupero «da scrivere»: oltre il minuto a 15″ (3′05 col tasto giro → 3′), sotto a 5″
    const rm = gaps.length ? _fcMediana(gaps) : null;
    gr.recSec = rm == null ? null : rm >= 75 ? Math.round(rm / 15) * 15 : Math.round(rm / 5) * 5;
    gr.tempi = gr.rip.map(x => Math.round(x.dur * 10) / 10);
  });
  const c = _fcContinui(data, seg);
  // giri automatici (1 km) uno dopo l'altro = UN solo tratto di corsa continua, non 7 righe
  const cont = [];
  (c.giri.length ? c.giri : c.gps).forEach(b => {
    const l = cont[cont.length - 1];
    if (l && b.tS - l.tE <= 20000 && !seg.some(x => x.tS >= l.tE && x.tS < b.tS)) {
      const dT = l.durata + b.durata;
      l.hrMedia = (l.hrMedia != null && b.hrMedia != null) ? Math.round((l.hrMedia * l.durata + b.hrMedia * b.durata) / dT) : (l.hrMedia != null ? l.hrMedia : b.hrMedia);
      l.tE = b.tE; l.durata = dT; l.dist += b.dist;
    } else cont.push(Object.assign({}, b));
  });
  return { gruppi, cont, fonte, distTot: _fcDistTot(data), durataTot: data.durataTot };
}
// righe del modulo → ripetute da cercare nel file (la corsa continua non è una ripetuta)
function _fcPianoRighe(righe) {
  const num = v => parseInt(String(v == null ? "" : v).replace(/[^\d]/g, "")) || 0;
  const nums = v => String(v == null ? "" : v).split(/[\s;]+/).map(x => parseFloat(String(x).replace(",", "."))).filter(x => !isNaN(x));
  const reps = [];
  (righe || []).forEach((r, ei) => {
    const d = num(r.distanza), n = num(r.n);
    if (!(d > 0) || !(n > 0) || n > 60) return;
    if (/continu/i.test(r.contenuto || "") || (n === 1 && d >= 3000)) return;
    const t = nums(r.tempi), rec = num(r.recMin) * 60 + num(r.recSec);
    for (let ri = 0; ri < n; ri++) reps.push({ dist: d, tempo: t[ri] != null ? t[ri] : null, ei, ri, recPrev: rec || null });
  });
  return reps;
}
function _extraSt(kind) { return kind === "corsa" ? S._extra : S._extraG; }
function _extraRidisegnaForm(kind) { if (kind === "corsa") { if (typeof apriExtra === "function") apriExtra(); } else if (typeof _foglioExtraGen === "function") mostraFoglio(_foglioExtraGen()); }
function _extraIsMezzo() { const a = (typeof atletaCorrente === "function") ? atletaCorrente() : null; return !!(a && typeof gruppoDi === "function" && gruppoDi(a) === "mezzo"); }
function _extraVuoto(kind) {
  const st = _extraSt(kind) || {}, vuoto = v => !String(v == null ? "" : v).trim();
  if (kind === "corsa") return vuoto(st.km) && vuoto(st.passoMin) && vuoto(st.passoSec);
  if (st.ambito === "palestra") return false;   // in palestra il file serve per durata e grafico
  return vuoto(st.km) && (st.righe || []).every(r => vuoto(r.contenuto) && vuoto(r.distanza) && vuoto(r.n) && vuoto(r.tempi));
}
function _secMinSec(sec) { sec = Math.round(sec || 0); return { m: String(Math.floor(sec / 60)), s: String(sec % 60).padStart(2, "0") }; }
// CARICA il file nel modulo «allenamento in più» (kind = "corsa" | "gen")
function extraCaricaFc(input, kind) {
  const file = input && input.files && input.files[0]; if (!file) return;
  const st = _extraSt(kind); if (!st) return;
  const isFit = /\.fit$/i.test(file.name || "");
  const r = new FileReader();
  r.onload = e => {
    const data = isFit ? _fitParse(e.target.result) : _fcParse(String(e.target.result || ""));
    if (data.error) { alert(data.error); return; }
    data.nome = file.name;
    const auto = _extraVuoto(kind);
    const str = _fcStrutturaLibera(data);   // a piena risoluzione, PRIMA di alleggerire
    const km = str.distTot > 0 ? Math.round(str.distTot / 10) / 100 : null;
    const durMin = data.durataTot > 0 ? Math.round(data.durataTot / 60) : null;
    if (auto) {
      if (data.start) st.data = _isoLocale(data.start);
      const righe = str.cont.map(b => ({ t: b.tS, r: { contenuto: "Corsa continua", distanza: String(Math.round(b.dist)), n: "1", recMin: "", recSec: "", tempi: String(Math.round(b.durata)) } }))
        .concat(str.gruppi.map(g => { const rc = g.recSec ? _secMinSec(g.recSec) : null; return { t: g.rip[0].tS, r: { contenuto: "Ripetute", distanza: String(g.dist), n: String(g.rip.length), recMin: rc ? rc.m : "", recSec: rc ? rc.s : "", tempi: g.tempi.join(" ") } }; }))
        .sort((a, b) => a.t - b.t).map(x => x.r);
      if (kind === "corsa") {
        if (km) { st.km = String(km); const ps = _secMinSec(data.durataTot / km); st.passoMin = ps.m; st.passoSec = ps.s; }
        st.righeFc = str.gruppi.length ? righe : [];   // corsa senza ripetute: bastano km e passo
      } else {
        if (st.ambito !== "bici" && st.ambito !== "nuoto") st.ambito = "pista";
        if (km && (st.ambito === "bici" || (st.ambito === "pista" && _extraIsMezzo()))) st.km = String(km);
        if (st.ambito === "pista" && righe.length) st.righe = righe;
      }
    } else if (kind === "corsa") {
      // ha scritto i km: li tengo; se manca il passo lo calcolo dalla durata del file
      const kmS = parseFloat(String(st.km || "").replace(",", "."));
      if (kmS > 0 && !String(st.passoMin || "").trim() && !String(st.passoSec || "").trim()) { const ps = _secMinSec(data.durataTot / kmS); st.passoMin = ps.m; st.passoSec = ps.s; }
      st.righeFc = [];
    }
    if (kind === "gen" && !String(st.durata || "").trim() && durMin) st.durata = String(durMin);
    // ripetute nel file abbinate alle righe (scritte dall'atleta o compilate da me)
    const righe = kind === "corsa" ? (st.righeFc || []) : (st.ambito === "palestra" ? [] : (st.righe || []));
    const piano = _fcPianoRighe(righe);
    const ril = piano.length ? _fcRilevaRipetute(data, piano) : { rip: [], fonte: null };
    if (!auto && kind === "gen") {   // tempi dell'orologio solo nelle righe senza tempi
      const perRiga = {};
      ril.rip.forEach(x => { if (x.dur > 0) (perRiga[x.ei] = perRiga[x.ei] || [])[x.ri] = x.dur; });
      Object.keys(perRiga).forEach(ei => { const rr = st.righe[ei]; if (rr && !String(rr.tempi || "").trim()) rr.tempi = perRiga[ei].filter(v => v != null).map(v => Math.round(v * 10) / 10).join(" "); });
      // righe di corsa CONTINUA scritte dall'atleta: in ordine, il tempo del tratto continuo del file
      let jc = 0;
      (st.righe || []).forEach(rr => {
        if (!/continu/i.test(rr.contenuto || "") || jc >= str.cont.length) return;
        const b = str.cont[jc++];
        if (!String(rr.tempi || "").trim()) rr.tempi = String(Math.round(b.durata));
        if (!String(rr.distanza || "").trim()) rr.distanza = String(Math.round(b.dist));
      });
    }
    // modulo già scritto con un'altra data: avviso (può essere il file sbagliato), non la cambio da solo
    const dataFile = data.start ? _isoLocale(data.start) : null;
    data.rip = ril.rip; data.ripFonte = ril.fonte;
    _fcDownsample(data, 600);
    st.fc = data;
    st.fcInfo = { auto, dataFile: (!auto && dataFile && dataFile !== st.data) ? dataFile : null, km, durataTot: data.durataTot, ripTrovate: ril.rip.length, ripPiano: piano.length, fonte: ril.fonte || str.fonte, cont: str.cont.map(b => _fcTrattoTxt(b)) };
    st.fcSig = JSON.stringify(piano.map(x => [x.ei, x.ri, x.dist]));
    st.fcDaConfermare = auto;
    _extraRidisegnaForm(kind);
  };
  r.onerror = () => alert("Non riesco a leggere il file.");
  if (isFit) r.readAsArrayBuffer(file); else r.readAsText(file);
}
function extraFcUsaData(kind) { const st = _extraSt(kind); if (!st || !st.fcInfo || !st.fcInfo.dataFile) return; st.data = st.fcInfo.dataFile; st.fcInfo.dataFile = null; _extraRidisegnaForm(kind); }
function extraFcTogli(kind) { const st = _extraSt(kind); if (!st) return; st.fc = null; st.fcInfo = null; st.fcDaConfermare = false; st.righeFc = []; _extraRidisegnaForm(kind); }
function extraFcConferma(kind, salva) {
  const st = _extraSt(kind); if (!st) return;
  st.fcDaConfermare = false;
  if (salva) { if (kind === "corsa") salvaExtra(); else salvaExtraGen(); }
  else _extraRidisegnaForm(kind);
}
// ripetute del file per le righe DEFINITIVE (se l'atleta ha cambiato le righe dopo il caricamento, le ricalcolo)
function _fcRipPerRighe(st, righe) {
  const d = st && st.fc; if (!d) return null;
  const piano = _fcPianoRighe(righe);
  const sig = JSON.stringify(piano.map(x => [x.ei, x.ri, x.dist]));
  if (sig !== st.fcSig) { const ril = piano.length ? _fcRilevaRipetute(d, piano) : { rip: [], fonte: null }; d.rip = ril.rip; d.ripFonte = ril.fonte; st.fcSig = sig; }
  return d;
}
// riquadro nel modulo: pulsante per caricare / conferma dopo la compilazione / file collegato
function _extraFcBox(kind) {
  const st = _extraSt(kind) || {}, i = st.fcInfo;
  const ACC = `accept=".fit,.tcx,.gpx,.xml,application/gpx+xml,application/octet-stream"`;
  const pick = lab => `<label class="btn btn-2" style="display:block;text-align:center;cursor:pointer;margin-top:8px">${lab}<input type="file" ${ACC} style="display:none" onchange="extraCaricaFc(this,'${kind}')"></label>`;
  if (!st.fc || !i) {
    return `<div class="card" style="padding:10px 12px;margin:0 0 12px;border-color:rgba(224,90,90,.35)">
      <p class="et" style="margin:0"><b>⌚ Hai l'orologio?</b> Carica il file (.FIT, .TCX o .GPX). <b>Se il modulo è vuoto</b> lo compilo io dal file e tu confermi; <b>se l'hai già scritto</b> uso quello che hai scritto e metto i tempi che mancano.</p>
      ${pick("📂 Carica il file dell'orologio")}</div>`;
  }
  const d = st.fc;
  const righeTxt = (kind === "corsa" ? (st.righeFc || []) : (st.righe || [])).filter(r => String(r.distanza || "").trim() || String(r.contenuto || "").trim()).map(r => {
    const t = String(r.tempi || "").split(/\s+/).filter(Boolean).map(x => _fcDur(Number(x))).join(" · ");
    const rec = (r.recMin || r.recSec) ? ` rec ${r.recMin || 0}′${r.recSec && r.recSec !== "00" ? r.recSec : ""}` : "";
    return /continu/i.test(r.contenuto || "") ? `🏃 ${t ? t + " " : ""}corsa continua (${_fcKm(Number(r.distanza))})` : `⏱ ${r.n || 1} × ${_fcMetri(Number(r.distanza))}${rec}${t ? " → " + t : ""}`;
  });
  const passo = i.km ? _fcPassoTxt(d.durataTot / i.km) : null;
  const testa = `${i.km ? `<b>${String(i.km).replace(".", ",")} km</b> in ` : ""}<b>${_fcMMSS(d.durataTot)}</b>${passo ? ` · ${passo}` : ""} · FC media ${d.hrMedia != null ? d.hrMedia : "—"} · max ${d.hrMax != null ? d.hrMax : "—"}`;
  if (st.fcDaConfermare) {
    return `<div class="card" style="padding:12px;margin:0 0 12px;border-color:var(--verde);background:var(--verde-bg)">
      <p style="margin:0 0 6px;font-weight:600;color:var(--verde)">⌚ Ho compilato l'allenamento dal file</p>
      <p class="et" style="margin:0">${testa}</p>
      ${righeTxt.length ? `<div style="margin-top:6px">${righeTxt.map(t => `<div class="et" style="margin:2px 0">${t}</div>`).join("")}</div>` : `<p class="et" style="margin:6px 0 0">Corsa senza ripetute.</p>`}
      <p style="margin:10px 0 6px;font-weight:600">È questo l'allenamento che hai fatto?</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn" style="flex:1 1 45%" onclick="extraFcConferma('${kind}',true)">✓ Sì, è questo · salva</button>
        <button class="btn btn-2" style="flex:1 1 45%" onclick="extraFcConferma('${kind}',false)">✏️ No, correggo</button>
      </div>
      <p class="et" style="margin:6px 0 0;color:var(--txt3)">Aggiungi pure RPE e note qui sotto prima di confermare.</p></div>`;
  }
  const abb = i.ripPiano ? ` · ripetute riconosciute <b>${i.ripTrovate}/${i.ripPiano}</b>` : "";
  const dl = v => { const d = new Date(v + "T12:00:00"); return isNaN(d) ? v : d.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }); };
  const avvData = (i.dataFile && i.dataFile !== st.data) ? `<p class="et" style="margin:8px 0 0;color:var(--ambra,#e6a83c)">⚠ Il file è di <b>${dl(i.dataFile)}</b>, qui c'è <b>${dl(st.data)}</b>: è il file giusto?
      <button class="btn btn-2" style="width:auto;padding:4px 10px;font-size:12px;margin-left:4px" onclick="extraFcUsaData('${kind}')">Usa la data del file</button></p>` : "";
  return `<div class="card" style="padding:10px 12px;margin:0 0 12px;border-color:rgba(224,90,90,.45)">
    <p class="et" style="margin:0">⌚ <b>File collegato</b>${d.nome ? " (" + _fcEsc(d.nome) + ")" : ""}: ${testa}${abb}.</p>${avvData}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
      <label class="btn btn-2" style="width:auto;padding:6px 11px;font-size:12px;cursor:pointer">📂 Sostituisci<input type="file" ${ACC} style="display:none" onchange="extraCaricaFc(this,'${kind}')"></label>
      <button class="btn btn-2" style="width:auto;padding:6px 11px;font-size:12px" onclick="extraFcTogli('${kind}')">🗑 Togli il file</button>
    </div></div>`;
}
// blocco FC di un allenamento in più già salvato (sola lettura: foglio dal calendario / allenamenti svolti)
function _fcExtraBlocco(sv) {
  const d = sv && sv.dati && sv.dati.orologio; if (!d || !d.points || !d.points.length) return "";
  const el = sv.dati.elementi || [];
  const rip = Array.isArray(d.rip) ? d.rip : [];
  if (rip.length && sv.dati.ambito !== "palestra") return _fcSedutaBlocco({ tipo: "pista", id: "extra", atletaId: sv.atleta_id, dataISO: sv.data, elementi: el }, { data: d, soloLettura: true });
  const km = _fcDistTot(d), c = _fcContinui(d, []), L = c.giri.length ? c.giri : c.gps;
  return `<div class="card" style="border-color:rgba(224,90,90,.4)">
    <p class="sez" style="margin-top:0">❤️ Frequenza cardiaca · ${_fcMMSS(d.durataTot)} · media ${d.hrMedia != null ? d.hrMedia : "—"} · max <span style="color:var(--rosso)">${d.hrMax != null ? d.hrMax : "—"}</span></p>
    ${_fcChart(d, null)}
    ${km > 0 && sv.dati.ambito !== "palestra" ? `<p class="et" style="margin:8px 0 0">🏃 ${_fcKm(km)} · passo medio ${_fcPassoTxt(d.durataTot / km * 1000)}${L.length ? " · corsa continua: " + L.map(b => "<b>" + _fcTrattoTxt(b) + "</b>").join(" · ") : ""}</p>` : ""}
  </div>`;
}
// riga breve per le card (liste): il coach vede il riassunto completo, l'atleta solo FC media/max
function _fcExtraRiga(sv) {
  const d = sv && sv.dati && sv.dati.orologio; if (!d || !d.points || !d.points.length) return "";
  const VA = _fcVistaAtleta();
  const txt = VA ? `❤️ FC media ${d.hrMedia != null ? d.hrMedia : "—"} · max ${d.hrMax != null ? d.hrMax : "—"}` : _fcRiassuntoTxt(d, sv.dati.elementi || []);
  return `<p class="et" style="margin:6px 0 0">${txt} <span style="color:var(--txt3)">· ⌚ dal file · tocca per il grafico</span></p>`;
}

// ---- FC legata a una giornata: blocco mostrato DENTRO la seduta (atleta e coach) ----
// tempo "da ripetuta": sotto il minuto tengo i decimi (17.2s), sopra mm:ss (3:18)
function _fcDur(sec) {
  if (sec == null) return "—";
  const r = Math.round(sec * 10) / 10;
  if (r < 60) return (r % 1 === 0 ? r.toFixed(0) : r.toFixed(1)) + "s";
  const m = Math.floor(r / 60), s = r - m * 60, si = Math.floor(s), dec = Math.round((s - si) * 10);
  return m + "'" + String(si).padStart(2, "0") + (dec ? "." + dec : "");   // 1'02.1 · 3'18
}
function _fcForDate(aid, date) { return (DEMO.fcSedute && DEMO.fcSedute[aid] && DEMO.fcSedute[aid][date]) || null; }
function fcSedSel(i) { S.fcSedSel = (S.fcSedSel === i ? null : i); _fcRidisegna(); }
// ridisegna: se è aperto il foglio di un allenamento in più con la FC, ridisegno quello (non la pagina sotto)
function _fcRidisegna() {
  const v = document.getElementById("velo");
  if (v && v.classList.contains("on") && v.querySelector("#fc-foglio") && typeof S._fcFoglio === "function") { mostraFoglio(S._fcFoglio()); return; }
  disegna();
}
// ripetute della seduta, IN ORDINE (scale comprese). Se l'atleta ha segnato dei tempi tengo solo quelle
// con tempo (= fatte davvero), altrimenti tutte le pianificate. ei/ri = elemento/ripetuta nella seduta.
function _fcRepTimes(s) {
  const all = [];
  ((s && s.elementi) || []).forEach((e, ei) => {
    if (!e || !Array.isArray(e.tempi) || e.misure || e.seg || e.fk) return;   // lanci / segment / fartlek: niente ripetute a distanza
    e.tempi.forEach((t, ri) => {
      const d = Array.isArray(e.distanze) ? Number(e.distanze[ri]) : Number(e.distanza);
      if (!(d > 0)) return;
      const tn = (t != null && t !== "" && !isNaN(Number(t))) ? Number(t) : null;
      all.push({ dist: d, tempo: tn, ei, ri, recPrev: (typeof _parseRecSec === "function") ? _parseRecSec(e.recupero || e.rec) : null });
    });
  });
  const conT = all.filter(r => r.tempo != null);
  return conT.length ? conT : all;
}
// FC al tempo t (ms): il punto più vicino con FC
function _fcHrAt(P, t) {
  let best = null, bd = Infinity;
  for (let i = 0; i < P.length; i++) { const p = P[i]; if (p.hr == null) continue; const dd = Math.abs(p.t - t); if (dd < bd) { bd = dd; best = p.hr; } else if (p.t > t && dd > bd) break; }
  return best;
}
function _fcHrMaxIn(P, t0, t1) { let m = null; P.forEach(p => { if (p.hr != null && p.t >= t0 && p.t <= t1 && (m == null || p.hr > m)) m = p.hr; }); return m; }
// tratti VELOCI dal GPS (quando l'atleta non preme il giro): velocità su finestra mobile, soglia relativa al picco
function _fcSegmentiVeloci(points) {
  const P = (points || []).filter(p => p.dist != null && p.t != null);
  if (P.length < 20) return [];
  const v = P.map((p, i) => { const a = P[Math.max(0, i - 2)], b = P[Math.min(P.length - 1, i + 2)]; const dt = (b.t - a.t) / 1000; return dt > 0 ? (b.dist - a.dist) / dt : 0; });
  const so = v.slice().sort((x, y) => x - y), vTop = so[Math.floor(so.length * 0.98)] || 0;
  if (vTop < 2.5) return [];
  const thr = Math.max(2.8, vTop * 0.6);
  const segs = []; let st = -1;
  for (let i = 0; i < P.length; i++) { if (v[i] >= thr) { if (st < 0) st = i; } else if (st >= 0) { segs.push([st, i - 1]); st = -1; } }
  if (st >= 0) segs.push([st, P.length - 1]);
  const mg = [];
  segs.forEach(sg => { const last = mg[mg.length - 1]; if (last && (P[sg[0]].t - P[last[1]].t) < 3000) last[1] = sg[1]; else mg.push(sg.slice()); });
  return mg.filter(sg => (P[sg[1]].t - P[sg[0]].t) >= 4000).map(sg => ({ tS: P[sg[0]].t, tE: P[sg[1]].t, dist: P[sg[1]].dist - P[sg[0]].dist }));
}
// RICONOSCE le ripetute nel file dell'orologio e le abbina a quelle della seduta (in ordine).
// Prova 3 strade e tiene quella che ne abbina di più: A) giri per DISTANZA (solo giri veloci → i recuperi
// a piedi non vengono scambiati per ripetute); B) giri per DURATA ≈ tempo segnato; C) tratti veloci dal GPS.
function _fcRilevaRipetute(data, reps) {
  if (!data || !reps || !reps.length) return { rip: [], fonte: null };
  const laps = data.laps || [], P = data.points || [];
  const vel = L => (L.distanza > 0 && L.durata > 0) ? L.distanza / L.durata : null;
  const vMaxLap = Math.max.apply(null, laps.map(vel).filter(x => x != null).concat([0]));
  const lapVeloce = L => { const v = vel(L); return v == null || vMaxLap <= 0 || v >= vMaxLap * 0.62; };
  const metodi = [];
  // A) giri per distanza (tolleranza GPS)
  { const out = []; let li = 0;
    reps.forEach((rep, k) => { const tol = Math.max(20, rep.dist * 0.18);
      for (let j = li; j < laps.length; j++) { const L = laps[j]; if (L.distanza > 0 && Math.abs(L.distanza - rep.dist) <= tol && lapVeloce(L)) { out.push({ k, tS: L.tStart, tE: L.tEnd, dur: L.durata }); li = j + 1; break; } } });
    metodi.push({ fonte: "giri", out }); }
  // B) giri per durata ≈ tempo dell'atleta
  if (reps.some(r => r.tempo != null)) { const out = []; let li = 0;
    reps.forEach((rep, k) => { if (rep.tempo == null) return; const tol = Math.max(2.5, rep.tempo * 0.2);
      for (let j = li; j < laps.length; j++) { const L = laps[j]; if (L.durata > 0 && Math.abs(L.durata - rep.tempo) <= tol && lapVeloce(L)) { out.push({ k, tS: L.tStart, tE: L.tEnd, dur: L.durata }); li = j + 1; break; } } });
    metodi.push({ fonte: "durata", out }); }
  // C) tratti veloci dal GPS
  { const seg = _fcSegmentiVeloci(P), out = []; let si = 0;
    reps.forEach((rep, k) => { for (let j = si; j < seg.length; j++) { const g = seg[j]; if (g.dist >= rep.dist * 0.5 && g.dist <= rep.dist * 1.7) { out.push({ k, tS: g.tS, tE: g.tE, dur: (g.tE - g.tS) / 1000 }); si = j + 1; break; } } });
    metodi.push({ fonte: "gps", out }); }
  let best = null; metodi.forEach(m => { if (!best || m.out.length > best.out.length) best = m; });
  if (!best || !best.out.length || best.out.length < Math.max(1, Math.ceil(reps.length * 0.4))) return { rip: [], fonte: null };
  const lastT = P.length ? P[P.length - 1].t : 0;
  const rip = best.out.map((m, i) => {
    const rep = reps[m.k], next = best.out[i + 1];
    const tRec = Math.min(m.tE + 60000, next ? next.tS : Infinity, P.length ? P[P.length - 1].t : m.tE);
    const hrMax = _fcHrMaxIn(P, m.tS, m.tE + 15000);   // il picco arriva qualche secondo DOPO lo sforzo
    const hrRec = _fcHrAt(P, tRec);
    // recupero INTERO: fino all'inizio della ripetuta dopo (stessa riga → confronto col recupero previsto).
    // Ultima ripetuta: solo se il file copre il recupero previsto (altrimenti è solo la fine della registrazione).
    const stessaRiga = next && reps[next.k] && reps[next.k].ei === rep.ei;
    let recFine = next ? next.tS : null;
    if (!next && rep.recPrev > 0 && (lastT - m.tE) >= rep.recPrev * 900) recFine = m.tE + rep.recPrev * 1000;
    return { k: m.k, ei: rep.ei, ri: rep.ri, dist: rep.dist, tS: m.tS, tE: m.tE, dur: m.dur != null ? Math.round(m.dur * 10) / 10 : null, hrIni: _fcHrAt(P, m.tS), hrMax, hrFine: _fcHrAt(P, m.tE), hrRec, recSec: Math.max(0, Math.round((tRec - m.tE) / 1000)),
      hrMed: _fcHrMedIn(P, m.tS, m.tE), recTot: recFine != null ? Math.max(0, Math.round((recFine - m.tE) / 1000)) : null, hrRecFine: recFine != null ? _fcHrAt(P, recFine) : null, recPrev: (stessaRiga || !next) && rep.recPrev > 0 ? rep.recPrev : null };
  });
  return { rip, fonte: best.fonte };
}
// CARICA il file dell'orologio DENTRO la seduta: si lega da solo a quell'allenamento (data), riconosce le ripetute e salva.
function caricaFcSeduta(input, sedId) {
  const file = input && input.files && input.files[0]; if (!file) return;
  const s = (typeof sedutaDaId === "function") ? sedutaDaId(sedId) : null;
  if (!s || !s.atletaId || !s.dataISO) { alert("Non trovo l'allenamento a cui legare il file."); return; }
  const isFit = /\.fit$/i.test(file.name || "");
  const r = new FileReader();
  r.onload = async e => {
    const data = isFit ? _fitParse(e.target.result) : _fcParse(String(e.target.result || ""));
    if (data.error) { alert(data.error); return; }
    const ril = _fcRilevaRipetute(data, _fcRepTimes(s));   // a piena risoluzione, PRIMA di alleggerire
    data.rip = ril.rip; data.ripFonte = ril.fonte; data.nome = file.name;
    _fcDownsample(data, 600);
    s._fcContD = undefined; if (typeof _fcApplicaContinui === "function") setTimeout(() => { _fcApplicaContinui(s); disegna(); }, 0);
    // durata della seduta: se non è ancora scritta la prendo dall'orologio (69'40 → 70)
    if (!s.chiusa && (s.durata == null || s.durata === "") && data.durataTot > 0) {
      const m = Math.round(data.durataTot / 60);
      if (m >= 1 && m <= 300) { s.durata = m; if (typeof salvaBozzaSeduta === "function") salvaBozzaSeduta(s); }
    }
    S.fcSedSel = null;
    if (typeof salvaFcDB === "function") await salvaFcDB(s.atletaId, s.dataISO, data);
    disegna();
  };
  r.onerror = () => alert("Non riesco a leggere il file.");
  if (isFit) r.readAsArrayBuffer(file); else r.readAsText(file);
}
// ri-abbina le ripetute (es. dopo aver segnato/corretto i tempi) e salva
async function riabbinaFcSeduta(sedId) {
  const s = (typeof sedutaDaId === "function") ? sedutaDaId(sedId) : null; if (!s) return;
  const d = _fcForDate(s.atletaId, s.dataISO); if (!d) return;
  const ril = _fcRilevaRipetute(d, _fcRepTimes(s)); d.rip = ril.rip; d.ripFonte = ril.fonte;
  if (typeof salvaFcDB === "function") await salvaFcDB(s.atletaId, s.dataISO, d);
  S.fcSedSel = null; disegna();
}
// ---- utilità: passo al km, FC media in un intervallo ----
function _fcPasso(sec, dist) { return (sec > 0 && dist > 0) ? sec / dist * 1000 : null; }
function _fcPassoTxt(spk) { if (spk == null || !isFinite(spk)) return "—"; const r = Math.round(spk); return Math.floor(r / 60) + "'" + String(r % 60).padStart(2, "0") + "/km"; }
function _fcHrMedIn(P, t0, t1) { let s = 0, n = 0; (P || []).forEach(p => { if (p.hr != null && p.t >= t0 && p.t <= t1) { s += p.hr; n++; } }); return n ? Math.round(s / n) : null; }
function _fcMin(sec) { if (sec == null) return "—"; sec = Math.round(sec); const m = Math.floor(sec / 60), s = sec % 60; return m ? m + "′" + (s ? String(s).padStart(2, "0") : "") : s + "″"; }   // 3′01 · 3′ · 45″
// ripetute di un file FC, COMPLETE dei campi nuovi (FC media, recupero intero): i file caricati prima
// della v3.47 non li hanno → li calcolo al volo dai punti salvati (senza ri-riconoscere le ripetute).
function _fcRipComplete(d, elementi) {
  if (!d || !d.points) return [];
  let rip = d.rip;
  if (!Array.isArray(rip)) rip = _fcRilevaRipetute(d, _fcRepTimes({ elementi: elementi || [] })).rip;
  const P = d.points, lastT = P.length ? P[P.length - 1].t : 0;
  return rip.map((r, i) => {
    if (r.hrMed !== undefined && r.recTot !== undefined) return r;
    const next = rip[i + 1], o = Object.assign({}, r);
    o.hrMed = _fcHrMedIn(P, r.tS, r.tE);
    const recFine = next ? next.tS : null;
    o.recTot = recFine != null ? Math.max(0, Math.round((recFine - r.tE) / 1000)) : null;
    o.hrRecFine = recFine != null && recFine <= lastT ? _fcHrAt(P, recFine) : null;
    if (o.recPrev === undefined) o.recPrev = null;
    return o;
  });
}
// riassunto per il coach (riepilogo di oggi, lista sedute, monitoraggio): media delle ripetute e a che FC
function _fcRiassunto(d, elementi, soloDist) {
  if (!d || !d.points || !d.points.length) return null;
  let rip = _fcRipComplete(d, elementi);
  if (soloDist) rip = rip.filter(r => Number(r.dist) === Number(soloDist));
  const avg = a => { a = a.filter(x => x != null && isFinite(x)); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; };
  const tempi = rip.map(r => { const e = elementi && elementi[r.ei]; const t = e && Array.isArray(e.tempi) ? Number(e.tempi[r.ri]) : NaN; return t > 0 ? t : r.dur; });
  const dists = rip.map(r => r.dist).filter((x, i, a) => a.indexOf(x) === i);
  return {
    n: rip.length, hrMax: d.hrMax, hrMedia: d.hrMedia, durataTot: d.durataTot,
    hrMedRip: avg(rip.map(r => r.hrMed)), hrPiccoMed: avg(rip.map(r => r.hrMax)),
    recMed: avg(rip.map(r => (r.hrMax != null && r.hrRec != null) ? r.hrMax - r.hrRec : null)),
    hr1Med: avg(rip.map(r => r.hrRec)), hrRipMed: avg(rip.map(r => r.hrRecFine)), recTotMed: avg(rip.map(r => r.recTot)),
    dist: dists.length === 1 ? dists[0] : null, tMed: dists.length === 1 ? avg(tempi) : null,
    passoMed: avg(rip.map((r, i) => _fcPasso(tempi[i], r.dist)))
  };
}
function _fcRiassuntoTxt(d, elementi) {
  const r = _fcRiassunto(d, elementi); if (!r) return "";
  const p = [];
  if (r.n) {
    p.push(`${r.n} rip.${r.dist ? " da " + _fcMetri(r.dist) : ""}${r.tMed != null ? " · media <b>" + _fcDur(r.tMed) + "</b>" : ""}${r.passoMed != null ? " (" + _fcPassoTxt(r.passoMed) + ")" : ""}`);
    if (r.hrMedRip != null) p.push(`FC media rip. <b>${Math.round(r.hrMedRip)}</b>`);
    if (r.hrPiccoMed != null) p.push(`picco ${Math.round(r.hrPiccoMed)}`);
    if (r.hr1Med != null) p.push(`recupero: 1′ → ${Math.round(r.hr1Med)}${r.hrRipMed != null ? " · ripartenza → " + Math.round(r.hrRipMed) : ""}`);
  } else p.push(`FC media ${r.hrMedia != null ? r.hrMedia : "—"} · max ${r.hrMax != null ? r.hrMax : "—"}`);
  return "❤️ " + p.join(" · ");
}
// tratti di CORSA CONTINUA (riscaldamento, lungo, defaticamento) fuori dalle ripetute:
// prima dai giri dell'orologio, se non bastano dal GPS. → [{tS,tE,durata,dist,hrMedia}]
function _fcContinui(d, rip) {
  if (!d || !d.points || !d.points.length) return { giri: [], gps: [] };
  const P = d.points, fuori = (a, b) => !(rip || []).some(r => a < r.tE && b > r.tS);
  const giri = (d.laps || []).filter(L => L.durata >= 180 && L.distanza > 0 && L.distanza / L.durata >= 1.8 && fuori(L.tStart, L.tEnd))
    .map(L => ({ tS: L.tStart, tE: L.tEnd, durata: L.durata, dist: L.distanza, hrMedia: L.hrMedia != null ? L.hrMedia : _fcHrMedIn(P, L.tStart, L.tEnd) }));
  // GPS: velocità su ±15 s, corsa = ≥ 1.9 m/s (~8′45/km), buchi < 20 s uniti, almeno 5 minuti (niente allunghi/andature)
  const Q = P.filter(p => p.dist != null), gps = [];
  if (Q.length > 20) {
    let j0 = 0, j1 = 0, st = -1, en = -1;
    const run = [];
    for (let i = 0; i < Q.length; i++) {
      while (Q[j0].t < Q[i].t - 15000) j0++;
      while (j1 < Q.length - 1 && Q[j1 + 1].t <= Q[i].t + 15000) j1++;
      // almeno un punto per lato: con la registrazione "smart" i punti possono distare più di 15 s
      const a0 = Q[Math.max(0, Math.min(j0, i - 1))], b0 = Q[Math.min(Q.length - 1, Math.max(j1, i + 1))];
      const dt = (b0.t - a0.t) / 1000; run.push(dt > 0 && (b0.dist - a0.dist) / dt >= 1.9);
    }
    const blocchi = [];
    for (let i = 0; i < Q.length; i++) { if (run[i]) { if (st < 0) st = i; en = i; } else if (st >= 0 && Q[i].t - Q[en].t > 20000) { blocchi.push([st, en]); st = -1; } }
    if (st >= 0) blocchi.push([st, en]);
    blocchi.forEach(b => { const a = Q[b[0]], z = Q[b[1]]; const dur = (z.t - a.t) / 1000; if (dur >= 300 && fuori(a.t, z.t)) gps.push({ tS: a.t, tE: z.t, durata: Math.round(dur), dist: Math.round(z.dist - a.dist), hrMedia: _fcHrMedIn(P, a.t, z.t) }); });
  }
  return { giri, gps };
}
// abbina le righe "in continuo" della seduta (in ordine) ai tratti di corsa dell'orologio → { ei: tratto }
function _fcAbbinaContinui(s, d) {
  const out = {}; if (!s || !d) return out;
  const rip = _fcRipComplete(d, s.elementi), c = _fcContinui(d, rip);
  let jg = 0, jp = 0;
  (s.elementi || []).forEach((e, ei) => {
    if (!(Number(e.min) > 0)) return;
    const ok = b => b.durata >= e.min * 60 * 0.5 && b.durata <= e.min * 60 * 1.8;
    for (let j = jg; j < c.giri.length; j++) if (ok(c.giri[j])) { out[ei] = c.giri[j]; jg = j + 1; return; }
    for (let j = jp; j < c.gps.length; j++) if (ok(c.gps[j])) { out[ei] = c.gps[j]; jp = j + 1; return; }
  });
  return out;
}
function _fcKm(m) { return m >= 1000 ? (m / 1000).toFixed(2).replace(".", ",") + " km" : Math.round(m) + " m"; }
// tratti continui per una seduta SALVATA (riepilogo / scheda coach): { ei: tratto }
function _fcContinuiSv(aid, data, elementi) {
  const d = _fcForDate(aid, data); if (!d || !d.points || !d.points.length) return {};
  return _fcAbbinaContinui({ atletaId: aid, dataISO: data, elementi: elementi || [] }, d);
}
// righe "in continuo": quello che ha fatto DAVVERO secondo l'orologio → e.minFatti (min) ed e.volFatto (m).
// Così "25′ in continuo" diventa "29′" e il volume (prima 0 senza ritmo) conta i km corsi. Se il file viene
// tolto, si torna alla prescrizione. Ricalcolo solo se il file della data è cambiato.
function _fcApplicaContinui(s) {
  if (!s || s.tipo !== "pista" || !s.atletaId || !s.dataISO) return s;
  const d = _fcForDate(s.atletaId, s.dataISO);
  if (s._fcContD === (d || null)) return s;
  s._fcContD = d || null;
  (s.elementi || []).forEach(e => { if (e._fcCont) { delete e.minFatti; delete e.volFatto; delete e._fcCont; } });
  if (!d || !d.points || !d.points.length) return s;
  const m = _fcAbbinaContinui(s, d);
  (s.elementi || []).forEach((e, ei) => { const b = m[ei]; if (b && b.dist > 0) { e.minFatti = Math.max(1, Math.round(b.durata / 60)); e.volFatto = Math.round(b.dist); e._fcCont = true; } });
  return s;
}
function _fcTrattoTxt(b) { return `${_fcMMSS(b.durata)} · ${_fcKm(b.dist)} · ${_fcPassoTxt(_fcPasso(b.durata, b.dist))}${b.hrMedia != null ? " · FC media " + b.hrMedia : ""}`; }
// riga "⌚ Orologio: …" sotto una riga in continuo della seduta di mezzofondo
function _fcContinuoRiga(s, e) {
  if (!s || !e || !(Number(e.min) > 0)) return "";
  const d = _fcForDate(s.atletaId, s.dataISO); if (!d || !d.points || !d.points.length) return "";
  const ei = (s.elementi || []).indexOf(e), b = _fcAbbinaContinui(s, d)[ei];
  return b ? `<p class="et" style="margin:6px 0 0;color:#e88080">⌚ Orologio: <b>${_fcTrattoTxt(b)}</b></p>` : "";
}
// l'atleta (o il coach) copia i tempi dell'orologio nelle caselle VUOTE delle ripetute
function fcUsaTempiOrologio(sid) {
  const s = (typeof sedutaDaId === "function") ? sedutaDaId(sid) : null; if (!s) return;
  const d = _fcForDate(s.atletaId, s.dataISO); if (!d) return;
  let n = 0;
  _fcRipComplete(d, s.elementi).forEach(r => {
    const e = s.elementi && s.elementi[r.ei];
    if (!e || !Array.isArray(e.tempi) || !(r.dur > 0)) return;
    const t = e.tempi[r.ri];
    if (t == null || t === "" || isNaN(Number(t))) { e.tempi[r.ri] = Math.round(r.dur * 100) / 100; n++; }
  });
  if (typeof salvaBozzaSeduta === "function") salvaBozzaSeduta(s);
  disegna();
  if (n && s.chiusa) alert("✓ " + n + " tempi presi dall'orologio. L'allenamento era già chiuso: tocca «Allenamento salvato ✓» in fondo per salvarli.");
}
function fcZoom(on) { S.fcZoom = !!on; _fcRidisegna(); }
// VISTA ATLETA "tranquilla": l'atleta vede tempi, passo, grafico e picco, ma NON i giudizi (recupero, FC media
// delle ripetute, confronti "più fatica"): evita ansie. Il coach può vederla in anteprima con 👁.
function _fcVistaAtleta() { const io = S.utente || {}; return io.ruolo !== "coach" || !!S.fcComeAtleta; }
function fcComeAtleta(on) { S.fcComeAtleta = !!on; S.fcSedSel = null; _fcRidisegna(); }

// blocco FC DENTRO l'allenamento (atleta e coach). opts.soloLettura = niente carica/togli (es. dal Monitoraggio).
function _fcSedutaBlocco(s, opts) {
  opts = opts || {};
  if (!s || s.tipo !== "pista" || !s.atletaId || !s.dataISO) return "";
  const io = S.utente || {};
  const oggi = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const puo = !opts.soloLettura && (io.ruolo === "coach" || io.atletaId === s.atletaId) && !(typeof atletaBloccato === "function" && atletaBloccato(s.atletaId));
  const sid = String(s.id || "").replace(/'/g, "");
  const ACC = `accept=".fit,.tcx,.gpx,.xml,application/gpx+xml,application/octet-stream"`;
  const fileBtn = lab => `<label class="btn btn-2" style="display:block;text-align:center;cursor:pointer;margin-top:10px">${lab}<input type="file" ${ACC} style="display:none" onchange="caricaFcSeduta(this,'${sid}')"></label>`;
  const d = opts.data || _fcForDate(s.atletaId, s.dataISO);
  if (!d || !d.points || !d.points.length) {
    if (!puo || s.dataISO > oggi) return "";   // niente FC su allenamenti futuri
    return `<div class="card" style="border-color:rgba(224,90,90,.35)">
      <p class="sez" style="margin-top:0">❤️ Frequenza cardiaca</p>
      <p class="et" style="margin:0">Hai l'orologio? Carica qui il file di <b>questo allenamento</b> (.FIT, .TCX o .GPX da Garmin Connect, COROS, Strava): vedi il grafico della FC con le <b>ripetute evidenziate</b> e puoi prendere i <b>tempi dall'orologio</b> senza riscriverli.</p>
      ${fileBtn("📂 Carica il file dell'orologio")}
      <p class="et" style="margin:6px 0 0;color:var(--txt3)">Consiglio: premi il tasto <b>giro (lap)</b> a inizio e fine di ogni ripetuta, così le riconosce al volo. Senza, le cerca dal GPS.</p>
    </div>`;
  }
  const rip = _fcRipComplete(d, s.elementi), fonte = Array.isArray(d.rip) ? d.ripFonte : (rip.length ? "calcolo" : null);
  const VA = _fcVistaAtleta(), coachVero = io.ruolo === "coach";
  // coach: interruttore "come lo vede l'atleta" (anteprima della vista semplificata)
  const anteprima = coachVero ? `<div class="segm" style="margin:0 0 8px"><button class="${VA ? "" : "on"}" onclick="fcComeAtleta(false)">🧑‍🏫 Vista coach</button><button class="${VA ? "on" : ""}" onclick="fcComeAtleta(true)">👁 Come lo vede l'atleta</button></div>${VA ? `<p class="et" style="margin:0 0 8px;color:var(--blu)">Anteprima: l'atleta vede tempi, passo, grafico e picco della FC. Niente recupero, FC media delle ripetute né confronti.</p>` : ""}` : "";
  const tAtl = r => { const e = s.elementi && s.elementi[r.ei]; const t = e && Array.isArray(e.tempi) ? e.tempi[r.ri] : null; return (t != null && t !== "" && !isNaN(Number(t)) && Number(t) > 0) ? Number(t) : null; };
  const sel = (S.fcSedSel != null && rip[S.fcSedSel]) ? S.fcSedSel : null;
  const lastT = d.points[d.points.length - 1].t;
  const bande = rip.map((r, i) => ({ tS: r.tS, tE: r.tE, recE: r.tE + ((r.recTot != null ? r.recTot : r.recSec) || 0) * 1000, lab: "R" + (i + 1), sel: i === sel }));
  const fonteLbl = fonte === "giri" ? "dai giri dell'orologio" : fonte === "durata" ? "dai giri (per durata)" : fonte === "gps" ? "dal GPS (tratti veloci)" : "";
  const testa = `<p class="sez" style="margin-top:0">❤️ Frequenza cardiaca · ${_fcMMSS(d.durataTot)} · media ${d.hrMedia != null ? d.hrMedia : "—"} · max <span style="color:var(--rosso)">${d.hrMax != null ? d.hrMax : "—"}</span></p>`;
  const daCopiare = puo ? rip.filter(r => tAtl(r) == null && r.dur > 0 && s.elementi && s.elementi[r.ei] && Array.isArray(s.elementi[r.ei].tempi)).length : 0;
  const btnTempi = daCopiare ? `<button class="btn" style="margin-top:10px" onclick="fcUsaTempiOrologio('${sid}')">⏱ Usa i tempi dell'orologio (${daCopiare} ${daCopiare === 1 ? "ripetuta" : "ripetute"})</button>
      <p class="et" style="margin:4px 0 0;color:var(--txt3)">Li scrive nelle caselle vuote delle ripetute: poi li puoi correggere.${fonte === "gps" ? " <b>Presi dal GPS</b>: possono differire di 1–3 secondi, controllali." : ""}</p>` : "";
  const azioni = puo ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
      <button class="btn btn-2" style="width:auto;padding:8px 12px" onclick="riabbinaFcSeduta('${sid}')">↻ Riabbina alle ripetute</button>
      <label class="btn btn-2" style="width:auto;padding:8px 12px;cursor:pointer">📂 Sostituisci file<input type="file" ${ACC} style="display:none" onchange="caricaFcSeduta(this,'${sid}')"></label>
      ${io.atletaId === s.atletaId ? `<button class="btn btn-2" style="width:auto;padding:8px 12px" onclick="if(confirm('Togliere la frequenza cardiaca da questo allenamento?'))eliminaFcDB('${s.atletaId}','${s.dataISO}').then(disegna)">🗑 Togli</button>` : ""}
    </div>` : "";
  // corsa continua prima/dopo le ripetute (nel Monitoraggio: nella seduta compare già sotto la riga «in continuo»)
  const cont = opts.soloLettura ? (() => { const c = _fcContinui(d, rip); const L = c.giri.length ? c.giri : c.gps; return L.length ? `<p class="et" style="margin:8px 0 0">🏃 Corsa continua: ${L.map(b => "<b>" + _fcTrattoTxt(b) + "</b>").join(" · ")}</p>` : ""; })() : "";
  if (!rip.length) {
    return `<div class="card" style="border-color:rgba(224,90,90,.4)">${testa}${anteprima}${_fcChart(d, null)}
      <p class="et" style="margin:8px 0 0;color:var(--ambra,#e6a83c)">Non ho riconosciuto le ripetute nel file (${d.laps.length} giri). Se hai segnato i tempi dopo aver caricato il file, tocca «↻ Riabbina». La prossima volta premi il <b>giro</b> a ogni ripetuta.</p>
      ${cont}${azioni}</div>`;
  }
  // zoom: di base solo la parte con le ripetute (sul telefono 70 minuti interi rendono le bande illeggibili)
  const zoom = S.fcZoom !== false;
  const ult = rip[rip.length - 1];
  const win = zoom ? [Math.max(0, rip[0].tS - 90000), Math.min(lastT, ult.tE + Math.max(60, ult.recTot || 0) * 1000 + 30000)] : null;
  const segm = `<div class="segm" style="margin:2px 0 6px"><button class="${zoom ? "on" : ""}" onclick="fcZoom(true)">🔍 Solo le ripetute</button><button class="${zoom ? "" : "on"}" onclick="fcZoom(false)">Tutta la seduta</button></div>`;
  const sub = (t, col) => `<span style="display:block;font-size:11.5px;font-weight:400;color:${col || "var(--txt3)"}">${t}</span>`;
  const recFuori = r => r.recPrev > 0 && r.recTot != null && Math.abs(r.recTot - r.recPrev) > Math.max(15, r.recPrev * 0.15);
  const righe = rip.map((r, i) => {
    const ta = tAtl(r), t = ta != null ? ta : r.dur, passo = _fcPasso(t, r.dist);
    const rec1 = r.hrRec != null ? `1′ → <b>${r.hrRec}</b>` : "—";
    const recF = r.recTot != null && r.hrRecFine != null ? sub(`ripartenza ${_fcMin(r.recTot)} → ${r.hrRecFine}`, !VA && recFuori(r) ? "var(--ambra,#e6a83c)" : null) : "";
    return `<tr onclick="fcSedSel(${i})" style="cursor:pointer${i === sel ? ";background:rgba(77,154,255,.14)" : ""}">
      <td><b>R${i + 1}</b>${sub(_fcMetri(r.dist))}</td>
      <td class="pauto">${ta != null ? "<b>" + _fcDur(ta) + "</b>" : (r.dur != null ? "~" + _fcDur(r.dur) : "—")}${passo != null && r.dist >= 150 ? sub(_fcPassoTxt(passo)) : ""}</td>
      <td><b style="color:var(--rosso)">${r.hrMax != null ? r.hrMax : "—"}</b>${r.hrMed != null && !VA ? sub("media " + r.hrMed) : ""}</td>
      <td>${rec1}${recF}</td></tr>`;
  }).join("");
  const det = sel != null ? (() => {
    const r = rip[sel], ta = tAtl(r), t = ta != null ? ta : r.dur, passo = _fcPasso(t, r.dist);
    if (VA) return `<p class="et" style="margin:8px 0 0;line-height:1.55"><b>R${sel + 1} · ${_fcMetri(r.dist)}</b>${ta != null ? ` — tempo <b>${_fcDur(ta)}</b>` : ""}${r.dur != null ? ` (orologio ${_fcDur(r.dur)})` : ""}${passo != null && r.dist >= 150 ? ` · passo <b>${_fcPassoTxt(passo)}</b>` : ""}. FC da ${r.hrIni != null ? r.hrIni : "—"} a picco <b style="color:var(--rosso)">${r.hrMax != null ? r.hrMax : "—"}</b>.${r.hrRec != null && r.hrMax != null ? ` Dopo 1′ di recupero è scesa a <b>${r.hrRec}</b> (−${r.hrMax - r.hrRec} battiti)` : ""}${r.hrRecFine != null && r.hrMax != null && r.recTot != null ? `${r.hrRec != null ? ";" : ""} alla ripartenza, dopo ${_fcMin(r.recTot)}, era a <b>${r.hrRecFine}</b> (−${r.hrMax - r.hrRecFine})` : ""}${r.hrRec != null || r.hrRecFine != null ? "." : ""}</p>`;
    const e = s.elementi && s.elementi[r.ei], obj = e && e.ritmoSecKm > 0 ? e.ritmoSecKm : null;
    let rec = "";
    if (r.hrRec != null && r.hrMax != null) rec += ` Dopo 1′ di recupero è a <b>${r.hrRec}</b> (scesa di ${r.hrMax - r.hrRec} battiti dal picco)`;
    if (r.recTot != null && r.hrRecFine != null && r.hrMax != null) rec += `${rec ? ";" : " Recupero:"} alla ripartenza, dopo <b>${_fcMin(r.recTot)}</b>${r.recPrev > 0 ? " (previsto " + _fcMin(r.recPrev) + ")" : ""}, è a <b>${r.hrRecFine}</b>`;
    if (rec) rec += ".";
    return `<p class="et" style="margin:8px 0 0;line-height:1.55"><b>R${sel + 1} · ${_fcMetri(r.dist)}</b>${ta != null ? ` — tempo <b>${_fcDur(ta)}</b>` : ""}${r.dur != null ? ` (orologio ${_fcDur(r.dur)})` : ""}${passo != null && r.dist >= 150 ? ` · passo <b>${_fcPassoTxt(passo)}</b>${obj ? " (obiettivo " + _fcPassoTxt(obj) + ")" : ""}` : ""}. FC${r.hrMed != null ? " media " + r.hrMed + "," : ""} da ${r.hrIni != null ? r.hrIni : "—"} a picco <b style="color:var(--rosso)">${r.hrMax != null ? r.hrMax : "—"}</b>${r.hrIni != null && r.hrMax != null ? ` (+${r.hrMax - r.hrIni} bpm)` : ""}.${rec}${recFuori(r) ? ` <span style="color:var(--ambra,#e6a83c)">Recupero diverso dal previsto.</span>` : ""}</p>`;
  })() : `<p class="et" style="margin:8px 0 0;color:var(--txt3)">Tocca una ripetuta per il dettaglio (passo, picco della FC e quanto scende nel recupero).</p>`;
  const ria = _fcRiassunto(d, s.elementi);
  const riaTxt = ria && ria.n ? ` · ${ria.tMed != null ? "media <b>" + _fcDur(ria.tMed) + "</b>" + (ria.passoMed != null && ria.dist >= 150 ? " (" + _fcPassoTxt(ria.passoMed) + ")" : "") + " " : ""}${!VA && ria.hrMedRip != null ? "a FC media <b>" + Math.round(ria.hrMedRip) + "</b>" : ""}${!VA && ria.hrPiccoMed != null ? " · picco medio " + Math.round(ria.hrPiccoMed) : ""}` : "";
  return `<div class="card" style="border-color:rgba(224,90,90,.4)">${testa}
    ${anteprima}${segm}
    ${_fcChart(d, null, bande, win)}
    <div class="p-scroll"><table class="ptab" style="min-width:0;margin-top:8px"><thead><tr><th>#</th><th>Tempo</th><th>FC picco</th><th>FC nel recupero</th></tr></thead>
      <tbody>${righe}</tbody></table></div>
    ${det}
    <p class="et" style="margin:6px 0 0;color:var(--txt3)">${rip.length} ripetute riconosciute ${fonteLbl}${riaTxt}${rip.some(r => tAtl(r) == null) ? " · «~» = tempo dell'orologio (non segnato)" : ""}. FC nel recupero: battiti dopo 1 minuto e alla ripartenza${VA ? "" : " (con la durata vera del recupero)"}.</p>
    ${cont}${btnTempi}${azioni}</div>`;
}

// ---- grafico FC (tutta la seduta o solo una finestra), coi giri; evidenzia il giro scelto + il suo recupero ----
// bande (opz.) = ripetute riconosciute [{tS,tE,recE,lab,sel}]: blu = ripetuta, verde = recupero di quella scelta
// win (opz.) = [tA, tB] in ms → zoom su quella parte. Sul telefono il grafico è più stretto (scritte leggibili).
function _fcChart(data, sel, bande, win) {
  const all = data.points; if (!all || !all.length) return "";
  const mob = typeof window !== "undefined" && (window.innerWidth || 800) < 600;
  const tA = win ? Math.max(0, win[0]) : 0, tB = win ? Math.min(all[all.length - 1].t, win[1]) : all[all.length - 1].t;
  const pts = win ? all.filter(p => p.t >= tA && p.t <= tB) : all, n = pts.length; if (!n) return "";
  const W = mob ? 360 : 680, H = mob ? 200 : 220, fs = mob ? 11 : 10, padL = mob ? 30 : 40, padR = 8, padT = bande && bande.length ? 22 : 12, padB = 26;
  const span = Math.max(1, tB - tA);
  const hrV = pts.map(p => p.hr).filter(h => h != null); if (!hrV.length) return "";
  let hMin = Math.min.apply(null, hrV), hMax = Math.max.apply(null, hrV);
  hMin = Math.floor((hMin - 5) / 10) * 10; hMax = Math.ceil((hMax + 5) / 10) * 10; if (hMax <= hMin) hMax = hMin + 10;
  const x = t => padL + (W - padL - padR) * (Math.min(tB, Math.max(tA, t)) - tA) / span;
  const y = h => (H - padB) - (H - padT - padB) * ((h - hMin) / (hMax - hMin));
  const conRip = Array.isArray(bande) && bande.length > 0;
  const hBand = H - padT - padB;
  let bandeSvg = "";
  if (conRip) {
    bande.filter(b => b.tE >= tA && b.tS <= tB).forEach(b => {
      const x0 = x(b.tS), x1 = Math.max(x(b.tE), x0 + 2);
      if (b.sel && b.recE > b.tE) bandeSvg += `<rect x="${x1.toFixed(1)}" y="${padT}" width="${Math.max(1, x(b.recE) - x1).toFixed(1)}" height="${hBand}" fill="#7bc043" fill-opacity=".16"/>`;
      bandeSvg += `<rect x="${x0.toFixed(1)}" y="${padT}" width="${(x1 - x0).toFixed(1)}" height="${hBand}" fill="#4d9aff" fill-opacity="${b.sel ? ".38" : ".16"}"/>`;
      bandeSvg += `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${padT - 6}" fill="${b.sel ? "#9cc6ff" : "#8a8983"}" font-size="${fs}" font-weight="${b.sel ? "700" : "400"}" text-anchor="middle">${b.lab}</text>`;
    });
  } else if (sel != null && data.laps[sel]) {
    const L = data.laps[sel];
    bandeSvg += `<rect x="${x(L.tStart).toFixed(1)}" y="${padT}" width="${(x(L.tEnd) - x(L.tStart)).toFixed(1)}" height="${hBand}" fill="#4d9aff" fill-opacity=".18"/>`;
    const R = data.laps[sel + 1];
    if (R) bandeSvg += `<rect x="${x(R.tStart).toFixed(1)}" y="${padT}" width="${(x(R.tEnd) - x(R.tStart)).toFixed(1)}" height="${hBand}" fill="#7bc043" fill-opacity=".16"/>`;
  }
  const lapLines = (conRip ? [] : (data.laps || [])).filter(L => L.tEnd > tA && L.tEnd < tB).map(L => `<line x1="${x(L.tEnd).toFixed(1)}" y1="${padT}" x2="${x(L.tEnd).toFixed(1)}" y2="${H - padB}" stroke="#ffffff" stroke-opacity=".12"/>`).join("");
  const yl = [hMin, Math.round((hMin + hMax) / 2), hMax].map(v => `<line x1="${padL}" y1="${y(v).toFixed(1)}" x2="${W - padR}" y2="${y(v).toFixed(1)}" stroke="#2c2c34"/><text x="2" y="${(y(v) + 4).toFixed(1)}" fill="#8a8983" font-size="${fs}">${v}</text>`).join("");
  const step = Math.max(1, Math.floor(n / 500));
  let d = ""; for (let i = 0; i < n; i += step) { const p = pts[i]; if (p.hr == null) continue; d += (d ? " L" : "M") + x(p.t).toFixed(1) + "," + y(p.hr).toFixed(1); }
  const xlab = [tA, (tA + tB) / 2, tB].map((t, k) => `<text x="${x(t).toFixed(1)}" y="${H - 8}" fill="#8a8983" font-size="${fs}" text-anchor="${k === 0 ? "start" : k === 2 ? "end" : "middle"}">${_fcMMSS(t / 1000)}</text>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">${bandeSvg}${yl}${lapLines}${xlab}<path d="${d}" fill="none" stroke="#e05a5a" stroke-width="2"/></svg>`;
}

function vistaImportFc() {
  const d = S.fcImport;
  const intro = `<div class="card"><h3>❤️ Frequenza cardiaca</h3>
    <p class="et" style="margin-top:2px">Carica il file dell'attività dall'orologio e vedi la <b>FC su tutta la seduta coi giri</b>: tocca una ripetuta per il tempo, la salita della FC e quanto scende nel recupero.</p>
    <p class="et" style="margin-top:6px;color:var(--txt3)">Dall'app dell'orologio (Garmin Connect / COROS / Strava) esporta l'attività in <b>.FIT</b>, <b>.TCX</b> o <b>.GPX</b>, poi caricala qui. Il <b>.FIT</b> è quello che scarichi direttamente dall'orologio, senza convertirlo.</p></div>
    <label class="btn" style="display:block;text-align:center;cursor:pointer">📂 ${d ? "Carica un altro file" : "Scegli il file (.fit / .tcx / .gpx)"}
      <input type="file" accept=".fit,.tcx,.gpx,.xml,application/gpx+xml,application/octet-stream" style="display:none" onchange="caricaFileFc(this)"></label>`;
  if (!d) return intro;

  const oggi = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const salvaCard = (S.utente && S.utente.ruolo === "atleta")
    ? `<div class="card" style="border-color:rgba(124,194,67,.45)"><label class="lab">Lega questa attività a una giornata</label>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px">
          <input type="date" id="fcData" value="${oggi}" style="width:auto">
          <button class="btn" style="width:auto;padding:9px 14px" onclick="salvaFcSu()">💾 Salva sulla seduta</button>
        </div>
        <p class="et" style="margin:6px 0 0;color:var(--txt3)">Così la ritrovi (e la vede il coach) dentro la seduta di quel giorno, coi tempi del cronometro accanto ai giri.</p></div>`
    : "";

  const sel = S.fcSel;
  const riepilogo = `<div class="card"><div class="quadri">
      <div class="q"><div class="k">Durata</div><div class="v">${_fcMMSS(d.durataTot)}</div></div>
      <div class="q"><div class="k">FC media</div><div class="v">${d.hrMedia != null ? d.hrMedia : "—"}</div></div>
      <div class="q"><div class="k">FC max</div><div class="v" style="color:var(--rosso)">${d.hrMax != null ? d.hrMax : "—"}</div></div>
    </div>
    <p class="et" style="margin:4px 0 0;color:var(--txt3)">${_fcEsc(S.fcNome || "")} · ${d.laps.length} giri</p>
    ${_fcChart(d, sel)}
    ${sel != null ? `<p class="et" style="margin-top:4px"><span style="color:#4d9aff">▮</span> giro scelto · <span style="color:#7bc043">▮</span> recupero dopo</p>` : `<p class="et" style="margin-top:4px;color:var(--txt3)">Tocca un giro qui sotto per vederlo sul grafico.</p>`}
  </div>`;

  const dettaglio = (sel != null && d.laps[sel]) ? (() => {
    const L = d.laps[sel], R = d.laps[sel + 1];
    const salita = (L.hrMax != null && L.hrInizio != null) ? (L.hrMax - L.hrInizio) : null;
    const drop = (R && L.hrFine != null && R.hrFine != null) ? (L.hrFine - R.hrFine) : null;
    return `<div class="card" style="border-color:rgba(77,154,255,.5)">
      <p class="sez" style="margin-top:0">Giro ${sel + 1}${L.distanza ? " · " + _fcMetri(L.distanza) : ""}</p>
      <div class="quadri">
        <div class="q"><div class="k">Tempo</div><div class="v">${_fcMMSS(L.durata)}</div></div>
        <div class="q"><div class="k">FC media</div><div class="v">${L.hrMedia != null ? L.hrMedia : "—"}</div></div>
        <div class="q"><div class="k">FC max</div><div class="v" style="color:var(--rosso)">${L.hrMax != null ? L.hrMax : "—"}</div></div>
      </div>
      <p class="et" style="margin:8px 0 0;line-height:1.5">${salita != null ? `La FC è <b>salita di ${salita} bpm</b> (da ${L.hrInizio} a ${L.hrMax}).` : ""}
      ${drop != null ? ` Nel <b>recupero di ${_fcMMSS(R.durata)}</b> è <b>scesa di ${drop} bpm</b> (fino a ${R.hrFine}).` : (R ? "" : " È l'ultimo giro: nessun recupero dopo.")}</p>
    </div>`;
  })() : "";

  const lista = `<div class="card"><p class="sez" style="margin-top:0">Giri</p>
    <div class="p-scroll"><table class="ptab" style="min-width:0"><thead><tr><th>#</th><th>Durata</th><th>Dist</th><th>FC med</th><th>FC max</th></tr></thead>
      <tbody>${d.laps.map((L, i) => `<tr onclick="fcSel(${i})" style="cursor:pointer${i === sel ? ";background:rgba(77,154,255,.12)" : ""}">
        <td><b>${i + 1}</b></td><td>${_fcMMSS(L.durata)}</td><td>${L.distanza ? _fcMetri(L.distanza) : "—"}</td><td>${L.hrMedia != null ? L.hrMedia : "—"}</td><td style="color:var(--rosso)">${L.hrMax != null ? L.hrMax : "—"}</td></tr>`).join("")}</tbody></table></div>
    <button class="btn btn-2" style="margin-top:10px" onclick="fcReset()">↺ Carica un'altra attività</button></div>`;

  return intro + salvaCard + riepilogo + dettaglio + lista;
}
