// Analisi / calcolatori (fedeli alle formule dell'Excel).
// 1) VELOCITÀ TARGET (%) — dai PB, i tempi target a ogni % di velocità per distanza.

const PERC_VT = [100, 95, 90, 85, 80, 75, 70];
const EVENTI_VT = [
  { nome: "100 m Maschile", base: "100 m", coeffs: { 20: 0.295, 30: 0.3987, 40: 0.4868, 50: 0.5727, 60: 0.6565, 70: 0.7405, 80: 0.8255, 90: 0.9117, 100: 1.0, 120: 1.1689, 150: 1.4252 } },
  { nome: "100 m Femminile", base: "100 m", coeffs: { 20: 0.2816, 30: 0.3805, 40: 0.4688, 50: 0.5563, 60: 0.6419, 70: 0.7293, 80: 0.8186, 90: 0.9088, 100: 1.0, 120: 1.224, 150: 1.56, 180: 1.896, 200: 2.12, 220: 2.2838, 250: 2.592, 300: 3.1057 } },
  { nome: "100 m Femm. Master", base: "100 m", coeffs: { 20: 0.2654, 30: 0.3587, 40: 0.4478, 50: 0.5365, 60: 0.6253, 70: 0.7156, 80: 0.8067, 90: 0.8997, 100: 1.0, 120: 1.1747, 150: 1.4479 } },
  { nome: "200 m Maschile", base: "200 m", coeffs: { 20: 0.149, 30: 0.2013, 40: 0.2471, 50: 0.2913, 60: 0.3364, 70: 0.381, 80: 0.4262, 90: 0.4719, 100: 0.5176, 120: 0.6111, 150: 0.7513, 180: 0.9005, 200: 1.0 } },
  { nome: "200 m Femminile", base: "200 m", coeffs: { 20: 0.1448, 30: 0.1957, 40: 0.2402, 50: 0.2832, 60: 0.3286, 70: 0.3734, 80: 0.4188, 90: 0.4648, 100: 0.5107, 120: 0.6053, 150: 0.7471, 180: 0.8988, 200: 1.0 } },
  { nome: "400 m", base: "400 m", coeffs: { 50: 0.1403, 100: 0.2508, 150: 0.3642, 200: 0.4816, 250: 0.6021, 300: 0.7261, 350: 0.8574, 400: 1.0 } }
];
// basi extra 60/80/120/150 m: ri-normalizzo la curva 100 m Maschile su quella distanza,
// così il coach può calcolare i tempi partendo dal PB dell'atleta su 60/80/120/150 m.
(function () {
  const c100 = EVENTI_VT[0].coeffs;
  [60, 80, 120, 150].forEach(base => {
    const k = c100[base]; if (k == null) return;
    const coeffs = {};
    Object.keys(c100).forEach(d => { coeffs[d] = Math.round(c100[d] / k * 10000) / 10000; });
    EVENTI_VT.push({ nome: base + " m", base: base + " m", coeffs });
  });
})();

let velState = { evento: 0, atletaRif: "", pb: "" };

function pbAtletaBase(atletaId, base) {
  const a = DEMO.atleti.find(x => x.id === atletaId);
  if (!a || !a.scheda) return null;
  const rows = (a.scheda.pb || []).filter(p => p[0] === base && p[1] != null && p[1] !== "" && Number(p[1]) > 0);
  const scelte = (typeof pbPreferGara === "function") ? pbPreferGara(rows) : rows;   // PB di gara prima
  return scelte.length ? Math.min(...scelte.map(p => Number(p[1]))) : null;
}
function setVelAtleta(id) {
  velState.atletaRif = id;
  const p = id ? pbAtletaBase(id, EVENTI_VT[velState.evento].base) : null;
  if (p != null) velState.pb = String(p);
  disegna();
}
function setVelEvento(i) {
  velState.evento = Number(i);
  const p = velState.atletaRif ? pbAtletaBase(velState.atletaRif, EVENTI_VT[velState.evento].base) : null;
  if (p != null) velState.pb = String(p);
  disegna();
}
function setVelPbVal(v) { velState.pb = v; }

function vistaVelocitaTarget() {
  const ev = EVENTI_VT[velState.evento];
  const pb = parseFloat(String(velState.pb).replace(",", "."));
  const hasPb = !isNaN(pb) && pb > 0;
  const dists = Object.keys(ev.coeffs).map(Number).sort((a, b) => a - b);

  const righe = dists.map(d => {
    const c = ev.coeffs[d];
    const t100 = hasPb ? c * pb : null;          // tempo target a 100% (s)
    const v100 = t100 ? d / t100 : null;         // velocità a 100% (m/s)
    const celle = PERC_VT.map(p => t100 != null ? (t100 / (p / 100)).toFixed(2) : "—");
    return `<tr><td>${d} m</td><td class="pauto">${v100 != null ? v100.toFixed(2) : "—"}</td>${celle.map(x => `<td>${x}</td>`).join("")}</tr>`;
  }).join("");

  return `
  <div class="card"><h3>Velocità target (%)</h3>
    <p class="et" style="margin-top:2px">Dai PB, i tempi da cercare in allenamento a ogni percentuale di velocità (100% = PB, 90% = allenante, ecc.) per ogni distanza.</p></div>

  <div class="card">
    <label class="lab">Tabella (gara / sesso)</label>
    <select onchange="setVelEvento(this.value)" style="margin-top:6px">
      ${EVENTI_VT.map((e, i) => `<option value="${i}" ${velState.evento === i ? "selected" : ""}>${e.nome}</option>`).join("")}
    </select>
    <div class="griglia2" style="margin-top:12px">
      <div><label class="lab">Atleta (prende il PB)</label>
        <select onchange="setVelAtleta(this.value)" style="margin-top:6px">
          <option value="">— a mano —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${velState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select></div>
      <div><label class="lab">PB ${ev.base} (s)</label>
        <input inputmode="decimal" value="${velState.pb || ""}" placeholder="es. 10.90"
          oninput="setVelPbVal(this.value)" onchange="disegna()" style="margin-top:6px"></div>
    </div>
    ${!hasPb ? `<p class="et" style="margin-top:10px">Scegli un atleta o scrivi il PB ${ev.base} per calcolare i tempi.</p>` : ""}
  </div>

  <div class="card">
    <p class="et" style="margin-bottom:6px">Tempo target (s) per distanza · velocità 100% → 70%</p>
    <div class="p-scroll"><table class="ptab pista-w">
      <thead><tr><th>Dist.</th><th>v@100%<br>(m/s)</th>${PERC_VT.map(p => `<th>${p}%</th>`).join("")}</tr></thead>
      <tbody>${righe}</tbody>
    </table></div>
    <p class="et" style="margin-top:8px">v a una % = velocità a 100% × %. m/s a 100% = distanza ÷ tempo a 100%.</p>
  </div>`;
}

// 2) STIMA 1RM da VBT (load-velocity) — stima il massimale senza farlo.
const LIFTS_1RM = [["Squat", 0.30], ["1/2 Squat", 0.32], ["Panca piana", 0.15], ["Stacco", 0.20], ["Trap bar", 0.18], ["Military press", 0.17], ["Bulgarian", 0.45], ["Girata/Strappo", 0.80]];
let rmState = { lift: 0, mvt: 0.30, atletaRif: "", data: "", righe: [{ c: "", v: "" }, { c: "", v: "" }, { c: "", v: "" }, { c: "", v: "" }, { c: "", v: "" }] };
function setRmData(v) { rmState.data = v; }

function regressione(punti) {
  const n = punti.length;
  if (n < 2) return null;
  let sx = 0, sy = 0, sxy = 0, sxx = 0, syy = 0;
  punti.forEach(p => { sx += p.x; sy += p.y; sxy += p.x * p.y; sxx += p.x * p.x; syy += p.y * p.y; });
  const den = n * sxx - sx * sx;
  if (den === 0) return null;
  const slope = (n * sxy - sx * sy) / den;
  const intercept = (sy - slope * sx) / n;
  const rden = den * (n * syy - sy * sy);
  const r2 = rden > 0 ? Math.pow(n * sxy - sx * sy, 2) / rden : null;
  return { slope, intercept, r2 };
}
function setRmLift(i) { rmState.lift = Number(i); rmState.mvt = LIFTS_1RM[rmState.lift][1]; disegna(); }
function setRmMvtVal(v) { rmState.mvt = v; }
function setRmRigaVal(i, campo, v) { rmState.righe[i][campo] = v; }
function setRmAtleta(id) { rmState.atletaRif = id; disegna(); }

// salva la stima come "massimale stimato" nella scheda dell'atleta (cronologia + andamento)
async function salvaStima1RM() {
  const mvt = parseFloat(String(rmState.mvt).replace(",", "."));
  const punti = rmState.righe.map(r => ({ x: parseFloat(String(r.c).replace(",", ".")), y: parseFloat(String(r.v).replace(",", ".")) }))
    .filter(p => !isNaN(p.x) && !isNaN(p.y) && p.x > 0);
  const reg = regressione(punti);
  if (!reg || reg.slope === 0 || isNaN(mvt)) { alert("Serve una stima valida (almeno 2 prove)."); return; }
  const oneRM = (mvt - reg.intercept) / reg.slope;
  if (!(oneRM > 0 && isFinite(oneRM))) { alert("Stima non valida."); return; }
  const a = DEMO.atleti.find(x => x.id === rmState.atletaRif);
  if (!a) { alert("Scegli un atleta."); return; }
  const eserc = LIFTS_1RM[rmState.lift][0];
  const data = rmState.data || (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10));
  const note = "stima VBT" + (reg.r2 != null ? " · R² " + reg.r2.toFixed(2) : "");
  const btn = document.getElementById("btnSalva1rm"); if (btn) { btn.textContent = "Salvataggio…"; btn.disabled = true; }
  const ok = typeof creaMassimale === "function" ? await creaMassimale(a.id, { esercizio: eserc, kg: Math.round(oneRM), data, note }) : false;
  if (ok) { alert("Salvato: " + eserc + " " + Math.round(oneRM) + " kg nella scheda di " + a.nome + "."); disegna(); }
  else if (btn) { btn.textContent = "Salva"; btn.disabled = false; }
}

function vistaStima1RM() {
  if (!rmState.data) rmState.data = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const mvt = parseFloat(String(rmState.mvt).replace(",", "."));
  const punti = rmState.righe.map(r => ({ x: parseFloat(String(r.c).replace(",", ".")), y: parseFloat(String(r.v).replace(",", ".")) }))
    .filter(p => !isNaN(p.x) && !isNaN(p.y) && p.x > 0);
  const reg = regressione(punti);
  let oneRM = null, r2 = null;
  if (reg && reg.slope !== 0 && !isNaN(mvt)) { oneRM = (mvt - reg.intercept) / reg.slope; r2 = reg.r2; }
  const ok = oneRM != null && oneRM > 0 && isFinite(oneRM);

  const righeInput = rmState.righe.map((r, i) => `<tr>
      <td><input inputmode="numeric" value="${r.c}" placeholder="kg" oninput="setRmRigaVal(${i},'c',this.value)" onchange="disegna()" style="min-width:70px"></td>
      <td><input inputmode="decimal" value="${r.v}" placeholder="m/s" oninput="setRmRigaVal(${i},'v',this.value)" onchange="disegna()" style="min-width:70px"></td>
    </tr>`).join("");

  const perc = [100, 90, 80, 70, 60];
  const righePerc = ok ? perc.map(p => {
    const velAttesa = reg.slope * (p / 100 * oneRM) + reg.intercept;
    return `<tr><td>${p}%</td><td class="pauto">${Math.round(p / 100 * oneRM)}</td><td class="pauto">${velAttesa.toFixed(2)}</td></tr>`;
  }).join("") : "";

  const colR2 = r2 == null ? "var(--txt3)" : r2 >= 0.95 ? "var(--verde)" : r2 >= 0.9 ? "var(--giallo)" : "var(--rosso)";
  const eserc = LIFTS_1RM[rmState.lift][0];
  const atl = DEMO.atleti.find(x => x.id === rmState.atletaRif);
  const storia = atl && atl.scheda ? (atl.scheda.massimali || []).filter(m => m[0] === eserc) : [];

  return `
  <div class="card"><h3>Stima 1RM (da velocità)</h3>
    <p class="et" style="margin-top:2px">Inserisci 3-5 serie a carichi crescenti con massima intenzione e la loro velocità media. La retta carico-velocità stima l'1RM alla MVT, senza fare il massimale.</p></div>
  ${typeof bloccoComeSiFa === "function" ? bloccoComeSiFa("stima1rm") : ""}

  <div class="card">
    <label class="lab">Atleta <span style="color:var(--txt3)">(per salvare la stima e la cronologia)</span></label>
    <select onchange="setRmAtleta(this.value)" style="margin-top:6px">
      <option value="">— nessuno (solo calcolo) —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${rmState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select>
    <div class="griglia2" style="margin-top:12px">
      <div><label class="lab">Esercizio</label>
        <select onchange="setRmLift(this.value)" style="margin-top:6px">
          ${LIFTS_1RM.map((l, i) => `<option value="${i}" ${rmState.lift === i ? "selected" : ""}>${l[0]}</option>`).join("")}</select></div>
      <div><label class="lab">MVT (m/s) <span style="color:var(--txt3)">vel. all'1RM</span></label>
        <input inputmode="decimal" value="${rmState.mvt}" oninput="setRmMvtVal(this.value)" onchange="disegna()" style="margin-top:6px"></div>
    </div>
    <label class="lab" style="display:block;margin-top:12px">Data del test</label>
    <input type="date" value="${rmState.data || ""}" onchange="setRmData(this.value)" style="margin-top:6px">
  </div>

  <div class="card">
    <p class="et" style="margin-bottom:6px">Prove (carico crescente + velocità media)</p>
    <table class="ptab" style="min-width:0">
      <thead><tr><th>Carico (kg)</th><th>Vel. media (m/s)</th></tr></thead>
      <tbody>${righeInput}</tbody>
    </table>
  </div>

  <div class="card" ${ok ? 'style="border-color:rgba(124,194,67,.4)"' : ""}>
    <div class="quadri">
      <div class="q wide"><div class="k">1RM stimato</div>
        <div class="v" style="color:var(--verde)">${ok ? Math.round(oneRM) + " kg" : "—"}</div></div>
      <div class="q"><div class="k">R² (affidabilità)</div>
        <div class="v" style="color:${colR2}">${r2 != null ? r2.toFixed(2) : "—"}</div></div>
    </div>
    ${ok
      ? `<p class="et" style="margin-top:10px;margin-bottom:6px">Velocità attesa per %1RM</p>
         <table class="ptab" style="min-width:0"><thead><tr><th>%1RM</th><th>Carico (kg)</th><th>Vel. attesa (m/s)</th></tr></thead><tbody>${righePerc}</tbody></table>
         ${atl
          ? `<button class="btn" id="btnSalva1rm" style="margin-top:14px" onclick="salvaStima1RM()">💾 Salva come massimale stimato di ${atl.nome}</button>`
          : `<p class="et" style="margin-top:10px">Scegli un atleta in alto per salvare questa stima nella sua scheda (cronologia).</p>`}`
      : `<p class="et" style="margin-top:8px">Servono almeno 2 prove (meglio 3-5) con carichi diversi. R² vicino a 1 = stima affidabile.</p>`}
  </div>

  ${atl ? `<div class="card">
    <p class="et" style="margin-bottom:6px">Cronologia ${eserc} · ${atl.nome}</p>
    ${storia.length
      ? `<table class="ptab" style="min-width:0"><thead><tr><th>Data</th><th>1RM (kg)</th><th>Note</th></tr></thead>
         <tbody>${storia.map(m => `<tr><td>${m[2] || "—"}</td><td class="pauto">${m[1]}</td><td class="et" style="white-space:normal">${m[3] || ""}</td></tr>`).join("")}</tbody></table>`
      : `<p class="et">Ancora nessun massimale/stima per ${eserc}. Salva la prima!</p>`}
  </div>` : ""}`;
}

// 3) TRAINO / SLED (Morin-Samozino) — carichi per zona dal calo di velocità.
const ZONE_TRAINO = [
  [0.10, "Competenza tecnica", "Sovraccarico minimo: meccanica di sprint quasi piena"],
  [0.20, "Speed-strength", "Forza-velocità: fase di accelerazione"],
  [0.30, "Speed-strength", "Transizione verso la potenza"],
  [0.40, "Potenza", "Vicino alla potenza orizzontale massima"],
  [0.50, "Potenza (max ~)", "Massima potenza orizzontale (~ metà di V0)"],
  [0.60, "Strength-speed", "Forza orizzontale, carichi alti"],
  [0.75, "Strength / Forza", "Carichi molto pesanti: forza orizzontale pura"]
];
let trainoState = { atletaRif: "", bm: "", dist: "", data: "", righe: [{ c: "", t: "" }, { c: "", t: "" }, { c: "", t: "" }, { c: "", t: "" }, { c: "", t: "" }] };
function setTrainoData(v) { trainoState.data = v; }

function setTrainoAtleta(id) {
  trainoState.atletaRif = id;
  const a = DEMO.atleti.find(x => x.id === id);
  if (a && a.scheda && a.scheda.anagrafica && a.scheda.anagrafica.peso) trainoState.bm = String(a.scheda.anagrafica.peso);
  disegna();
}
function setTrainoVal(campo, val) { trainoState[campo] = val; }
function setTrainoRigaVal(i, campo, val) { trainoState.righe[i][campo] = val; }

function vistaTraino() {
  if (!trainoState.data) trainoState.data = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const bm = parseFloat(String(trainoState.bm).replace(",", "."));
  const dist = parseFloat(String(trainoState.dist).replace(",", "."));
  const hasDist = !isNaN(dist) && dist > 0;
  const punti = trainoState.righe.map(r => {
    const c = parseFloat(String(r.c).replace(",", "."));
    const t = parseFloat(String(r.t).replace(",", "."));
    const v = (hasDist && !isNaN(t) && t > 0) ? dist / t : null;
    return { c, t, v };
  });
  const regPunti = punti.filter(p => !isNaN(p.c) && p.v != null).map(p => ({ x: p.c, y: p.v }));
  const reg = regPunti.length >= 2 ? regressione(regPunti) : null;
  const V0 = reg ? reg.intercept : null, slope = reg ? reg.slope : null, r2 = reg ? reg.r2 : null;
  const okZone = reg && slope < 0 && V0 > 0 && hasDist;
  const colR2 = r2 == null ? "var(--txt3)" : r2 >= 0.95 ? "var(--verde)" : r2 >= 0.9 ? "var(--giallo)" : "var(--rosso)";

  const righeInput = punti.map((p, i) => `<tr>
      <td><input inputmode="numeric" value="${trainoState.righe[i].c}" placeholder="kg" oninput="setTrainoRigaVal(${i},'c',this.value)" onchange="disegna()" style="min-width:64px"></td>
      <td><input inputmode="decimal" value="${trainoState.righe[i].t}" placeholder="s" oninput="setTrainoRigaVal(${i},'t',this.value)" onchange="disegna()" style="min-width:64px"></td>
      <td class="pauto">${p.v != null ? p.v.toFixed(2) : "—"}</td>
    </tr>`).join("");

  const righeZone = okZone ? ZONE_TRAINO.map(([loss, zona, scopo]) => {
    const vT = V0 * (1 - loss), tT = dist / vT, carico = -V0 * loss / slope;
    const pctBM = (!isNaN(bm) && bm > 0) ? carico / bm * 100 : null;
    return `<tr><td>${Math.round(loss * 100)}%</td><td class="pauto">${vT.toFixed(2)}</td><td class="pauto">${tT.toFixed(2)}</td><td class="pauto">${Math.round(carico)}</td><td class="pauto">${pctBM != null ? Math.round(pctBM) + "%" : "—"}</td><td>${zona}</td><td class="et" style="white-space:normal">${scopo}</td></tr>`;
  }).join("") : "";

  return `
  <div class="card"><h3>Traino / Sled</h3>
    <p class="et" style="margin-top:2px">Metodo Morin-Samozino. Cronometra alcuni sprint sulla stessa distanza: uno senza traino (0 kg) e 1-2 con traino, a massima spinta. Da distanza e tempi il foglio stima V0 e la pendenza e calcola il carico per ogni zona.</p></div>
  ${typeof bloccoComeSiFa === "function" ? bloccoComeSiFa("traino") : ""}

  <div class="card">
    <div class="griglia2">
      <div><label class="lab">Atleta (prende il peso)</label>
        <select onchange="setTrainoAtleta(this.value)" style="margin-top:6px">
          <option value="">— a mano —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${trainoState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select></div>
      <div><label class="lab">Massa corporea (kg)</label>
        <input inputmode="decimal" value="${trainoState.bm || ""}" placeholder="es. 74" oninput="setTrainoVal('bm',this.value)" onchange="disegna()" style="margin-top:6px"></div>
    </div>
    <label class="lab" style="display:block;margin-top:12px">Distanza della prova (m) <span style="color:var(--txt3)">stessa per tutte, es. 20-30 m</span></label>
    <input inputmode="numeric" value="${trainoState.dist || ""}" placeholder="es. 20" oninput="setTrainoVal('dist',this.value)" onchange="disegna()" style="margin-top:6px">
    <label class="lab" style="display:block;margin-top:12px">Data del test</label>
    <input type="date" value="${trainoState.data || ""}" onchange="setTrainoData(this.value)" style="margin-top:6px">
  </div>

  <div class="card">
    <p class="et" style="margin-bottom:6px">Prove (includi 0 kg) — la velocità si calcola da distanza ÷ tempo</p>
    <table class="ptab" style="min-width:0">
      <thead><tr><th>Carico (kg)</th><th>Tempo (s)</th><th>Vmax (m/s)</th></tr></thead>
      <tbody>${righeInput}</tbody>
    </table>
  </div>

  <div class="card" ${okZone ? 'style="border-color:rgba(124,194,67,.4)"' : ""}>
    <div class="quadri">
      <div class="q"><div class="k">V0 (m/s)</div><div class="v" style="color:var(--verde)">${V0 != null && okZone ? V0.toFixed(2) : "—"}</div></div>
      <div class="q"><div class="k">Pendenza</div><div class="v" style="font-size:18px">${slope != null && okZone ? slope.toFixed(3) : "—"}</div></div>
      <div class="q"><div class="k">R²</div><div class="v" style="color:${colR2}">${r2 != null ? r2.toFixed(2) : "—"}</div></div>
    </div>
    ${okZone
      ? `<p class="et" style="margin-top:10px;margin-bottom:6px">Carichi per zona (dal calo di Vmax)</p>
         <div class="p-scroll"><table class="ptab pista-w"><thead><tr><th>Calo</th><th>Vmax<br>target</th><th>Tempo<br>target</th><th>Carico<br>(kg)</th><th>%BM</th><th>Zona</th><th>Scopo</th></tr></thead><tbody>${righeZone}</tbody></table></div>
         <p class="et" style="margin-top:8px">La potenza orizzontale max è tipicamente intorno al 50% di calo di Vmax. R² vicino a 1 = stima affidabile.</p>
         ${trainoState.atletaRif ? `<button class="btn btn-2" style="margin-top:12px" onclick="salvaTraino()">💾 Salva il test (V0) nella scheda</button>` : `<p class="et" style="margin-top:8px">Scegli un atleta in alto per salvare il test.</p>`}`
      : `<p class="et" style="margin-top:8px">Servono almeno il tempo senza traino (0 kg) + 1-2 carichi, la distanza e (per il %BM) il peso.</p>`}
  </div>`;
}

// 4) PROFILO FORZA-VELOCITÀ (salti) — Morin-Samozino.
let fvState = { atletaRif: "", massa: "", hFine: "", hPart: "", data: "", editId: null, righe: [{ cond: "", c: "", h: "" }, { cond: "", c: "", h: "" }, { cond: "", c: "", h: "" }, { cond: "", c: "", h: "" }, { cond: "", c: "", h: "" }, { cond: "", c: "", h: "" }] };

function setFvData(v) { fvState.data = v; }
function modificaFvSessione(id) {
  const s = (DEMO.testSessioni || []).find(x => x.id === id); if (!s) return;
  const d = s.dati || {};
  fvState.atletaRif = s.atletaId; fvState.editId = id; fvState.data = s.data;
  if (d.massa != null) fvState.massa = String(d.massa);
  if (d.hFine != null) fvState.hFine = String(d.hFine);
  if (d.hPart != null) fvState.hPart = String(d.hPart);
  if (Array.isArray(d.righe) && d.righe.length) fvState.righe = JSON.parse(JSON.stringify(d.righe));
  disegna(); window.scrollTo(0, 0);
}
function setFvAtleta(id) {
  fvState.atletaRif = id; fvState.editId = null;
  const a = DEMO.atleti.find(x => x.id === id);
  if (a && a.scheda && a.scheda.anagrafica && a.scheda.anagrafica.peso) fvState.massa = String(a.scheda.anagrafica.peso);
  // altezze anca (grande trocantere): dati fissi dell'atleta, ripescati da quelli salvati
  const ant = (DEMO.atletaAntropo && DEMO.atletaAntropo[id]) || {};
  fvState.hFine = ant.hFine != null ? String(ant.hFine) : "";
  fvState.hPart = ant.hPart != null ? String(ant.hPart) : "";
  disegna();
}
function setFvVal(campo, val) {
  fvState[campo] = val;
  // le altezze anca (trocantere) sono dati fissi: si salvano subito sull'atleta e si ripropongono ai test futuri
  if ((campo === "hFine" || campo === "hPart") && fvState.atletaRif) {
    DEMO.atletaAntropo = DEMO.atletaAntropo || {};
    const ant = DEMO.atletaAntropo[fvState.atletaRif] = DEMO.atletaAntropo[fvState.atletaRif] || {};
    const n = parseFloat(String(val).replace(",", "."));
    ant[campo] = isNaN(n) ? null : n;
    if (typeof salvaCustom === "function") salvaCustom();
  }
}
function setFvRigaVal(i, campo, val) { fvState.righe[i][campo] = val; }

// pendenza ottimale F-V (Samozino 2012), da hPO (m) e Pmax/kg (W/kg)
function soptFV(hPO, Pkg) {
  const g = 9.81;
  const big = -(Math.pow(g, 6)) * Math.pow(hPO, 6) - 18 * Math.pow(g, 3) * Math.pow(hPO, 5) * Math.pow(Pkg, 2)
    - 54 * Math.pow(hPO, 4) * Math.pow(Pkg, 4)
    + 6 * Math.sqrt(3) * Math.sqrt(2 * Math.pow(g, 3) * Math.pow(hPO, 9) * Math.pow(Pkg, 6) + 27 * Math.pow(hPO, 8) * Math.pow(Pkg, 8));
  const ss = Math.sign(big) * Math.pow(Math.abs(big), 1 / 3);
  return -(g * g) / (3 * Pkg)
    - ((-(Math.pow(g, 4)) * Math.pow(hPO, 4) - 12 * g * Math.pow(hPO, 3) * Math.pow(Pkg, 2)) / (3 * hPO * hPO * Pkg * ss))
    + ss / (3 * hPO * hPO * Pkg);
}

function vistaProfiloFV() {
  if (!fvState.data) fvState.data = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const massa = parseFloat(String(fvState.massa).replace(",", "."));
  const hFine = parseFloat(String(fvState.hFine).replace(",", "."));
  const hPart = parseFloat(String(fvState.hPart).replace(",", "."));
  const hPO = (!isNaN(hFine) && !isNaN(hPart)) ? (hFine - hPart) / 100 : null;
  const okBase = !isNaN(massa) && massa > 0 && hPO != null && hPO > 0;

  const punti = fvState.righe.map(r => {
    const c = parseFloat(String(r.c).replace(",", ".")) || 0;
    const h = parseFloat(String(r.h).replace(",", "."));
    if (!okBase || isNaN(h) || h <= 0) return { E: null, F: null, V: null, Fkg: null, P: null };
    const E = massa + c;
    const F = E * 9.81 * (1 + (h / 100) / hPO);
    const V = Math.sqrt(9.81 * (h / 100) / 2);
    return { E, F, V, Fkg: F / E, P: F * V };
  });
  const regP = punti.filter(p => p.F != null).map(p => ({ x: p.V, y: p.F }));
  const reg = regP.length >= 2 ? regressione(regP) : null;

  let F0 = null, V0 = null, Pmax = null, Pkg = null, Sfv = null, r2 = null, Sopt = null, Sfvkg = null, FVimb = null, dir = null;
  if (reg && reg.slope < 0) {
    F0 = reg.intercept; Sfv = reg.slope; V0 = -F0 / Sfv; Pmax = F0 * V0 / 4; Pkg = Pmax / massa; r2 = reg.r2;
    if (Pkg > 0) {
      Sopt = soptFV(hPO, Pkg);
      Sfvkg = Sfv / massa;
      if (Sopt) { FVimb = Math.abs(Sfvkg / Sopt - 1) * 100; dir = (Sfvkg / Sopt < 1) ? "Carenza di forza" : "Carenza di velocità"; }
    }
  }
  const ok = F0 != null && V0 > 0;

  const righeInput = punti.map((p, i) => `<tr>
      <td><input value="${(fvState.righe[i].cond || "").replace(/"/g, "&quot;")}" placeholder="es. libero" oninput="setFvRigaVal(${i},'cond',this.value)" style="min-width:90px"></td>
      <td><input inputmode="numeric" value="${fvState.righe[i].c}" placeholder="kg" oninput="setFvRigaVal(${i},'c',this.value)" onchange="disegna()" style="min-width:56px"></td>
      <td><input inputmode="decimal" value="${fvState.righe[i].h}" placeholder="cm" oninput="setFvRigaVal(${i},'h',this.value)" onchange="disegna()" style="min-width:56px"></td>
      <td class="pauto">${p.F != null ? Math.round(p.F) : "—"}</td>
      <td class="pauto">${p.V != null ? p.V.toFixed(2) : "—"}</td>
      <td class="pauto">${p.P != null ? Math.round(p.P) : "—"}</td>
    </tr>`).join("");

  const colR2 = r2 == null ? "var(--txt3)" : r2 >= 0.95 ? "var(--verde)" : r2 >= 0.9 ? "var(--giallo)" : "var(--rosso)";
  const colImb = FVimb == null ? "var(--txt3)" : FVimb <= 10 ? "var(--verde)" : FVimb <= 40 ? "var(--giallo)" : "var(--rosso)";
  const consiglio = dir == null ? ""
    : dir === "Carenza di forza"
      ? "Priorità: FORZA — squat/stacco pesanti 85-100%, oly lift, balzi caricati."
      : "Priorità: VELOCITÀ / BALISTICO — jump squat 30-50%, balzi e depth jump reattivi, sprint.";

  return `
  <div class="card"><h3>Profilo Forza-Velocità (salti)</h3>
    <p class="et" style="margin-top:2px">Da squat jump a carichi crescenti stima F0 (forza), V0 (velocità), Pmax e lo squilibrio F-V, e ti dice cosa allenare. Stessa formula dell'app My Jump. Usa lo SQUAT JUMP, non il CMJ.</p></div>
  ${typeof bloccoComeSiFa === "function" ? bloccoComeSiFa("fv") : ""}

  <div class="card">
    <div class="griglia2">
      <div><label class="lab">Atleta (peso + altezze salvate)</label>
        <select onchange="setFvAtleta(this.value)" style="margin-top:6px">
          <option value="">— a mano —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${fvState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select></div>
      <div><label class="lab">Massa corporea (kg)</label>
        <input inputmode="decimal" value="${fvState.massa || ""}" placeholder="es. 74" oninput="setFvVal('massa',this.value)" onchange="disegna()" style="margin-top:6px"></div>
    </div>
    <div class="griglia2" style="margin-top:12px">
      <div><label class="lab">Anca a FINE spinta (cm)</label>
        <input inputmode="numeric" value="${fvState.hFine || ""}" placeholder="es. 105" oninput="setFvVal('hFine',this.value)" onchange="disegna()" style="margin-top:6px"></div>
      <div><label class="lab">Anca in PARTENZA (cm)</label>
        <input inputmode="numeric" value="${fvState.hPart || ""}" placeholder="es. 70" oninput="setFvVal('hPart',this.value)" onchange="disegna()" style="margin-top:6px"></div>
    </div>
    <p class="et" style="margin-top:8px">hPO (distanza di spinta): <b style="color:var(--txt)">${hPO != null ? hPO.toFixed(2) + " m" : "—"}</b> · misura al grande trocantere (anca), da terra. Tipico 0.30-0.40 m.${fvState.atletaRif ? " Le altezze si <b>salvano</b> sull'atleta e si ripropongono ai prossimi test." : ""}</p>
    <label class="lab" style="display:block;margin-top:12px">Data del test</label>
    <input type="date" value="${fvState.data || ""}" onchange="setFvData(this.value)" style="margin-top:6px">
    ${fvState.editId ? `<p class="et" style="margin-top:10px;color:var(--blu)">✎ Stai <b>modificando</b> un profilo salvato. <button class="link-indietro" style="color:var(--txt3)" onclick="setFvAtleta(fvState.atletaRif)">annulla</button></p>` : ""}
  </div>

  <div class="card">
    <p class="et" style="margin-bottom:6px">Prove — squat jump a carico crescente (2-6). F, V e P si calcolano da soli.</p>
    <div class="p-scroll"><table class="ptab pista-w">
      <thead><tr><th>Condizione</th><th>Carico<br>agg. (kg)</th><th>Salto<br>(cm)</th><th>F (N)</th><th>V (m/s)</th><th>P (W)</th></tr></thead>
      <tbody>${righeInput}</tbody>
    </table></div>
  </div>

  <div class="card" ${ok ? 'style="border-color:rgba(124,194,67,.4)"' : ""}>
    <div class="quadri">
      <div class="q"><div class="k">F0 (N)</div><div class="v" style="color:var(--verde)">${ok ? Math.round(F0) : "—"}</div></div>
      <div class="q"><div class="k">V0 (m/s)</div><div class="v" style="color:var(--verde)">${ok ? V0.toFixed(2) : "—"}</div></div>
      <div class="q"><div class="k">Pmax (W)</div><div class="v">${ok ? Math.round(Pmax) : "—"}</div></div>
      <div class="q"><div class="k">Pmax/kg (W/kg)</div><div class="v">${ok ? Pkg.toFixed(1) : "—"}</div></div>
      <div class="q"><div class="k">Pendenza Sfv</div><div class="v" style="font-size:17px">${ok ? Sfv.toFixed(1) : "—"}</div></div>
      <div class="q"><div class="k">R²</div><div class="v" style="color:${colR2}">${r2 != null ? r2.toFixed(2) : "—"}</div></div>
    </div>
  </div>

  ${ok && FVimb != null ? `<div class="card" style="border-color:rgba(77,154,255,.4)">
    <p class="et" style="margin-bottom:8px">Squilibrio F-V → cosa allenare</p>
    <div class="quadri">
      <div class="q"><div class="k">Squilibrio F-V</div><div class="v" style="color:${colImb}">${Math.round(FVimb)}%</div></div>
      <div class="q wide"><div class="k">Direzione</div><div class="v s">${dir}</div></div>
    </div>
    <p style="font-size:14px;line-height:1.6;margin-top:10px;color:var(--txt)">${consiglio}</p>
    <p class="et" style="margin-top:8px">Squilibrio vicino a 0% = profilo già ottimale → lavora per alzare il Pmax.</p>
    ${fvState.atletaRif ? `<button class="btn btn-2" style="margin-top:12px" onclick="salvaFV()">${fvState.editId ? "💾 Aggiorna il test" : "💾 Salva il test"}</button>` : `<p class="et" style="margin-top:8px">Scegli un atleta in alto per salvare il test.</p>`}
  </div>` : `<div class="card"><p class="et">Inserisci massa, le due altezze dell'anca e almeno 2 salti a carichi diversi.</p></div>`}
  ${fvState.atletaRif && typeof bloccoSessioni === "function" ? bloccoSessioni(fvState.atletaRif, "fv", "Profili F-V salvati (tocca ✎ per modificarne uno)", "modificaFvSessione") : ""}`;
}

// 4b) DROP JUMP & RSI — reattività (Morin-Samozino / My Jump / OVR): RSI = altezza salto ÷ tempo di contatto.
let djState = { atletaRif: "at1", data: "", editId: null, righe: [
  { caduta: "20", ct: "0.16", h: "32" }, { caduta: "30", ct: "0.17", h: "36" }, { caduta: "40", ct: "0.18", h: "40" },
  { caduta: "50", ct: "0.20", h: "41" }, { caduta: "60", ct: "0.23", h: "42" }, { caduta: "", ct: "", h: "" }
] };
function setDjAtleta(id) { djState.atletaRif = id; djState.editId = null; disegna(); }
function setDjRigaVal(i, campo, val) { djState.righe[i][campo] = val; }
function setDjData(v) { djState.data = v; }
function modificaDropSessione(id) {
  const s = (DEMO.testSessioni || []).find(x => x.id === id); if (!s) return;
  djState.atletaRif = s.atletaId; djState.editId = id; djState.data = s.data;
  djState.righe = ((s.dati && s.dati.righe) || []).map(r => ({ caduta: r.caduta != null ? String(r.caduta) : "", ct: r.ct != null ? String(r.ct) : "", h: r.h != null ? String(r.h) : "" }));
  djState.righe.push({ caduta: "", ct: "", h: "" });   // riga vuota per aggiungere
  disegna(); window.scrollTo(0, 0);
}
function colRSI(r) { return r == null ? "var(--txt3)" : r < 1.5 ? "var(--rosso)" : r < 2.0 ? "var(--giallo)" : "var(--verde)"; }

// calcola per ogni riga: tempo di volo (dal salto), RSI = altezza/contatto, RSI volo/contatto
function djCalcola() {
  return djState.righe.map(r => {
    const H = parseFloat(String(r.caduta).replace(",", "."));
    const ct = parseFloat(String(r.ct).replace(",", "."));
    const h = parseFloat(String(r.h).replace(",", "."));
    const Hv = isNaN(H) ? null : H;
    if (isNaN(ct) || ct <= 0 || isNaN(h) || h <= 0) return { H: Hv, ct: null, h: null, ft: null, rsi: null, rsift: null };
    const JHm = h / 100, ft = Math.sqrt(8 * JHm / 9.81);
    return { H: Hv, ct, h, ft, rsi: JHm / ct, rsift: ft / ct };
  });
}
// prova con RSI più alto = altezza di caduta ottimale
function djBest() {
  const p = djCalcola().filter(x => x.rsi != null);
  if (!p.length) return null;
  let b = p[0]; p.forEach(x => { if (x.rsi > b.rsi) b = x; });
  return b;
}
async function salvaRSI() {
  const a = DEMO.atleti.find(x => x.id === djState.atletaRif);
  if (!a) { alert("Scegli prima un atleta."); return; }
  const best = djBest();
  if (!best) { alert("Inserisci almeno una prova valida (tempo di contatto e altezza del salto)."); return; }
  const data = djState.data || (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10));
  const nome = best.H != null ? `RSI (DJ ${best.H} cm)` : "RSI (Drop Jump)";
  // scheda completa del test (tutte le altezze) per rivederla per data
  const righe = djCalcola().filter(x => x.rsi != null).map(x => ({ caduta: x.H, ct: x.ct, h: x.h, rsi: Math.round(x.rsi * 100) / 100 }));
  const dati = { righe, bestH: best.H, bestRsi: Math.round(best.rsi * 100) / 100 };
  if (djState.editId && typeof aggiornaSessione === "function") {
    aggiornaSessione(djState.editId, dati, data);
    djState.editId = null;
    alert(`Test RSI aggiornato per ${a.nome}.`); disegna();
  } else {
    if (typeof salvaSessione === "function") salvaSessione(a.id, "dropjump", dati, data);
    if (typeof creaTest === "function") {
      const ok = await creaTest(a.id, { nome, valore: Math.round(best.rsi * 100) / 100, unita: "m/s", data });
      if (ok) { alert(`Test RSI salvato per ${a.nome} (${nome} = ${best.rsi.toFixed(2)} m/s).`); disegna(); }
    }
  }
}

function vistaDropJump() {
  if (!djState.data) djState.data = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const punti = djCalcola();
  let bestIdx = -1;
  punti.forEach((x, i) => { if (x.rsi != null && (bestIdx < 0 || x.rsi > punti[bestIdx].rsi)) bestIdx = i; });
  const best = bestIdx >= 0 ? punti[bestIdx] : null;
  const serie = punti.filter(x => x.rsi != null && x.H != null).sort((a, b) => a.H - b.H)
    .map(x => ({ label: `${x.H}`, val: Math.round(x.rsi * 100) / 100 }));

  const righeInput = punti.map((p, i) => `<tr ${i === bestIdx ? 'style="background:var(--verde-bg)"' : ""}>
      <td><input inputmode="numeric" value="${djState.righe[i].caduta}" placeholder="cm" oninput="setDjRigaVal(${i},'caduta',this.value)" onchange="disegna()" style="min-width:50px"></td>
      <td><input inputmode="decimal" value="${djState.righe[i].ct}" placeholder="0,18" oninput="setDjRigaVal(${i},'ct',this.value)" onchange="disegna()" style="min-width:60px"></td>
      <td><input inputmode="decimal" value="${djState.righe[i].h}" placeholder="cm" oninput="setDjRigaVal(${i},'h',this.value)" onchange="disegna()" style="min-width:50px"></td>
      <td class="pauto">${p.ft != null ? p.ft.toFixed(3) : "—"}</td>
      <td class="pauto" style="color:${colRSI(p.rsi)};font-weight:600">${p.rsi != null ? p.rsi.toFixed(2) : "—"}${i === bestIdx ? " ★" : ""}</td>
      <td class="pauto">${p.rsift != null ? p.rsift.toFixed(2) : "—"}</td>
    </tr>`).join("");

  return `
  <div class="card"><h3>Drop Jump & RSI</h3>
    <p class="et" style="margin-top:2px">Reattività (Morin-Samozino · My Jump · OVR): da varie altezze di caduta misuri tempo di contatto e altezza del salto. Il foglio calcola l'<b>RSI = altezza salto ÷ tempo di contatto</b> e trova l'<b>altezza di caduta ottimale</b> (RSI più alto ★).</p></div>
  ${typeof bloccoComeSiFa === "function" ? bloccoComeSiFa("dropjump") : ""}

  <div class="card">
    <label class="lab">Atleta</label>
    <select onchange="setDjAtleta(this.value)" style="margin-top:6px">
      <option value="">— a mano —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${djState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select>
    <label class="lab" style="display:block;margin-top:12px">Data del test</label>
    <input type="date" value="${djState.data || ""}" onchange="setDjData(this.value)" style="margin-top:6px">
    ${djState.editId ? `<p class="et" style="margin-top:10px;color:var(--blu)">✎ Stai <b>modificando</b> un test salvato. <button class="link-indietro" style="color:var(--txt3)" onclick="setDjAtleta(djState.atletaRif)">annulla</button></p>` : ""}
  </div>

  <div class="card">
    <p class="et" style="margin-bottom:6px">Prove — una riga per altezza di caduta. Tempo di contatto in secondi (0,18 = 180 ms). Altezza salto dal volo (My Jump / OVR).</p>
    <div class="p-scroll"><table class="ptab pista-w">
      <thead><tr><th>Caduta<br>(cm)</th><th>T. contatto<br>(s)</th><th>Salto<br>(cm)</th><th>T. volo<br>(s)</th><th>RSI<br>(m/s)</th><th>RSI<br>volo/cont.</th></tr></thead>
      <tbody>${righeInput}</tbody>
    </table></div>
    <p class="et" style="margin-top:8px">RSI = altezza salto (m) ÷ tempo di contatto (s). Rif.: &lt;1.5 scarso · 1.5–2.0 medio · 2.0–2.5 buono · &gt;2.5 ottimo.</p>
  </div>

  ${best ? `<div class="card" style="border-color:rgba(124,194,67,.4)">
    <p class="et" style="margin-bottom:8px">Migliore reattività</p>
    <div class="quadri">
      <div class="q"><div class="k">Caduta ottimale</div><div class="v" style="color:var(--verde)">${best.H != null ? best.H + " cm" : "—"}</div></div>
      <div class="q"><div class="k">RSI migliore</div><div class="v" style="color:var(--verde)">${best.rsi.toFixed(2)}</div></div>
      <div class="q"><div class="k">Salto</div><div class="v">${best.h} cm</div></div>
      <div class="q"><div class="k">T. contatto</div><div class="v">${best.ct.toFixed(2)} s</div></div>
    </div>
    ${serie.length >= 2 ? `<p class="et" style="margin:14px 0 4px">RSI per altezza di caduta</p>${chartSerie(serie)}` : ""}
    ${djState.atletaRif ? `<button class="btn btn-2" style="margin-top:12px" onclick="salvaRSI()">${djState.editId ? "💾 Aggiorna il test RSI" : "💾 Salva il test RSI (scheda completa)"}</button>` : `<p class="et" style="margin-top:10px">Scegli un atleta per salvare il test (compare nella progressione e qui sotto per data).</p>`}
  </div>` : `<div class="card"><p class="et">Inserisci almeno una prova: altezza di caduta, tempo di contatto e altezza del salto.</p></div>`}
  ${djState.atletaRif && typeof bloccoSessioni === "function" ? bloccoSessioni(djState.atletaRif, "dropjump", "Test RSI salvati (tocca ✎ per modificarne uno)", "modificaDropSessione") : ""}`;
}

// 5) ANDAMENTO — due viste separate come nell'Excel: Pista (per distanza) e Palestra (per esercizio).

// estrae {nome, val, label, iso} dalle righe della scheda in base alla categoria
function andaVoci(a, cat) {
  const s = (a && a.scheda) || {};
  if (cat === "massimali") return (s.massimali || []).map(m => ({ nome: m[0], val: Number(m[1]), label: m[2], iso: m[5] || "" }));
  if (cat === "pb") return (s.pb || []).map(p => ({ nome: p[0], val: Number(p[1]), label: p[2], iso: p[6] || "", orig: (typeof pbOrig === "function") ? pbOrig(p) : (p[7] || "gara") }));
  if (cat === "vbt") return (DEMO.vbtLog || []).filter(l => l.atletaId === a.id).map(l => ({ nome: l.esercizio, val: Number(l.vbtEseguita), label: (typeof fmtDataAnno === "function" ? fmtDataAnno(l.data) : l.data), iso: l.data || "", unita: "m/s" }));
  return (s.salti || []).map(t => ({ nome: t[0], val: Number(t[1]), label: t[3], iso: t[5] || "", unita: t[2] }));
}
function andaMetriche(a, cat) {
  const set = [];
  andaVoci(a, cat).forEach(v => { if (v.nome && !set.includes(v.nome)) set.push(v.nome); });
  return set;
}
// --- stato e dati dei due andamenti (Pista per distanza, Palestra per esercizio) ---
const DIST_ANDA = [10, 20, 30, 40, 50, 60, 80, 100, 120, 150, 180, 200, 220, 250, 280, 300, 350, 400, 500, 600, 800, 1000, 1200, 1500, 1600, 2000, 3000, 5000, 10000];
const MET_PISTA = [["tempo", "Tempo (s)"], ["volume", "Volume (m)"], ["velocita", "Vel (m/s)"]];
// voci di «Vedi nel grafico» per quell'atleta: lo storico ripetute+FC solo per il coach e solo con file dell'orologio
function _metPistaPer(atl) {
  const coach = !(typeof _fcVistaAtleta === "function" && _fcVistaAtleta());
  return (coach && atl && _fcDateAtleta(atl.id).length) ? MET_PISTA.concat([["fcstorico", "❤️ Ripetute e frequenza (storico)"]]) : MET_PISTA;
}
// FC delle ripetute di una seduta (per una distanza): [{tempo, hr(picco)}] + FC media durante le ripetute
function _andaFcTempi(atl, data, dist) {
  if (typeof _fcRipComplete !== "function") return null;
  // tutti i file di quel giorno (seduta + allenamenti in più): le ripetute di quella distanza, insieme
  const voci = _fcVoci(atl.id).filter(v => v.data === data);
  const lista = [], meds = [], picchi = [];
  voci.forEach(v => {
    const rip = _fcRipComplete(v.d, v.el).filter(r => Number(r.dist) === Number(dist));
    if (!rip.length) return;
    rip.forEach(r => { const e = v.el[r.ei]; const t = e && Array.isArray(e.tempi) ? Number(e.tempi[r.ri]) : NaN; lista.push({ tempo: t > 0 ? t : r.dur, hr: r.hrMax, usato: false }); });
    const ria = _fcRiassunto(v.d, v.el, dist);
    if (ria && ria.hrMedRip != null) meds.push(ria.hrMedRip);
    if (ria && ria.hrPiccoMed != null) picchi.push(ria.hrPiccoMed);
  });
  if (!lista.length) return null;
  const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
  return { lista, hrMed: avg(meds), hrPicco: avg(picchi) };
}
// la FC (picco) della ripetuta con quel tempo: abbino per valore (i tempi del log sono ordinati)
function _andaFcDi(m, t) { if (!m) return null; const x = m.lista.find(y => !y.usato && y.tempo != null && Math.abs(y.tempo - t) < 0.06); if (!x) return null; x.usato = true; return x.hr; }
const MET_PAL = [["serie", "Serie"], ["rep", "Rep"], ["peso", "Peso (kg)"], ["volume", "Volume (kg)"], ["rpe", "RPE"], ["vbt", "VBT (m/s)"]];
let andaPistaState = { atletaRif: "", distanza: 60, metrica: "tempo", seg: false, fk: false, fc: false, fcData: "" };
let andaPalState = { atletaRif: "", esercizio: "", metrica: "peso", kg: "" };
function _distPiuDati(id) {
  const c = _distConteggio(id);   // per numero di SEDUTE (date distinte): meglio per vedere l'andamento
  let best = null, bn = 0; Object.keys(c).forEach(d => { if (c[d] > bn) { bn = c[d]; best = Number(d); } });
  return best;
}
function setAndaPiAtleta(id) {
  andaPistaState.atletaRif = id;
  andaPistaState.seg = false; andaPistaState.fk = false; andaPistaState.fc = false; andaPistaState.fcData = "";   // nuovo atleta: riparti dalla vista tempi
  if (andaPistaState.metrica === "fcstorico" && !(id && _fcDateAtleta(id).length)) andaPistaState.metrica = "tempo";
  const dd = id ? pistaLogDistanze(id) : [];   // se la distanza scelta non ha dati per lui, vai su quella più ricca
  if (dd.length && !dd.includes(andaPistaState.distanza)) andaPistaState.distanza = _distPiuDati(id) || dd[0];
  disegna();
}
function setAndaPiDist(d) { andaPistaState.distanza = Number(d); disegna(); }
function setAndaPiMetrica(m) { andaPistaState.metrica = m; disegna(); }
function setAndaPiSeg(on) { andaPistaState.seg = (on === true || on === "true" || on === "on"); if (andaPistaState.seg) { andaPistaState.fk = false; andaPistaState.fc = false; } disegna(); }
function setAndaPiFk(on) { andaPistaState.fk = (on === true || on === "true" || on === "on"); if (andaPistaState.fk) { andaPistaState.seg = false; andaPistaState.fc = false; } disegna(); }
function setAndaPiFc(on) { andaPistaState.fc = (on === true || on === "true" || on === "on"); if (andaPistaState.fc) { andaPistaState.seg = false; andaPistaState.fk = false; } S.fcSedSel = null; disegna(); }
function setAndaPiFcData(d) { andaPistaState.fcData = d; S.fcSedSel = null; disegna(); }
// date (più recenti prima) degli allenamenti con la frequenza cardiaca caricata
// chiave = data (seduta del programma) oppure data~xN (N-esimo allenamento in più di quel giorno)
function _fcVoci(id) {
  const out = [], svAll = (DEMO.seduteSvolte && DEMO.seduteSvolte[id]) || [];
  Object.keys((DEMO.fcSedute && DEMO.fcSedute[id]) || {}).forEach(data => {
    const sv = svAll.find(x => x.data === data && x.tipo === "pista");
    out.push({ k: data, data, d: DEMO.fcSedute[id][data], el: (sv && sv.dati && sv.dati.elementi) || [], extra: false });
  });
  const perG = {};
  svAll.filter(x => x.tipo === "extra").forEach(sv => {
    const n = perG[sv.data] = (perG[sv.data] == null ? 0 : perG[sv.data] + 1);
    const d = sv.dati && sv.dati.orologio;
    if (d && d.points && d.points.length) out.push({ k: sv.data + "~x" + n, data: sv.data, d, el: (sv.dati && sv.dati.elementi) || [], extra: true, sv });
  });
  return out.sort((a, b) => a.k < b.k ? 1 : a.k > b.k ? -1 : 0);
}
function _fcVoce(id, k) { return _fcVoci(id).find(v => v.k === k) || null; }
function _fcDateAtleta(id) { return _fcVoci(id).map(v => v.k); }
// STORICO ripetute + FC (soprattutto mezzofondo): per ogni seduta col file dell'orologio, media delle
// ripetute e a che FC le ha fatte. Stesso passo con FC più bassa = più in forma.
function apriAndaFcSeduta(d) { andaPistaState.fc = true; andaPistaState.seg = false; andaPistaState.fk = false; andaPistaState.fcData = d; S.fcSedSel = null; disegna(); window.scrollTo(0, 0); }
function _andaFcStorico(atl, date, svAll, soloDist) {
  if (typeof _fcRiassunto !== "function") return "";
  const righe = date.map(k => {
    const v = _fcVoce(atl.id, k); if (!v) return null;
    const r = _fcRiassunto(v.d, v.el, soloDist);
    return r && r.n ? { d: k, r, extra: v.extra } : null;
  }).filter(Boolean);
  if (!righe.length) return "";
  const gg = k => { const d = String(k).slice(0, 10); return d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(2, 4) + (String(k).length > 10 ? " ➕" : ""); };
  if (typeof _fcVistaAtleta === "function" && _fcVistaAtleta()) {
    return `<div class="card"><p class="sez" style="margin-top:0">⏱ Le tue ripetute · storico</p>
    <div class="p-scroll"><table class="ptab" style="min-width:0"><thead><tr><th>Data</th><th>Lavoro</th><th>Media</th></tr></thead>
    <tbody>${righe.map(({ d, r }) => `<tr onclick="apriAndaFcSeduta('${d}')" style="cursor:pointer">
      <td>${gg(d)}</td><td>${r.n}×${r.dist ? r.dist : "?"}</td>
      <td class="pauto">${r.tMed != null ? "<b>" + _fcDur(r.tMed) + "</b>" : "—"}${r.passoMed != null && r.dist >= 150 ? ` <span style="font-size:11.5px;color:var(--txt3)">${_fcPassoTxt(r.passoMed)}</span>` : ""}</td></tr>`).join("")}</tbody></table></div>
    <p class="et" style="margin:6px 0 0;color:var(--txt3)">Tocca una riga per vedere l'allenamento col grafico.</p></div>`;
  }
  // confronto automatico: l'ultima seduta contro la precedente con la STESSA distanza e passo simile (±3%)
  let nota = "";
  const u = righe[0];
  const p = u.r.dist ? righe.slice(1).find(x => x.r.dist === u.r.dist && x.r.passoMed && u.r.passoMed && Math.abs(x.r.passoMed - u.r.passoMed) / u.r.passoMed <= 0.03 && x.r.hrMedRip != null) : null;
  if (p && u.r.hrMedRip != null) {
    const df = Math.round(u.r.hrMedRip - p.r.hrMedRip);
    nota = Math.abs(df) < 3 ? `Ultime ${u.r.dist} m allo stesso passo del ${gg(p.d)} con FC simile (${df > 0 ? "+" + df : df < 0 ? "−" + Math.abs(df) : "="}).`
      : df < 0 ? `<span style="color:var(--verde)">▲ Ultime ${u.r.dist} m allo stesso passo del ${gg(p.d)} con FC media <b>−${Math.abs(df)}</b> bpm: segnale di forma in crescita.</span>`
      : `<span style="color:var(--ambra,#e6a83c)">▼ Ultime ${u.r.dist} m allo stesso passo del ${gg(p.d)} con FC media <b>+${df}</b> bpm: più fatica (stanchezza, caldo, recupero?).</span>`;
  }
  return `<div class="card"><p class="sez" style="margin-top:0">❤️ Ripetute e frequenza · storico</p>
    <div class="p-scroll"><table class="ptab" style="min-width:0"><thead><tr><th>Data</th><th>Lavoro</th><th>Media</th><th>FC rip.</th><th>Recupero</th></tr></thead>
    <tbody>${righe.map(({ d, r }) => `<tr onclick="apriAndaFcSeduta('${d}')" style="cursor:pointer">
      <td>${gg(d)}</td><td>${r.n}×${r.dist ? r.dist : "?"}</td>
      <td class="pauto">${r.tMed != null ? "<b>" + _fcDur(r.tMed) + "</b>" : "—"}${r.passoMed != null && r.dist >= 150 ? `<span style="display:block;font-size:11.5px;color:var(--txt3)">${_fcPassoTxt(r.passoMed)}</span>` : ""}</td>
      <td><b style="color:var(--rosso)">${r.hrMedRip != null ? Math.round(r.hrMedRip) : "—"}</b>${r.hrPiccoMed != null ? `<span style="display:block;font-size:11.5px;color:var(--txt3)">picco ${Math.round(r.hrPiccoMed)}</span>` : ""}</td>
      <td>${r.hr1Med != null ? "1′ → " + Math.round(r.hr1Med) : "—"}${r.hrRipMed != null ? `<span style="display:block;font-size:11.5px;color:var(--txt3)">ripart. → ${Math.round(r.hrRipMed)}</span>` : ""}</td></tr>`).join("")}</tbody></table></div>
    ${nota ? `<p class="et" style="margin:8px 0 0;line-height:1.5">${nota}</p>` : ""}
    <p class="et" style="margin:6px 0 0;color:var(--txt3)">FC rip. = FC media <b>durante</b> le ripetute (sotto il picco medio). Recupero = battiti dopo 1′ e alla ripartenza. A parità di passo, se la FC scende l'atleta è più in forma. ➕ = allenamento in più. Tocca una riga per vedere la seduta col grafico.</p></div>`;
}
// corpo FREQUENZA: scegli uno degli allenamenti svolti con l'FC e la vedi coi tempi delle ripetute
function _andaFcCorpo(atl) {
  const date = _fcDateAtleta(atl.id);
  if (!date.length) return `<div class="card"><p class="et">Nessun allenamento con la <b>frequenza cardiaca</b>. Compare qui quando l'atleta carica il file dell'orologio dentro la sua seduta di pista o in un allenamento in più.</p></div>`;
  if (!date.includes(andaPistaState.fcData)) andaPistaState.fcData = date[0];
  const descr = k => {
    const v = _fcVoce(atl.id, k); if (!v) return k;
    const el = (v.el || []).filter(e => e && Array.isArray(e.tempi) && !e.misure);
    const txt = el.map(e => (e.contenuto ? e.contenuto : Array.isArray(e.scala) ? (e.blocchi || 1) + "×(" + e.scala.join("-") + ")" : (e.ripetute || (e.tempi || []).length) + "×" + e.distanza)).join(" + ");
    return (typeof fmtDataAnno === "function" ? fmtDataAnno(v.data) : v.data) + (v.extra ? " · ➕ in più" : "") + (txt ? " · " + txt : "");
  };
  const k = andaPistaState.fcData, v = _fcVoce(atl.id, k);
  const s = { id: "fc-" + atl.id + "-" + k, tipo: "pista", atletaId: atl.id, dataISO: v ? v.data : k, elementi: (v && v.el) || [] };
  // allenamento in più senza ripetute (corsa): grafico + km/passo
  const blocco = (v && v.extra && !(typeof _fcRipComplete === "function" && _fcRipComplete(v.d, v.el).length) && typeof _fcExtraBlocco === "function") ? _fcExtraBlocco(v.sv)
    : (typeof _fcSedutaBlocco === "function" ? _fcSedutaBlocco(s, { soloLettura: true, data: v ? v.d : null }) : "");
  return `<div class="card"><label class="lab">Allenamento</label>
      <select onchange="setAndaPiFcData(this.value)" style="margin-top:6px">${date.map(x => `<option value="${x}" ${x === k ? "selected" : ""}>${String(descr(x)).replace(/</g, "&lt;")}</option>`).join("")}</select></div>
    ${blocco}`;
}
// segment run / fartlek di un atleta, in ordine di data
function segLogVoci(atletaId) {
  return (DEMO.segLog || []).filter(l => l.atletaId === atletaId)
    .slice().sort((a, b) => (a.data || "") < (b.data || "") ? -1 : (a.data || "") > (b.data || "") ? 1 : 0);
}
function fkLogVoci(atletaId) {
  return (DEMO.fkLog || []).filter(l => l.atletaId === atletaId)
    .slice().sort((a, b) => (a.data || "") < (b.data || "") ? -1 : (a.data || "") > (b.data || "") ? 1 : 0);
}
// caselle "Vedi segment run / fartlek" (compaiono solo se l'atleta ne ha fatte)
function _andaSegToggle(atl) {
  const hasSeg = (DEMO.segLog || []).some(l => l.atletaId === atl.id);
  const hasFk = (DEMO.fkLog || []).some(l => l.atletaId === atl.id);
  const hasFc = _fcDateAtleta(atl.id).length > 0;
  if (!hasSeg && !hasFk && !hasFc) return "";
  return `<div class="card"><div style="display:flex;gap:18px;flex-wrap:wrap">
    ${hasSeg ? `<label class="check" style="margin:0"><input type="checkbox" ${andaPistaState.seg ? "checked" : ""} onchange="setAndaPiSeg(this.checked)"><span>🏁 Segment run</span></label>` : ""}
    ${hasFk ? `<label class="check" style="margin:0"><input type="checkbox" ${andaPistaState.fk ? "checked" : ""} onchange="setAndaPiFk(this.checked)"><span>🔀 Fartlek</span></label>` : ""}
    ${hasFc ? `<label class="check" style="margin:0"><input type="checkbox" ${andaPistaState.fc ? "checked" : ""} onchange="setAndaPiFc(this.checked)"><span>❤️ Frequenza</span></label>` : ""}
  </div></div>`;
}
// corpo andamento FARTLEK: distanza totale (e veloce) nel tempo
function _andaFkCorpo(atl) {
  const voci = fkLogVoci(atl.id);
  if (!voci.length) return `<div class="card"><p class="et">Nessun <b>fartlek</b> registrato. Compaiono qui quando si chiude una seduta con un lavoro «🔀 fartlek».</p></div>`;
  const dl = d => typeof fmtDataAnno === "function" ? fmtDataAnno(d) : d;
  const serie = voci.map(v => ({ label: dl(v.data), val: v.totale }));
  return `<div class="card">
    <p class="et" style="margin-bottom:6px">🔀 Fartlek · distanza totale (più alto = meglio)</p>
    ${_variazionePeriodo(serie, "velocita", atl)}
    ${voci.length >= 2 ? chartSerie(serie) : ""}
    <div class="p-scroll"><table class="ptab" style="margin-top:10px"><thead><tr><th>Data</th><th>Blocchi</th><th>Veloce (m)</th><th>Totale</th></tr></thead>
      <tbody>${voci.map(v => `<tr><td>${dl(v.data)}</td><td class="pauto">${v.nBlocchi}</td><td class="pauto">${v.veloce != null ? v.veloce.toLocaleString("it-IT") : "—"}</td><td class="pauto"><b>${(v.totale || 0).toLocaleString("it-IT")} m</b></td></tr>`).join("")}</tbody></table></div>
  </div>`;
}
// corpo andamento SEGMENT RUN: raggruppate per durata (sec), grafico distanza totale + tabella metri per intervallo
function _andaSegCorpo(atl) {
  const voci = segLogVoci(atl.id);
  if (!voci.length) return `<div class="card"><p class="et">Nessuna <b>segment run</b> registrata. Compaiono qui quando si chiude una seduta con un lavoro «🏁 segment run» (corri a tempo, segni i metri).</p></div>`;
  const dl = d => typeof fmtDataAnno === "function" ? fmtDataAnno(d) : d;
  const byDur = {};
  voci.forEach(v => { (byDur[v.segSec] = byDur[v.segSec] || []).push(v); });
  return Object.keys(byDur).sort((a, b) => Number(a) - Number(b)).map(dur => {
    const lista = byDur[dur];
    const serie = lista.map(v => ({ label: dl(v.data), val: v.totale }));
    return `<div class="card">
      <p class="et" style="margin-bottom:6px">🏁 Segment run · <b>${dur}s</b> per intervallo · distanza totale (più alto = meglio)</p>
      ${_variazionePeriodo(serie, "velocita", atl)}
      ${lista.length >= 2 ? chartSerie(serie) : ""}
      <div class="p-scroll"><table class="ptab" style="margin-top:10px"><thead><tr><th>Data</th><th>Intervalli</th><th>Metri per intervallo</th><th>Totale</th></tr></thead>
        <tbody>${lista.map(v => `<tr><td>${dl(v.data)}</td><td class="pauto">${v.intervalli}×${dur}s</td><td class="et" style="white-space:normal;min-width:120px">${(v.misure || []).join(" · ")}</td><td class="pauto"><b>${(v.totale || 0).toLocaleString("it-IT")} m</b></td></tr>`).join("")}</tbody></table></div>
    </div>`;
  }).join("");
}
function setAndaPaAtleta(id) { andaPalState.atletaRif = id; andaPalState.esercizio = ""; andaPalState.kg = ""; disegna(); }
function setAndaPaEs(e) { andaPalState.esercizio = e; andaPalState.kg = ""; disegna(); }
function setAndaPaMetrica(m) { andaPalState.metrica = m; disegna(); }
function setAndaPaKg(v) { andaPalState.kg = v; disegna(); }

// sedute in pista alla distanza scelta (da DEMO.pistaLog) — UNA riga per DATA (stessa seduta):
// se in un giorno ci sono più blocchi alla stessa distanza, media dei tempi/velocità e volume sommato.
function pistaLogVoci(atletaId, distanza) {
  const rows = (DEMO.pistaLog || []).filter(l => l.atletaId === atletaId && Number(l.distanza) === Number(distanza));
  const byDate = {};
  rows.forEach(r => {
    const g = byDate[r.data] = byDate[r.data] || { data: r.data, distanza: Number(distanza), _v: [], tempi: [], vol: 0 };
    if (r.extra) g.extra = true; else g.prog = true;
    if (Array.isArray(r.tempi) && r.tempi.length) r.tempi.forEach(t => g.tempi.push(Number(t)));
    else if (r.tempo != null) g.tempi.push(Number(r.tempo));   // sedute vecchie senza tempi[]: uso la media già salvata
    if (r.velocita != null) g._v.push(Number(r.velocita));
    g.vol += (r.volume || 0);
  });
  const media = a => a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length * 100) / 100 : null;
  return Object.keys(byDate).map(k => {
    const g = byDate[k];
    const tempi = g.tempi.slice().sort((a, b) => a - b);   // crescente: il primo è il più veloce
    const best = tempi.length ? tempi[0] : null;
    const somma = tempi.length ? Math.round(tempi.reduce((s, x) => s + x, 0) * 100) / 100 : null;
    const med = media(g.tempi);
    return { data: g.data, distanza: g.distanza, tempi, best, media: med, somma, n: tempi.length, tempo: med, velocita: media(g._v), volume: g.vol || null, extra: !!g.extra, soloExtra: !!g.extra && !g.prog };
  }).sort((a, b) => (a.data || "") < (b.data || "") ? -1 : (a.data || "") > (b.data || "") ? 1 : 0);
}
// quante SEDUTE distinte (date) hanno dati per ogni distanza, per un atleta
function _distConteggio(id) {
  const m = {}; (DEMO.pistaLog || []).filter(l => l.atletaId === id).forEach(l => { const d = Number(l.distanza); (m[d] = m[d] || new Set()).add(l.data); });
  const out = {}; Object.keys(m).forEach(d => out[d] = m[d].size); return out;
}
// distanze che hanno almeno un dato (per marcare il menu a tendina)
function pistaLogDistanze(atletaId) {
  const set = [];
  (DEMO.pistaLog || []).filter(l => l.atletaId === atletaId).forEach(l => { const d = Number(l.distanza); if (!set.includes(d)) set.push(d); });
  return set.sort((a, b) => a - b);
}
// esercizi registrati in palestra (da DEMO.vbtLog)
function palLogEsercizi(atletaId) {
  const set = [];
  (DEMO.vbtLog || []).filter(l => l.atletaId === atletaId).forEach(l => { if (!set.includes(l.esercizio)) set.push(l.esercizio); });
  return set;
}
function palLogVoci(atletaId, esercizio) {
  return (DEMO.vbtLog || []).filter(l => l.atletaId === atletaId && l.esercizio === esercizio)
    .slice().sort((a, b) => (a.data || "") < (b.data || "") ? -1 : (a.data || "") > (b.data || "") ? 1 : 0);
}
// blocco Sedute / Media / Max / Min come nell'Excel
function statBlocco(vals, fmt) {
  const v = vals.filter(x => x != null && !isNaN(x));
  const n = v.length;
  const f = fmt || (x => Math.abs(x) >= 100 ? String(Math.round(x)) : (Math.round(x * 100) / 100).toString());
  const cells = [["Sedute", String(n)], ["Media", n ? f(v.reduce((s, x) => s + x, 0) / n) : "—"],
    ["Max", n ? f(Math.max(...v)) : "—"], ["Min", n ? f(Math.min(...v)) : "—"]];
  return `<div style="display:flex;gap:8px;margin:12px 0 4px">${cells.map(([l, val]) =>
    `<div style="flex:1;background:var(--card2);border-radius:12px;padding:10px 4px;text-align:center">
      <p class="et" style="margin:0 0 2px">${l}</p><b style="font-size:16px">${val}</b></div>`).join("")}</div>`;
}

function chartSerie(punti) {
  const n = punti.length;
  if (!n) return `<p class="et">Nessun dato per questa voce.</p>`;
  const vals = punti.map(p => p.val);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (min === max) { min -= Math.abs(min * 0.05) || 1; max += Math.abs(max * 0.05) || 1; }
  const W = 340, H = 170, padL = 34, padR = 8, padT = 10, padB = 30;
  const x = i => padL + (W - padL - padR) * (n <= 1 ? 0.5 : i / (n - 1));
  const y = v => (H - padB) - (H - padT - padB) * ((v - min) / (max - min));
  const fmt = v => Math.abs(v) >= 100 ? String(Math.round(v)) : (Math.round(v * 100) / 100).toString();
  const yl = [min, (min + max) / 2, max].map(v =>
    `<line x1="${padL}" y1="${y(v).toFixed(1)}" x2="${W - padR}" y2="${y(v).toFixed(1)}" stroke="#2c2c34"/><text x="2" y="${(y(v) + 3).toFixed(1)}" fill="#76756f" font-size="9">${fmt(v)}</text>`).join("");
  const step = Math.max(1, Math.ceil(n / 6));
  const xl = punti.map((p, i) => (i % step === 0 || i === n - 1)
    ? `<text x="${x(i).toFixed(1)}" y="${H - 8}" fill="#76756f" font-size="8" text-anchor="middle">${(p.label || "").split(" ").slice(0, 2).join(" ")}</text>` : "").join("");
  const line = n > 1 ? `<polyline points="${punti.map((p, i) => `${x(i).toFixed(1)},${y(p.val).toFixed(1)}`).join(" ")}" fill="none" stroke="#4d9aff" stroke-width="2"/>` : "";
  const dots = punti.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.val).toFixed(1)}" r="3" fill="#4d9aff"/>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">${yl}${xl}${line}${dots}</svg>`;
}

// ANDAMENTO PISTA — per distanza (Tempo / Volume / Vel), si compila dalle sedute di pista
// formatta un tempo di pista: mm:ss.cc per i mezzofondisti o per i tempi lunghi (≥60s), altrimenti secondi.cc
// tempo in 3 fasce: < 60 s → secondi (7.05) · < 60 min → minuti (m:ss[.cc]) · ≥ 60 min → ore (h:mm:ss)
function fmtTempoPista(sec, atleta) {
  if (sec == null || sec === "" || isNaN(Number(sec))) return "—";
  sec = Number(sec);
  if (sec < 60) return sec.toFixed(2);                       // secondi (velocità, ripetute brevi)
  const cc = Math.round(sec * 100) % 100;
  let tot = Math.floor(Math.round(sec * 100) / 100);
  const h = Math.floor(tot / 3600); tot -= h * 3600;
  const m = Math.floor(tot / 60), s = tot % 60;
  if (h > 0) return h + ":" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");   // ore (lunghi ≥ 60′)
  return m + ":" + String(s).padStart(2, "0") + (cc ? "." + String(cc).padStart(2, "0") : "");  // minuti (m:ss)
}
// indicatore di VARIAZIONE nel periodo: dal primo all'ultimo valore, delta + %, con colore (verde = meglio)
function _variazionePeriodo(serie, met, atl) {
  const v = serie.filter(s => s.val != null && !isNaN(s.val));
  if (v.length < 2) return `<p class="et" style="margin:2px 0 8px;color:var(--txt3)">Serve almeno una <b>seconda</b> seduta a questa distanza per vedere la variazione.</p>`;
  const primo = v[0].val, ultimo = v[v.length - 1].val, delta = ultimo - primo;
  const bassaMeglio = (met === "tempo");
  const uguale = Math.abs(delta) < (met === "tempo" ? 0.005 : 0.01);
  const migliorato = uguale ? false : (bassaMeglio ? delta < 0 : delta > 0);
  const pct = primo ? Math.abs(delta / primo * 100) : 0;
  const fmtV = x => met === "tempo" ? (typeof fmtTempoPista === "function" ? fmtTempoPista(x, atl) : x) : (Math.round(x * 100) / 100);
  const dstr = met === "tempo" ? Math.abs(delta).toFixed(2) + " s" : String(Math.round(Math.abs(delta) * 100) / 100);
  // All'ATLETA non mostriamo "peggioramento" in rosso: testo tranquillo (evita ansia da prestazione). Il miglioramento resta verde.
  const atleta = (typeof S !== "undefined" && S.utente && S.utente.ruolo === "atleta");
  let col, etichetta;
  if (uguale) { col = "var(--txt2)"; etichetta = "stabile"; }
  else if (migliorato) { col = "var(--verde)"; etichetta = "▼ migliorato " + dstr + " (" + pct.toFixed(1) + "%)"; }
  else if (atleta) {
    col = "var(--txt2)";
    etichetta = (met === "tempo")
      ? "in tenuta · tempi leggermente più lenti (normale, può dipendere dal carico o dalla fase)"
      : "in tenuta · valori leggermente più bassi (normale, può dipendere dal carico)";
  } else { col = "var(--rosso)"; etichetta = "▲ peggiorato " + dstr + " (" + pct.toFixed(1) + "%)"; }
  return `<div style="background:var(--card2);border-radius:12px;padding:10px 12px;margin:2px 0 10px">
    <p class="et" style="margin:0 0 2px">Variazione nel periodo · ${v.length} sedute</p>
    <p style="margin:0;font-size:15px"><b>${fmtV(primo)}</b> → <b>${fmtV(ultimo)}</b> &nbsp; <b style="color:${col}">${etichetta}</b></p>
  </div>`;
}
// corpo comune (usato da coach e atleta): variazione + statistiche + grafico + tabella per una distanza
// grafico a DUE linee per i tempi di pista: 🔵 più veloce (best) e 🔴 media
function _chartPista2(voci, atl) {
  const n = voci.length;
  const blue = voci.map(v => v.best), red = voci.map(v => v.media);
  const all = blue.concat(red).filter(x => x != null && !isNaN(x));
  if (all.length < 2) return "";
  let min = Math.min.apply(null, all), max = Math.max.apply(null, all);
  if (min === max) { min -= Math.abs(min * 0.05) || 0.1; max += Math.abs(max * 0.05) || 0.1; }
  const W = 340, H = 184, padL = 36, padR = 8, padT = 16, padB = 32;
  const dl = d => typeof fmtDataAnno === "function" ? fmtDataAnno(d) : d;
  const x = i => padL + (W - padL - padR) * (n <= 1 ? 0.5 : i / (n - 1));
  const y = v => (H - padB) - (H - padT - padB) * ((v - min) / (max - min));
  const fmt = v => Math.abs(v) >= 100 ? String(Math.round(v)) : (Math.round(v * 100) / 100).toString();
  const yl = [min, (min + max) / 2, max].map(v => `<line x1="${padL}" y1="${y(v).toFixed(1)}" x2="${W - padR}" y2="${y(v).toFixed(1)}" stroke="#2c2c34"/><text x="2" y="${(y(v) + 3).toFixed(1)}" fill="#76756f" font-size="9">${fmt(v)}</text>`).join("");
  const step = Math.max(1, Math.ceil(n / 6));
  const xl = voci.map((v, i) => (i % step === 0 || i === n - 1) ? `<text x="${x(i).toFixed(1)}" y="${H - 8}" fill="#76756f" font-size="8" text-anchor="middle">${String(dl(v.data)).split(" ").slice(0, 2).join(" ")}</text>` : "").join("");
  const poly = (arr, col) => n > 1 ? `<polyline points="${arr.map((val, i) => val == null ? null : `${x(i).toFixed(1)},${y(val).toFixed(1)}`).filter(Boolean).join(" ")}" fill="none" stroke="${col}" stroke-width="2"/>` : "";
  const dots = (arr, col) => arr.map((val, i) => val == null ? "" : `<circle cx="${x(i).toFixed(1)}" cy="${y(val).toFixed(1)}" r="3" fill="${col}"/>`).join("");
  const legend = `<text x="${padL}" y="11" font-size="9.5" fill="#4d9aff">● più veloce</text><text x="${padL + 80}" y="11" font-size="9.5" fill="#e05a5a">● media</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">${yl}${xl}${poly(red, "#e05a5a")}${poly(blue, "#4d9aff")}${dots(red, "#e05a5a")}${dots(blue, "#4d9aff")}${legend}</svg>`;
}
function _andaPistaCorpo(atl, dist, met) {
  if (met === "fcstorico") {
    const svAll = (DEMO.seduteSvolte && DEMO.seduteSvolte[atl.id]) || [];
    const st = _andaFcStorico(atl, _fcDateAtleta(atl.id), svAll, dist);
    return st || `<div class="card"><p class="et">Nessuna seduta con il file dell'orologio sui <b>${dist} m</b>. Scegli un'altra distanza.</p></div>`;
  }
  const voci = pistaLogVoci(atl.id, dist);
  const metLbl = (MET_PISTA.find(m => m[0] === met) || MET_PISTA[0])[1];
  const disp = pistaLogDistanze(atl.id);
  if (!voci.length) return `<div class="card"><p class="et">Nessuna seduta sui <b>${dist} m</b>${disp.length ? ` · distanze con i tuoi dati: <b>${disp.join(", ")} m</b> (scegli una di quelle)` : " — i dati compaiono quando chiudi le sedute di pista segnando i tempi delle ripetute"}.</p></div>`;
  const dl = d => typeof fmtDataAnno === "function" ? fmtDataAnno(d) : d;

  // TEMPI: doppia linea (più veloce + media), tabella con i tempi di ogni ripetuta, media e somma, commento per entrambe le linee
  if (met === "tempo") {
    const conFc = !(typeof _fcVistaAtleta === "function" && _fcVistaAtleta()) && voci.some(v => _andaFcTempi(atl, v.data, dist));
    const fcTag = hr => hr != null ? ` <span style="color:var(--rosso);font-size:11.5px">(${hr})</span>` : "";
    const serieBest = voci.map(v => ({ label: dl(v.data), val: v.best }));
    const serieMedia = voci.map(v => ({ label: dl(v.data), val: v.media }));
    return `<div class="card">
      <p class="et" style="margin-bottom:6px">Tempi · ${dist} m · più in basso = meglio · <span style="color:#4d9aff">🔵 più veloce</span> · <span style="color:#e05a5a">🔴 media</span></p>
      <p style="font-weight:600;font-size:13px;margin:4px 0 0;color:#4d9aff">🔵 Tempo più veloce</p>
      ${_variazionePeriodo(serieBest, "tempo", atl)}
      <p style="font-weight:600;font-size:13px;margin:4px 0 0;color:#e05a5a">🔴 Media dei tempi</p>
      ${_variazionePeriodo(serieMedia, "tempo", atl)}
      ${voci.length >= 2 ? _chartPista2(voci, atl) : `<p class="et" style="color:var(--txt3)">Il grafico compare dalla 2ª seduta.</p>`}
      <div class="p-scroll"><table class="ptab" style="margin-top:10px"><thead><tr><th>Data</th><th>Tempi ripetute</th><th style="color:#4d9aff">Migliore</th><th style="color:#e05a5a">Media</th><th>Somma</th><th>Vol (m)</th>${conFc ? "<th>FC media</th>" : ""}</tr></thead>
        <tbody>${voci.map(v => { const m = conFc ? _andaFcTempi(atl, v.data, dist) : null; const hrBest = m && v.best != null ? (m.lista.find(y => Math.abs(y.tempo - v.best) < 0.06) || {}).hr : null; return `<tr>
          <td>${dl(v.data)}${v.extra ? `<span style="display:block;font-size:11px;color:var(--verde)">➕ in più</span>` : ""}</td>
          <td class="et" style="white-space:normal;min-width:120px">${(v.tempi || []).map(t => fmtTempoPista(t, atl) + (m ? fcTag(_andaFcDi(m, t)) : "")).join(" · ") || "—"}</td>
          <td class="pauto" style="color:#4d9aff">${v.best != null ? fmtTempoPista(v.best, atl) + fcTag(hrBest) : "—"}</td>
          <td class="pauto" style="color:#e05a5a">${v.media != null ? fmtTempoPista(v.media, atl) : "—"}</td>
          <td class="pauto">${v.somma != null ? fmtTempoPista(v.somma, atl) : "—"}</td>
          <td>${v.volume != null ? v.volume : "—"}</td>${conFc ? `<td>${m && m.hrMed != null ? `<b style="color:var(--rosso)">${m.hrMed}</b>${m.hrPicco != null ? `<span style="display:block;font-size:11.5px;color:var(--txt3)">picco ${m.hrPicco}</span>` : ""}` : "—"}</td>` : ""}</tr>`; }).join("")}</tbody></table></div>
      ${conFc ? `<p class="et" style="margin:6px 0 0;color:var(--txt3)"><span style="color:var(--rosso)">(169)</span> = FC di picco di quella ripetuta (dal file dell'orologio) · FC media = media <b>durante</b> le ripetute.</p>` : ""}
      ${voci.some(v => v.extra) ? `<p class="et" style="margin:4px 0 0;color:var(--txt3)"><span style="color:var(--verde)">➕ in più</span> = ripetute di un allenamento in più segnato dall'atleta.</p>` : ""}
    </div>${typeof _recapPistaBody === "function" ? _recapPistaBody(atl, dist) : ""}`;
  }

  // altre metriche (volume / velocità): linea singola, come prima
  const serie = voci.map(v => ({ label: dl(v.data), val: Number(v[met]) }));
  return `<div class="card">
      <p class="et" style="margin-bottom:2px">${metLbl} · ${dist} m</p>
      ${_variazionePeriodo(serie, met, atl)}
      ${statBlocco(serie.map(s => s.val), null)}
      ${voci.length >= 2 ? chartSerie(serie) : ""}
      <table class="ptab" style="min-width:0;margin-top:10px"><thead><tr><th>Data</th><th>Migliore</th><th>Media</th><th>Vol (m)</th><th>Vel</th></tr></thead>
        <tbody>${voci.map(v => `<tr><td>${dl(v.data)}</td><td class="pauto">${v.best != null ? fmtTempoPista(v.best, atl) : "—"}</td><td class="pauto">${v.media != null ? fmtTempoPista(v.media, atl) : "—"}</td><td>${v.volume != null ? v.volume : "—"}</td><td>${v.velocita != null ? Number(v.velocita).toFixed(2) : "—"}</td></tr>`).join("")}</tbody></table>
    </div>`;
}
// selettori distanza/metrica (condivisi). soloConDati=true → mostra solo le distanze con dati (per l'atleta)
function _andaPistaSelettori(atl, dist, met, soloConDati) {
  const cnt = _distConteggio(atl.id);
  const distanze = soloConDati ? DIST_ANDA.filter(d => cnt[d]) : DIST_ANDA;
  const opt = d => `<option value="${d}" ${dist === d ? "selected" : ""}>${d}${cnt[d] ? " · " + cnt[d] + (cnt[d] === 1 ? " seduta" : " sedute") : ""}</option>`;
  return `<div class="card"><div class="griglia2">
      <div><label class="lab">Distanza (m)</label>
        <select onchange="setAndaPiDist(this.value)" style="margin-top:6px">${distanze.length ? distanze.map(opt).join("") : `<option value="">—</option>`}</select></div>
      <div><label class="lab">Vedi nel grafico</label>
        <select onchange="setAndaPiMetrica(this.value)" style="margin-top:6px">${_metPistaPer(atl).map(([k, l]) => `<option value="${k}" ${met === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    </div></div>`;
}
function vistaAndamentoPista() {
  const atl = DEMO.atleti.find(x => x.id === andaPistaState.atletaRif);
  const dist = andaPistaState.distanza, met = andaPistaState.metrica;
  return `
  <div class="card"><h3>Andamento Pista</h3>
    <p class="et" style="margin-top:2px">Scegli atleta e distanza: vedi la <b>variazione dei tempi nel periodo</b>, con grafico e tabella seduta per seduta. Si compila da solo dalla Pista.</p></div>
  <div class="card">
    <label class="lab">Atleta</label>
    <select onchange="setAndaPiAtleta(this.value)" style="margin-top:6px">
      <option value="">— scegli —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${andaPistaState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select>
  </div>
  ${!atl ? `<div class="card"><p class="et">Scegli un atleta.</p></div>`
    : _andaSegToggle(atl) + (andaPistaState.fc ? _andaFcCorpo(atl) : andaPistaState.fk ? _andaFkCorpo(atl) : andaPistaState.seg ? _andaSegCorpo(atl) : _andaPistaSelettori(atl, dist, met, false) + _andaPistaCorpo(atl, dist, met))}`;
}
// vista per l'ATLETA: il suo andamento (nessun selettore atleta, solo distanze con i suoi dati)
function vistaAndamentoAtleta() {
  const atl = (typeof atletaCorrente === "function") ? atletaCorrente() : null;
  if (!atl) return `<div class="card"><p class="et">Nessun dato disponibile.</p></div>`;
  if (andaPistaState.atletaRif !== atl.id) {   // aggancia a sé + scegli una distanza con dati
    andaPistaState.atletaRif = atl.id;
    const dd = pistaLogDistanze(atl.id);
    if (dd.length && !dd.includes(andaPistaState.distanza)) andaPistaState.distanza = _distPiuDati(atl.id) || dd[0];
  }
  const dist = andaPistaState.distanza, met = andaPistaState.metrica;
  const disp = pistaLogDistanze(atl.id);
  return `
  <div class="card"><h3>📈 Il mio andamento</h3>
    <p class="et" style="margin-top:2px">Come cambiano i tuoi tempi in pista, seduta per seduta. Scegli la distanza e cosa vedere nel grafico.</p></div>
  ${(!disp.length && !(DEMO.segLog || []).some(l => l.atletaId === atl.id) && !(DEMO.fkLog || []).some(l => l.atletaId === atl.id) && !_fcDateAtleta(atl.id).length)
    ? `<div class="card"><p class="et">Ancora nessun tempo registrato. Compaiono qui quando chiudi le sedute di pista segnando i tempi delle ripetute.</p></div>`
    : _andaSegToggle(atl) + (andaPistaState.fc ? _andaFcCorpo(atl) : andaPistaState.fk ? _andaFkCorpo(atl) : andaPistaState.seg ? _andaSegCorpo(atl) : _andaPistaSelettori(atl, dist, met, true) + _andaPistaCorpo(atl, dist, met))}`;
}

// ANDAMENTO PALESTRA — per esercizio (Serie/Rep/Peso/Volume/RPE/VBT), si compila dalle sedute di palestra
function vistaAndamentoPalestra() {
  const atl = DEMO.atleti.find(x => x.id === andaPalState.atletaRif);
  const esercizi = atl ? palLogEsercizi(atl.id) : [];
  if (atl && !andaPalState.esercizio && esercizi.length) andaPalState.esercizio = esercizi[0];
  const es = andaPalState.esercizio, met = andaPalState.metrica;
  const metLbl = (MET_PAL.find(m => m[0] === met) || MET_PAL[2])[1];
  const voci = atl && es ? palLogVoci(atl.id, es) : [];
  // carico (kg) di ogni voce, e filtro kg — attivo SOLO per la metrica VBT (confronto m/s allo stesso peso)
  const kgDi = v => (v.peso != null ? v.peso : (v.carico != null ? v.carico : null));
  const kgList = [...new Set(voci.map(kgDi).filter(x => x != null))].sort((a, b) => a - b);
  if (andaPalState.kg !== "" && !kgList.some(k => String(k) === String(andaPalState.kg))) andaPalState.kg = "";  // esercizio cambiato
  const kgSel = met === "vbt" ? andaPalState.kg : "";
  const vociF = (kgSel !== "" && kgSel != null) ? voci.filter(v => String(kgDi(v)) === String(kgSel)) : voci;
  const campo = met === "vbt" ? "vbtEseguita" : met;
  const serie = vociF.map(v => {
    let raw = v[campo]; if (raw == null && met === "peso") raw = v.carico;
    return { label: typeof fmtDataAnno === "function" ? fmtDataAnno(v.data) : v.data, val: Number(raw) };
  }).filter(s => !isNaN(s.val));

  return `
  <div class="card"><h3>Andamento Palestra</h3>
    <p class="et" style="margin-top:2px">Scegli un esercizio: seduta per seduta Serie, Rep, Peso, Volume (kg), RPE e VBT, col grafico della metrica che scegli. Si compila da solo dalla Palestra.</p></div>

  <div class="card">
    <label class="lab">Atleta</label>
    <select onchange="setAndaPaAtleta(this.value)" style="margin-top:6px">
      <option value="">— scegli —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${andaPalState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select>
    ${atl && esercizi.length ? `<div class="griglia2" style="margin-top:12px">
      <div><label class="lab">Esercizio</label>
        <select onchange="setAndaPaEs(this.value)" style="margin-top:6px">${esercizi.map(e => `<option ${es === e ? "selected" : ""}>${e}</option>`).join("")}</select></div>
      <div><label class="lab">Vedi nel grafico</label>
        <select onchange="setAndaPaMetrica(this.value)" style="margin-top:6px">${MET_PAL.map(([k, l]) => `<option value="${k}" ${met === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    </div>
    ${met === "vbt" ? (kgList.length ? `<div style="margin-top:12px"><label class="lab">Carico (kg) — confronta la velocità allo stesso peso</label>
      <select onchange="setAndaPaKg(this.value)" style="margin-top:6px">
        <option value="">Tutti i carichi</option>${kgList.map(k => `<option value="${k}" ${String(andaPalState.kg) === String(k) ? "selected" : ""}>${k} kg</option>`).join("")}</select></div>`
      : `<p class="et" style="margin-top:10px;color:var(--txt3)">Per la VBT servono i pesi usati: compaiono quando l'atleta chiude le sedute segnando i kg.</p>`) : ""}` : ""}
  </div>

  ${!atl ? `<div class="card"><p class="et">Scegli un atleta.</p></div>`
    : !esercizi.length ? `<div class="card"><p class="et">Nessun esercizio registrato per ${atl.nome}. I dati compaiono man mano che chiudi le sedute di palestra.</p></div>`
    : `<div class="card">
        <p class="et" style="margin-bottom:2px">${metLbl} · ${es} · ${atl.nome}${met === "vbt" && kgSel !== "" ? ` · <b>${kgSel} kg</b>` : ""}</p>
        ${met === "vbt" && kgSel === "" && kgList.length > 1 ? `<p class="et" style="margin:0 0 6px;color:var(--txt3)">Scegli un carico qui sopra per vedere la velocità allo stesso peso nel tempo (a pesi diversi la m/s non è confrontabile).</p>` : ""}
        ${statBlocco(serie.map(s => s.val))}
        ${chartSerie(serie)}
        <table class="ptab" style="min-width:0;margin-top:10px"><thead><tr><th>Data</th><th>Ser</th><th>Rep</th><th>Peso</th><th>Vol</th><th>RPE</th><th>VBT</th></tr></thead>
          <tbody>${vociF.map(v => `<tr><td>${typeof fmtDataAnno === "function" ? fmtDataAnno(v.data) : v.data}</td><td>${v.serie != null ? v.serie : "—"}</td><td>${v.rep != null ? v.rep : "—"}</td><td class="pauto">${v.peso != null ? v.peso : (v.carico != null ? v.carico : "—")}</td><td>${v.volume != null ? v.volume : "—"}</td><td>${v.rpe != null ? v.rpe : "—"}</td><td>${v.vbtEseguita != null ? Number(v.vbtEseguita).toFixed(2) : "—"}</td></tr>`).join("")}</tbody></table>
      </div>
      ${typeof _recapPalBody === "function" ? _recapPalBody(atl.id, es) : ""}`}`;
}

// ============================================================================
//  RECAP PALESTRA — atleta + esercizio: carichi, velocità VBT, stima 1RM e potenza,
//  con spiegazione e "sta migliorando?" per ogni dimensione. Si basa su DEMO.vbtLog.
//  Si mostra IN FONDO al Monitoraggio Palestra (Andamento Palestra), solo allenatore.
// ============================================================================

function _rpWin(arr) {   // divide una serie (ordinata nel tempo) in finestra INIZIALE e RECENTE
  const n = arr.length; if (!n) return { early: [], recent: [] };
  if (n < 6) return { early: [arr[0]], recent: [arr[n - 1]] };
  const k = Math.ceil(n / 3);
  return { early: arr.slice(0, k), recent: arr.slice(n - k) };
}
function _rpAvg(a) { const v = (a || []).filter(x => x != null && !isNaN(x)); return v.length ? v.reduce((p, c) => p + Number(c), 0) / v.length : null; }
function _rpVerdict(early, recent, soglia) {   // soglia = % oltre cui si considera un vero cambiamento
  if (early == null || recent == null) return { dir: "na" };
  const d = recent - early, pct = early !== 0 ? d / Math.abs(early) * 100 : (d > 0 ? 100 : 0);
  const s = soglia != null ? soglia : 3;
  return { dir: pct > s ? "up" : (pct < -s ? "down" : "flat"), delta: d, pct: pct };
}
function _recapMvt(es) {   // velocità all'1RM (MVT) per l'esercizio, dalla tabella note; default 0.30
  const e = String(es || "").toLowerCase();
  const hit = LIFTS_1RM.find(l => e === l[0].toLowerCase() || e.indexOf(l[0].toLowerCase()) >= 0 || l[0].toLowerCase().indexOf(e) >= 0);
  return hit ? hit[1] : 0.30;
}
function _recap1RM(points, mvt) {   // 1RM dalla retta carico-velocità (serve velocità che CALA col carico)
  const pts = (points || []).filter(p => p && p.x > 0 && p.y > 0);
  const xs = [...new Set(pts.map(p => p.x))];
  if (pts.length < 2 || xs.length < 2) return null;
  const reg = regressione(pts); if (!reg || !(reg.slope < 0)) return null;
  const rm = (mvt - reg.intercept) / reg.slope;
  return (rm > 0 && isFinite(rm)) ? { rm: rm, reg: reg } : null;
}
function _recapPal(aid, es) {
  const voci = palLogVoci(aid, es);   // ordinate per data crescente
  const kgDi = v => (v.peso != null ? Number(v.peso) : (v.carico != null ? Number(v.carico) : null));
  const vP = voci.filter(v => kgDi(v) != null);
  const vV = voci.filter(v => v.vbtEseguita != null);
  const vPV = voci.filter(v => kgDi(v) != null && v.vbtEseguita != null);
  const fdata = d => (typeof fmtDataAnno === "function" ? fmtDataAnno(d) : d);
  // --- carichi ---
  const pesi = vP.map(kgDi);
  const wP = _rpWin(pesi), caricoVer = _rpVerdict(_rpAvg(wP.early), _rpAvg(wP.recent), 2);
  const pesoMax = pesi.length ? Math.max(...pesi) : null, pesoUlt = pesi.length ? pesi[pesi.length - 1] : null, pesoPrimo = pesi.length ? pesi[0] : null;
  // --- velocità a pari carico ---
  const freq = {}; vV.forEach(v => { const k = kgDi(v); if (k != null) freq[k] = (freq[k] || 0) + 1; });
  let refLoad = null, best = 0; Object.keys(freq).forEach(k => { if (freq[k] > best && freq[k] >= 2) { best = freq[k]; refLoad = Number(k); } });
  let velVer = { dir: "na" }, velSerie = null, velRefFirst = null, velRefLast = null;
  if (refLoad != null) {
    const at = vV.filter(v => kgDi(v) === refLoad);
    const vals = at.map(v => v.vbtEseguita), w = _rpWin(vals);
    velVer = _rpVerdict(_rpAvg(w.early), _rpAvg(w.recent), 1.5);
    velRefFirst = vals[0]; velRefLast = vals[vals.length - 1];
    velSerie = at.map(v => ({ label: fdata(v.data), val: v.vbtEseguita }));
  }
  const vbtUlt = vV.length ? vV[vV.length - 1].vbtEseguita : null;
  // --- potenza (kg × 9,81 × m/s = W) ---
  const powAll = vPV.map(v => ({ data: v.data, peso: kgDi(v), val: kgDi(v) * 9.81 * v.vbtEseguita }));
  const powVals = powAll.map(p => p.val), wPow = _rpWin(powVals);
  const powVer = _rpVerdict(_rpAvg(wPow.early), _rpAvg(wPow.recent), 3);
  const powMax = powVals.length ? Math.max(...powVals) : null, powUlt = powVals.length ? powVals[powVals.length - 1] : null;
  const powSerie = powAll.map(p => ({ label: fdata(p.data), val: Math.round(p.val) }));
  // --- stima 1RM (da velocità) attuale + andamento ---
  const mvt = _recapMvt(es);
  const pts = vPV.map(v => ({ x: kgDi(v), y: v.vbtEseguita }));
  const wPts = _rpWin(pts);
  const rmAll = _recap1RM(pts, mvt), rmEarly = _recap1RM(wPts.early, mvt), rmRecent = _recap1RM(wPts.recent, mvt) || rmAll;
  let rmVer = { dir: "na" };
  if (rmEarly && rmRecent) rmVer = _rpVerdict(rmEarly.rm, rmRecent.rm, 2);
  // --- massimale REGISTRATO (scheda) ---
  const a = DEMO.atleti.find(x => x.id === aid);
  const massEs = ((a && a.scheda && a.scheda.massimali) || []).filter(m => { const n1 = String(m[0]).toLowerCase(), n2 = String(es).toLowerCase(); return n1 === n2 || n1.indexOf(n2) >= 0 || n2.indexOf(n1) >= 0; });
  // ordino per data ISO (m[5]); m[2] è l'etichetta "5 mar 2026" e in ordine alfabetico sbagliava il più recente
  const massSorted = massEs.slice().sort((x, y) => String(x[5] || "") < String(y[5] || "") ? -1 : (String(x[5] || "") > String(y[5] || "") ? 1 : 0));
  const massUlt = massSorted.length ? massSorted[massSorted.length - 1] : null, massPrimo = massSorted.length ? massSorted[0] : null;
  let massVer = { dir: "na" };
  if (massSorted.length > 1) massVer = _rpVerdict(Number(massPrimo[1]), Number(massUlt[1]), 2);
  // --- stima da ripetizioni (Epley) come riserva se manca la retta V-carico ---
  let repEst = null;
  if (!rmRecent && vP.length) { const hv = vP.slice().sort((x, y) => (kgDi(y) || 0) - (kgDi(x) || 0))[0]; const rep = Number(hv.rep) || 0; if (rep > 0 && rep <= 12) repEst = Math.round(kgDi(hv) * (1 + rep / 30)); }
  return { n: voci.length, voci, kgDi, caricoVer, pesoMax, pesoUlt, pesoPrimo,
    refLoad, velVer, velRefFirst, velRefLast, velSerie, vbtUlt,
    powVer, powMax, powUlt, powSerie,
    mvt, rmAll, rmRecent, rmEarly, rmVer, massUlt, massPrimo, massVer, repEst };
}
function _rpBadge(ver) {
  if (!ver || ver.dir === "na") return `<span class="rp-b rp-na">dati insufficienti</span>`;
  if (ver.dir === "up") return `<span class="rp-b rp-up">↑ migliora</span>`;
  if (ver.dir === "down") return `<span class="rp-b rp-down">↓ in calo</span>`;
  return `<span class="rp-b rp-flat">→ stabile</span>`;
}
function _rpPct(ver) { return (ver && ver.pct != null && ver.dir !== "na") ? (ver.pct >= 0 ? "+" : "") + ver.pct.toFixed(0) + "%" : ""; }
// corpo del recap (senza selettori): si mostra IN FONDO al Monitoraggio Palestra, scelto atleta+esercizio
function _recapPalBody(aid, es) {
  if (!(typeof S !== "undefined" && S.utente && S.utente.ruolo === "coach")) return "";   // previsioni/stime: solo tecnici
  const atl = DEMO.atleti.find(x => x.id === aid);
  if (!atl || !es) return "";
  const r = _recapPal(aid, es);
  if (!r.n) return "";
  const f1 = x => x == null ? "—" : (Math.round(x * 100) / 100).toFixed(2);
  const kg = x => x == null ? "—" : Math.round(x) + " kg";
  const w = x => x == null ? "—" : Math.round(x) + " W";

  // --- riga verdetti ---
  const verdetti = `<div class="card">
    <p class="sez" style="margin-top:0">Sta migliorando? · ${es} · ${atl.nome} <span class="et" style="font-weight:400">(${r.n} sedute)</span></p>
    <div class="rp-grid">
      <div class="rp-cell"><div class="rp-k">Carichi ${_rpPct(r.caricoVer)}</div>${_rpBadge(r.caricoVer)}<div class="rp-s">ultimo ${kg(r.pesoUlt)} · max ${kg(r.pesoMax)}</div></div>
      <div class="rp-cell"><div class="rp-k">Velocità VBT ${_rpPct(r.velVer)}</div>${_rpBadge(r.velVer)}<div class="rp-s">${r.refLoad != null ? "a " + r.refLoad + " kg: " + f1(r.velRefFirst) + "→" + f1(r.velRefLast) + " m/s" : "ultima " + f1(r.vbtUlt) + " m/s"}</div></div>
      <div class="rp-cell"><div class="rp-k">Massimale ${_rpPct(r.massUlt ? r.massVer : r.rmVer)}</div>${_rpBadge(r.massUlt ? (r.massVer.dir !== "na" ? r.massVer : r.rmVer) : r.rmVer)}<div class="rp-s">${r.massUlt ? "reale " + r.massUlt[1] + " kg" : (r.rmRecent ? `<b style="color:var(--verde)">ipotetico ${kg(r.rmRecent.rm)}</b>` : (r.repEst ? `<b style="color:var(--verde)">≈ ${r.repEst} kg</b>` : "—"))}</div></div>
      <div class="rp-cell"><div class="rp-k">Potenza ${_rpPct(r.powVer)}</div>${_rpBadge(r.powVer)}<div class="rp-s">ora ${w(r.powUlt)} · max ${w(r.powMax)}</div></div>
    </div>
  </div>`;

  // --- spiegazione a parole ---
  const sp = [];
  if (r.pesoPrimo != null && r.pesoUlt != null)
    sp.push(`<b>Carichi:</b> ${r.caricoVer.dir === "up" ? "in aumento" : r.caricoVer.dir === "down" ? "in calo" : "stabili"} — da ~${kg(r.pesoPrimo)} a ~${kg(r.pesoUlt)} (max ${kg(r.pesoMax)}).`);
  if (r.refLoad != null)
    sp.push(`<b>Velocità (VBT):</b> a pari carico (<b>${r.refLoad} kg</b>) la velocità è passata da <b>${f1(r.velRefFirst)}</b> a <b>${f1(r.velRefLast)} m/s</b> — ${r.velVer.dir === "up" ? "i pesi \"corrono\" di più: stai spingendo meglio" : r.velVer.dir === "down" ? "la velocità è calata (fatica/carico alto o giornata storta)" : "velocità stabile"}.`);
  else
    sp.push(`<b>Velocità (VBT):</b> per confrontarla servono più sedute <b>allo stesso carico</b> (a pesi diversi la m/s non è confrontabile). Ultima registrata: ${f1(r.vbtUlt)} m/s.`);
  if (r.massUlt) {
    sp.push(`<b>Massimale:</b> registrato <b>${r.massUlt[1]} kg</b>${r.massUlt[2] ? " (" + r.massUlt[2] + ")" : ""}${r.massVer.dir !== "na" ? ` · andamento ${r.massVer.dir === "up" ? "in crescita" : r.massVer.dir === "down" ? "in calo" : "stabile"} (da ${r.massPrimo[1]} kg)` : ""}.${r.rmRecent ? ` La stima dalla velocità ora dà <b>~${kg(r.rmRecent.rm)}</b>${r.rmRecent.rm > Number(r.massUlt[1]) ? " (probabilmente il massimale reale è migliorato → rifallo o aggiornalo)" : ""}.` : ""}`);
  } else if (r.rmRecent) {
    sp.push(`<b>Massimale ipotetico:</b> non ne ha uno registrato; dalla retta carico-velocità la stima è <b>~${kg(r.rmRecent.rm)}</b> (MVT ${r.mvt} m/s)${r.rmVer.dir !== "na" ? ` · ${r.rmVer.dir === "up" ? "in crescita" : r.rmVer.dir === "down" ? "in calo" : "stabile"}` : ""}.`);
  } else if (r.repEst) {
    sp.push(`<b>Massimale ipotetico:</b> ≈ <b>${r.repEst} kg</b> (stima da ripetizioni, Epley). Per una stima migliore servono serie a <b>carichi diversi</b> con la velocità.`);
  } else {
    sp.push(`<b>Massimale:</b> servono serie a carichi diversi con la velocità (VBT) per stimarlo.`);
  }
  if (r.powUlt != null)
    sp.push(`<b>Potenza:</b> ${r.powVer.dir === "up" ? "in aumento" : r.powVer.dir === "down" ? "in calo" : "stabile"} — ora ~${w(r.powUlt)} (max ${w(r.powMax)}). La potenza = carico × velocità: sale se alzi più peso, se lo muovi più veloce, o entrambi.`);
  const spiegazione = `<div class="card"><p class="sez" style="margin-top:0">In parole</p>${sp.map(t => `<p class="et" style="margin:0 0 8px;line-height:1.5">${t}</p>`).join("")}</div>`;

  // --- previsione: velocità attesa per %1RM (dalla stima attuale) ---
  const regR = r.rmRecent || r.rmAll;
  let previsione = "";
  if (regR) {
    const perc = [100, 90, 80, 70];
    const righe = perc.map(p => { const c = Math.round(p / 100 * regR.rm); const vel = regR.reg.slope * c + regR.reg.intercept; return `<tr><td>${p}%</td><td class="pauto">${c}</td><td class="pauto">${vel.toFixed(2)}</td></tr>`; }).join("");
    previsione = `<div class="card" style="border-color:rgba(124,194,67,.4)">
      <p class="sez" style="margin-top:0">Previsione di adesso · ${es}</p>
      <div class="quadri"><div class="q wide"><div class="k">${r.massUlt ? "1RM stimato ORA dalla velocità" : "Massimale IPOTETICO ora"}</div><div class="v" style="color:var(--verde)">${kg(regR.rm)}</div></div></div>
      <p class="et" style="margin:10px 0 6px">A che velocità dovrebbe muovere ogni % (per allenarsi mirato)</p>
      <table class="ptab" style="min-width:0"><thead><tr><th>%1RM</th><th>Carico (kg)</th><th>Vel. attesa (m/s)</th></tr></thead><tbody>${righe}</tbody></table>
      <p class="et" style="margin-top:8px;color:var(--txt3)">Stima alla MVT ${r.mvt} m/s. Migliora con più serie a carichi diversi e massima intenzione.</p>
    </div>`;
  }

  // --- grafici ---
  const grafici = `<div class="card">
    <p class="sez" style="margin-top:0">Potenza nel tempo (W)</p>
    ${r.powSerie && r.powSerie.length ? (typeof chartSerie === "function" ? chartSerie(r.powSerie) : "") : `<p class="et">Servono sedute con peso + VBT.</p>`}
    ${r.velSerie && r.velSerie.length ? `<p class="sez">Velocità a ${r.refLoad} kg (m/s)</p>${typeof chartSerie === "function" ? chartSerie(r.velSerie) : ""}` : ""}
  </div>`;

  return verdetti + spiegazione + previsione + grafici;
}

// ============================================================================
//  RECAP PISTA — su una distanza (le ripetute che si stanno facendo): come vanno i
//  tempi, previsione a 3-4 settimane dai tempi, e se serve più LAVORO o più INTENSITÀ.
//  Il massimale "vero" viene dalle gare: qui si guarda il trend delle ripetute. Solo coach.
// ============================================================================
function _rpDays(a, b) { try { return (new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000; } catch (e) { return 0; } }
function _rpVerdT(early, recent, soglia) {   // tempo: più BASSO = meglio → "up" = migliora
  if (early == null || recent == null) return { dir: "na" };
  const d = recent - early, pct = early !== 0 ? d / Math.abs(early) * 100 : 0, s = soglia != null ? soglia : 1;
  return { dir: pct < -s ? "up" : (pct > s ? "down" : "flat"), pct: -pct };
}
function _rpParseT(x) {   // interpreta un obiettivo gara: numero (s) o "m:ss(.cc)" → secondi
  if (x == null || x === "") return null;
  if (typeof x === "number") return x;
  const s = String(x).trim();
  if (/^\d+(\.\d+)?$/.test(s)) return parseFloat(s);
  const m = s.match(/(\d+):(\d+)(?:[.,](\d+))?/);
  if (m) return (+m[1]) * 60 + (+m[2]) + (m[3] ? +("0." + m[3]) : 0);
  return null;
}
function _recapPistaBody(atl, dist) {
  if (!atl || !dist) return "";
  if (!(typeof S !== "undefined" && S.utente && S.utente.ruolo === "coach")) return "";   // previsioni: solo tecnici
  const voci = pistaLogVoci(atl.id, dist);
  if (voci.length < 2) return voci.length ? `<div class="card"><p class="et" style="margin:0">Serve almeno una 2ª seduta sui <b>${dist} m</b> per il recap e la previsione.</p></div>` : "";
  const fT = t => (typeof fmtTempoPista === "function") ? fmtTempoPista(t, atl) : (t == null ? "—" : (Math.round(t * 100) / 100) + "s");
  const bests = voci.map(v => v.best), vols = voci.map(v => v.volume);
  // --- tempo (miglior) ---
  const wB = _rpWin(bests), bestEarly = _rpAvg(wB.early), bestRecent = _rpAvg(wB.recent), timeVer = _rpVerdT(bestEarly, bestRecent, 1);
  const lastBest = bests[bests.length - 1], primoBest = bests[0];
  // --- volume (lavoro) ---
  const wV = _rpWin(vols), volVer = _rpVerdict(_rpAvg(wV.early), _rpAvg(wV.recent), 5);
  const lastVol = vols[vols.length - 1], maxVol = vols.filter(x => x != null).length ? Math.max(...vols.filter(x => x != null)) : null;
  // --- previsione dai tempi (retta tempo-giorni) ---
  const pts = voci.filter(v => v.best != null).map(v => ({ x: _rpDays(voci[0].data, v.data), y: v.best }));
  const reg = pts.length >= 3 ? regressione(pts) : (pts.length === 2 ? { slope: (pts[1].y - pts[0].y) / (pts[1].x - pts[0].x || 1), intercept: pts[0].y, r2: null } : null);
  const lastDay = pts.length ? pts[pts.length - 1].x : 0;
  let perWeek = null, proj3 = null, proj4 = null;
  const canProj = pts.length >= 3;   // con 2 sole sedute la retta è troppo ballerina per una previsione numerica
  if (reg && isFinite(reg.slope)) {
    perWeek = reg.slope * 7;
    // tetto PRUDENTE: la proiezione non può uscire di scala (±8% a 3 sett, ±11% a 4) → niente "5 s sui 60 m"
    const c3 = lastBest * 0.08, c4 = lastBest * 0.11;
    proj3 = Math.max(lastBest - c3, Math.min(lastBest + c3, reg.slope * (lastDay + 21) + reg.intercept));
    proj4 = Math.max(lastBest - c4, Math.min(lastBest + c4, reg.slope * (lastDay + 28) + reg.intercept));
  }
  // --- verdetti ---
  const verdetti = `<div class="card">
    <p class="sez" style="margin-top:0">Come vanno le ripetute? · ${dist} m · ${atl.nome} <span class="et" style="font-weight:400">(${voci.length} sedute)</span></p>
    <div class="rp-grid">
      <div class="rp-cell"><div class="rp-k">Tempo miglior ${_rpPct(timeVer)}</div>${_rpBadge(timeVer)}<div class="rp-s">da ${fT(primoBest)} a ${fT(lastBest)}</div></div>
      <div class="rp-cell"><div class="rp-k">Lavoro (volume) ${_rpPct(volVer)}</div>${_rpBadge(volVer)}<div class="rp-s">ultimo ${lastVol != null ? lastVol + " m" : "—"} · max ${maxVol != null ? maxVol + " m" : "—"}</div></div>
    </div>
  </div>`;
  // --- previsione ---
  let projTxt;
  if (canProj && reg && reg.slope < 0 && proj3 > 0) projTxt = `Se il trend continua, tra <b>3 settimane</b> il miglior tempo sui ${dist} m può essere ~<b>${fT(proj3)}</b> e tra <b>4</b> ~<b>${fT(proj4)}</b> (ora ${fT(lastBest)}). È una proiezione prudente del trend, non una garanzia.`;
  else if (reg && reg.slope < 0) projTxt = `Trend in miglioramento; servono <b>almeno 3 sedute</b> sui ${dist} m per una previsione numerica affidabile.`;
  else if (reg && reg.slope > 0) projTxt = `Il trend recente è in <b>peggioramento</b>: senza aggiustamenti, tra 3-4 settimane i tempi rischiano di salire. Rivedi recupero e intensità.`;
  else projTxt = `Tempi sostanzialmente stabili: per una previsione più netta servono altre sedute sui ${dist} m.`;
  // --- RPE (sforzo percepito) e n° ripetute recenti: per capire se è FATICA o STIMOLO scarso ---
  const svP = (DEMO.seduteSvolte && DEMO.seduteSvolte[atl.id] || []).filter(s => s.tipo === "pista" && s.rpe != null);
  const rpeByDate = {}; svP.forEach(s => { rpeByDate[s.data] = Number(s.rpe); });
  const recN = Math.min(3, voci.length);
  const rpeVals = voci.slice(-recN).map(v => rpeByDate[v.data]).filter(x => x != null && !isNaN(x));
  const rpeRecent = rpeVals.length ? Math.round(_rpAvg(rpeVals) * 10) / 10 : null;
  const repsRecent = Math.round(_rpAvg(voci.slice(-recN).map(v => v.n))) || null;

  // --- consiglio lavoro vs intensità (con RPE: fatica vs stimolo) ---
  let consiglio;
  if (timeVer.dir === "up") consiglio = `✅ <b>Sta migliorando</b>: il lavoro attuale sui ${dist} m funziona — continua su questa linea, con piccoli aumenti graduali.`;
  else if (timeVer.dir === "down") consiglio = `⚠️ <b>Tempi in calo</b>${rpeRecent != null && rpeRecent >= 8 ? ` con sforzo alto (RPE ~${rpeRecent})` : ""}: probabile <b>fatica/accumulo</b> — una settimana di <b>scarico</b> o recuperi più lunghi, poi riprova.`;
  else if (rpeRecent != null && rpeRecent >= 8) consiglio = `🎯 <b>Plateau con RPE alto (~${rpeRecent})</b>: sembra più <b>FATICA</b> che poco stimolo → prima <b>recupero/scarico</b>, poi rialza l'intensità.`;
  else if (rpeRecent != null && rpeRecent <= 6.5) consiglio = `🎯 <b>Plateau con RPE basso (~${rpeRecent})</b>: lo stimolo è troppo comodo → più <b>INTENSITÀ</b> (ripetute più veloci, recuperi pieni).`;
  else consiglio = volVer.dir === "up"
    ? `🎯 <b>Plateau</b> coi tempi mentre il volume cresce → serve più <b>INTENSITÀ</b>: meno ripetute ma più veloci, con recuperi pieni (qualità prima della quantità).`
    : `🎯 <b>Plateau</b>: alza lo stimolo → più <b>INTENSITÀ</b> (ripetute più veloci, recuperi completi) oppure, se la base è corta, più <b>LAVORO</b> (volume/ripetute).`;
  const rpeLine = (rpeRecent != null || repsRecent) ? `<p class="et" style="margin:0 0 8px;line-height:1.5"><b>Sforzo & volume:</b> RPE medio recente ${rpeRecent != null ? "~<b>" + rpeRecent + "</b>" : "n/d"}${repsRecent ? ` · ~<b>${repsRecent}</b> ripetute/seduta` : ""}.</p>` : "";

  const spiegazione = `<div class="card">
    <p class="sez" style="margin-top:0">In parole</p>
    <p class="et" style="margin:0 0 8px;line-height:1.5"><b>Tempi:</b> ${timeVer.dir === "up" ? "in miglioramento" : timeVer.dir === "down" ? "in peggioramento" : "stabili"} — miglior tempo da <b>${fT(primoBest)}</b> a <b>${fT(lastBest)}</b>.</p>
    <p class="et" style="margin:0 0 8px;line-height:1.5"><b>Lavoro:</b> volume ${volVer.dir === "up" ? "in aumento" : volVer.dir === "down" ? "in calo" : "stabile"} (ultimo ${lastVol != null ? lastVol + " m" : "—"}).</p>
    ${rpeLine}
    <p class="et" style="margin:0 0 8px;line-height:1.5"><b>Previsione:</b> ${projTxt}</p>
    <p class="et" style="margin:0;line-height:1.5">${consiglio}</p>
  </div>`;

  // --- IN GARA: quanto può valere (tempi MANUALI) + obiettivo se c'è una gara su questa distanza ---
  let garaBlocco = "";
  if (lastBest != null) {
    const grp = (typeof gruppoDi === "function") ? gruppoDi(atl) : null;
    const gare = (typeof gareGruppo === "function" && grp) ? gareGruppo(grp) : [];
    const oggi = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
    const g0 = gare.filter(g => g.data && g.data >= oggi && ((String(g.gara || "").match(/\d+/g) || []).map(Number).indexOf(Number(dist)) >= 0))
      .sort((a, b) => a.data < b.data ? -1 : 1)[0];
    const righe = [`<b>Valore gara indicativo:</b> ~<b>${fT(lastBest)}</b> (prova unica a tutta). I tempi sono <b>manuali</b>: in gara col crono <b>elettronico</b> aspettati ~<b>0,2–0,3 s in più</b>.`];
    if (g0) {
      let s2 = `<b>Prossima gara ${dist} m:</b> ${g0.gara || dist + " m"}${g0.luogo ? " · " + g0.luogo : ""}${g0.data ? " · " + (typeof fmtDataAnno === "function" ? fmtDataAnno(g0.data) : g0.data) : ""}.`;
      const projRace = (reg && isFinite(reg.slope)) ? reg.slope * _rpDays(voci[0].data, g0.data) + reg.intercept : null;
      const obT = _rpParseT(g0.obiettivo);
      if (projRace != null && reg.slope < 0 && projRace > 0) {
        s2 += ` Al ritmo attuale, per quella data il miglior tempo stimato è ~<b>${fT(projRace)}</b>`;
        if (obT != null) s2 += projRace <= obT ? ` → <span style="color:var(--verde)">arriva all'obiettivo (${fT(obT)})</span>` : ` → <span style="color:var(--ambra,#e6a83c)">sopra l'obiettivo (${fT(obT)}) di ~${Math.abs(projRace - obT).toFixed(1)} s: serve lavoro/intensità mirata</span>`;
        s2 += ".";
      } else if (obT != null) s2 += ` Obiettivo: ${fT(obT)}.`;
      righe.push(s2);
    }
    garaBlocco = `<div class="card"><p class="sez" style="margin-top:0">In gara</p>${righe.map(t => `<p class="et" style="margin:0 0 8px;line-height:1.5">${t}</p>`).join("")}<p class="et" style="margin:0;color:var(--txt3)">Stima indicativa: prevedere la gara dagli allenamenti è incerto e i tempi manuali vanno presi con le molle. Il valore "vero" resta la gara.</p></div>`;
  }

  return verdetti + spiegazione + garaBlocco;
}

// 6) PROFILO F-V SPRINT (Samozino-Morin 2016) — dai tempi parziali o da MySprint.
const DIST_SPRINT = [5, 10, 15, 20, 30, 40];
const MS_LABELS = ["F0/kg (N/kg)", "V0 (m/s)", "Pmax/kg (W/kg)", "RFmax (%)", "Sfv/kg"];
let sprintState = { atletaRif: "", massa: "", altezza: "", temp: "20", vento: "0", pressione: "760", fonte: "tempi", tempi: ["", "", "", "", "", ""], ms: ["", "", "", "", ""], data: "", editId: null };

function setSprintData(v) { sprintState.data = v; }
function modificaSprintSessione(id) {
  const s = (DEMO.testSessioni || []).find(x => x.id === id); if (!s) return;
  const d = s.dati || {};
  sprintState.atletaRif = s.atletaId; sprintState.editId = id; sprintState.data = s.data;
  ["massa", "altezza", "temp", "vento", "pressione", "fonte"].forEach(k => { if (d[k] != null) sprintState[k] = String(d[k]); });
  if (Array.isArray(d.tempi)) sprintState.tempi = ["", "", "", "", "", ""].map((_, i) => d.tempi[i] != null ? String(d.tempi[i]) : "");
  if (Array.isArray(d.ms)) sprintState.ms = ["", "", "", "", ""].map((_, i) => d.ms[i] != null ? String(d.ms[i]) : "");
  disegna(); window.scrollTo(0, 0);
}
function setSprintAtleta(id) {
  sprintState.atletaRif = id; sprintState.editId = null;
  const a = DEMO.atleti.find(x => x.id === id);
  if (a && a.scheda && a.scheda.anagrafica) {
    if (a.scheda.anagrafica.peso) sprintState.massa = String(a.scheda.anagrafica.peso);
    if (a.scheda.anagrafica.altezza) sprintState.altezza = String(a.scheda.anagrafica.altezza / 100);
  }
  disegna();
}
function setSprintVal(campo, val) { sprintState[campo] = val; }
function setSprintFonte(v) { sprintState.fonte = v; disegna(); }
function setSprintTempo(i, val) { sprintState.tempi[i] = val; }
function setSprintMs(i, val) { sprintState.ms[i] = val; }

// adatta Vmax e tau ai tempi parziali (x(t)=Vmax·(t + tau·e^-t/tau − tau))
function fitSprint(dists, tempi) {
  let best = null;
  for (let i = 0; i <= 70; i++) {
    const tau = Math.round((0.60 + 0.02 * i) * 100) / 100;
    const G = tempi.map(t => t + tau * Math.exp(-t / tau) - tau);
    let sxg = 0, sgg = 0;
    for (let k = 0; k < dists.length; k++) { sxg += dists[k] * G[k]; sgg += G[k] * G[k]; }
    if (sgg === 0) continue;
    const Vmax = sxg / sgg;
    let err = 0;
    for (let k = 0; k < dists.length; k++) { const d = dists[k] - Vmax * G[k]; err += d * d; }
    if (!best || err < best.err) best = { tau, Vmax, err };
  }
  return best;
}

// calcolo del profilo F-V sprint (Samozino-Morin) — usato da vista e da salvataggio
function calcSprint() {
  const massa = parseFloat(String(sprintState.massa).replace(",", "."));
  const altezza = parseFloat(String(sprintState.altezza).replace(",", "."));
  const temp = parseFloat(String(sprintState.temp).replace(",", ".")) || 20;
  const vento = parseFloat(String(sprintState.vento).replace(",", ".")) || 0;
  const press = parseFloat(String(sprintState.pressione).replace(",", ".")) || 760;
  const fonte = sprintState.fonte;
  let F0kg = null, V0 = null, Pkg = null, RFmax = null, Sfvkg = null, DRF = null, Vmax = null, tau = null;
  if (fonte === "mysprint") {
    const m = sprintState.ms.map(x => parseFloat(String(x).replace(",", ".")));
    if (!isNaN(m[0])) F0kg = m[0]; if (!isNaN(m[1])) V0 = m[1]; if (!isNaN(m[2])) Pkg = m[2];
    if (!isNaN(m[3])) RFmax = m[3]; if (!isNaN(m[4])) Sfvkg = m[4];
  } else if (!isNaN(massa) && massa > 0 && !isNaN(altezza) && altezza > 0) {
    const coppie = DIST_SPRINT.map((d, i) => ({ d, t: parseFloat(String(sprintState.tempi[i]).replace(",", ".")) }))
      .filter(p => !isNaN(p.t) && p.t > 0);
    if (coppie.length >= 2) {
      const fit = fitSprint(coppie.map(p => p.d), coppie.map(p => p.t));
      if (fit && fit.Vmax > 0) {
        Vmax = fit.Vmax; tau = fit.tau;
        const rho = 1.293 * (press / 760) * (273 / (273 + temp));
        const af = 0.2025 * Math.pow(altezza, 0.725) * Math.pow(massa, 0.425) * 0.266;
        const kd = 0.5 * rho * af * 0.9;
        const samples = [];
        for (let i = 0; i <= 40; i++) {
          const v = Vmax * (i / 40);
          const a = (Vmax - v) / tau;
          const Fh = massa * a + kd * Math.pow(v - vento, 2);
          const RF = Fh !== 0 ? Fh / Math.sqrt(Fh * Fh + Math.pow(massa * 9.81, 2)) * 100 : 0;
          samples.push({ v, Fh, RF });
        }
        const reg = regressione(samples.map(s => ({ x: s.v, y: s.Fh })));
        if (reg && reg.slope < 0) {
          const F0 = reg.intercept, Sfv = reg.slope;
          F0kg = F0 / massa; V0 = -F0 / Sfv; Pkg = F0kg * V0 / 4; Sfvkg = Sfv / massa;
          RFmax = Math.max(...samples.map(s => s.RF));
          const regDrf = regressione(samples.slice(2).map(s => ({ x: s.v, y: s.RF })));
          if (regDrf) DRF = regDrf.slope;
        }
      }
    }
  }
  const ok = F0kg != null && V0 != null && V0 > 0;
  return { ok, F0kg, V0, Pkg, RFmax, Sfvkg, DRF, Vmax, tau };
}

function vistaProfiloFVSprint() {
  if (!sprintState.data) sprintState.data = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const { ok, F0kg, V0, Pkg, RFmax, Sfvkg, DRF, Vmax, tau } = calcSprint();
  const fonte = sprintState.fonte;
  let dir = null, extra = "";
  if (ok) {
    dir = (F0kg / 8.5 < V0 / 10) ? "Carenza di forza" : "Carenza di velocità";
    if (RFmax != null && RFmax < 45) extra = " · efficacia tecnica bassa (spinta orizzontale da migliorare)";
  }
  const consiglio = dir === "Carenza di forza"
    ? "Priorità ACCELERAZIONE: traino pesante, forza max/esplosiva, partenze dai blocchi."
    : dir === "Carenza di velocità"
      ? "Priorità VELOCITÀ MASSIMA: lanciati, over-speed/assistito, tecnica ad alta velocità."
      : "";

  const tempiTable = `<div class="p-scroll"><table class="ptab" style="min-width:0">
      <thead><tr><th>Distanza (m)</th><th>Tempo cumulato (s)</th></tr></thead>
      <tbody>${DIST_SPRINT.map((d, i) => `<tr><td>${d}</td><td><input inputmode="decimal" value="${sprintState.tempi[i]}" placeholder="s" oninput="setSprintTempo(${i},this.value)" onchange="disegna()" style="min-width:80px"></td></tr>`).join("")}</tbody>
    </table></div>
    <p class="et" style="margin-top:8px">${Vmax != null ? `Vmax <b style="color:var(--txt)">${Vmax.toFixed(2)} m/s</b> · tau <b style="color:var(--txt)">${tau.toFixed(2)} s</b>` : "Inserisci almeno 2 tempi parziali (di uno sprint massimale da fermo)."}</p>`;

  const msTable = MS_LABELS.map((l, i) => `<div class="griglia2" style="margin-top:${i ? 8 : 0}px;align-items:center">
      <label class="lab" style="margin:0">${l}</label>
      <input inputmode="decimal" value="${sprintState.ms[i]}" oninput="setSprintMs(${i},this.value)" onchange="disegna()"></div>`).join("");

  return `
  <div class="card"><h3>Profilo F-V Sprint</h3>
    <p class="et" style="margin-top:2px">Da uno sprint massimale (30-40 m): inserisci i tempi parziali (calcolo automatico) oppure gli output di MySprint. È il forza-velocità orizzontale della corsa.</p></div>
  ${typeof bloccoComeSiFa === "function" ? bloccoComeSiFa("fv-sprint") : ""}

  <div class="card">
    <div class="griglia2">
      <div><label class="lab">Atleta</label>
        <select onchange="setSprintAtleta(this.value)" style="margin-top:6px"><option value="">— a mano —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${sprintState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select></div>
      <div><label class="lab">Massa (kg)</label>
        <input inputmode="decimal" value="${sprintState.massa || ""}" placeholder="74" oninput="setSprintVal('massa',this.value)" onchange="disegna()" style="margin-top:6px"></div>
    </div>
    <div class="griglia2" style="margin-top:12px">
      <div><label class="lab">Altezza (m)</label>
        <input inputmode="decimal" value="${sprintState.altezza || ""}" placeholder="1.81" oninput="setSprintVal('altezza',this.value)" onchange="disegna()" style="margin-top:6px"></div>
      <div><label class="lab">Vento (m/s, + a favore)</label>
        <input inputmode="decimal" value="${sprintState.vento}" oninput="setSprintVal('vento',this.value)" onchange="disegna()" style="margin-top:6px"></div>
    </div>
    <div class="griglia2" style="margin-top:12px">
      <div><label class="lab">Temperatura (°C)</label>
        <input inputmode="decimal" value="${sprintState.temp}" oninput="setSprintVal('temp',this.value)" onchange="disegna()" style="margin-top:6px"></div>
      <div><label class="lab">Pressione (mmHg)</label>
        <input inputmode="decimal" value="${sprintState.pressione}" oninput="setSprintVal('pressione',this.value)" onchange="disegna()" style="margin-top:6px"></div>
    </div>
    <label class="lab" style="display:block;margin-top:12px">Data del test</label>
    <input type="date" value="${sprintState.data || ""}" onchange="setSprintData(this.value)" style="margin-top:6px">
    ${sprintState.editId ? `<p class="et" style="margin-top:10px;color:var(--blu)">✎ Stai <b>modificando</b> un test salvato. <button class="link-indietro" style="color:var(--txt3)" onclick="setSprintAtleta(sprintState.atletaRif)">annulla</button></p>` : ""}
  </div>

  <div class="card">
    <div class="segm">
      <button class="${fonte === "tempi" ? "on" : ""}" onclick="setSprintFonte('tempi')">Tempi parziali</button>
      <button class="${fonte === "mysprint" ? "on" : ""}" onclick="setSprintFonte('mysprint')">MySprint</button>
    </div>
    <div style="margin-top:12px">${fonte === "tempi" ? tempiTable : msTable}</div>
  </div>

  <div class="card" ${ok ? 'style="border-color:rgba(124,194,67,.4)"' : ""}>
    <div class="quadri">
      <div class="q"><div class="k">F0/kg (N/kg)</div><div class="v" style="color:var(--verde)">${ok ? F0kg.toFixed(2) : "—"}</div></div>
      <div class="q"><div class="k">V0 (m/s)</div><div class="v" style="color:var(--verde)">${ok ? V0.toFixed(2) : "—"}</div></div>
      <div class="q"><div class="k">Pmax/kg (W/kg)</div><div class="v">${Pkg != null ? Pkg.toFixed(1) : "—"}</div></div>
      <div class="q"><div class="k">RFmax (%)</div><div class="v">${RFmax != null ? RFmax.toFixed(1) : "—"}</div></div>
      <div class="q"><div class="k">Sfv/kg</div><div class="v" style="font-size:17px">${Sfvkg != null ? Sfvkg.toFixed(2) : "—"}</div></div>
      <div class="q"><div class="k">DRF (%/m/s)</div><div class="v" style="font-size:17px">${DRF != null ? DRF.toFixed(2) : "—"}</div></div>
    </div>
    ${ok ? `<div style="margin-top:12px;padding:12px;background:var(--blu-bg);border-radius:12px">
      <div style="font-weight:600;color:var(--blu)">${dir}${extra}</div>
      <p style="font-size:14px;line-height:1.6;margin-top:6px">${consiglio}</p></div>
      <p class="et" style="margin-top:10px">Rif. velocisti allenati: F0/kg 7-9 · V0 9-10.5 · Pmax/kg 18-28 · RFmax 45-60%.</p>
      ${sprintState.atletaRif ? `<button class="btn btn-2" style="margin-top:12px" onclick="salvaFVSprint()">${sprintState.editId ? "💾 Aggiorna il test" : "💾 Salva il test"}</button>` : `<p class="et" style="margin-top:8px">Scegli un atleta in alto per salvare il test.</p>`}`
      : `<p class="et" style="margin-top:8px">Inserisci massa e altezza + almeno 2 tempi parziali, oppure passa a MySprint e incolla i valori.</p>`}
  </div>
  ${sprintState.atletaRif && typeof bloccoSessioni === "function" ? bloccoSessioni(sprintState.atletaRif, "fv-sprint", "F-V Sprint salvati (tocca ✎ per modificarne uno)", "modificaSprintSessione") : ""}`;
}

// 7) MONITORAGGIO VBT — registro della velocità del bilanciere nel tempo (dalle sedute di palestra).
let vbtState = { atletaRif: "", esercizio: "" };
function setVbtAtleta(id) { vbtState.atletaRif = id; vbtState.esercizio = ""; disegna(); }
function setVbtEsercizio(e) { vbtState.esercizio = e; disegna(); }
function eserciziVbt(atletaId) {
  const set = [];
  (DEMO.vbtLog || []).filter(l => l.atletaId === atletaId && l.vbtEseguita != null).forEach(l => { if (!set.includes(l.esercizio)) set.push(l.esercizio); });
  return set;
}
function serieVbt(atletaId, esercizio) {
  return (DEMO.vbtLog || []).filter(l => l.atletaId === atletaId && l.esercizio === esercizio && l.vbtEseguita != null)
    .slice().sort((a, b) => (a.data || "") < (b.data || "") ? -1 : (a.data || "") > (b.data || "") ? 1 : 0);
}
// chiamata dalla seduta di palestra a fine allenamento; extra = {serie, rep, volume, rpe}
function registraVbt(atletaId, esercizio, peso, vbtEseguita, vbtTarget, extra) {
  if (!atletaId || !esercizio) return;
  extra = extra || {};
  const hasVbt = vbtEseguita != null && !isNaN(vbtEseguita);
  if (!hasVbt && peso == null && extra.serie == null) return; // niente da registrare
  DEMO.vbtLog = DEMO.vbtLog || [];
  DEMO.vbtLog.push({
    data: (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10)), atletaId, esercizio,
    peso: peso != null ? peso : null, carico: peso != null ? peso : null,
    serie: extra.serie != null ? extra.serie : null, rep: extra.rep != null ? extra.rep : null,
    volume: extra.volume != null ? extra.volume : null, rpe: extra.rpe != null ? extra.rpe : null,
    vbtEseguita: hasVbt ? Math.round(vbtEseguita * 100) / 100 : null, vbtTarget: vbtTarget != null ? vbtTarget : null
  });
  if (typeof salvaCustom === "function") salvaCustom();
}
// chiamata dalla seduta di pista a fine allenamento
function registraPista(atletaId, distanza, tempo, volume, velocita, tempi) {
  if (!atletaId || !distanza) return;
  DEMO.pistaLog = DEMO.pistaLog || [];
  DEMO.pistaLog.push({
    data: (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10)), atletaId, distanza: Number(distanza),
    tempo: tempo != null ? Math.round(tempo * 100) / 100 : null,
    volume: volume != null ? volume : null,
    velocita: velocita != null ? Math.round(velocita * 100) / 100 : null,
    tempi: Array.isArray(tempi) ? tempi.map(t => Math.round(Number(t) * 100) / 100) : undefined   // i tempi veri (come dal database)
  });
  if (typeof salvaCustom === "function") salvaCustom();
}

function chartVBT(punti) {
  const n = punti.length;
  if (!n) return `<p class="et">Nessun dato VBT per questa voce.</p>`;
  const all = punti.flatMap(p => [p.val, p.target]).filter(v => v != null);
  let min = Math.min(...all), max = Math.max(...all);
  if (min === max) { min -= 0.05; max += 0.05; }
  const W = 340, H = 170, padL = 32, padR = 8, padT = 10, padB = 28;
  const x = i => padL + (W - padL - padR) * (n <= 1 ? 0.5 : i / (n - 1));
  const y = v => (H - padB) - (H - padT - padB) * ((v - min) / (max - min));
  const yl = [min, (min + max) / 2, max].map(v => `<line x1="${padL}" y1="${y(v).toFixed(1)}" x2="${W - padR}" y2="${y(v).toFixed(1)}" stroke="#2c2c34"/><text x="2" y="${(y(v) + 3).toFixed(1)}" fill="#76756f" font-size="9">${(Math.round(v * 100) / 100).toFixed(2)}</text>`).join("");
  const step = Math.max(1, Math.ceil(n / 6));
  const xl = punti.map((p, i) => (i % step === 0 || i === n - 1) ? `<text x="${x(i).toFixed(1)}" y="${H - 8}" fill="#76756f" font-size="8" text-anchor="middle">${(p.label || "").split(" ").slice(0, 2).join(" ")}</text>` : "").join("");
  const tgt = punti.every(p => p.target != null) ? `<polyline points="${punti.map((p, i) => `${x(i).toFixed(1)},${y(p.target).toFixed(1)}`).join(" ")}" fill="none" stroke="#76756f" stroke-width="1.5" stroke-dasharray="4 3"/>` : "";
  const line = n > 1 ? `<polyline points="${punti.map((p, i) => `${x(i).toFixed(1)},${y(p.val).toFixed(1)}`).join(" ")}" fill="none" stroke="#4d9aff" stroke-width="2"/>` : "";
  const dots = punti.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.val).toFixed(1)}" r="3" fill="#4d9aff"/>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">${yl}${xl}${tgt}${line}${dots}</svg>`;
}

function vistaMonitoraggioVBT() {
  const atl = DEMO.atleti.find(x => x.id === vbtState.atletaRif);
  const esercizi = atl ? eserciziVbt(atl.id) : [];
  if (atl && !vbtState.esercizio && esercizi.length) vbtState.esercizio = esercizi[0];
  const serie = atl && vbtState.esercizio ? serieVbt(atl.id, vbtState.esercizio) : [];
  const punti = serie.map(e => ({ label: typeof fmtDataAnno === "function" ? fmtDataAnno(e.data) : e.data, val: e.vbtEseguita, target: e.vbtTarget }));
  const delta = serie.length > 1 ? serie[serie.length - 1].vbtEseguita - serie[0].vbtEseguita : null;

  return `
  <div class="card"><h3>Monitoraggio VBT</h3>
    <p class="et" style="margin-top:2px">La velocità del bilanciere nel tempo, dalle sedute di palestra. A parità di carico, più la m/s sale = i pesi corrono di più = stai migliorando.</p></div>

  <div class="card">
    <label class="lab">Atleta</label>
    <select onchange="setVbtAtleta(this.value)" style="margin-top:6px">
      <option value="">— scegli —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${vbtState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select>
    ${atl && esercizi.length ? `<label class="lab" style="display:block;margin-top:12px">Esercizio</label>
      <select onchange="setVbtEsercizio(this.value)" style="margin-top:6px">${esercizi.map(e => `<option ${vbtState.esercizio === e ? "selected" : ""}>${e}</option>`).join("")}</select>` : ""}
  </div>

  ${!atl ? `<div class="card"><p class="et">Scegli un atleta per vedere l'andamento della velocità del bilanciere.</p></div>`
    : !esercizi.length ? `<div class="card"><p class="et">Nessun dato VBT per ${atl.nome}. Si riempie quando registra la velocità nelle sedute di palestra.</p></div>`
    : `<div class="card">
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px">
          <p class="et" style="margin:0">${vbtState.esercizio} · m/s eseguita <span style="color:var(--txt3)">(tratteggio = target)</span></p>
          ${delta != null ? `<span class="et" style="color:${delta >= 0 ? "var(--verde)" : "var(--rosso)"}">${delta > 0 ? "+" : ""}${(Math.round(delta * 100) / 100).toFixed(2)} m/s</span>` : ""}
        </div>
        ${chartVBT(punti)}
        <table class="ptab" style="min-width:0;margin-top:10px">
          <thead><tr><th>Data</th><th>Carico</th><th>Eseg.</th><th>Target</th></tr></thead>
          <tbody>${serie.map(e => {
            const sotto = e.vbtTarget != null && e.vbtEseguita < e.vbtTarget * (1 - (CONFIG.soglie.vbtSottoPct / 100));
            return `<tr><td>${typeof fmtDataAnno === "function" ? fmtDataAnno(e.data) : e.data}</td><td>${e.carico != null ? e.carico + " kg" : "—"}</td><td class="pauto" style="color:${sotto ? "var(--rosso)" : "var(--verde)"}">${e.vbtEseguita.toFixed(2)}</td><td>${e.vbtTarget != null ? e.vbtTarget.toFixed(2) : "—"}</td></tr>`;
          }).join("")}</tbody>
        </table>
      </div>`}`;
}

// 7) CMJ e SJ (salti verticali) — My Jump; salva in scheda + indice elastico CMJ−SJ
let cmjState = { atletaRif: "", cmj: "", sj: "", data: "" };
function setCmjAtleta(id) { cmjState.atletaRif = id; disegna(); }
function setCmjVal(k, v) { cmjState[k] = v; }
function setCmjData(v) { cmjState.data = v; }
async function salvaCMJ() {
  const a = DEMO.atleti.find(x => x.id === cmjState.atletaRif);
  if (!a) { alert("Scegli un atleta."); return; }
  const cmj = parseFloat(String(cmjState.cmj).replace(",", ".")), sj = parseFloat(String(cmjState.sj).replace(",", "."));
  if (!(cmj > 0) && !(sj > 0)) { alert("Inserisci almeno CMJ o SJ."); return; }
  const data = cmjState.data || (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10)); let n = 0;
  if (cmj > 0 && typeof creaTest === "function") { await creaTest(a.id, { nome: "CMJ", valore: Math.round(cmj * 10) / 10, unita: "cm", data }); n++; }
  if (sj > 0 && typeof creaTest === "function") { await creaTest(a.id, { nome: "SJ", valore: Math.round(sj * 10) / 10, unita: "cm", data }); n++; }
  alert(`Salvati ${n} salti nella scheda di ${a.nome}.`); disegna();
}
function vistaCMJ() {
  if (!cmjState.data) cmjState.data = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const cmj = parseFloat(String(cmjState.cmj).replace(",", ".")), sj = parseFloat(String(cmjState.sj).replace(",", "."));
  const idx = (!isNaN(cmj) && !isNaN(sj) && sj > 0) ? cmj - sj : null;
  const atl = DEMO.atleti.find(x => x.id === cmjState.atletaRif);
  return `
  <div class="card"><h3>CMJ e SJ (salti verticali)</h3>
    <p class="et" style="margin-top:2px">Countermovement jump e squat jump (My Jump). La differenza CMJ−SJ dice quanto sfrutti l'elastico (contromovimento).</p></div>
  ${typeof bloccoComeSiFa === "function" ? bloccoComeSiFa("cmj") : ""}
  <div class="card">
    <label class="lab">Atleta</label>
    <select onchange="setCmjAtleta(this.value)" style="margin-top:6px">
      <option value="">— a mano —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${cmjState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select>
    <div class="griglia2" style="margin-top:12px">
      <div><label class="lab">CMJ (cm)</label><input inputmode="decimal" value="${cmjState.cmj}" placeholder="es. 38" oninput="setCmjVal('cmj',this.value)" onchange="disegna()" style="margin-top:6px"></div>
      <div><label class="lab">SJ (cm)</label><input inputmode="decimal" value="${cmjState.sj}" placeholder="es. 35" oninput="setCmjVal('sj',this.value)" onchange="disegna()" style="margin-top:6px"></div>
    </div>
    <label class="lab" style="display:block;margin-top:12px">Data del test</label>
    <input type="date" value="${cmjState.data || ""}" onchange="setCmjData(this.value)" style="margin-top:6px">
  </div>
  <div class="card" ${idx != null ? 'style="border-color:rgba(124,194,67,.4)"' : ""}>
    <div class="quadri">
      <div class="q"><div class="k">CMJ</div><div class="v">${!isNaN(cmj) ? cmj + " cm" : "—"}</div></div>
      <div class="q"><div class="k">SJ</div><div class="v">${!isNaN(sj) ? sj + " cm" : "—"}</div></div>
      <div class="q"><div class="k">CMJ−SJ</div><div class="v" style="color:var(--verde)">${idx != null ? (Math.round(idx * 10) / 10) + " cm" : "—"}</div></div>
    </div>
    <p class="et" style="margin-top:8px">CMJ−SJ alto = buon uso del ciclo allungamento-accorciamento. Vicino a 0 o negativo → lavora la componente elastica/reattiva.</p>
    ${atl ? `<button class="btn btn-2" style="margin-top:12px" onclick="salvaCMJ()">Salva nella scheda di ${atl.nome}</button>` : `<p class="et" style="margin-top:10px">Scegli un atleta per salvare (compare nella progressione test).</p>`}
  </div>`;
}

// 8) SPRINT — tempi: salva come PB (distanza + tempo) → progressione tempi
const DIST_SPRINT_TEST = ["20 m", "30 m", "30 m lanciato", "60 m", "100 m", "150 m"];
let sprTState = { atletaRif: "", dist: "30 m", tempo: "", data: "" };
function setSprTAtleta(id) { sprTState.atletaRif = id; disegna(); }
function setSprTDist(d) { sprTState.dist = d; disegna(); }
function setSprTTempo(v) { sprTState.tempo = v; }
function setSprTData(v) { sprTState.data = v; }
async function salvaSprintTest() {
  const a = DEMO.atleti.find(x => x.id === sprTState.atletaRif);
  if (!a) { alert("Scegli un atleta."); return; }
  const t = parseFloat(String(sprTState.tempo).replace(",", "."));
  if (!(t > 0)) { alert("Inserisci un tempo valido."); return; }
  const data = sprTState.data || (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10));
  const ok = typeof creaPB === "function" ? await creaPB(a.id, { distanza: sprTState.dist, tempo: Math.round(t * 100) / 100, data, stagione: null, obiettivo: null, origine: "allenamento" }) : false;
  if (ok) { alert(`Salvato: ${sprTState.dist} ${t.toFixed(2)} s nella scheda di ${a.nome}.`); sprTState.tempo = ""; disegna(); }
}
function vistaSprintTest() {
  if (!sprTState.data) sprTState.data = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const atl = DEMO.atleti.find(x => x.id === sprTState.atletaRif);
  const storia = atl && atl.scheda ? (atl.scheda.pb || []).filter(p => p[0] === sprTState.dist) : [];
  return `
  <div class="card"><h3>Sprint — tempi</h3>
    <p class="et" style="margin-top:2px">Registra i tempi (20 m, 30 m, 30 m lanciato…). Si salvano come PB e li vedi nella progressione.</p></div>
  ${typeof bloccoComeSiFa === "function" ? bloccoComeSiFa("sprint-test") : ""}
  <div class="card">
    <label class="lab">Atleta</label>
    <select onchange="setSprTAtleta(this.value)" style="margin-top:6px">
      <option value="">— scegli —</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${sprTState.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select>
    <div class="griglia2" style="margin-top:12px">
      <div><label class="lab">Distanza</label>
        <select onchange="setSprTDist(this.value)" style="margin-top:6px">${DIST_SPRINT_TEST.map(d => `<option ${sprTState.dist === d ? "selected" : ""}>${d}</option>`).join("")}</select></div>
      <div><label class="lab">Tempo (s)</label>
        <input inputmode="decimal" value="${sprTState.tempo}" placeholder="es. 3.85" oninput="setSprTTempo(this.value)" onchange="disegna()" style="margin-top:6px"></div>
    </div>
    <label class="lab" style="display:block;margin-top:12px">Data del test</label>
    <input type="date" value="${sprTState.data || ""}" onchange="setSprTData(this.value)" style="margin-top:6px">
    ${atl ? `<button class="btn" style="margin-top:14px" onclick="salvaSprintTest()">Salva il tempo</button>` : `<p class="et" style="margin-top:10px">Scegli un atleta per salvare.</p>`}
  </div>
  ${atl ? `<div class="card"><p class="et" style="margin-bottom:6px">Storico ${sprTState.dist} · ${atl.nome}</p>
    ${storia.length ? `<table class="ptab" style="min-width:0"><thead><tr><th>Data</th><th>Tempo (s)</th><th>Dove</th></tr></thead><tbody>${storia.map(p => `<tr><td>${p[2] || "—"}</td><td class="pauto">${p[1]}</td><td>${typeof pbBadge === "function" ? pbBadge(pbOrig(p), true) : ""}</td></tr>`).join("")}</tbody></table>` : `<p class="et">Ancora nessun tempo per ${sprTState.dist}.</p>`}</div>` : ""}`;
}

// salvataggio Profilo F-V salti (headline Pmax/kg) e Traino (V0) → scheda/progressione
async function salvaFV() {
  const a = DEMO.atleti.find(x => x.id === fvState.atletaRif);
  if (!a) { alert("Scegli un atleta."); return; }
  const massa = parseFloat(String(fvState.massa).replace(",", "."));
  const hPO = ((parseFloat(String(fvState.hFine).replace(",", ".")) || NaN) - (parseFloat(String(fvState.hPart).replace(",", ".")) || NaN)) / 100;
  if (!(massa > 0) || !(hPO > 0)) { alert("Servono massa e le due altezze dell'anca."); return; }
  const regP = fvState.righe.map(r => {
    const c = parseFloat(String(r.c).replace(",", ".")) || 0, h = parseFloat(String(r.h).replace(",", "."));
    if (isNaN(h) || h <= 0) return null;
    const E = massa + c;
    return { x: Math.sqrt(9.81 * (h / 100) / 2), y: E * 9.81 * (1 + (h / 100) / hPO) };
  }).filter(Boolean);
  const reg = regP.length >= 2 ? regressione(regP) : null;
  if (!reg || reg.slope >= 0) { alert("Servono almeno 2 salti a carichi diversi."); return; }
  const F0 = reg.intercept, V0 = -F0 / reg.slope, Pmax = F0 * V0 / 4, Pkg = Pmax / massa;
  let FVimb = null, dir = null;
  const Sopt = (typeof soptFV === "function" && Pkg > 0) ? soptFV(hPO, Pkg) : null;
  if (Sopt) { const Sfvkg = reg.slope / massa; FVimb = Math.abs(Sfvkg / Sopt - 1) * 100; dir = (Sfvkg / Sopt < 1) ? "Carenza di forza" : "Carenza di velocità"; }
  const data = fvState.data || (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10));
  // salva anche gli INPUT grezzi (massa/altezze/righe) così il test si può riaprire e correggere
  const dati = { F0, V0, Pmax, Pkg, FVimb, dir, massa: fvState.massa, hFine: fvState.hFine, hPart: fvState.hPart, righe: JSON.parse(JSON.stringify(fvState.righe)) };
  if (fvState.editId && typeof aggiornaSessione === "function") {
    aggiornaSessione(fvState.editId, dati, data);
    fvState.editId = null;
    alert(`Profilo F-V aggiornato per ${a.nome}.`); disegna();
    return;
  }
  if (typeof salvaSessione === "function") salvaSessione(a.id, "fv", dati, data);
  const note = `F0 ${Math.round(F0)}N · V0 ${V0.toFixed(2)} · R² ${reg.r2 != null ? reg.r2.toFixed(2) : "—"}`;
  const ok = typeof creaTest === "function" ? await creaTest(a.id, { nome: "Pmax/kg (salti)", valore: Math.round(Pkg * 10) / 10, unita: "W/kg", data, note }) : false;
  if (ok) { alert(`Salvato: Pmax/kg ${Pkg.toFixed(1)} W/kg nella scheda di ${a.nome}.`); disegna(); }
}
async function salvaTraino() {
  const a = DEMO.atleti.find(x => x.id === trainoState.atletaRif);
  if (!a) { alert("Scegli un atleta."); return; }
  const dist = parseFloat(String(trainoState.dist).replace(",", "."));
  const regP = trainoState.righe.map(r => {
    const c = parseFloat(String(r.c).replace(",", ".")), t = parseFloat(String(r.t).replace(",", "."));
    return (!isNaN(c) && dist > 0 && t > 0) ? { x: c, y: dist / t } : null;
  }).filter(Boolean);
  const reg = regP.length >= 2 ? regressione(regP) : null;
  if (!reg || reg.slope >= 0 || !(reg.intercept > 0)) { alert("Servono il tempo a 0 kg + 1-2 carichi e la distanza."); return; }
  const V0 = reg.intercept, carico50 = -V0 * 0.5 / reg.slope;
  const data = trainoState.data || (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10));
  const note = `carico ~50% calo: ${Math.round(carico50)} kg · R² ${reg.r2 != null ? reg.r2.toFixed(2) : "—"}`;
  const ok = typeof creaTest === "function" ? await creaTest(a.id, { nome: "V0 sprint (traino)", valore: Math.round(V0 * 100) / 100, unita: "m/s", data, note }) : false;
  if (ok) { alert(`Salvato: V0 ${V0.toFixed(2)} m/s (traino) nella scheda di ${a.nome}.`); disegna(); }
}
async function salvaFVSprint() {
  const a = DEMO.atleti.find(x => x.id === sprintState.atletaRif);
  if (!a) { alert("Scegli un atleta."); return; }
  const r = calcSprint();
  if (!r.ok) { alert("Serve un profilo valido (massa+altezza+2 tempi, oppure MySprint)."); return; }
  const data = sprintState.data || (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10));
  // salva anche gli INPUT grezzi così il test si può riaprire e correggere
  const dati = { F0kg: r.F0kg, V0: r.V0, Pmaxkg: r.Pkg, RFmax: r.RFmax, Sfvkg: r.Sfvkg,
    massa: sprintState.massa, altezza: sprintState.altezza, temp: sprintState.temp, vento: sprintState.vento, pressione: sprintState.pressione, fonte: sprintState.fonte, tempi: sprintState.tempi.slice(), ms: sprintState.ms.slice() };
  if (sprintState.editId && typeof aggiornaSessione === "function") {
    aggiornaSessione(sprintState.editId, dati, data);
    sprintState.editId = null;
    alert(`Test F-V Sprint aggiornato per ${a.nome}.`); disegna();
    return;
  }
  if (typeof salvaSessione === "function") salvaSessione(a.id, "fv-sprint", dati, data);
  if (r.Pkg != null && typeof creaTest === "function") await creaTest(a.id, { nome: "Pmax/kg (sprint)", valore: Math.round(r.Pkg * 10) / 10, unita: "W/kg", data });
  alert(`Test F-V Sprint salvato per ${a.nome}.`); disegna();
}

// ================== TEST DEL LANCIATO (velocità massima) — per i velocisti ==================
// L'atleta arriva lanciato (rincorsa variabile) e si cronometra un tratto a velocità piena (10-50 m).
// Misura la VELOCITÀ MASSIMA (m/s): è la proprietà "V0 / velocità massima" del profilo Forza-Velocità (Morin-Samozino).
const LANCIATO_DIST = ["10", "20", "30", "40", "50"];
let lanciatoState = { atletaRif: "", dist: "30", rincorsa: "", tempi: ["", "", ""], data: "", editId: null };
function setLanciatoAtleta(id) { lanciatoState.atletaRif = id; lanciatoState.editId = null; disegna(); }
function setLanciatoDist(v) { lanciatoState.dist = v; disegna(); }
function setLanciatoRincorsa(v) { lanciatoState.rincorsa = v; }
function setLanciatoTempo(i, v) { lanciatoState.tempi[i] = v; }
function setLanciatoData(v) { lanciatoState.data = v; }
function modificaLanciatoSessione(id) {
  const s = (DEMO.testSessioni || []).find(x => x.id === id); if (!s) return;
  const d = s.dati || {};
  lanciatoState.atletaRif = s.atletaId; lanciatoState.editId = id; lanciatoState.data = s.data;
  lanciatoState.dist = String(d.dist != null ? d.dist : "30");
  lanciatoState.rincorsa = d.rincorsa != null ? String(d.rincorsa) : "";
  const tp = (d.tempi || []).map(x => String(x));
  lanciatoState.tempi = [tp[0] || "", tp[1] || "", tp[2] || ""];
  disegna(); window.scrollTo(0, 0);
}
function _lnum(x) { const n = parseFloat(String(x == null ? "" : x).replace(",", ".")); return isNaN(n) ? null : n; }

function _calcLanciato() {
  const dist = _lnum(lanciatoState.dist) || 0;
  const tempi = lanciatoState.tempi.map(_lnum).filter(t => t != null && t > 0);
  if (!(dist > 0) || !tempi.length) return { ok: false };
  const vel = tempi.map(t => dist / t);
  const vmax = Math.max.apply(null, vel), bestT = Math.min.apply(null, tempi);
  let cv = null, media = null;
  if (vel.length >= 2) {
    media = vel.reduce((s, x) => s + x, 0) / vel.length;
    const sd = Math.sqrt(vel.reduce((s, x) => s + (x - media) * (x - media), 0) / (vel.length - 1));
    cv = media > 0 ? sd / media * 100 : null;
  }
  return { ok: true, dist, tempi, vel, vmax, bestT, kmh: vmax * 3.6, cv, media, n: tempi.length };
}
// banda indicativa di velocità massima "sul lanciato" per velocisti allenati (tratto a velocità piena)
function _lanciatoBanda(sesso, v) {
  const M = [[11.5, "élite", "var(--verde)"], [10.8, "ottimo", "var(--verde)"], [10.0, "buono", "var(--blu)"], [9.0, "discreto", "var(--ambra,#e6a83c)"], [0, "base", "var(--txt3)"]];
  const F = [[10.3, "élite", "var(--verde)"], [9.7, "ottimo", "var(--verde)"], [9.0, "buono", "var(--blu)"], [8.1, "discreto", "var(--ambra,#e6a83c)"], [0, "base", "var(--txt3)"]];
  const tab = (sesso === "F" ? F : M);
  for (const row of tab) if (v >= row[0]) return { lab: row[1], col: row[2] };
  return { lab: "base", col: "var(--txt3)" };
}
// miglior PB (tempo) per una gara dallo storico PB dell'atleta
function _lanciatoPB(a, nome) {
  const rows = ((a.scheda && a.scheda.pb) || []).filter(x => x[0] === nome && _lnum(x[1]) != null && _lnum(x[1]) > 0);
  const p = ((typeof pbPreferGara === "function") ? pbPreferGara(rows) : rows).map(x => _lnum(x[1]));
  return p.length ? Math.min.apply(null, p) : null;
}
// "riserva di velocità": quanto della velocità massima l'atleta esprime in gara (100 m, o 60 m)
function _lanciatoRiserva(a, vmax) {
  const defs = [["100 m", 100, 85], ["60 m", 60, 90]];
  for (const [nome, metri, tipico] of defs) {
    const t = _lanciatoPB(a, nome);
    if (t) { const avg = metri / t; return { gara: nome, avg, ratio: avg / vmax * 100, tipico }; }
  }
  return null;
}

async function salvaLanciato() {
  const a = DEMO.atleti.find(x => x.id === lanciatoState.atletaRif);
  if (!a) { alert("Scegli un atleta."); return; }
  const r = _calcLanciato();
  if (!r.ok) { alert("Inserisci la distanza del tratto e almeno un tempo."); return; }
  const data = lanciatoState.data || (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10));
  const dati = {
    dist: r.dist, rincorsa: _lnum(lanciatoState.rincorsa), tempi: r.tempi, best: Math.round(r.bestT * 100) / 100,
    vmax: Math.round(r.vmax * 100) / 100, kmh: Math.round(r.kmh * 10) / 10, cv: r.cv != null ? Math.round(r.cv * 10) / 10 : null
  };
  if (lanciatoState.editId && typeof aggiornaSessione === "function") {
    aggiornaSessione(lanciatoState.editId, dati, data);
    lanciatoState.editId = null;
    alert(`Test del lanciato aggiornato per ${a.nome}.`);
  } else {
    if (typeof salvaSessione === "function") salvaSessione(a.id, "lanciato", dati, data);
    const note = `lanciato ${r.dist} m · best ${r.bestT.toFixed(2)} s${r.cv != null ? ` · CV ${r.cv.toFixed(1)}%` : ""}`;
    if (typeof creaTest === "function") await creaTest(a.id, { nome: `Vel. max lanciato ${r.dist} m`, valore: Math.round(r.vmax * 100) / 100, unita: "m/s", data, note });
    alert(`Salvato: velocità max ${r.vmax.toFixed(2)} m/s (${r.kmh.toFixed(1)} km/h) per ${a.nome}.`);
  }
  lanciatoState.tempi = ["", "", ""]; lanciatoState.data = ""; disegna();
}

// commento automatico: incrocia storico lanciato + PB 60 m indoor/100 m outdoor + Profilo F-V sprint
// e dice cosa sta succedendo (miglioramenti) e dove spingere (primi 30 m / accelerazione vs lanciato / velocità max vs tenuta).
function _commentoLanciato(a, r) {
  const sesso = (typeof _waSesso === "function") ? _waSesso(a) : "M";
  const vmaxBasso = (sesso === "F" ? r.vmax < 9.0 : r.vmax < 10.0);
  const righe = [];
  // 1) miglioramenti dallo storico lanciato
  const stor = (typeof sessioniDi === "function" ? sessioniDi(a.id, "lanciato") : []).filter(s => s.dati && s.dati.vmax != null);
  if (stor.length) {
    const dLast = r.vmax - stor[0].dati.vmax, dFirst = r.vmax - stor[stor.length - 1].dati.vmax;
    if (Math.abs(dLast) >= 0.03) righe.push(`${dLast > 0 ? "📈 <b>In crescita</b>" : "📉 <b>In calo</b>"}: ${dLast > 0 ? "+" : ""}${dLast.toFixed(2)} m/s dall'ultimo lanciato${stor.length > 1 && Math.abs(dFirst) >= 0.03 ? ` (${dFirst > 0 ? "+" : ""}${dFirst.toFixed(2)} dall'inizio)` : ""}.`);
    else righe.push(`Velocità massima <b>stabile</b> rispetto all'ultimo test.`);
  } else righe.push(`Primo lanciato salvato: sarà il riferimento per vedere i miglioramenti.`);
  // 2) riferimenti di gara: 60 m indoor + 100 m outdoor
  const t60 = _lanciatoPB(a, "60 m"), t100 = _lanciatoPB(a, "100 m");
  const REF60 = 80, REF100 = 86;
  let pct60 = null, pct100 = null;
  if (t60) { pct60 = (60 / t60) / r.vmax * 100; righe.push(`<b>60 m indoor</b> ${t60.toFixed(2)} s → media ${(60 / t60).toFixed(2)} m/s = <b>${pct60.toFixed(0)}%</b> della velocità massima <span style="color:var(--txt3)">(tipico ~${REF60}%)</span>.`); }
  if (t100) { pct100 = (100 / t100) / r.vmax * 100; righe.push(`<b>100 m outdoor</b> ${t100.toFixed(2)} s → media ${(100 / t100).toFixed(2)} m/s = <b>${pct100.toFixed(0)}%</b> della velocità massima <span style="color:var(--txt3)">(tipico ~${REF100}%)</span>.`); }
  if (!t60 && !t100) righe.push(`<span style="color:var(--txt3)">Aggiungi i PB di <b>60 m</b> e <b>100 m</b> nella scheda atleta: così leggo accelerazione / velocità massima / tenuta.</span>`);
  const def60 = (pct60 != null) ? REF60 - pct60 : null;
  const def100 = (pct100 != null) ? REF100 - pct100 : null;
  const enduranceDef = (def100 != null && def60 != null) ? def100 - def60 : null;   // perdita extra passando dal 60 al 100 = tenuta
  // 3) incrocio col Profilo F-V sprint (se c'è)
  const fv = (typeof sessioniDi === "function" ? sessioniDi(a.id, "fv-sprint") : [])[0];
  if (fv && fv.dati) {
    const d = fv.dati, pz = [];
    if (d.V0 != null) pz.push(`V0 ${Number(d.V0).toFixed(2)}`);
    if (d.F0kg != null) pz.push(`F0 ${Number(d.F0kg).toFixed(1)} N/kg`);
    if (d.Pmaxkg != null) pz.push(`Pmax ${Number(d.Pmaxkg).toFixed(1)} W/kg`);
    let confr = "";
    if (d.V0 != null) { const gap = r.vmax - Number(d.V0); confr = Math.abs(gap) < 0.4 ? " — coerente col lanciato" : (gap < 0 ? " — nel lanciato vai <b>sotto</b> la tua V0: potenziale di velocità da esprimere" : ""); }
    if (pz.length) righe.push(`Dal <b>Profilo F-V sprint</b>: ${pz.join(" · ")}${confr}.`);
  }

  // 4) DUE verdetti separati: per il 60 (indoor) e per il 100 (outdoor), così a seconda del momento della stagione sai dove spingere
  // 60 m: dominano ACCELERAZIONE + VELOCITÀ MASSIMA (la tenuta non è il limite su 60 m)
  let v60;
  if (def60 != null && def60 >= 3) v60 = { t: `Limite: <b>accelerazione</b> — raggiungi la velocità troppo tardi.${vmaxBasso ? " Anche il tetto di velocità è basso." : ""}`, col: "var(--blu)", come: `Partenze e blocchi, forza orizzontale (F0), sled 10-20% del peso, primi 10-30 m aggressivi.${vmaxBasso ? " In parallelo lanciati per alzare la velocità massima." : ""}` };
  else if (vmaxBasso) v60 = { t: `Parti bene: il limite è la <b>velocità massima</b> (tetto basso).`, col: "var(--ambra,#e6a83c)", come: `Lanciati 20-40 m a velocità piena, tecnica di massima velocità, pliometria, forza orientata a V0.` };
  else if (t60) v60 = { t: `Profilo <b>equilibrato</b> per il 60: buona partenza e buon tetto.`, col: "var(--verde)", come: `Mantieni accelerazione e velocità massima di qualità; cura reazione e primi appoggi.` };
  else v60 = { t: vmaxBasso ? `Per il 60 il limite probabile è la <b>velocità massima</b>.` : `Per il 60 contano <b>accelerazione</b> e <b>velocità massima</b>.`, col: "var(--txt3)", come: `Aggiungi il PB dei 60 m per dirti esattamente dove spingere. Intanto: partenze + lanciati di qualità.` };
  // 100 m: ACCELERAZIONE + VELOCITÀ MASSIMA + TENUTA (speed endurance nel finale)
  let v100;
  if (vmaxBasso) v100 = { t: `Il <b>tetto di velocità</b> frena tutta la gara.`, col: "var(--ambra,#e6a83c)", come: `Priorità velocità massima (lanciati, tecnica, forza/pliometria); poi accelerazione e tenuta.` };
  else if (def60 != null && def60 >= 3) v100 = { t: `Perdi già in partenza: lavora l'<b>accelerazione (primi 30 m)</b>.`, col: "var(--blu)", come: `Blocchi/partenze, F0, sled; poi cura la tenuta nel finale.` };
  else if ((enduranceDef != null && enduranceDef >= 3) || (def100 != null && def60 == null && def100 >= 4)) v100 = { t: `Parti e vai forte ma <b>cali nel finale</b>: lavora la <b>tenuta (speed endurance)</b>.`, col: "var(--blu)", come: `Prove 80-150 m a velocità sub-max/max, speed endurance specifica (lattacido breve), finali di gara.` };
  else if (t100 || t60) v100 = { t: `Profilo <b>equilibrato</b> per il 100.`, col: "var(--verde)", come: `Mantieni; rifinisci partenza e tenuta negli ultimi 30-40 m.` };
  else v100 = { t: `Per il 100 contano <b>accelerazione</b>, <b>velocità massima</b> e <b>tenuta</b>.`, col: "var(--txt3)", come: `Aggiungi i PB di 60 e 100 m per separare i tre aspetti. Intanto lavoro completo.` };

  const blocco = (titolo, v) => `<div style="border-top:1px solid var(--line2);padding-top:8px;margin-top:8px">
    <p style="font-weight:600;margin:0 0 2px">${titolo}</p>
    <p style="margin:0 0 4px;line-height:1.45;color:${v.col}">${v.t}</p>
    <p class="et" style="margin:0;line-height:1.55"><b>Cosa fare:</b> ${v.come}</p></div>`;

  return `<div class="card" style="border-color:rgba(77,154,255,.35)">
    <p style="font-weight:700;margin:0 0 6px">💬 Cosa sta succedendo</p>
    <div>${righe.map(x => `<p class="et" style="line-height:1.55;margin:0 0 5px">• ${x}</p>`).join("")}</div>
    ${blocco("🏟️ Se deve correre il <u>60 m</u> (indoor)", v60)}
    ${blocco("🏁 Se deve correre il <u>100 m</u> (outdoor)", v100)}
    <p class="et" style="line-height:1.5;margin:8px 0 0;color:var(--txt3)">La velocità del lanciato è la proprietà <b>V0</b> (velocità massima) del profilo Forza-Velocità di Morin-Samozino: V0 alto ma partenza no → forza orizzontale (F0); V0 è il limite → velocità massima.</p>
  </div>`;
}

function vistaTestLanciato() {
  const a = DEMO.atleti.find(x => x.id === lanciatoState.atletaRif);
  if (!lanciatoState.data) lanciatoState.data = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  const r = a ? _calcLanciato() : { ok: false };
  const sesso = (a && typeof _waSesso === "function") ? _waSesso(a) : "M";

  // tre caselle tempo
  const inputTempi = lanciatoState.tempi.map((t, i) => `
    <div><label class="lab">Prova ${i + 1} (s)</label>
      <input inputmode="decimal" value="${t}" placeholder="${i === 0 ? "es. 2.60" : "opz."}" oninput="setLanciatoTempo(${i},this.value)" onchange="disegna()" style="margin-top:6px"></div>`).join("");

  // risultato + lettura
  let risultato = "";
  if (r.ok) {
    const b = _lanciatoBanda(sesso, r.vmax);
    // affidabilità
    let aff = "";
    if (r.n >= 2 && r.cv != null) {
      const [lab, col] = r.cv <= 2 ? ["ottima", "var(--verde)"] : r.cv <= 4 ? ["buona", "var(--blu)"] : ["bassa (rifai)", "var(--rosso)"];
      aff = `<p class="et" style="margin-top:6px">Affidabilità: <b style="color:${col}">${lab}</b> · scarto tra le prove CV ${r.cv.toFixed(1)}% <span style="color:var(--txt3)">(buono se ≤2%)</span></p>`;
    } else {
      aff = `<p class="et" style="margin-top:6px;color:var(--txt3)">Metti 2-3 prove per avere l'affidabilità (CV): così sei sicuro che il dato è vero e non un errore di cronometro.</p>`;
    }
    const vals = r.vel.map((v) => `${v.toFixed(2)}`).join(" · ");
    risultato = `<div class="card" style="border-color:${b.col}">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:6px">
        <div><div class="et">Velocità massima (miglior prova)</div>
          <div style="font-size:30px;font-weight:800;line-height:1.1">${r.vmax.toFixed(2)} <span style="font-size:16px;font-weight:600">m/s</span></div>
          <div class="et">${r.kmh.toFixed(1)} km/h · tratto ${r.dist} m · best ${r.bestT.toFixed(2)} s</div></div>
        <span class="pill" style="background:${b.col}22;color:${b.col};font-size:14px;align-self:center">${b.lab}</span>
      </div>
      <p class="et" style="margin-top:8px">Velocità per prova: ${vals} m/s</p>
      ${aff}
    </div>
    ${_commentoLanciato(a, r)}`;
  }

  // storico
  const storia = (a && typeof sessioniDi === "function") ? sessioniDi(a.id, "lanciato") : [];
  const storiaHtml = storia.length ? `<div class="card"><p class="et" style="margin-bottom:6px">Storico lanciati · ${a.nome}</p>
      <table class="ptab" style="min-width:0"><thead><tr><th>Data</th><th>Tratto</th><th>Best (s)</th><th>Vel. max</th><th>CV</th><th></th></tr></thead>
      <tbody>${storia.map(s => { const d = s.dati || {}; return `<tr><td>${s.data}</td><td class="pauto">${d.dist} m</td><td class="pauto">${d.best != null ? d.best : "—"}</td><td class="pauto"><b>${d.vmax != null ? d.vmax + " m/s" : "—"}</b></td><td class="pauto">${d.cv != null ? d.cv + "%" : "—"}</td><td style="white-space:nowrap"><button class="chiudi" style="font-size:13px;color:var(--blu)" onclick="modificaLanciatoSessione('${s.id}')" aria-label="Modifica">✎</button><button class="chiudi" style="font-size:13px" onclick="eliminaSessione('${s.id}')" aria-label="Elimina">✕</button></td></tr>`; }).join("")}</tbody></table></div>` : "";

  return `
  <div class="card"><h3>Test del lanciato · velocità massima</h3>
    <p class="et" style="margin-top:2px">L'atleta arriva <b>lanciato</b> (con una rincorsa) e cronometri un tratto a velocità piena (10-50 m). Misura la <b>velocità massima</b> e ti dice come sta andando e cosa allenare.</p></div>
  ${typeof bloccoComeSiFa === "function" ? bloccoComeSiFa("test-lanciato") : ""}
  <div class="card">
    <label class="lab">Atleta</label>
    <select onchange="setLanciatoAtleta(this.value)" style="margin-top:6px">
      <option value="">— scegli —</option>${DEMO.atleti.map(x => `<option value="${x.id}" ${lanciatoState.atletaRif === x.id ? "selected" : ""}>${x.nome}</option>`).join("")}</select>
    <label class="lab" style="display:block;margin-top:12px">Data del test</label>
    <input type="date" value="${lanciatoState.data || ""}" onchange="setLanciatoData(this.value)" style="margin-top:6px">
    ${lanciatoState.editId ? `<p class="et" style="margin-top:10px;color:var(--blu)">✎ Stai <b>modificando</b> un test salvato. <button class="link-indietro" style="color:var(--txt3)" onclick="setLanciatoAtleta(lanciatoState.atletaRif)">annulla</button></p>` : ""}
    <div class="griglia2" style="margin-top:12px">
      <div><label class="lab">Tratto cronometrato</label>
        <select onchange="setLanciatoDist(this.value)" style="margin-top:6px">${LANCIATO_DIST.map(d => `<option value="${d}" ${lanciatoState.dist === d ? "selected" : ""}>${d} m lanciati</option>`).join("")}</select></div>
      <div><label class="lab">Rincorsa (m) <span style="color:var(--txt3)">opz.</span></label>
        <input inputmode="numeric" value="${lanciatoState.rincorsa}" placeholder="es. 20-30" oninput="setLanciatoRincorsa(this.value)" onchange="disegna()" style="margin-top:6px"></div>
    </div>
    <div class="griglia3" style="margin-top:12px">${inputTempi}</div>
    <p class="et" style="margin-top:8px;color:var(--txt3)">Metti 2-3 prove ben recuperate: si tiene la <b>migliore</b> e si controlla l'affidabilità. Stesse condizioni ogni volta (pista, scarpe, vento, rincorsa).</p>
    ${a ? `<button class="btn" style="margin-top:12px" onclick="salvaLanciato()">${lanciatoState.editId ? "Aggiorna il test" : "Salva il test"}</button>` : `<p class="et" style="margin-top:10px">Scegli un atleta per salvare.</p>`}
  </div>
  ${risultato}
  ${storiaHtml}`;
}


// ---------- MONITORAGGIO · ALLENAMENTI IN PIÙ (coach): chi si allena in più, quanto, e a che frequenza ----------
function setExtraMonPer(p) { S.extraMonPer = p; disegna(); }
function vistaExtraMonitor() {
  const per = S.extraMonPer || "28";
  const oggi = oggiISO(), d0 = new Date(oggi + "T12:00:00");
  const iso = x => x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
  let dal;
  if (per === "stag") { dal = d0.getMonth() >= 8 ? d0.getFullYear() + "-09-01" : (d0.getFullYear() - 1) + "-09-01"; }
  else { const x = new Date(d0); x.setDate(x.getDate() - Number(per) + 1); dal = iso(x); }
  const g = S.gruppo || "vel";
  const lista = atletiDelGruppo(g).slice().sort((x, y) => String(x.nome).localeCompare(String(y.nome)));
  const esc = v => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const tutti = [];
  const righe = lista.map(a => {
    const ex = ((DEMO.seduteSvolte && DEMO.seduteSvolte[a.id]) || []).filter(sv => sv.tipo === "extra" && sv.data >= dal && sv.data <= oggi);
    ex.forEach(sv => tutti.push({ a, sv }));
    const km = ex.reduce((t, sv) => t + (Number(sv.dati && sv.dati.km) || 0), 0);
    const min = ex.reduce((t, sv) => t + (Number(sv.durata_min) || 0), 0);
    const fc = ex.map(sv => sv.dati && sv.dati.orologio).filter(d => d && d.hrMedia != null);
    const fcMed = fc.length ? Math.round(fc.reduce((t, d) => t + d.hrMedia, 0) / fc.length) : null;
    const fcMax = fc.length ? Math.max.apply(null, fc.map(d => d.hrMax || 0)) : null;
    const rpe = ex.filter(sv => sv.rpe != null);
    const rpeMed = rpe.length ? rpe.reduce((t, sv) => t + Number(sv.rpe), 0) / rpe.length : null;
    return { a, n: ex.length, km, min, fcMed, fcMax, nFc: fc.length, rpeMed };
  }).filter(r => r.n);
  tutti.sort((x, y) => x.sv.data < y.sv.data ? 1 : x.sv.data > y.sv.data ? -1 : 0);
  const segm = [["28", "4 settimane"], ["90", "3 mesi"], ["stag", "Stagione"]].map(([k, l]) => `<button class="${per === k ? "on" : ""}" onclick="setExtraMonPer('${k}')">${l}</button>`).join("");
  const tot = righe.reduce((t, r) => ({ n: t.n + r.n, km: t.km + r.km, min: t.min + r.min }), { n: 0, km: 0, min: 0 });
  const tab = righe.length ? `<div class="card"><div class="p-scroll"><table class="ptab" style="min-width:0"><thead><tr><th>Atleta</th><th>N°</th><th>Km</th><th>Minuti</th><th>RPE</th><th>FC media</th></tr></thead>
      <tbody>${righe.map(r => `<tr onclick="apriAtleta('${r.a.id}')" style="cursor:pointer"><td><b>${esc(r.a.nome)}</b></td><td>${r.n}</td><td>${r.km ? (Math.round(r.km * 10) / 10).toString().replace(".", ",") : "—"}</td><td>${r.min || "—"}</td>
        <td>${r.rpeMed != null ? r.rpeMed.toFixed(1).replace(".", ",") : "—"}</td>
        <td>${r.fcMed != null ? `<b style="color:var(--rosso)">${r.fcMed}</b><span style="display:block;font-size:11.5px;color:var(--txt3)">max ${r.fcMax} · ${r.nFc} file</span>` : "—"}</td></tr>`).join("")}</tbody></table></div>
      <p class="et" style="margin:6px 0 0;color:var(--txt3)">Totale: <b>${tot.n}</b> allenament${tot.n === 1 ? "o" : "i"} in più${tot.km ? ` · <b>${(Math.round(tot.km * 10) / 10).toString().replace(".", ",")} km</b>` : ""}${tot.min ? ` · ${tot.min} minuti` : ""}. Gli allenamenti in più contano nel <b>carico</b> (RPE × minuti) ma non nelle presenze. FC media = dai file dell'orologio.</p></div>` : "";
  const elenco = tutti.length ? `<p class="sez">Ultimi allenamenti in più</p>${tutti.slice(0, 40).map(({ a, sv }) => {
      const k = (typeof _extraIdx === "function") ? _extraIdx(a.id, sv) : 0;
      return `<div style="cursor:pointer" onclick="vediExtra('${a.id}','${sv.data}',${k})"><p class="et" style="margin:8px 2px 3px;font-weight:600;color:var(--txt)">${esc(a.nome)}</p>${typeof _cardSvolta === "function" ? _cardSvolta(sv) : ""}</div>`; }).join("")}${tutti.length > 40 ? `<p class="et">… e altri ${tutti.length - 40}.</p>` : ""}` : "";
  return `${typeof chipsGruppi === "function" ? chipsGruppi() : ""}
    <div class="card"><h3>➕ Allenamenti in più</h3>
      <p class="et" style="margin-top:2px">Quello che gli atleti fanno <b>oltre al programma</b> (corse, pista, palestra, bici, nuoto), con km, minuti, RPE e la <b>frequenza cardiaca</b> quando caricano il file dell'orologio. Tocca un allenamento per vederlo col grafico.</p>
      <div class="segm" style="margin-top:10px">${segm}</div></div>
    ${tab || `<div class="card"><p class="et" style="margin:0">Nessun allenamento in più in questo periodo per ${nomeGruppo(g)}.</p></div>`}
    ${elenco}`;
}
