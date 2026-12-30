// Schermate di dettaglio dell'atleta: I miei dati, Presenze, Calendario.

// ---------- PB: GARA (cronometraggio ufficiale) vs ALLENAMENTO (sedute, test, tempi a mano) ----------
// r[7] = origine. Le righe vecchie senza origine valgono come gara (erano tutte inserite a mano dai risultati).
function pbOrig(r) { return (r && r[7]) === "allenamento" ? "allenamento" : "gara"; }
// etichetta uguale in tutta l'app: blu = gara, grigia = allenamento
function pbBadge(orig, corto) {
  const g = orig !== "allenamento";
  return `<span class="pill ${g ? "p-blu" : "p-grigio"}" style="font-size:10.5px;padding:1px 7px;font-weight:600;vertical-align:1px">${g ? "Gara" : (corto ? "All." : "Allenamento")}</span>`;
}
// tra le righe PB di un evento: se ce ne sono di GARA usa solo quelle, altrimenti quelle d'allenamento
function pbPreferGara(rows) { const g = (rows || []).filter(r => pbOrig(r) === "gara"); return g.length ? g : (rows || []); }
// scelta "dove è stato fatto" nel foglio PB
function _setOrigPB(btn, v) {
  const box = document.getElementById("fOrig"); if (!box) return;
  box.dataset.v = v;
  box.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === btn));
}

// ---------- Scheda atleta (copia del foglio "Atleta": la vedono atleta E allenatore) ----------
function schedaAtleta(a, mod) {
  const s = a.scheda || {}, an = s.anagrafica || {};
  const anag = [
    ["Categoria", an.categoria], ["Anno", an.anno],
    ["Data di nascita", an.nascita], ["Lead Leg", an.gambaStacco],
    ["Altezza", an.altezza ? an.altezza + " cm" : ""], ["Peso rif.", an.peso ? an.peso + " kg" : ""],
    ["Disciplina", nomeDisciplina(a.disciplina)], ["Specialità", a.specialita]
  ];
  // mod: true/"full" = tutto editabile (coach); "pb" = solo i PB (atleta); false = sola lettura
  const canEdit = (tipo) => mod === true || mod === "full" || mod === tipo;
  const del = (tab, key, id, i) => canEdit(key === "massimali" ? "massimale" : key === "salti" ? "test" : "pb")
    ? `<button class="chiudi" style="font-size:15px" onclick="eliminaVoce('${tab}','${a.id}','${id}','${key}',${i})" aria-label="Elimina">✕</button>` : "";
  // ✎ modifica una voce già inserita (correzione di valore/data): riapre il foglio precompilato
  const edi = (tipo, id) => canEdit(tipo)
    ? `<button class="chiudi" style="font-size:14px;color:var(--blu)" onclick="apriAggiungi('${tipo}','${a.id}','${id}')" aria-label="Modifica">✎</button>` : "";
  const agg = (tipo, label, orig) => canEdit(tipo)
    ? `<button class="btn btn-2" style="margin-top:10px" onclick="apriAggiungi('${tipo}','${a.id}','','${orig || ""}')">＋ ${label}</button>` : "";

  const disc = a.disciplina;
  const pbRow = (r, i, nota) => {
    const [d, t, data, stag, ob, id, dataFull, origine, vento] = r;
    const suff = pbSuff(disc, d);   // unità in base all'EVENTO (m per salti/lanci, s per corse) — serve per le prove multiple
    const ventoTxt = (vento != null && vento !== "") ? " · vento " + (Number(vento) > 0 ? "+" : "") + Number(vento).toFixed(1) : "";
    return `<div class="riga">
      <div style="flex:1;min-width:0">
        <div style="font-weight:500">${d}</div>
        <div class="et" style="margin-top:1px">${data ? "fatto il " + data : "—"}${ventoTxt}${(stag != null && stag !== "") ? " · miglior stagione " + fmtMisura(disc, stag, d) + suff : ""}</div>
        ${(ob != null && ob !== "") ? `<div style="font-size:12px;color:var(--blu);margin-top:2px">obiettivo ${fmtMisura(disc, ob, d) + suff}</div>` : ""}
        ${nota || ""}
      </div>
      <div style="display:flex;align-items:center;gap:10px"><b style="font-size:17px">${fmtMisura(disc, t, d)}${pbEDistanza(disc, d) ? " m" : ""}</b>${edi("pb", id)}${del("pb", "pb", id, i)}</div></div>`;
  };
  const bestDi = (origine) => {
    const filt = (s.pb || []).map((r, i) => [r, i]).filter(x => pbOrig(x[0]) === origine);
    const best = {};
    filt.forEach(x => {
      const d = x[0][0], t = parseMisura(disc, x[0][1], d);
      if (t == null || isNaN(t)) return;
      if (!(d in best)) { best[d] = x; return; }
      const bt = parseMisura(disc, best[d][0][1], d);
      const meglio = pbPiuAltoMeglio(disc, d) ? t > bt : t < bt;   // salti/lanci: più lungo; corse: meno
      if (meglio) best[d] = x;
    });
    return best;
  };
  const bestGara = bestDi("gara"), bestAllen = bestDi("allenamento");
  const pbGara = Object.values(bestGara).map(x => pbRow(x[0], x[1])).join("");
  // allenamento: accanto, il PB di GARA sulla stessa prova (se c'è) — così si vede subito la differenza
  const pbAllen = Object.values(bestAllen).map(x => {
    const d = x[0][0], g = bestGara[d];
    const nota = g ? `<div class="et" style="margin-top:2px">in gara ${fmtMisura(disc, g[0][1], d)}${pbEDistanza(disc, d) ? " m" : ""}</div>` : "";
    return pbRow(x[0], x[1], nota);
  }).join("");
  const mx = (s.massimali || []).map((r, i) => {
    const [n, kg, data, note, id] = r;
    return `<div class="riga">
      <div><div style="font-weight:500">${n}</div>
        <div class="et">${[data, note].filter(Boolean).join(" · ") || "—"}</div></div>
      <div style="display:flex;align-items:center;gap:10px"><b style="font-size:17px">${kg} <span style="font-size:13px;color:var(--txt2)">kg</span></b>${edi("massimale", id)}${del("massimale", "massimali", id, i)}</div></div>`;
  }).join("");
  const salti = (s.salti || []).map((r, i) => {
    const [n, v, u, data, id] = r;
    return `<div class="riga">
      <div><div style="font-weight:500">${n}</div><div class="et">${data || "—"}</div></div>
      <div style="display:flex;align-items:center;gap:10px"><b style="font-size:16px">${v} <span style="font-size:13px;color:var(--txt2)">${u}</span></b>${edi("test", id)}${del("test", "salti", id, i)}</div></div>`;
  }).join("");

  return `
  <div class="card">
    <div style="display:flex;align-items:center;gap:12px">
      ${avatarAtleta(a)}
      <div><h3>${a.nome}${a.bloccato ? ' <span title="Sola lettura">🔒</span>' : ""}</h3><p class="et" style="margin-top:2px">${nomeDisciplina(a.disciplina)} · ${a.specialita}${an.categoria ? " · " + an.categoria : ""}</p></div>
    </div>
  </div>

  <div class="card">
    <p class="et" style="margin-bottom:8px">Dati anagrafici</p>
    <div class="griglia2">${anag.map(([k, v]) =>
      `<div class="num"><div class="k">${k}</div><div class="v" style="font-size:15px">${v || "—"}</div></div>`).join("")}</div>
  </div>

  <div class="card" style="border-left:3px solid var(--blu)">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:2px"><h3 style="margin:0">🏆 PB in gara</h3>${pbBadge("gara")}</div>
    <p class="et" style="margin:0 0 6px">Tempi e misure ufficiali delle gare. Sono questi a calcolare i tempi da fare in allenamento.</p>
    ${pbGara || `<p class="et">Nessun PB in gara. Registra un risultato dalla pagina Gare.</p>`}
    ${agg("pb", "Aggiungi PB in gara", "gara")}
  </div>

  <div class="card" style="border-left:3px solid var(--line2)">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:2px"><h3 style="margin:0">🏋 PB in allenamento</h3>${pbBadge("allenamento")}</div>
    <p class="et" style="margin:0 0 6px">Migliori tempi delle sedute e dei test (spesso presi a mano). Si aggiornano da soli quando l'atleta chiude una seduta.</p>
    ${pbAllen || `<p class="et">Nessun PB in allenamento. Si riempie dai test sprint e dalle sedute di pista.</p>`}
    ${agg("pb", "Aggiungi PB in allenamento", "allenamento")}
  </div>

  <div class="card">
    <p class="et" style="margin-bottom:6px">Massimali di forza</p>
    ${mx || `<p class="et">Nessun massimale inserito.</p>`}
    ${agg("massimale", "Aggiungi massimale")}
  </div>

  <div class="card">
    <p class="et" style="margin-bottom:6px">Salti e test</p>
    ${salti || `<p class="et">Nessun test inserito.</p>`}
    ${agg("test", "Aggiungi test")}
  </div>
  ${typeof blkPrevStorico === "function" ? blkPrevStorico(a.id) : ""}`;
}

// Voci del foglio Atleta (per i menù a tendina).
const DIST_PB = ["30 m lanciato", "30 m blocchi", "60 m", "80 m", "100 m", "120 m", "150 m", "200 m", "300 m", "400 m"];
// eventi PB per disciplina
const EV_VELOCITA = [
  ["Velocità", ["30 m lanciato", "30 m blocchi", "60 m", "80 m", "100 m", "120 m", "150 m", "200 m", "300 m", "400 m"]],
  ["Ostacoli", ["60 hs", "100 hs", "110 hs", "400 hs"]],
  ["Salti", ["Salto in lungo", "Salto triplo", "Salto in alto", "Salto con l'asta"]]
];
const EV_MEZZO = ["600 m", "800 m", "1000 m", "1200 m", "1500 m", "1 miglio", "2000 m", "2000 siepi", "3000 m", "3000 siepi", "5000 m", "10000 m", "10 km strada", "Mezza maratona", "Maratona", "Campestre"];
const ATTREZZI_LANCI = [
  ["Femminile", ["Giavellotto 400 g", "Giavellotto 500 g", "Giavellotto 600 g", "Disco 1 kg", "Peso 3 kg", "Peso 4 kg", "Martello 3 kg", "Martello 4 kg"]],
  ["Maschile", ["Giavellotto 600 g", "Giavellotto 700 g", "Giavellotto 800 g", "Disco 1,5 kg", "Disco 1,75 kg", "Disco 2 kg", "Peso 4 kg", "Peso 5 kg", "Peso 6 kg", "Peso 7,26 kg", "Martello 4 kg", "Martello 5 kg", "Martello 6 kg", "Martello 7,26 kg"]]
];
// PROVE MULTIPLE: l'atleta può inserire PB di corse, ostacoli, salti e lanci insieme
const EV_PROVE = [
  ["Corse", ["60 m", "100 m", "150 m", "200 m", "300 m", "400 m", "600 m", "800 m", "1000 m", "1500 m"]],
  ["Ostacoli", ["60 hs", "80 hs", "100 hs", "110 hs", "400 hs"]],
  ["Salti", ["Salto in lungo", "Salto in alto", "Salto triplo", "Salto con l'asta"]],
  ["Lanci", ["Peso", "Disco", "Giavellotto", "Martello"]]
];
// tipo di misura in base all'EVENTO (per le prove multiple) o alla disciplina:
// "distanza" = salti/lanci (metri, più alto = meglio) · "mezzo" = mm:ss · "tempo" = sec.cent (più basso = meglio)
function _pbTipo(disc, ev) {
  // se conosco l'EVENTO decido da quello (indispensabile per le prove multiple; corregge anche i salti dei velocisti):
  if (ev != null && ev !== "") {
    if (typeof EV_SALTI !== "undefined" && EV_SALTI.includes(ev)) return "distanza";
    if (/peso|disco|giavellotto|martello/i.test(String(ev))) return "distanza";
    if (typeof EV_MEZZO !== "undefined" && EV_MEZZO.includes(ev)) return "mezzo";
  }
  // altrimenti dalla disciplina (comportamento invariato quando l'evento non è passato):
  if (disc === "lanci") return "distanza";
  if (disc === "mezzofondo" || disc === "fondo") return "mezzo";
  return "tempo";
}
// etichetta leggibile della disciplina (per la visualizzazione)
function nomeDisciplina(d) {
  return ({ velocita: "Velocità / Salti", "velocità": "Velocità / Salti", lanci: "Lanci", mezzofondo: "Mezzofondo / Fondo", fondo: "Mezzofondo / Fondo", prove: "Prove multiple", palestra: "Solo palestra" })[d] || (d || "");
}
function eventiPB(disc) {
  if (disc === "prove") return EV_PROVE;
  if (disc === "lanci") return ATTREZZI_LANCI;
  if (disc === "mezzofondo" || disc === "fondo") return EV_MEZZO;
  return EV_VELOCITA;
}
// opzioni <option>/<optgroup> per un <select> normale, con selezione corrente
function _optsPB(voci, sel) {
  const o = x => `<option ${sel === x ? "selected" : ""}>${x}</option>`;
  return (voci.length && Array.isArray(voci[0]))
    ? voci.map(g => `<optgroup label="${g[0]}">${g[1].map(o).join("")}</optgroup>`).join("")
    : voci.map(o).join("");
}
function labelPB(disc) {
  if (disc === "lanci") return { ev: "Attrezzo", val: "Misura (m)", ph: "es. 45.20", mode: "decimal", val2: "Miglior misura stagione (m)", ob: "Obiettivo (m)" };
  if (disc === "mezzofondo" || disc === "fondo") return { ev: "Distanza", val: "Tempo (min:sec o sec)", ph: "es. 4:02.5", mode: "text", val2: "Miglior tempo stagione", ob: "Obiettivo" };
  if (disc === "prove") return { ev: "Prova", val: "Misura (tempo per le corse, metri per salti/lanci)", ph: "es. 12.86 / 6.50", mode: "text", val2: "Miglior stagione", ob: "Obiettivo" };
  return { ev: "Prova", val: "Tempo (s) — per i salti: misura (m)", ph: "es. 12.86", mode: "decimal", val2: "Miglior stagione", ob: "Obiettivo" };
}
// --- misure PB per disciplina: tempi (secondi) per corsa, distanze (metri) per lanci/salti ---
function pbEDistanza(disc, ev) { return _pbTipo(disc, ev) === "distanza"; }   // metri (più lungo = meglio)
function pbPiuAltoMeglio(disc, ev) { return _pbTipo(disc, ev) === "distanza"; }
// parse robusto → numero (secondi per i tempi, metri per le distanze). NON perde i decimali.
function parseMisura(disc, raw, ev) {
  if (raw == null) return null;
  let x = String(raw).trim(); if (x === "") return null;
  x = x.replace(",", ".");
  if (x.indexOf(":") >= 0) { const p = x.split(":"); return (Number(p[0]) || 0) * 60 + (Number(p[1]) || 0); } // mm:ss(.cc)
  if (_pbTipo(disc, ev) === "mezzo") {
    const dot = x.indexOf(".");
    if (dot >= 0) { const R = x.slice(dot + 1); if (R.length === 2 && Number(R) < 60) return (Number(x.slice(0, dot)) || 0) * 60 + Number(R); } // "2.40" → 2:40
    return Number(x); // solo secondi (eventuali decimali)
  }
  return Number(x); // velocità (s) / lanci-salti (m)
}
// formatta per la visualizzazione PRESERVANDO zeri e centesimi
function fmtMisura(disc, val, ev) {
  if (val == null || val === "") return "—";
  const n = (typeof val === "number") ? val : parseMisura(disc, val, ev);
  if (n == null || isNaN(n)) return String(val);
  if (_pbTipo(disc, ev) === "mezzo") {
    const m = Math.floor(n / 60), s = n - m * 60, whole = Math.floor(s + 1e-6), cc = Math.round((s - whole) * 100);
    const base = m + ":" + String(whole).padStart(2, "0");
    return cc > 0 ? base + "." + String(cc).padStart(2, "0") : base;
  }
  return n.toFixed(2); // velocità (s) e lanci/salti (m): sempre 2 decimali → 45.20, 10.90
}
function pbSuff(disc, ev) { const t = _pbTipo(disc, ev); return t === "distanza" ? " m" : (t === "mezzo" ? "" : " s"); }

// ---------- Foto atleta (scattata o scelta dall'app, ridimensionata sul dispositivo) ----------
function fotoAtleta(id) { return (DEMO.atletaFoto && DEMO.atletaFoto[id]) || ""; }
// avatar: foto se c'è, altrimenti iniziali. size in px (default 46).
function avatarAtleta(a, size) {
  size = size || 46;
  const src = fotoAtleta(a.id);
  if (src) return `<div class="avatar" style="width:${size}px;height:${size}px;padding:0;overflow:hidden"><img src="${src}" alt="" style="width:100%;height:100%;object-fit:cover;display:block"></div>`;
  const ini = (a.nome || "").split(" ").map(x => x[0]).join("").slice(0, 3);
  return `<div class="avatar" style="width:${size}px;height:${size}px">${ini}</div>`;
}
// carica una foto (input file: su telefono offre Fotocamera o Libreria), ritaglia quadrata e comprime a 256px
function caricaFotoAtleta(input, id) {
  const file = input && input.files && input.files[0]; if (!file) return;
  if (!/^image\//.test(file.type || "")) { alert("Scegli un'immagine."); return; }
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const D = 256, cv = document.createElement("canvas"); cv.width = D; cv.height = D;
      const ctx = cv.getContext("2d");
      const side = Math.min(img.width, img.height), sx = (img.width - side) / 2, sy = (img.height - side) / 2;
      ctx.drawImage(img, sx, sy, side, side, 0, 0, D, D);
      let q = 0.82, uri = cv.toDataURL("image/jpeg", q);
      while (uri.length > 160000 && q > 0.4) { q -= 0.12; uri = cv.toDataURL("image/jpeg", q); } // tetto ~120KB
      DEMO.atletaFoto = DEMO.atletaFoto || {};
      DEMO.atletaFoto[id] = uri;
      if (typeof salvaCustom === "function") salvaCustom();
      disegna();
    };
    img.onerror = () => alert("Immagine non valida.");
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}
function rimuoviFotoAtleta(id) {
  if (DEMO.atletaFoto) delete DEMO.atletaFoto[id];
  if (typeof salvaCustom === "function") salvaCustom();
  disegna();
}

const ESERCIZI_MASSIMALI = ["Squat", "1/2 Squat", "Panca piana", "Stacco", "Trap Bar", "Military press", "Strappo (snatch)", "Girata (clean)", "Hip thrust", "Pressa"];
const TEST_SALTI = [["CMJ", "cm"], ["SJ", "cm"], ["Drop jump", "cm"], ["RSI", "index"], ["Broad jump", "cm"], ["Sprint 30 m volante", "s"],
  ["Pistol squat dx", "0-3"], ["Pistol squat sx", "0-3"],
  ["Rotazione interna anca dx", "°"], ["Rotazione interna anca sx", "°"],
  ["Rotazione esterna anca dx", "°"], ["Rotazione esterna anca sx", "°"]];

// Menù a tendina con le voci + "Altro…" (che apre un campo libero).
// voci = array piatto, oppure array di gruppi [ ["Etichetta", [voci...]], ... ] per gli optgroup.
function tendina(id, voci, extra) {
  const opt = x => `<option value="${x.replace(/"/g, "&quot;")}">${x}</option>`;
  const body = (voci.length && Array.isArray(voci[0]))
    ? voci.map(g => `<optgroup label="${g[0]}">${g[1].map(opt).join("")}</optgroup>`).join("")
    : voci.map(opt).join("");
  return `<select id="${id}" onchange="toggleAltro('${id}')${extra || ""}">
      ${body}
      <option value="__altro__">Altro…</option>
    </select>
    <input id="${id}b" placeholder="scrivi…" style="display:none;margin-top:8px">`;
}
function toggleAltro(id) {
  const sel = document.getElementById(id), inp = document.getElementById(id + "b");
  if (inp) inp.style.display = sel.value === "__altro__" ? "block" : "none";
}
function autoUnita() {
  const s = document.getElementById("f1"), u = document.getElementById("f3");
  if (!s || !u) return;
  const opt = s.options[s.selectedIndex], uu = opt ? opt.getAttribute("data-u") : "";
  if (uu) u.value = uu;
}
// legge il valore di una tendina (o il campo libero se "Altro")
function valTendina(id) {
  const s = document.getElementById(id);
  if (!s) return "";
  return s.value === "__altro__" ? ((document.getElementById(id + "b") || {}).value || "").trim() : s.value;
}

// campi misura "stile data" per il PB: mentre scrivi, riempiti i 2 numeri (o digitato un separatore .,:)
// passa da solo al campo successivo; l'eventuale cifra in più "trabocca" (regge incolla e scrittura veloce).
// Backspace su campo vuoto torna al campo precedente.
function tempoAuto(el) {
  const sep = /[.,:]/.test(el.value);                    // ha digitato un separatore → vai avanti (utile per i secondi a 1 cifra, es. 9.58)
  const digits = el.value.replace(/[^0-9]/g, "");
  el.value = digits.slice(0, 2);
  const nextId = el.getAttribute("data-next");
  if (!nextId) return;
  const n = document.getElementById(nextId); if (!n) return;
  const rest = digits.slice(2);
  if (rest) { n.value = rest; n.focus(); tempoAuto(n); }                       // trabocco
  else if (digits.length >= 2 || (sep && digits.length >= 1)) { n.focus(); n.select(); }
}
function tempoBack(ev, prevId) {
  if (ev.key === "Backspace" && ev.target.value === "" && prevId) { const p = document.getElementById(prevId); if (p) { p.focus(); ev.preventDefault(); } }
}
function _campoNum(id, lab, ph, next, prev) {
  return `<div style="flex:1;min-width:0"><span class="et" style="display:block;margin-bottom:3px;text-align:center">${lab}</span>
    <input id="${id}" inputmode="numeric" placeholder="${ph}"${next ? ` data-next="${next}"` : ""} oninput="tempoAuto(this)"${prev ? ` onkeydown="tempoBack(event,'${prev}')"` : ""} style="text-align:center;padding-left:4px;padding-right:4px"></div>`;
}
const _sepPB = ch => `<span style="padding-bottom:9px;font-weight:700;color:var(--txt2)">${ch}</span>`;
// MEZZOFONDO: ore : min : sec . cent
function campiTempoMezzo(pfx) {
  return `<div style="display:flex;align-items:flex-end;gap:5px;margin-top:6px">
    ${_campoNum(pfx + "o", "ore", "0", pfx + "m", null)}${_sepPB(":")}${_campoNum(pfx + "m", "min", "00", pfx + "s", pfx + "o")}${_sepPB(":")}${_campoNum(pfx + "s", "sec", "00", pfx + "c", pfx + "m")}${_sepPB(".")}${_campoNum(pfx + "c", "cent", "00", null, pfx + "s")}
  </div>`;
}
// VELOCITÀ: sec . cent
function campiTempoVel(pfx) {
  return `<div style="display:flex;align-items:flex-end;gap:5px;margin-top:6px;max-width:230px">
    ${_campoNum(pfx + "s", "sec", "00", pfx + "c", null)}${_sepPB(".")}${_campoNum(pfx + "c", "cent", "00", null, pfx + "s")}
  </div>`;
}
// LANCI / SALTI: metri . cm
function campiDistanza(pfx) {
  return `<div style="display:flex;align-items:flex-end;gap:5px;margin-top:6px;max-width:230px">
    ${_campoNum(pfx + "me", "metri", "0", pfx + "cm", null)}${_sepPB(".")}${_campoNum(pfx + "cm", "cm", "00", null, pfx + "me")}
  </div>`;
}
// piccola finestrella vento (m/s) per gli sprint e i salti in estensione
function campoVento() {
  return `<div style="margin-top:12px;max-width:160px"><label class="lab">Vento (m/s)</label>
    <input id="f2v" inputmode="text" placeholder="es. +1.5" style="margin-top:6px"></div>`;
}
// eventi con lettura del vento (sprint ≤200 e salto in lungo/triplo)
const EV_SALTI = ["Salto in lungo", "Salto triplo", "Salto in alto", "Salto con l'asta"];
const EV_VENTO = ["30 m lanciato", "60 m", "80 m", "100 m", "120 m", "150 m", "200 m", "60 hs", "100 hs", "110 hs", "Salto in lungo", "Salto triplo"];
// campi misura giusti in base a disciplina + evento scelto (i salti sono distanze anche se l'atleta è "velocità")
function misuraHTMLPB(disc, ev) {
  const tipo = _pbTipo(disc, ev);
  if (tipo === "mezzo") return { lab: "Tempo (ore : min : sec . cent)", html: campiTempoMezzo("f2") };
  if (tipo === "distanza") return { lab: "Misura (metri . cm)", html: campiDistanza("f2") + (EV_VENTO.includes(ev) ? campoVento() : "") };
  return { lab: "Tempo (sec . cent)", html: campiTempoVel("f2") + (EV_VENTO.includes(ev) ? campoVento() : "") };
}
function primoEvento(disc) { const v = eventiPB(disc); return (v.length && Array.isArray(v[0])) ? v[0][1][0] : v[0]; }
// quando cambio evento nel menù, aggiorno i campi misura (tempo/distanza) e il vento
function aggiornaMisuraPB(disc) {
  const ev = valTendina("f1"), M = misuraHTMLPB(disc, ev);
  const lab = document.getElementById("misuraLab"), box = document.getElementById("misuraBox");
  if (lab) lab.textContent = M.lab;
  if (box) box.innerHTML = M.html;
}

// trova la riga di scheda (pb/massimale/test) per id — per precompilare la modifica
function _schedaRowVoce(atletaId, tipo, id) {
  const a = DEMO.atleti.find(x => x.id === atletaId); if (!a || !a.scheda) return null;
  const key = tipo === "massimale" ? "massimali" : tipo === "test" ? "salti" : "pb";
  const idIdx = tipo === "pb" ? 5 : 4;
  return (a.scheda[key] || []).find(r => String(r[idIdx]) === String(id)) || null;
}
// Foglio per aggiungere o MODIFICARE (editId) una voce della scheda (solo allenatore).
function apriAggiungi(tipo, atletaId, editId, origPB) {
  let campi, tit;
  const mod = editId ? " (modifica)" : "";
  if (tipo === "pb") {
    tit = (editId ? "Modifica PB" : "Nuovo PB");
    const at = DEMO.atleti.find(x => x.id === atletaId);
    const disc = at ? at.disciplina : "velocita";
    const L = labelPB(disc);
    const isTempo = (disc === "mezzofondo" || disc === "fondo");
    const M0 = misuraHTMLPB(disc, primoEvento(disc));   // campi iniziali (si aggiornano al cambio evento)
    const old = editId ? _schedaRowVoce(atletaId, "pb", editId) : null;
    const o0 = old ? pbOrig(old) : (origPB === "allenamento" ? "allenamento" : "gara");
    campi = `<label class="lab">Dove è stato fatto</label>
      <div class="segm" id="fOrig" data-v="${o0}" style="margin:6px 0 12px">
        <button type="button" class="${o0 === "gara" ? "on" : ""}" onclick="_setOrigPB(this,'gara')">🏆 In gara</button>
        <button type="button" class="${o0 === "allenamento" ? "on" : ""}" onclick="_setOrigPB(this,'allenamento')">🏋 In allenamento</button>
      </div>
      <label class="lab">${L.ev}</label>${tendina("f1", eventiPB(disc), ";aggiornaMisuraPB('" + disc + "')")}
      <label class="lab" id="misuraLab" style="display:block;margin-top:12px">${M0.lab}</label>
      <div id="misuraBox">${M0.html}</div>
      <label class="lab" style="display:block;margin-top:12px">Data</label><input id="f3" type="date" style="margin-top:6px">
      <div class="griglia2" style="margin-top:12px"><div><label class="lab">${L.val2}</label><input id="f4" inputmode="${L.mode}" placeholder="${isTempo ? "es. 2:38" : L.ph}" style="margin-top:6px"></div>
        <div><label class="lab">${L.ob}</label><input id="f5" inputmode="${L.mode}" placeholder="${isTempo ? "es. 2:35" : L.ph}" style="margin-top:6px"></div></div>`;
  } else if (tipo === "massimale") {
    tit = (editId ? "Modifica massimale" : "Nuovo massimale");
    campi = `<label class="lab">Esercizio</label>${tendina("f1", ESERCIZI_MASSIMALI)}
      <label class="lab" style="display:block;margin-top:12px">1RM (kg)</label><input id="f2" inputmode="numeric" placeholder="120" style="margin-top:6px">
      <label class="lab" style="display:block;margin-top:12px">Data</label><input id="f3" type="date" style="margin-top:6px">
      <label class="lab" style="display:block;margin-top:12px">Note</label><input id="f4" placeholder="opzionale" style="margin-top:6px">`;
  } else {
    tit = (editId ? "Modifica test" : "Nuovo test");
    campi = `<label class="lab">Test</label>
      <select id="f1" onchange="toggleAltro('f1');autoUnita()">
        ${TEST_SALTI.map(([n, u]) => `<option value="${n}" data-u="${u}">${n}</option>`).join("")}
        <option value="__altro__">Altro…</option>
      </select>
      <input id="f1b" placeholder="scrivi…" style="display:none;margin-top:8px">
      <label class="lab" style="display:block;margin-top:12px">Valore</label><input id="f2" inputmode="decimal" placeholder="45" style="margin-top:6px">
      <label class="lab" style="display:block;margin-top:12px">Unità</label><input id="f3" value="${TEST_SALTI[0][1]}" placeholder="cm" style="margin-top:6px">
      <label class="lab" style="display:block;margin-top:12px">Data</label><input id="f4" type="date" style="margin-top:6px">`;
  }
  mostraFoglio(`
    <div class="foglio-top"><h3>${tit}</h3>
      <button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
    ${campi}
    <button class="btn" style="margin-top:16px" onclick="salvaVoce('${tipo}','${atletaId}','${editId || ""}')">${editId ? "Salva le modifiche" : "Salva"}</button>`);
  if (editId) _prefillVoce(tipo, atletaId, editId);
}
// precompila i campi del foglio con i valori della voce da modificare (il foglio è già nel DOM)
function _prefillVoce(tipo, atletaId, id) {
  const row = _schedaRowVoce(atletaId, tipo, id); if (!row) return;
  const set = (fid, v) => { const el = document.getElementById(fid); if (el != null && v != null) el.value = v; };
  if (tipo === "massimale") {
    set("f1", row[0]); set("f2", row[1]); set("f3", row[5] || ""); set("f4", row[3] || "");
  } else if (tipo === "test") {
    const known = (typeof TEST_SALTI !== "undefined") && TEST_SALTI.some(x => x[0] === row[0]);
    if (known) { set("f1", row[0]); } else { set("f1", "__altro__"); if (typeof toggleAltro === "function") toggleAltro("f1"); set("f1b", row[0]); }
    set("f2", row[1]); set("f3", row[2] || ""); set("f4", row[5] || "");
  } else {   // pb: evento + misura scomposta per tipo + data + stagione/obiettivo + vento
    const at = DEMO.atleti.find(x => x.id === atletaId); const disc = at ? at.disciplina : "velocita";
    const ev = row[0], tempo = row[1];
    set("f1", ev); if (typeof aggiornaMisuraPB === "function") aggiornaMisuraPB(disc);   // ricostruisce i campi misura per l'evento
    const t = (typeof _pbTipo === "function") ? _pbTipo(disc, ev) : "velocita";
    if (tempo != null && tempo !== "") {
      const nTot = Number(tempo);
      if (t === "mezzo") { const o = Math.floor(nTot / 3600), rem = nTot - o * 3600, m = Math.floor(rem / 60), s = rem - m * 60, w = Math.floor(s + 1e-6), cc = Math.round((s - w) * 100); set("f2o", o || 0); set("f2m", m); set("f2s", w); set("f2c", cc); }
      else if (t === "distanza") { const me = Math.floor(nTot + 1e-9), cm = Math.round((nTot - me) * 100); set("f2me", me); set("f2cm", String(cm).padStart(2, "0")); }
      else { const s = Math.floor(nTot + 1e-9), cc = Math.round((nTot - s) * 100); set("f2s", s); set("f2c", String(cc).padStart(2, "0")); }
    }
    set("f3", row[6] || "");
    if (row[3] != null && row[3] !== "") set("f4", fmtMisura(disc, row[3], ev));
    if (row[4] != null && row[4] !== "") set("f5", fmtMisura(disc, row[4], ev));
    if (row[8] != null && row[8] !== "") set("f2v", (Number(row[8]) > 0 ? "+" : "") + Number(row[8]));
  }
}

async function salvaVoce(tipo, atletaId, editId) {
  editId = editId || null;
  const v = id => ((document.getElementById(id) || {}).value || "").trim();
  const num = x => {
    if (x === "" || x == null) return null;
    x = String(x).replace(",", ".");
    if (x.indexOf(":") >= 0) { const p = x.split(":"); return Number(p[0]) * 60 + Number(p[1]); } // min:sec → secondi
    const n = Number(x); return isNaN(n) ? null : n;
  };
  const n1 = valTendina("f1");
  let ok = false;
  if (tipo === "pb") {
    if (!n1) { alert("Scegli l'evento."); return; }
    const at = DEMO.atleti.find(x => x.id === atletaId);
    const disc = at ? at.disciplina : "velocita";
    const parseVento = () => { const w = v("f2v"); if (w === "") return null; const n = parseFloat(String(w).replace(",", ".").replace("+", "")); return isNaN(n) ? null : n; };
    let tempoNum, vento = null;
    const tipoM = _pbTipo(disc, n1);   // misura in base all'evento (per le prove multiple: corsa=tempo, salto/lancio=metri, mezzofondo=min:sec)
    if (tipoM === "mezzo") {                                   // ore : min : sec . cent → secondi
      const o = Number(v("f2o")) || 0, m = Number(v("f2m")) || 0, sec = Number(v("f2s")) || 0, cc = Number(v("f2c")) || 0;
      if (!o && !m && !sec) { alert("Inserisci il tempo (almeno minuti e secondi)."); return; }
      tempoNum = o * 3600 + m * 60 + sec + cc / 100;
    } else if (tipoM === "distanza") {                         // metri . cm → metri (salti/lanci)
      const me = Number(v("f2me")) || 0, cm = Number(v("f2cm")) || 0;
      if (!me && !cm) { alert("Inserisci la misura (metri)."); return; }
      tempoNum = me + cm / 100;
      vento = parseVento();
    } else {                                                   // corsa: sec . cent → secondi
      const sec = Number(v("f2s")) || 0, cc = Number(v("f2c")) || 0;
      if (!sec && !cc) { alert("Inserisci il tempo (secondi e centesimi)."); return; }
      tempoNum = sec + cc / 100;
      vento = parseVento();
    }
    const boxO = document.getElementById("fOrig");
    const origine = (boxO && boxO.dataset.v === "allenamento") ? "allenamento" : "gara";
    const dPB = { distanza: n1, tempo: tempoNum, vento, data: v("f3") || null, stagione: parseMisura(disc, v("f4"), n1), obiettivo: parseMisura(disc, v("f5"), n1), origine };
    if (editId) ok = await aggiornaPB(atletaId, editId, dPB);   // si può anche spostare da allenamento a gara (e viceversa)
    else ok = await creaPB(atletaId, dPB);
  } else if (tipo === "massimale") {
    if (!n1 || !v("f2")) { alert("Esercizio e kg sono obbligatori."); return; }
    const dM = { esercizio: n1, kg: num(v("f2")), data: v("f3") || null, note: v("f4") };
    ok = editId ? await aggiornaMassimale(atletaId, editId, dM) : await creaMassimale(atletaId, dM);
  } else {
    if (!n1 || !v("f2")) { alert("Test e valore sono obbligatori."); return; }
    const dT = { nome: n1, valore: num(v("f2")), unita: v("f3"), data: v("f4") || null };
    ok = editId ? await aggiornaTest(atletaId, editId, dT) : await creaTest(atletaId, dT);
  }
  if (ok) { chiudiScheda(); disegna(); window.scrollTo(0, 0); }
}

// ---------- Riepilogo test per velocisti / saltatori / lanciatori (PB, forza, salti) ----------
function _rsiLab(r) { return r == null ? "" : r < 1.5 ? "scarso" : r < 2.0 ? "medio" : r < 2.5 ? "buono" : "ottimo"; }
function _nomeTipoTest(t) { return ({ fv: "Profilo F-V", "fv-sprint": "Profilo F-V Sprint", dropjump: "Drop Jump & RSI", cmj: "CMJ / SJ", "sprint-test": "Test sprint" })[t] || t; }
function _riepVelSintesi(bw, mxBest, elasticPct, rsiVal) {
  const parts = [];
  const sq = mxBest["Squat"] || mxBest["1/2 Squat"] || mxBest["Mezzo squat"];
  if (sq && bw) {
    const rel = sq.v / bw;
    parts.push(rel < 1.5 ? "Forza massima da migliorare (squat " + rel.toFixed(1) + "× peso): dai priorità alla forza in palestra." : (rel > 2 ? "Forza massima ottima (" + rel.toFixed(1) + "× peso): mantienila e convertila in potenza/velocità." : "Forza massima discreta (" + rel.toFixed(1) + "× peso)."));
  } else if (!Object.keys(mxBest).length) parts.push("Mancano i massimali: inseriscili per il quadro forza.");
  if (rsiVal != null) parts.push(rsiVal < 1.5 ? "Reattività bassa (RSI " + rsiVal.toFixed(2) + "): aggiungi pliometria e balzi reattivi." : (rsiVal > 2.5 ? "Reattività ottima (RSI " + rsiVal.toFixed(2) + ")." : "Reattività media (RSI " + rsiVal.toFixed(2) + ")."));
  if (elasticPct != null) parts.push(elasticPct < 10 ? "Poco contributo elastico (CMJ≈SJ): lavora su rapidità e “molla” (balzi, depth jump)." : "Buon contributo elastico (sfrutti bene la molla).");
  return parts.length ? parts.join(" ") : "Inserisci PB, massimali e salti per la sintesi personalizzata.";
}
function riepiloVelHTML(a) {
  const s = a.scheda || {}, an = s.anagrafica || {}, disc = a.disciplina;
  const bw = Number(an.peso) || null;
  const num = (v, d) => (v == null || isNaN(v)) ? "—" : (d != null ? Number(v).toFixed(d) : Math.round(v));
  const row = (l, v, extra) => `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line)"><span class="et" style="margin:0">${l}</span><span><b>${v}</b>${extra ? ` <span class="et" style="margin:0">${extra}</span>` : ""}</span></div>`;
  const bestMap = (rows, kIdx, vParse, higher) => {
    const best = {};
    (rows || []).forEach(r => { if (!r) return; const k = r[kIdx], val = vParse(r); if (val == null || isNaN(val)) return; const hi = (typeof higher === "function") ? higher(k) : higher; if (!(k in best) || (hi ? val > best[k].v : val < best[k].v)) best[k] = { r, v: val }; });
    return best;
  };

  const anagLine = [an.categoria, an.anno, bw ? bw + " kg" : ""].filter(Boolean).join(" · ");
  const header = `<div class="card">
    <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px"><h3>${a.nome}</h3><span class="et" style="margin:0">${disc} · ${a.specialita || ""}</span></div>
    ${anagLine ? `<p class="et" style="margin-top:6px">${anagLine}</p>` : ""}</div>`;

  // 1) PB
  const higherPB = (k) => (typeof pbPiuAltoMeglio === "function") ? pbPiuAltoMeglio(disc, k) : false;
  const cardPBdi = (orig, tit, vuoto) => {
    const best = bestMap((s.pb || []).filter(r => pbOrig(r) === orig), 0, r => parseMisura(disc, r[1], r[0]), higherPB);
    const keys = Object.keys(best).sort((x, y) => (typeof rankDist === "function" ? rankDist(x) - rankDist(y) : 0));
    if (!keys.length && !vuoto) return "";
    return `<div class="card"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><p class="et" style="margin:0">${tit}</p>${pbBadge(orig)}</div>
    ${keys.length ? keys.map(k => { const b = best[k], vento = b.r[8]; return row(k, fmtMisura(disc, b.r[1], k) + (pbEDistanza(disc, k) ? " m" : ""), (vento != null && vento !== "") ? "vento " + (Number(vento) > 0 ? "+" : "") + Number(vento).toFixed(1) : ""); }).join("") : `<p class="et">${vuoto}</p>`}</div>`;
  };
  const cardPB = cardPBdi("gara", "🏆 PB in gara", "Nessun PB in gara inserito.") + cardPBdi("allenamento", "🏋 PB in allenamento", "");

  // 2) Forza
  const mxBest = bestMap(s.massimali, 0, r => Number(r[1]), true);
  const mxKeys = Object.keys(mxBest);
  const cardForza = `<div class="card"><p class="et" style="margin-bottom:6px">🏋 Forza — massimali (1RM)</p>
    ${mxKeys.length ? mxKeys.map(k => row(k, mxBest[k].v + " kg", bw ? (mxBest[k].v / bw).toFixed(2) + "× peso" : "")).join("") : `<p class="et">Nessun massimale inserito.</p>`}
    ${!bw && mxKeys.length ? `<p class="et" style="margin-top:6px">Aggiungi il peso corporeo (in Atleti) per vedere la forza relativa.</p>` : ""}</div>`;

  // 3) Salti / reattività
  const saltiBest = {};
  (s.salti || []).forEach(r => { if (!r) return; const nome = r[0], val = Number(r[1]); if (isNaN(val)) return; const lower = /sprint|volante/i.test(nome) || r[2] === "s"; if (!(nome in saltiBest) || (lower ? val < saltiBest[nome].v : val > saltiBest[nome].v)) saltiBest[nome] = { v: val, u: r[2] || "" }; });
  const cmj = saltiBest["CMJ"], sj = saltiBest["SJ"];
  const elastic = (cmj && sj) ? (cmj.v - sj.v) : null;
  const elasticPct = (elastic != null && sj.v > 0) ? Math.round(elastic / sj.v * 100) : null;
  const rsiVal = saltiBest["RSI"] ? saltiBest["RSI"].v : null;
  const saltiRows = Object.keys(saltiBest).map(n => row(n, num(saltiBest[n].v, saltiBest[n].u === "s" ? 2 : 0) + " " + saltiBest[n].u)).join("");
  const cardSalti = (Object.keys(saltiBest).length) ? `<div class="card"><p class="et" style="margin-bottom:6px">⚡ Salti e reattività</p>
    ${saltiRows}
    ${elastic != null ? row("Contributo elastico (CMJ−SJ)", elastic.toFixed(1) + " cm", elasticPct != null ? "+" + elasticPct + "%" : "") : ""}
    ${rsiVal != null && typeof colRSI === "function" ? `<div style="display:flex;justify-content:space-between;padding:7px 0"><span class="et" style="margin:0">RSI (reattività)</span><span><b style="color:${colRSI(rsiVal)}">${rsiVal.toFixed(2)}</b> <span class="et">${_rsiLab(rsiVal)}</span></span></div>` : ""}
  </div>` : `<div class="card"><p class="et">Nessun test di salto inserito (CMJ, SJ, Drop Jump, RSI…). Aggiungili dalla scheda atleta o dai test di Analisi.</p></div>`;

  // 4) test salvati
  const sess = (DEMO.testSessioni || []).filter(x => x.atletaId === a.id);
  const cardSess = sess.length ? `<div class="card"><p class="et" style="margin-bottom:6px">Test salvati (schede complete in Analisi)</p>
    ${sess.slice(-6).reverse().map(x => row(_nomeTipoTest(x.tipo), x.data || "")).join("")}</div>` : "";

  const cardSintesi = `<div class="card"><p class="et" style="margin-bottom:6px">In sintesi — cosa lavorare</p>
    <p class="et" style="margin:0">${_riepVelSintesi(bw, mxBest, elasticPct, rsiVal)}</p></div>`;

  return header + cardPB + cardForza + cardSalti + cardSess + cardSintesi;
}

// ---------- I miei dati (atleta) ----------
function vistaIo() {
  const a = DEMO.atleti.find(x => x.id === S.utente.atletaId) || DEMO.atleti[0];
  const banner = S.onboarding === "personali"
    ? `<div class="card" style="border-color:var(--blu);background:var(--blu-bg)">
        <p style="font-weight:600;color:var(--blu)">Passo 2 di 3 · I tuoi personali</p>
        <p style="font-size:14px;line-height:1.6;margin-top:6px">Aggiungi qui i tuoi <b>PB di gara</b> col pulsante «＋ Aggiungi PB gara» (puoi farlo anche dopo). Quando hai finito, continua:</p>
        <button class="btn" style="margin-top:10px" onclick="setOnboarding('tour')">Continua al tutorial ›</button>
      </div>`
    : "";
  return banner + schedaAtleta(a, "pb") + `
  <div class="card">
    <button class="btn btn-2" onclick="apriModificaDati('${a.id}')">✏️ Modifica i miei dati (specialità, categoria, nascita, altezza, peso…)</button>
    <p class="et" style="margin-top:8px">Per le presenze: <button class="link-indietro" onclick="vai('presenze')">apri Presenze ›</button></p>
  </div>`;
}

// form anagrafica editabile: lo apre l'atleta (i suoi dati) o il coach (di un atleta)
function apriModificaDati(atletaId) {
  const a = DEMO.atleti.find(x => x.id === atletaId); if (!a) return;
  const an = (a.scheda && a.scheda.anagrafica) || {};
  S.modificaDati = {
    atletaId, nome: a.nome || "", disciplina: a.disciplina || "velocita", specialita: a.specialita || "",
    categoria: an.categoria || "", data_nascita: a.dataNascita || "",
    gamba_stacco: an.gambaStacco || "", altezza_cm: an.altezza || "", peso_kg: an.peso || ""
  };
  disegna(); window.scrollTo(0, 0);
}
function chiudiModificaDati() { S.modificaDati = null; disegna(); window.scrollTo(0, 0); }
function vistaModificaDati() {
  const m = S.modificaDati, a = DEMO.atleti.find(x => x.id === m.atletaId);
  const disc = [["velocita", "Velocità / Salti"], ["lanci", "Lanci"], ["mezzofondo", "Mezzofondo / Fondo"], ["prove", "Prove multiple"], ["palestra", "Solo palestra"]];
  const spec = (typeof SPEC_DISC !== "undefined" ? SPEC_DISC[m.disciplina] : null) || [];
  const foto = fotoAtleta(m.atletaId);
  return `<button class="indietro" onclick="chiudiModificaDati()">‹ Indietro</button>
    <div class="card"><h3>I miei dati</h3>
      <p class="et" style="margin-top:2px">${a ? a.nome : ""} · completa o aggiorna il profilo.</p></div>
    <div class="card" style="text-align:center">
      <div style="margin:0 auto 10px;width:96px;height:96px;border-radius:50%;overflow:hidden;background:var(--blu-bg);display:flex;align-items:center;justify-content:center">
        ${foto ? `<img src="${foto}" alt="" style="width:100%;height:100%;object-fit:cover">` : `<span style="font-size:34px;color:var(--blu);font-weight:700">${((m.nome || (a && a.nome) || "?").trim().charAt(0) || "?").toUpperCase()}</span>`}
      </div>
      <label class="btn btn-2" style="width:auto;display:inline-block;padding:9px 14px;cursor:pointer">📷 Scatta o scegli foto
        <input type="file" accept="image/*" style="display:none" onchange="caricaFotoAtleta(this,'${m.atletaId}')"></label>
      ${foto ? `<button class="btn btn-2" style="width:auto;display:inline-block;padding:9px 14px;margin-left:6px" onclick="rimuoviFotoAtleta('${m.atletaId}')">Rimuovi</button>` : ""}
      <p class="et" style="margin-top:8px">Si ridimensiona da sola. Resta sul profilo e compare nel report.</p>
    </div>
    <div class="card">
      <label class="lab">Nome e cognome</label>
      <input value="${(m.nome || "").replace(/"/g, "&quot;")}" placeholder="Nome Cognome" oninput="S.modificaDati.nome=this.value" style="margin-top:6px">
      <label class="lab" style="display:block;margin-top:12px">Disciplina (gruppo)</label>
      <select onchange="S.modificaDati.disciplina=this.value; S.modificaDati.specialita=''; disegna()" style="margin-top:6px">
        ${disc.map(([k, l]) => `<option value="${k}" ${m.disciplina === k ? "selected" : ""}>${l}</option>`).join("")}</select>
      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Specialità</label>
          ${spec.length
            ? `<select onchange="S.modificaDati.specialita=this.value" style="margin-top:6px"><option value="">— scegli —</option>${spec.map(x => `<option ${m.specialita === x ? "selected" : ""}>${x}</option>`).join("")}</select>`
            : `<input value="${(m.specialita || "").replace(/"/g, "&quot;")}" placeholder="—" oninput="S.modificaDati.specialita=this.value" style="margin-top:6px">`}</div>
        <div><label class="lab">Categoria</label>
          ${typeof selCategoria === "function" ? selCategoria(m.categoria, "S.modificaDati.categoria=this.value") : `<input value="${(m.categoria || "").replace(/"/g, "&quot;")}" oninput="S.modificaDati.categoria=this.value" style="margin-top:6px">`}</div>
      </div>
      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Data di nascita</label>
          <input type="date" value="${m.data_nascita || ""}" oninput="S.modificaDati.data_nascita=this.value" style="margin-top:6px"></div>
        <div><label class="lab">Lead Leg</label>
          <select onchange="S.modificaDati.gamba_stacco=this.value" style="margin-top:6px">
            <option value="">—</option><option ${m.gamba_stacco === "Destra" ? "selected" : ""}>Destra</option><option ${m.gamba_stacco === "Sinistra" ? "selected" : ""}>Sinistra</option></select></div>
      </div>
      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Altezza (cm)</label>
          <input inputmode="numeric" value="${m.altezza_cm || ""}" placeholder="178" oninput="S.modificaDati.altezza_cm=this.value" style="margin-top:6px"></div>
        <div><label class="lab">Peso (kg)</label>
          <input inputmode="numeric" value="${m.peso_kg || ""}" placeholder="70" oninput="S.modificaDati.peso_kg=this.value" style="margin-top:6px"></div>
      </div>
    </div>
    <button class="btn" onclick="salvaModificaDati()">Salva i miei dati</button>`;
}
async function salvaModificaDati() {
  const m = S.modificaDati;
  const btn = document.querySelector(".main .btn"); if (btn) { btn.textContent = "Salvataggio…"; btn.disabled = true; }
  if (!(m.nome || "").trim()) { alert("Scrivi il nome."); if (btn) { btn.textContent = "Salva i miei dati"; btn.disabled = false; } return; }
  const ok = typeof aggiornaAnagrafica === "function" ? await aggiornaAnagrafica(m.atletaId, {
    nome: m.nome.trim(), disciplina: m.disciplina, specialita: (m.specialita || "").trim(), categoria: (m.categoria || "").trim(),
    data_nascita: m.data_nascita || null, gamba_stacco: m.gamba_stacco || null,
    altezza_cm: m.altezza_cm ? Number(m.altezza_cm) : null, peso_kg: m.peso_kg ? Number(m.peso_kg) : null
  }) : false;
  if (ok) {
    S.modificaDati = null;
    if (S.onboarding === "dati") { S.onboarding = "personali"; S.vista = "io"; } // porta ai personali
    disegna(); window.scrollTo(0, 0);
  } else if (btn) { btn.textContent = "Salva i miei dati"; btn.disabled = false; }
}

// ---------- Scheda atleta vista dall'allenatore ----------
function vistaSchedaAtleta() {
  const a = DEMO.atleti.find(x => x.id === S.atletaSel) || DEMO.atleti[0];
  return `<button class="indietro" onclick="chiudiSchedaAtleta()">‹ Torna al cruscotto</button>` + schedaAtleta(a, true);
}
function apriSchedaAtleta() { S.mostraScheda = true; disegna(); window.scrollTo(0, 0); }
function chiudiSchedaAtleta() { S.mostraScheda = false; disegna(); window.scrollTo(0, 0); }

// ---------- Presenze ----------
// dati presenze REALI per mese (stagione set→oggi): fatti = sedute svolte, programmati = dal programma
function _presenzeMesiReali(a) {
  const svolte = (DEMO.seduteSvolte && DEMO.seduteSvolte[a.id]) || [];
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const now = new Date(), todayISO = iso(now);
  const seasonY = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
  const out = []; let y = seasonY, mo = 8, guard = 0; // settembre
  while ((y < now.getFullYear() || (y === now.getFullYear() && mo <= now.getMonth())) && guard++ < 14) {
    const startISO = iso(new Date(y, mo, 1)); let endISO = iso(new Date(y, mo + 1, 0));
    if (endISO > todayISO) endISO = todayISO; // non contare giorni futuri del mese corrente
    const done = svolte.filter(s => s.tipo !== "extra" && s.data >= startISO && s.data <= endISO).length;   // le corse extra non sono presenze
    const prog = (typeof contaProgrammate === "function") ? contaProgrammate(a, startISO, endISO) : 0;
    out.push([MESI[mo], prog, done]);
    mo++; if (mo > 11) { mo = 0; y++; }
  }
  return out;
}
// presenze su una finestra [dal, oggi]: fatti (sedute non-extra) / programmati (dal programma). Denominatore mai < fatti.
function _presenzeFinestra(a, dalISO, oggiISO) {
  const svolte = (DEMO.seduteSvolte && DEMO.seduteSvolte[a.id]) || [];
  const fatti = svolte.filter(s => s.tipo !== "extra" && s.data >= dalISO && s.data <= oggiISO).length;
  const prog = (typeof contaProgrammate === "function") ? contaProgrammate(a, dalISO, oggiISO) : 0;
  const den = Math.max(prog, fatti);
  return { fatti, prog: den, pct: den > 0 ? Math.round(fatti / den * 100) : 0 };
}
function _isoLoc(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
// presenze dell'atleta: QUESTA SETTIMANA e QUESTO MESOCICLO (blocco attuale) → coerenti tra loro (la settimana è dentro il mesociclo).
// Niente più "mese"/"stagione" come aderenza: sul periodo senza programma (blocco passato perso) l'aderenza non è calcolabile → per la stagione solo il conteggio.
function _presenzeAtleta(a) {
  const now = new Date();
  const oggi = (typeof oggiISO === "function") ? oggiISO() : _isoLoc(now);
  const lunISO = _isoLoc(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)));   // lunedì di questa settimana
  const mesoStart = (typeof _mesoInizioAtleta === "function" && _mesoInizioAtleta(a)) || (oggi.slice(0, 8) + "01");
  const stagStart = _isoLoc(now.getMonth() >= 8 ? new Date(now.getFullYear(), 8, 1) : new Date(now.getFullYear() - 1, 8, 1));
  const svolte = (DEMO.seduteSvolte && DEMO.seduteSvolte[a.id]) || [];
  const totStag = svolte.filter(s => s.tipo !== "extra" && s.data >= stagStart && s.data <= oggi).length;
  return {
    settimana: _presenzeFinestra(a, lunISO, oggi),
    mesociclo: _presenzeFinestra(a, mesoStart, oggi),
    stagione: { fatti: totStag }
  };
}
function vistaPresenze() {
  const a = atletaCorrente();
  const mesi = _presenzeMesiReali(a);
  const pr = _presenzeAtleta(a);   // stessa fonte della Home: settimana + mesociclo (blocco attuale) + conteggio stagione
  const sett = pr.settimana, meso = pr.mesociclo, totFattiStag = pr.stagione.fatti;
  // "programmati" mostrato coerente con la % (mai meno dei "fatti"): se un blocco passato non ha più il
  // programma (es. mesociclo sovrascritto per errore), i giorni svolti NON risultano "mancati/da fare".
  const progAdj = m => Math.max(m[1], m[2]);
  const max = Math.max(1, ...mesi.map(progAdj));

  const barre = mesi.map(m => { const nome = m[0], prog = progAdj(m), fatti = m[2]; return `
    <div class="barra">
      <div class="colonna">
        <div class="b prog" style="height:${Math.round(prog / max * 100)}%"></div>
        <div class="b fatti" style="height:${Math.round(fatti / max * 100)}%"></div>
      </div>
      <div class="et" style="text-align:center">${nome}</div>
    </div>`; }).join("");

  // nota infortunio SOLO se reale (dall'archivio infortuni dell'atleta)
  const inf = (DEMO.infortuni || []).filter(i => i.atleta === a.id);
  const notaInf = inf.length ? `<div class="card" style="border-color:rgba(240,168,60,.45)">
    <p style="font-size:13px;color:var(--giallo)">🩹 ${inf.map(i => `${i.zona || "Infortunio"}${i.lato ? " " + i.lato : ""}${i.stato ? " · " + i.stato : ""}`).join(" · ")}</p></div>` : "";
  const vuoto = sett.fatti === 0 && meso.fatti === 0 && totFattiStag === 0;

  return `
  <div class="griglia2" style="margin-bottom:11px">
    <div class="num" style="border-color:rgba(77,154,255,.4)">
      <div class="k">Questa settimana</div>
      <div class="v">${sett.fatti} / ${sett.prog}</div>
      <div class="et" style="margin-top:2px;color:var(--blu)">${sett.pct}% aderenza</div></div>
    <div class="num" style="border-color:rgba(124,194,67,.4)">
      <div class="k">Questo mesociclo</div>
      <div class="v">${meso.fatti} / ${meso.prog}</div>
      <div class="et" style="margin-top:2px;color:var(--verde)">${meso.pct}% aderenza</div></div>
  </div>
  <div class="num" style="border-color:rgba(150,150,150,.35);margin-bottom:11px">
    <div class="k">Totale stagione</div>
    <div class="v">${totFattiStag}</div>
    <div class="et" style="margin-top:2px">allenamenti svolti da settembre</div></div>

  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <p class="et" style="margin:0">Programmati vs fatti, per mese</p>
      <div style="display:flex;gap:12px">
        <span class="et"><span class="quad prog"></span> progr.</span>
        <span class="et"><span class="quad fatti"></span> fatti</span>
      </div>
    </div>
    ${vuoto ? `<p class="et" style="text-align:center;padding:18px 0">Ancora nessun allenamento registrato.<br>Chiudi le sedute e qui vedrai le tue presenze mese per mese.</p>` : `<div class="grafico">${barre}</div>`}
  </div>

  ${notaInf}`;
}

// ---------- Calendario: mese / mesociclo ----------
function vistaCalendario() {
  const off = S.calOff || 0;
  const sett = typeof settimanaProgramma === "function" ? settimanaProgramma(off) : [];
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
  const dNum = iso => new Date(iso + "T00:00:00").getDate();
  const range = sett.length ? `${dNum(sett[0].dataISO)} – ${dNum(sett[6].dataISO)} ${MESI_FULL[new Date(sett[6].dataISO + "T00:00:00").getMonth()]}` : "";
  const haQualcosa = sett.some(d => d.sedute.length);
  // allenamenti fatti IN PIÙ (extra) dell'atleta, per poterli mostrare nel giorno giusto
  const aCal = (typeof atletaCorrente === "function") ? atletaCorrente() : null;
  const extraDi = iso => aCal ? ((DEMO.seduteSvolte && DEMO.seduteSvolte[aCal.id]) || []).filter(sv => sv.tipo === "extra" && sv.data === iso) : [];
  const rigaExtra = (sv, i, iso) => { const inf = (typeof _extraInfo === "function") ? _extraInfo(sv) : { icona: "➕", titolo: "Allenamento in più", riga: "" };
    return `<div class="lib-row" style="margin-top:8px;border:1px solid rgba(124,194,67,.5);background:var(--verde-bg)" onclick="vediExtraGiorno('${iso}',${i})">
      <div style="flex:1;min-width:0"><div style="font-weight:500;color:var(--verde)">${inf.icona} ${inf.titolo} <span class="et" style="color:var(--verde)">· in più</span></div>
        <div class="et" style="margin-top:1px">${inf.riga}</div></div>
      <span class="freccia">›</span></div>`; };
  return `
  <div class="card" style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px">
    <button class="btn btn-2" style="width:auto;padding:8px 14px" onclick="calSett(-1)">‹</button>
    <div style="text-align:center"><b>${off === 0 ? "Questa settimana" : (off > 0 ? "+" + off : off) + " sett"}</b><div class="et">${range}</div></div>
    <button class="btn btn-2" style="width:auto;padding:8px 14px" onclick="calSett(1)">›</button>
  </div>
  ${sett.map(d => { const exs = extraDi(d.dataISO); return `<div class="card"${d.oggi ? ' style="border-color:var(--blu)"' : ""}>
    <p style="font-weight:600${d.oggi ? ";color:var(--blu)" : ""}">${cap(d.nomeGiorno)} ${dNum(d.dataISO)}${d.oggi ? " · oggi" : ""}</p>
    ${d.sedute.length ? d.sedute.map(s => `<div class="lib-row" style="margin-top:8px" onclick="apriSeduta('${s.id}')">
      <div style="flex:1;min-width:0"><div style="font-weight:500">${s.chiusa ? "<span style='color:var(--verde)'>✓</span> " : ""}${s.bici ? "🚴 Bici" : s.tipo === "pista" ? "🏃 Pista" : "🏋 Palestra"}${(s.superficie === "trail") ? " ⛰" : (s.superficie === "strada") ? " 🛣" : ""} · giorno ${s.giorno}${s.chiusa ? " <span class='et' style='color:var(--verde)'>· svolto</span>" : ""}</div>
        <div class="et" style="margin-top:1px">${typeof riepilogoSeduta === "function" ? riepilogoSeduta(s) : ""}</div></div>
      <span class="freccia">›</span></div>`).join("")
      : (exs.length ? "" : `<p class="et" style="margin-top:6px">Riposo</p>`)}
    ${exs.map((sv, i) => rigaExtra(sv, i, d.dataISO)).join("")}
  </div>`; }).join("")}
  ${!haQualcosa ? `<div class="card"><p class="et">Nessun allenamento programmato in questa settimana. Il programma lo imposta l'allenatore.</p></div>` : ""}`;
}
function calSett(d) { S.calOff = (S.calOff || 0) + d; disegna(); }   // cambia settimana restando dove sei (niente salto in alto)

// ---------- I miei allenamenti svolti (l'atleta rivede cosa ha fatto e tiene traccia) ----------
function vistaMieiAllenamenti() {
  const a = (typeof atletaCorrente === "function") ? atletaCorrente() : null;
  const lista = ((a && DEMO.seduteSvolte && DEMO.seduteSvolte[a.id]) || []).slice().sort((x, y) => x.data < y.data ? 1 : -1);
  // ogni card è toccabile → riapre l'allenamento per correggere pesi / tempi
  const cards = (typeof _cardSvolta === "function") ? lista.map(sv =>
    sv.tipo === "extra" ? `<div style="cursor:pointer" onclick="vediExtra('${sv.atleta_id || (atletaCorrente() || {}).id}','${sv.data}',${_extraIdx(sv.atleta_id || (atletaCorrente() || {}).id, sv)})">${_cardSvolta(sv)}</div>`   // l'extra si apre in sola lettura (con la FC se c'è il file)
      : `<div style="cursor:pointer" onclick="apriSedutaSvolta('${sv.data}','${sv.tipo}',${sv.giorno != null ? sv.giorno : "null"})">${_cardSvolta(sv)}</div>`).join("") : "";
  return `<div class="card"><h3>I miei allenamenti svolti</h3>
      <p class="et" style="margin-top:2px">Tutto quello che hai chiuso, dal più recente${lista.length ? ` · ${lista.length} allenamenti` : ""}. <b>Tocca un allenamento</b> per rivederlo o correggere pesi e tempi.</p></div>
    ${typeof _bannerCoda === "function" ? _bannerCoda() : ""}
    ${cards || `<div class="card"><p class="et">Ancora nessun allenamento chiuso. Quando chiudi una seduta (con durata e RPE) compare qui e la puoi rivedere.</p></div>`}`;
}
// banner "allenamenti da inviare" (coda offline) + pulsante "Invia ora" — mostrato in Home e negli allenamenti svolti
function _bannerCoda() {
  const pend = (typeof codaTotalePendenti === "function") ? codaTotalePendenti()
             : (typeof codaSvoltePendenti === "function") ? codaSvoltePendenti() : 0;
  if (!pend) return "";
  return `<div class="card" style="border-color:rgba(240,168,60,.6);background:var(--giallo-bg)">
    <p class="et" style="margin:0;color:#8a6d00">📶 <b>${pend} da inviare</b>: hai allenamenti o il diario salvati sul telefono ma non ancora arrivati all'allenatore. Con una connessione attiva tocca «Invia ora».</p>
    <button class="btn" style="margin-top:10px" onclick="inviaCodaOra()">🔄 Invia ora</button>
  </div>`;
}
// riapre l'allenamento svolto (rigenerandolo dal programma, con i dati già inseriti) per poterlo correggere
function apriSedutaSvolta(dataISO, tipo, giorno) {
  const a = (typeof atletaCorrente === "function") ? atletaCorrente() : null;
  const sd = (typeof seduteDelGiorno === "function") ? seduteDelGiorno(dataISO, false, a) : [];
  const s = sd.find(x => x.tipo === tipo && (giorno == null || x.giorno === giorno)) || sd.find(x => x.tipo === tipo);
  if (!s) { alert("Questo allenamento non è più modificabile (il programma di quel giorno è cambiato). I dati salvati restano comunque qui."); return; }
  if (typeof apriSeduta === "function") apriSeduta(s.id); else { S.seduta = s.id; disegna(); }
}

// ============================================================================
// ALLENAMENTO IN PIÙ (extra) — oltre al programma. Mezzofondo = "corsa extra" (km, in mezzofondo.js);
// velocisti / saltatori / lanciatori = allenamento extra PISTA o PALESTRA (qui sotto).
// Entrambi salvano come seduta_svolta tipo "extra" e NON contano come presenza.
// ============================================================================
// descrizione di un extra, usata da calendario, allenamenti svolti, note, notifiche e report.
// Ritorna anche `dettaglio` (righe pronte da stampare: lavori di pista/bici con tempi, o esercizi palestra con VBT).
function _extraInfo(sv) {
  const d = (sv && sv.dati) || {};
  const fmtT = t => (Number(t) >= 60 && typeof _mzMMSSc === "function") ? _mzMMSSc(Number(t)) : Number(t).toFixed(2);
  // corsa extra "veloce" (mezzofondo, dal form km/passo) senza lavori strutturati
  if ((d.km != null && d.km !== "") && !(d.elementi && d.elementi.length)) {
    const passo = (d.passoSec && typeof _mzMMSS === "function") ? _mzMMSS(d.passoSec) + "/km" : "";
    const disl = (d.dislivello != null && d.dislivello !== "") ? d.dislivello + " m D+" : "";
    const parti = [d.km + " km", passo, disl, sv.durata_min ? "~" + sv.durata_min + "′" : "", d.note || ""].filter(Boolean);
    return { icona: "🏃", titolo: "Corsa extra", riga: escH(parti.join(" · ")), dettaglio: [] };   // testo dell'atleta: escapato (va in innerHTML)
  }
  const MAP = { palestra: ["🏋", "Palestra extra"], bici: ["🚴", "Bici extra"], nuoto: ["🏊", "Nuoto extra"], pista: ["🏃", "Pista extra"] };
  const [icona, titolo] = MAP[d.ambito] || ((d.km != null && d.km !== "") ? ["🏃", "Corsa extra"] : MAP.pista);
  const dettaglio = [];
  (d.elementi || []).forEach(e => {
    const lab = e.contenuto || e.mezzo || "lavoro";
    // corsa continua (anche quella presa dal file dell'orologio): «5,26 km in 29:04»
    if (/continu/i.test(lab) && (!e.ripetute || e.ripetute === 1) && e.distanza > 0) {
      const t = (e.tempi || []).filter(v => v != null && v !== "")[0];
      dettaglio.push(`${lab} ${e.distanza >= 1000 ? (e.distanza / 1000).toFixed(2).replace(".", ",") + " km" : e.distanza + " m"}${t != null ? " in " + fmtT(t) : ""}`);
      return;
    }
    const quant = (e.ripetute && e.distanza) ? ` ${e.ripetute}×${e.distanza} m` : (e.distanza ? ` ${e.distanza} m` : "");
    const rec = e.recupero ? ` · rec ${e.recupero}` : "";
    const f = (e.tempi || []).filter(v => v != null && v !== "");
    const tmp = f.length ? ` → ${f.map(fmtT).join(", ")}` : "";
    dettaglio.push(`${lab}${quant}${rec}${tmp}`);
  });
  (d.esercizi || []).forEach(x => {
    const f = (x.vbt || []).filter(v => v != null && v !== "").map(Number);
    const vm = f.length ? (f.reduce((s, v) => s + v, 0) / f.length).toFixed(2) : null;
    const peso = (x.peso != null && x.peso !== "") ? ` @${x.peso} kg` : "";
    const rec = x.recupero ? ` · rec ${x.recupero}` : "";
    dettaglio.push(`${x.nome || "esercizio"} ${x.serie || "?"}×${x.rep || "?"}${peso}${rec}${vm ? " · VBT " + vm + " m/s" : ""}`);
  });
  const sintesi = [];
  if (d.km != null && d.km !== "") sintesi.push(d.km + " km");
  if (d.passoSec && typeof _mzMMSS === "function") sintesi.push(_mzMMSS(d.passoSec) + "/km");
  if (d.dislivello != null && d.dislivello !== "") sintesi.push(d.dislivello + " m D+");
  if (dettaglio.length) sintesi.push(dettaglio.length === 1 ? dettaglio[0] : dettaglio.length + " lavori");
  if (sv.durata_min) sintesi.push("~" + sv.durata_min + "′");
  if (d.cosa) sintesi.push(d.cosa);
  if (d.note) sintesi.push(d.note);
  return { icona, titolo, riga: escH(sintesi.join(" · ")) || "allenamento in più", dettaglio: dettaglio.map(escH) };   // testo dell'atleta: escapato
}

// ---- form "allenamento in più" RICCO: pista/nuoto/bici (contenuto, distanza, n°, recupero min:sec, tempi; +km/dislivello) · palestra (esercizio da lista, serie, rep, recupero min:sec, peso) ----
function _rigaExtraVuota() { return { contenuto: "", distanza: "", n: "", recMin: "", recSec: "", tempi: "" }; }
function _eserExtraVuoto() { return { nome: "", serie: "", rep: "", recMin: "", recSec: "", peso: "" }; }
function _recTxt(min, sec) {
  const m = parseInt(String(min || "").replace(/[^\d]/g, "")) || 0, s = parseInt(String(sec || "").replace(/[^\d]/g, "")) || 0, tot = m * 60 + s;
  if (!tot) return "";
  return m ? (m + "'" + (s ? String(s).padStart(2, "0") : "")) : (s + '"');
}
function apriExtraGen() {
  if (!S._extraG) S._extraG = { ambito: "pista", km: "", dislivello: "", durata: "", rpe: "", note: "", righe: [_rigaExtraVuota()], eser: [_eserExtraVuoto()] };
  if (!S._extraG.data) S._extraG.data = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  mostraFoglio(_foglioExtraGen());
}
function setExtraGenAmbito(v) { (S._extraG = S._extraG || {}).ambito = v; mostraFoglio(_foglioExtraGen()); }
function extraGenAddRiga() { (S._extraG.righe = S._extraG.righe || []).push(_rigaExtraVuota()); mostraFoglio(_foglioExtraGen()); }
function extraGenDelRiga(i) { if (S._extraG.righe && S._extraG.righe.length > 1) S._extraG.righe.splice(i, 1); mostraFoglio(_foglioExtraGen()); }
function extraGenAddEser() { (S._extraG.eser = S._extraG.eser || []).push(_eserExtraVuoto()); mostraFoglio(_foglioExtraGen()); }
function extraGenDelEser(i) { if (S._extraG.eser && S._extraG.eser.length > 1) S._extraG.eser.splice(i, 1); mostraFoglio(_foglioExtraGen()); }
function _foglioExtraGen() {
  const e = S._extraG || {};
  const esc = v => String(v == null ? "" : v).replace(/"/g, "&quot;");
  const a = (typeof atletaCorrente === "function") ? atletaCorrente() : null;
  const isMezzo = a && typeof gruppoDi === "function" && gruppoDi(a) === "mezzo";
  const showKm = (e.ambito === "bici") || (e.ambito === "pista" && isMezzo);
  const seg = (v, lbl) => `<button class="btn ${e.ambito === v ? "" : "btn-2"}" style="flex:1 1 40%;padding:9px 4px" onclick="setExtraGenAmbito('${v}')">${lbl}</button>`;
  const recRow = (arr, i) => `<div style="display:flex;gap:6px;margin-top:6px;align-items:center">
          <span class="et" style="margin:0">recupero</span>
          <input inputmode="numeric" placeholder="min" value="${esc(S._extraG[arr][i].recMin)}" oninput="S._extraG.${arr}[${i}].recMin=this.value" style="width:68px">
          <span style="font-weight:600">:</span>
          <input inputmode="numeric" placeholder="sec" value="${esc(S._extraG[arr][i].recSec)}" oninput="S._extraG.${arr}[${i}].recSec=this.value" style="width:68px">
        </div>`;
  let corpo;
  if (e.ambito === "palestra") {
    const dl = (typeof _datalistEsercizi === "function" && typeof _eserciziSala === "function") ? _datalistEsercizi("dl-pal-extra", _eserciziSala()) : "";
    const campoEs = (x, i) => (typeof _campoEsercizio === "function")
      ? _campoEsercizio(x.nome, "dl-pal-extra", "S._extraG.eser[" + i + "].nome=this.value", "width:100%")
      : `<input placeholder="Esercizio" value="${esc(x.nome)}" oninput="S._extraG.eser[${i}].nome=this.value">`;
    const eser = (e.eser || []).map((x, i) => `
      <div class="card" style="padding:10px;margin-top:8px">
        ${campoEs(x, i)}
        <div style="display:flex;gap:6px;margin-top:6px">
          <input inputmode="numeric" placeholder="serie" value="${esc(x.serie)}" oninput="S._extraG.eser[${i}].serie=this.value" style="width:33%">
          <input inputmode="numeric" placeholder="rep" value="${esc(x.rep)}" oninput="S._extraG.eser[${i}].rep=this.value" style="width:33%">
          <input inputmode="decimal" placeholder="peso kg" value="${esc(x.peso)}" oninput="S._extraG.eser[${i}].peso=this.value" style="width:34%">
        </div>
        ${recRow("eser", i)}
        ${(e.eser || []).length > 1 ? `<button class="btn btn-2" style="width:auto;padding:4px 10px;font-size:12px;margin-top:8px" onclick="extraGenDelEser(${i})">✕ rimuovi</button>` : ""}
      </div>`).join("");
    corpo = `${dl}<label class="lab" style="display:block;margin-top:12px">Esercizi</label>
      <p class="et" style="margin:2px 0 0;color:var(--txt3)">Tocca il campo esercizio: scrivi o scegli dalla lista.</p>${eser}
      <button class="btn btn-2" style="width:auto;padding:7px 12px;font-size:13px;margin-top:8px" onclick="extraGenAddEser()">+ Aggiungi esercizio</button>`;
  } else {
    const km = showKm ? `<div style="display:flex;gap:8px;margin-top:6px">
        <div style="flex:1"><label class="lab">Km</label><input inputmode="decimal" value="${esc(e.km)}" placeholder="es. 12" oninput="S._extraG.km=this.value" style="margin-top:4px"></div>
        <div style="flex:1"><label class="lab">Dislivello (m D+)</label><input inputmode="numeric" value="${esc(e.dislivello)}" placeholder="es. 150" oninput="S._extraG.dislivello=this.value" style="margin-top:4px"></div>
      </div>` : "";
    const righe = (e.righe || []).map((r, i) => `
      <div class="card" style="padding:10px;margin-top:8px">
        <input placeholder="Contenuto (es. allunghi)" value="${esc(r.contenuto)}" oninput="S._extraG.righe[${i}].contenuto=this.value">
        <div style="display:flex;gap:6px;margin-top:6px">
          <input inputmode="numeric" placeholder="distanza m" value="${esc(r.distanza)}" oninput="S._extraG.righe[${i}].distanza=this.value" style="width:50%">
          <input inputmode="numeric" placeholder="n°" value="${esc(r.n)}" oninput="S._extraG.righe[${i}].n=this.value" style="width:50%">
        </div>
        ${recRow("righe", i)}
        <input placeholder="tempi (sec, separati da spazio)" value="${esc(r.tempi)}" oninput="S._extraG.righe[${i}].tempi=this.value" style="margin-top:6px">
        ${(e.righe || []).length > 1 ? `<button class="btn btn-2" style="width:auto;padding:4px 10px;font-size:12px;margin-top:8px" onclick="extraGenDelRiga(${i})">✕ rimuovi</button>` : ""}
      </div>`).join("");
    corpo = `${km}<label class="lab" style="display:block;margin-top:12px">Lavori${e.ambito === "bici" ? " (facoltativo)" : ""}</label>${righe}
      <button class="btn btn-2" style="width:auto;padding:7px 12px;font-size:13px;margin-top:8px" onclick="extraGenAddRiga()">+ Aggiungi lavoro</button>`;
  }
  return `
    <div class="foglio-top"><h3>➕ Allenamento in più</h3>
      <button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
    <p class="et" style="margin-bottom:10px">Un allenamento fatto <b>in più</b> rispetto al programma. Lo scrivi come i tuoi allenamenti (con tempi/distanze/peso), l'allenatore lo vede come «in più» e le distanze restano tracciate. (Non toglie e non aggiunge presenze.)</p>
    ${typeof _extraFcBox === "function" ? _extraFcBox("gen") : ""}
    <label class="lab">Quando l'hai fatto</label>
    <input type="date" value="${esc(e.data)}" onchange="S._extraG.data=this.value" style="margin-top:6px;margin-bottom:12px">
    <label class="lab">Dove</label>
    <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">${seg("pista", "🏃 Pista")}${seg("palestra", "🏋 Palestra")}${seg("bici", "🚴 Bici")}${seg("nuoto", "🏊 Nuoto")}</div>
    ${corpo}
    <label class="lab" style="display:block;margin-top:12px">Durata (minuti, facoltativa)</label>
    <input inputmode="numeric" value="${esc(e.durata)}" placeholder="es. 45" oninput="S._extraG.durata=this.value" style="margin-top:6px;max-width:140px">
    <label class="lab" style="display:block;margin-top:12px">RPE (1-10, facoltativo)</label>
    <input inputmode="decimal" value="${esc(e.rpe)}" placeholder="es. 6" oninput="S._extraG.rpe=this.value" style="margin-top:6px;max-width:120px">
    <label class="lab" style="display:block;margin-top:12px">Note (facoltative)</label>
    <textarea rows="2" oninput="S._extraG.note=this.value" style="margin-top:6px" placeholder="es. la mattina, sentivo bene">${(e.note || "").replace(/</g, "&lt;")}</textarea>
    <button class="btn" style="margin-top:14px" onclick="salvaExtraGen()">Salva allenamento in più</button>`;
}
function _exNum(v) { const n = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isNaN(n) ? null : n; }
function _exInt(v) { const n = parseInt(String(v == null ? "" : v).replace(/[^\d-]/g, "")); return isNaN(n) ? null : n; }
function _exNums(str) { return String(str == null ? "" : str).split(/[\s,;]+/).map(x => parseFloat(String(x).replace(",", "."))).filter(x => !isNaN(x)); }
function salvaExtraGen() {
  const e = S._extraG || {};
  const ambito = (["pista", "palestra", "bici", "nuoto"].includes(e.ambito)) ? e.ambito : "pista";
  const durata = _exInt(e.durata);
  const rpe = (e.rpe !== "" && e.rpe != null) ? _exNum(e.rpe) : null;
  const aid = (S.utente && S.utente.atletaId) || (typeof atletaCorrente === "function" && atletaCorrente() ? atletaCorrente().id : null);
  if (!aid) { alert("Atleta non trovato."); return; }
  if (durata != null && !(durata > 0 && durata <= 300)) { alert("Controlla la durata: in minuti (es. 45), massimo 300."); return; }
  if (rpe != null && !(rpe >= 1 && rpe <= 10)) { alert("L'RPE va da 1 a 10."); return; }
  const ex = { ambito, durata, rpe, note: e.note, data: e.data || null };
  if (ambito === "palestra") {
    ex.esercizi = (e.eser || []).filter(x => (x.nome || "").trim()).map(x => ({ nome: x.nome.trim(), serie: _exInt(x.serie), rep: _exInt(x.rep), recupero: _recTxt(x.recMin, x.recSec), peso: _exNum(x.peso) }));
    if (!ex.esercizi.length) { alert("Aggiungi almeno un esercizio (nome)."); return; }
  } else {
    const a = (typeof atletaCorrente === "function") ? atletaCorrente() : null;
    const showKm = (ambito === "bici") || (ambito === "pista" && a && typeof gruppoDi === "function" && gruppoDi(a) === "mezzo");
    if (showKm) { ex.km = _exNum(e.km); ex.dislivello = _exInt(e.dislivello); }
    const righeOk = (e.righe || []).filter(r => (r.contenuto || "").trim() || _exInt(r.distanza) || _exNums(r.tempi).length);
    ex.elementi = righeOk.map(r => ({ contenuto: (r.contenuto || "").trim(), distanza: _exInt(r.distanza), ripetute: _exInt(r.n), recupero: _recTxt(r.recMin, r.recSec), tempi: _exNums(r.tempi) }));
    if (!ex.elementi.length && !(ex.km > 0)) { alert("Aggiungi un lavoro oppure i km."); return; }
    if (e.fc && typeof _fcRipPerRighe === "function") ex.orologio = _fcRipPerRighe(e, righeOk);   // ripetute del file = righe salvate
  }
  if (ambito === "palestra" && e.fc) { e.fc.rip = []; ex.orologio = e.fc; }   // in palestra: solo grafico e durata
  if (typeof salvaExtraDB === "function") salvaExtraDB(aid, ex);
  S._extraG = null;
  if (typeof chiudiScheda === "function") chiudiScheda();
  if (typeof alert === "function") alert("✓ Allenamento in più aggiunto (" + ambito + "). L'allenatore lo vede e le distanze restano tracciate.");
  disegna();
}
// apre (sola lettura) il dettaglio di un extra fatto in un dato giorno (dal calendario)
function vediExtraGiorno(dataISO, idx) {
  const a = (typeof atletaCorrente === "function") ? atletaCorrente() : null; if (!a) return;
  vediExtra(a.id, dataISO, idx);
}
function _extraDelGiorno(aid, dataISO) { return ((DEMO.seduteSvolte && DEMO.seduteSvolte[aid]) || []).filter(sv => sv.tipo === "extra" && sv.data === dataISO); }
function _extraIdx(aid, sv) { return _extraDelGiorno(aid, sv.data).indexOf(sv); }
// foglio (sola lettura) con gli allenamenti in più di un giorno — idx null = tutti quelli del giorno
function vediExtra(aid, dataISO, idx) {
  const ex = _extraDelGiorno(aid, dataISO);
  const lst = (idx == null || idx < 0) ? ex : [ex[idx]].filter(Boolean);
  if (!lst.length) { alert("Nessun allenamento in più in questo giorno."); return; }
  const a = (DEMO.atleti || []).find(x => x.id === aid);
  const coach = S.utente && S.utente.ruolo === "coach";
  S.fcSedSel = null;
  S._fcFoglio = () => `<div id="fc-foglio"></div><div class="foglio-top"><h3>${lst.length > 1 ? lst.length + " allenamenti in più" : "Allenamento in più"}${coach && a ? " · " + escH(a.nome) : ""}</h3>
    <button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
    ${lst.map(sv => (typeof _cardSvolta === "function" ? _cardSvolta(sv, { conFc: true }) : "") + (typeof _fcExtraBlocco === "function" ? _fcExtraBlocco(sv) : "")).join("")}`;
  mostraFoglio(S._fcFoglio());
}

function calMesociclo() {
  const m = DEMO.mesociclo;
  const giorni = [["Giorno 1", "lun", "pista"], ["Giorno 2", "mer", "pista"],
    ["Giorno 3", "ven", "palestra"], ["Giorno 4", "sab", "pista"]];
  const fatti = [[1, 1, 0, 0], [1, 1, 0, 0], [1, 0, 0, 0], [1, 0, 0, 0]];

  const righe = giorni.map(([g, wd, tipo], i) => `
    <div class="mrow">
      <div class="mrow-tit"><div>${g}</div><div class="et">${wd}</div></div>
      ${[0, 1, 2, 3].map(w => {
        const now = w === m.settimanaCorrente - 1;
        const scarico = w === 3;
        return `<div class="cell ${tipo} ${scarico ? "scarico" : ""} ${now ? "now" : ""}"
          onclick="apriSeduta('${i === 0 && w === m.settimanaCorrente - 1 ? "s1" : "s1"}')">
          ${fatti[i][w] ? "✓" : ""}</div>`;
      }).join("")}
    </div>`).join("");

  return `
  <div class="card">
    <h3>Mesociclo ${m.numero} — ${m.blocco}</h3>
    <p class="et" style="margin-top:2px">${m.dal} – ${m.al} · sei nella settimana ${m.settimanaCorrente}</p>
    <div class="mhead"><span></span><span>S1</span><span>S2</span><span>S3</span><span>S4</span></div>
    ${righe}
    <div class="legenda">
      <span><span class="quad" style="background:var(--blu)"></span> pista</span>
      <span><span class="quad" style="background:var(--viola)"></span> palestra</span>
      <span>✓ fatto · S4 = scarico</span>
    </div>
  </div>`;
}

function calMese() {
  return `<div class="card"><h3>Vista mese</h3>
    <p class="et" style="margin-top:6px">La griglia del mese con i pallini per tipo la finiamo al prossimo giro — la vista mesociclo è quella che serve di più per capire dove sei.</p></div>
    ${DEMO.sedute.map(s => {
      const cosa = s.tipo === "pista" ? "Pista" : "Palestra";
      return `<div class="card es" onclick="apriSeduta('${s.id}')">
        <div style="display:flex;align-items:center;gap:10px">
          <span class="spunta ${s.chiusa ? "v" : ""}">${s.chiusa ? "✓" : ""}</span>
          <div style="flex:1"><h3>${cosa} · giorno ${s.giorno}</h3>
            <p class="et" style="margin-top:2px">${s.data}</p></div>
          <span class="freccia">›</span></div></div>`;
    }).join("")}`;
}
