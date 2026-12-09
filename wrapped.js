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
  const m = Math.floor(sec / 60), s = Math.round(sec - m * 60); return m + "'" + String(s).padStart(2, "0");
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
  // inferenza: dal profilo pista del gruppo (contiene "F") se c'è, altrimenti M
  try { const g = (typeof gruppoDi === "function") ? gruppoDi(a) : "vel"; const prog = (typeof pistaDi === "function") ? pistaDi(g) : null; const prof = prog && prog.profilo; if (prof && /F/.test(prof)) return "F"; } catch (e) { }
  return "M";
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
  const discLbl = st.gruppo === "lanci" ? "LANCI" : st.gruppo === "mezzo" ? "MEZZOFONDO" : "VELOCITÀ";
  const inner = `
    <text x="64" y="300" font-family="Arial" font-size="34" font-weight="600" fill="#9fb3cc" letter-spacing="2">IL TUO ALTER EGO · ${discLbl}</text>
    ${haLv ? `<circle cx="540" cy="640" r="150" fill="none" stroke="${livello <= 2 ? "url(#sgGold)" : "url(#sgAccent)"}" stroke-width="5" stroke-opacity=".7"/>
      <text x="540" y="600" font-family="Arial" font-size="40" fill="#cfd6e2" text-anchor="middle">LIVELLO</text>
      <text x="540" y="730" font-family="Arial" font-size="150" font-weight="800" fill="#fff" text-anchor="middle">${livello}</text>` :
      `<text x="540" y="650" font-family="Arial" font-size="120" text-anchor="middle">🔒</text>`}
    <text x="540" y="980" font-family="Arial" font-size="${titolo.length > 24 ? 52 : 64}" font-weight="800" fill="${col}" text-anchor="middle">${esc(titolo).replace(/(.{1,26})(\s|$)/g, '<tspan x="540" dy="70">$1</tspan>')}</text>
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
  const svg = quale === "ego" ? _wrapCardAlterEgoSVG(st, _wrapLv(st.a.id)) : _wrapCardPresenzaSVG(st);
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

  // Carta 2
  const lv = _wrapLv(atl.id);
  const opts = `<option value="0" ${lv === 0 ? "selected" : ""}>— da scoprire —</option>` + Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<option value="${n}" ${lv === n ? "selected" : ""}>Livello ${n}${n === 1 ? " (top)" : ""} · ${_wrapEsc((WRAP_LIVELLI[st.gruppo] || WRAP_LIVELLI.vel)[sesso][n - 1])}</option>`).join("");
  const card2 = `<div class="card"><p class="sez" style="margin-top:0">Carta 2 · Alter ego</p>
    <div class="griglia2">
      <div><label class="lab">Sesso (per i nomi)</label><select onchange="setWrapSesso(this.value)" style="margin-top:6px"><option value="">auto (${sesso})</option><option value="M" ${wrapState.sesso === "M" ? "selected" : ""}>Maschile</option><option value="F" ${wrapState.sesso === "F" ? "selected" : ""}>Femminile</option></select></div>
      <div><label class="lab">Livello <span style="color:var(--txt3)">(1 = top)</span></label><select onchange="setWrapLv('${atl.id}',this.value)" style="margin-top:6px">${opts}</select></div>
    </div>
    <p class="et" style="margin:8px 0 0;color:var(--txt3)">Finché non impostiamo le soglie automatiche per categoria/sesso/gara, scegli tu il livello (resta salvato). Senza livello la carta resta «da scoprire».</p>
    <div style="max-width:300px;margin:12px auto 10px;border-radius:16px;overflow:hidden;box-shadow:0 10px 28px rgba(0,0,0,.45)">${_wrapCardAlterEgoSVG(st, lv)}</div>
    <button class="btn" onclick="wrapCondividi('ego')">📲 Condividi la Carta 2</button></div>`;

  return sel + numeri + card1 + card2 + `<div id="wrapOut"></div>`;
}
