// ============================================================================
//  IMPORT FREQUENZA CARDIACA (orologio) — l'atleta carica il file dell'attività
//  (.TCX / .GPX, esportato da Garmin/COROS/Strava/app) e Metis mostra la FC su
//  TUTTA la seduta coi GIRI dell'orologio: tocca una ripetuta → tempo, salita FC,
//  e quanto scende nel recupero successivo. (Il .FIT binario arriverà.)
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
    (segs.length ? segs : [doc]).forEach(seg => {
      const tps = Array.prototype.slice.call(seg.getElementsByTagName("trkpt")).map(tp => {
        const tm = toMs((tp.getElementsByTagName("time")[0] || {}).textContent);
        let hr = null; const ext = tp.getElementsByTagName("extensions")[0];
        if (ext) { const all = ext.getElementsByTagName("*"); for (let i = 0; i < all.length; i++) { if ((all[i].localName || all[i].nodeName.replace(/^.*:/, "")).toLowerCase() === "hr") { hr = Number(all[i].textContent); break; } } }
        return { tm, hr: hr > 0 ? hr : null, dist: null };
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
  return { points, laps, durataTot: Math.round(points[points.length - 1].t / 1000), hrMedia: allHr.length ? Math.round(allHr.reduce((a, b) => a + b, 0) / allHr.length) : null, hrMax: allHr.length ? Math.max.apply(null, allHr) : null, nFc: allHr.length };
}

function caricaFileFc(input) {
  const file = input && input.files && input.files[0]; if (!file) return;
  const r = new FileReader();
  r.onload = e => {
    const data = _fcParse(String(e.target.result || ""));
    if (data.error) { alert(data.error); return; }
    S.fcImport = data; S.fcSel = null; S.fcNome = file.name; disegna(); window.scrollTo(0, 0);
  };
  r.onerror = () => alert("Non riesco a leggere il file.");
  r.readAsText(file);
}
function fcReset() { S.fcImport = null; S.fcSel = null; S.fcNome = null; disegna(); }
function fcSel(i) { S.fcSel = (S.fcSel === i ? null : i); disegna(); }

// ---- grafico FC su tutta la seduta, coi giri; evidenzia il giro scelto + il suo recupero ----
function _fcChart(data, sel) {
  const pts = data.points, n = pts.length; if (!n) return "";
  const W = 680, H = 220, padL = 40, padR = 10, padT = 12, padB = 26;
  const tMax = Math.max(1, pts[n - 1].t);
  const hrV = pts.map(p => p.hr).filter(h => h != null);
  let hMin = Math.min.apply(null, hrV), hMax = Math.max.apply(null, hrV);
  hMin = Math.floor((hMin - 5) / 10) * 10; hMax = Math.ceil((hMax + 5) / 10) * 10; if (hMax <= hMin) hMax = hMin + 10;
  const x = t => padL + (W - padL - padR) * (t / tMax);
  const y = h => (H - padB) - (H - padT - padB) * ((h - hMin) / (hMax - hMin));
  // bande: giro selezionato (lavoro) + recupero successivo
  let bande = "";
  if (sel != null && data.laps[sel]) {
    const L = data.laps[sel];
    bande += `<rect x="${x(L.tStart).toFixed(1)}" y="${padT}" width="${(x(L.tEnd) - x(L.tStart)).toFixed(1)}" height="${H - padT - padB}" fill="#4d9aff" fill-opacity=".18"/>`;
    const R = data.laps[sel + 1];
    if (R) bande += `<rect x="${x(R.tStart).toFixed(1)}" y="${padT}" width="${(x(R.tEnd) - x(R.tStart)).toFixed(1)}" height="${H - padT - padB}" fill="#7bc043" fill-opacity=".16"/>`;
  }
  // linee dei giri
  const lapLines = data.laps.map(L => `<line x1="${x(L.tEnd).toFixed(1)}" y1="${padT}" x2="${x(L.tEnd).toFixed(1)}" y2="${H - padB}" stroke="#ffffff" stroke-opacity=".12"/>`).join("");
  // asse Y
  const yl = [hMin, Math.round((hMin + hMax) / 2), hMax].map(v => `<line x1="${padL}" y1="${y(v).toFixed(1)}" x2="${W - padR}" y2="${y(v).toFixed(1)}" stroke="#2c2c34"/><text x="4" y="${(y(v) + 3).toFixed(1)}" fill="#76756f" font-size="10">${v}</text>`).join("");
  // downsample per performance
  const step = Math.max(1, Math.floor(n / 500));
  let d = ""; for (let i = 0; i < n; i += step) { const p = pts[i]; if (p.hr == null) continue; d += (d ? " L" : "M") + x(p.t).toFixed(1) + "," + y(p.hr).toFixed(1); }
  const xlab = [0, tMax / 2, tMax].map(t => `<text x="${x(t).toFixed(1)}" y="${H - 8}" fill="#76756f" font-size="10" text-anchor="middle">${_fcMMSS(t / 1000)}</text>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">${bande}${yl}${lapLines}${xlab}<path d="${d}" fill="none" stroke="#e05a5a" stroke-width="2"/></svg>`;
}

function vistaImportFc() {
  const d = S.fcImport;
  const intro = `<div class="card"><h3>❤️ Frequenza cardiaca</h3>
    <p class="et" style="margin-top:2px">Carica il file dell'attività dall'orologio e vedi la <b>FC su tutta la seduta coi giri</b>: tocca una ripetuta per il tempo, la salita della FC e quanto scende nel recupero.</p>
    <p class="et" style="margin-top:6px;color:var(--txt3)">Dall'app dell'orologio (Garmin Connect / COROS / Strava) esporta l'attività in <b>.TCX</b> o <b>.GPX</b>, poi caricala qui. <span style="color:var(--txt3)">(Il .FIT arriverà.)</span></p></div>
    <label class="btn" style="display:block;text-align:center;cursor:pointer">📂 ${d ? "Carica un altro file" : "Scegli il file (.tcx / .gpx)"}
      <input type="file" accept=".tcx,.gpx,.xml,application/gpx+xml" style="display:none" onchange="caricaFileFc(this)"></label>`;
  if (!d) return intro;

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

  return intro + riepilogo + dettaglio + lista;
}
