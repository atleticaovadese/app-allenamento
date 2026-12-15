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
  return { points, laps, durataTot: Math.round(points[points.length - 1].t / 1000), hrMedia: allHr.length ? Math.round(allHr.reduce((a, b) => a + b, 0) / allHr.length) : null, hrMax: allHr.length ? Math.max.apply(null, allHr) : null, nFc: allHr.length };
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
    return { points, laps, durataTot: Math.round(points[points.length - 1].t / 1000), hrMedia: allHr.length ? Math.round(allHr.reduce((a, b) => a + b, 0) / allHr.length) : null, hrMax: allHr.length ? Math.max.apply(null, allHr) : null, nFc: allHr.length };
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
function fcSedSel(i) { S.fcSedSel = (S.fcSedSel === i ? null : i); disegna(); }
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
      all.push({ dist: d, tempo: tn, ei, ri });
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
  const rip = best.out.map((m, i) => {
    const rep = reps[m.k], next = best.out[i + 1];
    const tRec = Math.min(m.tE + 60000, next ? next.tS : Infinity, P.length ? P[P.length - 1].t : m.tE);
    const hrMax = _fcHrMaxIn(P, m.tS, m.tE + 15000);   // il picco arriva qualche secondo DOPO lo sforzo
    const hrRec = _fcHrAt(P, tRec);
    return { k: m.k, ei: rep.ei, ri: rep.ri, dist: rep.dist, tS: m.tS, tE: m.tE, dur: m.dur != null ? Math.round(m.dur * 10) / 10 : null, hrIni: _fcHrAt(P, m.tS), hrMax, hrFine: _fcHrAt(P, m.tE), hrRec, recSec: Math.max(0, Math.round((tRec - m.tE) / 1000)) };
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
// blocco FC DENTRO l'allenamento (atleta e coach). opts.soloLettura = niente carica/togli (es. dal Monitoraggio).
function _fcSedutaBlocco(s, opts) {
  opts = opts || {};
  if (!s || s.tipo !== "pista" || !s.atletaId || !s.dataISO) return "";
  const io = S.utente || {};
  const oggi = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const puo = !opts.soloLettura && (io.ruolo === "coach" || io.atletaId === s.atletaId) && !(typeof atletaBloccato === "function" && atletaBloccato(s.atletaId));
  const sid = String(s.id || "").replace(/'/g, "");
  const fileBtn = lab => `<label class="btn btn-2" style="display:block;text-align:center;cursor:pointer;margin-top:10px">${lab}<input type="file" accept=".fit,.tcx,.gpx,.xml,application/gpx+xml,application/octet-stream" style="display:none" onchange="caricaFcSeduta(this,'${sid}')"></label>`;
  const d = _fcForDate(s.atletaId, s.dataISO);
  if (!d || !d.points || !d.points.length) {
    if (!puo || s.dataISO > oggi) return "";   // niente FC su allenamenti futuri
    return `<div class="card" style="border-color:rgba(224,90,90,.35)">
      <p class="sez" style="margin-top:0">❤️ Frequenza cardiaca</p>
      <p class="et" style="margin:0">Hai l'orologio? Carica qui il file di <b>questo allenamento</b> (.FIT, .TCX o .GPX da Garmin Connect, COROS, Strava): vedi il grafico della FC con le <b>ripetute evidenziate</b>, accanto ai tempi segnati.</p>
      ${fileBtn("📂 Carica il file dell'orologio")}
      <p class="et" style="margin:6px 0 0;color:var(--txt3)">Consiglio: premi il tasto <b>giro (lap)</b> a inizio e fine di ogni ripetuta, così le riconosce al volo. Senza, le cerca dal GPS.</p>
    </div>`;
  }
  // ripetute: salvate al caricamento; se mancano (file vecchio) le calcolo al volo
  let rip = d.rip, fonte = d.ripFonte;
  if (!Array.isArray(rip)) { const ril = _fcRilevaRipetute(d, _fcRepTimes(s)); rip = ril.rip; fonte = ril.fonte; }
  const tAtl = r => { const e = s.elementi && s.elementi[r.ei]; const t = e && Array.isArray(e.tempi) ? e.tempi[r.ri] : null; return (t != null && t !== "" && !isNaN(Number(t))) ? Number(t) : null; };
  const sel = (S.fcSedSel != null && rip[S.fcSedSel]) ? S.fcSedSel : null;
  const bande = rip.map((r, i) => ({ tS: r.tS, tE: r.tE, recE: r.tE + (r.recSec || 0) * 1000, lab: "R" + (i + 1), sel: i === sel }));
  const fonteLbl = fonte === "giri" ? "dai giri dell'orologio" : fonte === "durata" ? "dai giri (per durata)" : fonte === "gps" ? "dal GPS (tratti veloci)" : "";
  const testa = `<p class="sez" style="margin-top:0">❤️ Frequenza cardiaca · ${_fcMMSS(d.durataTot)} · media ${d.hrMedia != null ? d.hrMedia : "—"} · max <span style="color:var(--rosso)">${d.hrMax != null ? d.hrMax : "—"}</span></p>`;
  const azioni = puo ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
      <button class="btn btn-2" style="width:auto;padding:8px 12px" onclick="riabbinaFcSeduta('${sid}')">↻ Riabbina alle ripetute</button>
      <label class="btn btn-2" style="width:auto;padding:8px 12px;cursor:pointer">📂 Sostituisci file<input type="file" accept=".fit,.tcx,.gpx,.xml,application/gpx+xml,application/octet-stream" style="display:none" onchange="caricaFcSeduta(this,'${sid}')"></label>
      ${io.atletaId === s.atletaId ? `<button class="btn btn-2" style="width:auto;padding:8px 12px" onclick="if(confirm('Togliere la frequenza cardiaca da questo allenamento?'))eliminaFcDB('${s.atletaId}','${s.dataISO}').then(disegna)">🗑 Togli</button>` : ""}
    </div>` : "";
  if (!rip.length) {
    return `<div class="card" style="border-color:rgba(224,90,90,.4)">${testa}${_fcChart(d, null)}
      <p class="et" style="margin:8px 0 0;color:var(--ambra,#e6a83c)">Non ho riconosciuto le ripetute nel file (${d.laps.length} giri). Se hai segnato i tempi dopo aver caricato il file, tocca «↻ Riabbina». La prossima volta premi il <b>giro</b> a ogni ripetuta.</p>
      ${azioni}</div>`;
  }
  const det = sel != null ? (() => {
    const r = rip[sel], ta = tAtl(r);
    return `<p class="et" style="margin:8px 0 0;line-height:1.55"><b>R${sel + 1} · ${_fcMetri(r.dist)}</b>${ta != null ? ` — tempo <b>${_fcDur(ta)}</b>` : ""}${r.dur != null ? ` (orologio ${_fcDur(r.dur)})` : ""}. FC da ${r.hrIni != null ? r.hrIni : "—"} a picco <b style="color:var(--rosso)">${r.hrMax != null ? r.hrMax : "—"}</b>${r.hrIni != null && r.hrMax != null ? ` (+${r.hrMax - r.hrIni} bpm)` : ""}.${r.hrRec != null && r.hrMax != null ? ` Dopo ${r.recSec}s di recupero è a <b>${r.hrRec}</b> (−${r.hrMax - r.hrRec} bpm).` : ""}</p>`;
  })() : `<p class="et" style="margin:8px 0 0;color:var(--txt3)">Tocca una ripetuta per il dettaglio (picco FC e quanto scende nel recupero).</p>`;
  return `<div class="card" style="border-color:rgba(224,90,90,.4)">${testa}
    ${_fcChart(d, null, bande)}
    <div class="p-scroll"><table class="ptab" style="min-width:0;margin-top:8px"><thead><tr><th>#</th><th>Dist</th><th>Tempo</th><th>FC picco</th><th>Recupero</th></tr></thead>
      <tbody>${rip.map((r, i) => { const ta = tAtl(r); return `<tr onclick="fcSedSel(${i})" style="cursor:pointer${i === sel ? ";background:rgba(77,154,255,.14)" : ""}"><td><b>R${i + 1}</b></td><td>${_fcMetri(r.dist)}</td><td class="pauto">${ta != null ? "<b>" + _fcDur(ta) + "</b>" : (r.dur != null ? "~" + _fcDur(r.dur) : "—")}</td><td style="color:var(--rosso)"><b>${r.hrMax != null ? r.hrMax : "—"}</b></td><td>${r.hrRec != null && r.hrMax != null ? "−" + (r.hrMax - r.hrRec) + " <span style='color:var(--txt3)'>in " + r.recSec + "s</span>" : "—"}</td></tr>`; }).join("")}</tbody></table></div>
    ${det}
    <p class="et" style="margin:6px 0 0;color:var(--txt3)">${rip.length} ripetute riconosciute ${fonteLbl}${rip.some(r => tAtl(r) == null) ? " · «~» = tempo dell'orologio (non segnato)" : ""}.</p>
    ${azioni}</div>`;
}

// ---- grafico FC su tutta la seduta, coi giri; evidenzia il giro scelto + il suo recupero ----
// bande (opz.) = ripetute riconosciute [{tS,tE,recE,lab,sel}]: blu = ripetuta, verde = recupero di quella scelta
function _fcChart(data, sel, bande) {
  const pts = data.points, n = pts.length; if (!n) return "";
  const W = 680, H = 220, padL = 40, padR = 10, padT = bande && bande.length ? 22 : 12, padB = 26;
  const tMax = Math.max(1, pts[n - 1].t);
  const hrV = pts.map(p => p.hr).filter(h => h != null);
  let hMin = Math.min.apply(null, hrV), hMax = Math.max.apply(null, hrV);
  hMin = Math.floor((hMin - 5) / 10) * 10; hMax = Math.ceil((hMax + 5) / 10) * 10; if (hMax <= hMin) hMax = hMin + 10;
  const x = t => padL + (W - padL - padR) * (t / tMax);
  const y = h => (H - padB) - (H - padT - padB) * ((h - hMin) / (hMax - hMin));
  const conRip = Array.isArray(bande) && bande.length > 0;
  const hBand = H - padT - padB;
  let bandeSvg = "";
  if (conRip) {
    // ripetute riconosciute: bande numerate (la scelta più marcata + il suo recupero in verde)
    bande.forEach(b => {
      const x0 = x(b.tS), x1 = Math.max(x(b.tE), x0 + 2);
      if (b.sel && b.recE > b.tE) bandeSvg += `<rect x="${x1.toFixed(1)}" y="${padT}" width="${Math.max(1, x(b.recE) - x1).toFixed(1)}" height="${hBand}" fill="#7bc043" fill-opacity=".16"/>`;
      bandeSvg += `<rect x="${x0.toFixed(1)}" y="${padT}" width="${(x1 - x0).toFixed(1)}" height="${hBand}" fill="#4d9aff" fill-opacity="${b.sel ? ".38" : ".16"}"/>`;
      bandeSvg += `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${padT - 6}" fill="${b.sel ? "#9cc6ff" : "#76756f"}" font-size="10" font-weight="${b.sel ? "700" : "400"}" text-anchor="middle">${b.lab}</text>`;
    });
  } else if (sel != null && data.laps[sel]) {
    // giro selezionato (lavoro) + recupero successivo
    const L = data.laps[sel];
    bandeSvg += `<rect x="${x(L.tStart).toFixed(1)}" y="${padT}" width="${(x(L.tEnd) - x(L.tStart)).toFixed(1)}" height="${hBand}" fill="#4d9aff" fill-opacity=".18"/>`;
    const R = data.laps[sel + 1];
    if (R) bandeSvg += `<rect x="${x(R.tStart).toFixed(1)}" y="${padT}" width="${(x(R.tEnd) - x(R.tStart)).toFixed(1)}" height="${hBand}" fill="#7bc043" fill-opacity=".16"/>`;
  }
  // linee dei giri (solo senza ripetute riconosciute, per non affollare)
  const lapLines = (conRip ? [] : (data.laps || [])).map(L => `<line x1="${x(L.tEnd).toFixed(1)}" y1="${padT}" x2="${x(L.tEnd).toFixed(1)}" y2="${H - padB}" stroke="#ffffff" stroke-opacity=".12"/>`).join("");
  // asse Y
  const yl = [hMin, Math.round((hMin + hMax) / 2), hMax].map(v => `<line x1="${padL}" y1="${y(v).toFixed(1)}" x2="${W - padR}" y2="${y(v).toFixed(1)}" stroke="#2c2c34"/><text x="4" y="${(y(v) + 3).toFixed(1)}" fill="#76756f" font-size="10">${v}</text>`).join("");
  // downsample per performance
  const step = Math.max(1, Math.floor(n / 500));
  let d = ""; for (let i = 0; i < n; i += step) { const p = pts[i]; if (p.hr == null) continue; d += (d ? " L" : "M") + x(p.t).toFixed(1) + "," + y(p.hr).toFixed(1); }
  const xlab = [0, tMax / 2, tMax].map(t => `<text x="${x(t).toFixed(1)}" y="${H - 8}" fill="#76756f" font-size="10" text-anchor="middle">${_fcMMSS(t / 1000)}</text>`).join("");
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
