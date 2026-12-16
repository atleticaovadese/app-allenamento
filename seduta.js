// Schermata della seduta: pista e palestra.
const T = { id: null, sec: 0, handle: null, endAt: null, over: false, suonato: false };   // timer di recupero (endAt = istante di fine, wall-clock)

function sedutaDaId(id) { return DEMO.sedute.find(s => s.id === id) || (typeof sedutaGen === "function" ? sedutaGen(id) : null); }

// ---------- BOZZA locale dell'allenamento IN CORSO ----------
// Ogni dato che l'atleta segna (tempi, misure, VBT, peso, RPE, "non completato", note) viene salvato subito
// nel telefono (localStorage). Così se cambia app o la pagina si ricarica NON perde nulla: alla riapertura
// i dati tornano, e vengono inviati al coach solo quando chiude l'allenamento. Bozza cancellata alla chiusura.
function _bozzaKey(s) { return "metis_bozza:" + (s.atletaId || (S.utente && S.utente.atletaId) || "") + ":" + s.id; }
function _datiBozza(s) {
  return s.tipo === "pista"
    ? { elementi: (s.elementi || []).map(e => ({ distanza: e.distanza, ripetute: e.ripetute, mezzo: e.mezzo, kg: e.kg, lanci: e.lanci, tempi: e.tempi, misure: e.misure, salti: !!e.salti, misureSalti: e.misureSalti, corsa: !!e.corsa, seg: !!e.seg, misureSeg: e.misureSeg, fk: !!e.fk, fkBlocchi: e.fkBlocchi, contenuto: e.contenuto || "", rpe: e.rpe, nonCompletato: !!e.nonCompletato, notaAtleta: e.notaAtleta || "" })) }
    : { esercizi: (s.esercizi || []).map(x => ({ nome: x.nome, vbt: x.vbt, fatte: x.fatte, pesoFatto: x.pesoFatto, rpe: x.rpe, nonCompletato: !!x.nonCompletato, serieFatte: x.serieFatte, repFatte: x.repFatte, notaAtleta: x.notaAtleta || "" })) };
}
function salvaBozzaSeduta(s) {
  if (!s || s.chiusa || !s.id) return;   // chiusa = già salvata nel DB, niente bozza
  try { localStorage.setItem(_bozzaKey(s), JSON.stringify({ ts: Date.now(), tipo: s.tipo, durata: s.durata, rpe: s.rpe, fastidi: !!s.fastidi, notaCoach: s.notaCoach || "", notaSessione: s.notaSessione || "", fcReale: s.fcReale || "", dPos: s.dPos ?? null, dNeg: s.dNeg ?? null, notaPercorso: s.notaPercorso || "", dati: _datiBozza(s) })); } catch (e) { }
}
function _rimuoviBozza(s) { if (s) { try { localStorage.removeItem(_bozzaKey(s)); } catch (e) { } } }
function applicaBozza(s) {
  if (!s || s.chiusa || s._bozzaApplicata) return s;
  s._bozzaApplicata = true;   // applica una sola volta per oggetto (le modifiche in memoria restano la verità durante la sessione)
  let b; try { const r = localStorage.getItem(_bozzaKey(s)); b = r ? JSON.parse(r) : null; } catch (e) { b = null; }
  if (!b) return s;
  if (b.ts && (Date.now() - b.ts) > 3 * 24 * 3600 * 1000) { _rimuoviBozza(s); return s; }   // bozza vecchia (>3 gg): scarta
  if (b.durata != null) s.durata = b.durata;
  if (b.rpe != null) s.rpe = b.rpe;
  if (b.fastidi) s.fastidi = true;
  if (b.notaCoach) s.notaCoach = b.notaCoach;
  if (b.notaSessione) s.notaSessione = b.notaSessione;
  if (b.fcReale) s.fcReale = b.fcReale;
  if (b.dPos != null) s.dPos = b.dPos;
  if (b.dNeg != null) s.dNeg = b.dNeg;
  if (b.notaPercorso) s.notaPercorso = b.notaPercorso;
  _sovrapponiDati(s, b.dati || {});
  return s;
}

// ---------- abbinamento dati salvati (bozza o seduta chiusa) → elementi del programma attuale ----------
// Il coach può aggiungere/spostare righe DOPO che l'atleta ha fatto l'allenamento. Prima l'abbinamento
// ripiegava subito sulla POSIZIONE: aggiungendo una riga in cima i tempi dei 60 m finivano sui 300 m (e
// potevano creare PB finti). Ora: 1° giro per IDENTITÀ su tutti gli elementi, 2° giro per posizione solo
// per quelli rimasti e solo se dello stesso tipo e compatibili (stessa distanza o stesso n° di ripetute).
function _eqN(a, b) { const x = Number(a), y = Number(b); return (isNaN(x) && isNaN(y)) || x === y; }
function _tipoEl(e) { return e.seg ? "seg" : e.fk ? "fk" : e.salti ? "salti" : Array.isArray(e.misure) ? "lanci" : e.corsa ? "corsa" : "pista"; }
function _stessoEl(e, c) {
  const t = _tipoEl(e);
  if (t !== _tipoEl(c)) return false;
  if (t === "seg" || t === "fk") return (c.contenuto || "") === (e.contenuto || "");
  if (t === "lanci") return (c.mezzo || "") === (e.mezzo || "") && String(c.kg == null ? "" : c.kg) === String(e.kg == null ? "" : e.kg) && _eqN(c.lanci, e.lanci);
  if (t === "salti") return (c.contenuto || "") === (e.contenuto || "") && _eqN(c.ripetute, e.ripetute);
  return String(c.distanza) === String(e.distanza) && _eqN(c.ripetute, e.ripetute) && (c.mezzo || "") === (e.mezzo || "");
}
function _abbinaElementi(lista, salvati) {
  const map = lista.map(() => null), used = [];
  lista.forEach((e, i) => { const j = salvati.findIndex((c, k) => !used[k] && c && _stessoEl(e, c)); if (j >= 0) { used[j] = true; map[i] = salvati[j]; } });
  lista.forEach((e, i) => {
    const c = salvati[i];
    if (map[i] || used[i] || !c || _tipoEl(c) !== _tipoEl(e)) return;
    const t = _tipoEl(e);
    const lenE = Number(e.ripetute) || Number(e.lanci) || (e.tempi || e.misure || []).length;
    const lenC = (c.tempi || c.misure || c.misureSalti || []).length;
    const ok = (t === "seg" || t === "fk") ? true
      : (t === "lanci") ? ((c.mezzo || "") === (e.mezzo || "") || (lenC && lenE === lenC))
        : (String(c.distanza) === String(e.distanza) || (lenC > 0 && lenE === lenC));
    if (ok) { used[i] = true; map[i] = c; }
  });
  return map;
}
function _abbinaEsercizi(lista, salvati) {
  const map = lista.map(() => null), used = [];
  lista.forEach((x, i) => { const j = salvati.findIndex((c, k) => !used[k] && c && (c.nome || "") === (x.nome || "")); if (j >= 0) { used[j] = true; map[i] = salvati[j]; } });
  lista.forEach((x, i) => { if (!map[i] && !used[i] && salvati[i]) { used[i] = true; map[i] = salvati[i]; } });
  return map;
}
// copia i dati segnati dall'atleta (tempi, misure, VBT, peso, note…) sugli elementi abbinati
function _sovrapponiDati(s, d) {
  if (s.tipo === "pista" && Array.isArray(d.elementi)) {
    const m = _abbinaElementi(s.elementi || [], d.elementi);
    (s.elementi || []).forEach((e, i) => {
      const de = m[i]; if (!de) return;
      if (de.tempi) e.tempi = de.tempi;
      if (de.misure) e.misure = de.misure;
      if (de.misureSeg) e.misureSeg = de.misureSeg;
      if (de.misureSalti) e.misureSalti = de.misureSalti;
      if (de.fkBlocchi) e.fkBlocchi = de.fkBlocchi;
      if (de.rpe != null) e.rpe = de.rpe;
      if (de.nonCompletato) { e.nonCompletato = true; e.notaAtleta = de.notaAtleta || ""; }
    });
  } else if (s.esercizi && Array.isArray(d.esercizi)) {
    const m = _abbinaEsercizi(s.esercizi, d.esercizi);
    s.esercizi.forEach((x, i) => {
      const dx = m[i]; if (!dx) return;
      if (dx.vbt) x.vbt = dx.vbt;
      if (dx.fatte) x.fatte = dx.fatte;
      if (dx.pesoFatto != null) x.pesoFatto = dx.pesoFatto;
      if (dx.rpe != null) x.rpe = dx.rpe;
      if (dx.nonCompletato) { x.nonCompletato = true; x.serieFatte = dx.serieFatte; x.repFatte = dx.repFatte; x.notaAtleta = dx.notaAtleta || ""; }
    });
  }
}

// ---------- riscaldamento (comune) ----------
// gli esercizi di ogni colonna arrivano dal giorno del programma (s.riscVoci); per le sedute vecchie dalla routine salvata
let _RISC_SED = {};
function _vociRisc(nome) { return (_RISC_SED[nome] && _RISC_SED[nome].length) ? _RISC_SED[nome] : ((DEMO.schede && DEMO.schede[nome]) || null); }
function bloccoRiscaldamento(s) {
  const mappa = s.riscVoci || {};
  (s.riscaldamento || []).forEach(n => { if (Array.isArray(mappa[n])) _RISC_SED[n] = mappa[n]; });
  return `<div class="card">
    <p class="et">Riscaldamento</p>
    ${s.riscaldamento.map((n, i) => { const v = Array.isArray(mappa[n]) ? mappa[n] : ((DEMO.schede && DEMO.schede[n]) || []);
      return `<div class="riga tocca" onclick="apriScheda('${escJ(n)}')">
        <span><span class="et" style="margin:0 4px 0 0">${i + 1}.</span>${escH(n)}${v.length ? `<span class="et" style="display:block;margin:2px 0 0">${v.length} esercizi</span>` : ""}</span><span class="freccia">›</span></div>`; }).join("")}
  </div>`;
}
function mostraFoglio(html) {
  $("velo").innerHTML = `<div class="foglio">${html}</div>`;
  $("velo").classList.add("on");
}

// Obiettivi e focus della seduta: li scrive l'allenatore, l'atleta li legge.
function bloccoObiettivi(s) {
  const coach = S.utente.ruolo === "coach";
  const testo = (s.obiettivi || "").trim();
  if (!coach && !testo) return "";
  return `<div class="card">
    <p class="et">Obiettivi e focus di oggi${coach ? " · <span style='color:var(--blu)'>lo scrivi tu, l'atleta lo vede</span>" : ""}</p>
    ${coach
      ? `<textarea rows="4" style="margin-top:8px" placeholder="Punti chiave della seduta, su cosa concentrarsi negli esercizi..."
           onchange="segnaTestoSeduta('${s.id}','obiettivi',this.value)">${testo}</textarea>`
      : `<div class="obiettivi">${testo.split("\n").filter(r => r.trim()).map(r => `<div>${r}</div>`).join("")}</div>`}
  </div>`;
}
function segnaTestoSeduta(sid, campo, val) { const s = sedutaDaId(sid); s[campo] = val; salvaBozzaSeduta(s); }
function chiudiScheda() { $("velo").classList.remove("on"); $("velo").innerHTML = ""; }

function apriScheda(nome) {
  const voci = _vociRisc(nome) || ["(protocollo da compilare)"];
  mostraFoglio(`
    <div class="foglio-top"><h3>${escH(nome)}</h3>
      <button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
    ${voci.map((v, i) => `<div class="riga tocca" onclick="apriEsercizioInfo('${escJ(nome)}',${i})">
        <span>${escH(v)}</span><span class="freccia">›</span></div>`).join("")}
    <p class="et" style="margin-top:12px">Tocca un esercizio se non ti ricordi com'è fatto.</p>`);
}

function apriEsercizioInfo(prot, i) {
  const voce = (_vociRisc(prot) || [])[i] || "";
  const nome = voce.replace(/\s+[×x]?\d.*$/i, "").trim() || voce;
  const lib = typeof cercaLibreria === "function" ? cercaLibreria(nome) : null;
  const emb = lib && lib.v && typeof ytEmbed === "function" ? ytEmbed(lib.v) : "";
  mostraFoglio(`
    <div class="foglio-top">
      <button class="chiudi" onclick="apriScheda('${escJ(prot)}')" aria-label="Indietro">‹</button>
      <h3 style="flex:1;text-align:center">${escH(nome)}</h3>
      <button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
    <p class="et" style="text-align:center;margin-bottom:10px">${escH(voce)}</p>
    ${lib && lib.cue ? `<p style="font-size:14px;line-height:1.6;margin-bottom:10px">${lib.cue}</p>` : ""}
    ${emb
      ? `<div class="yt-wrap"><iframe src="${emb}" title="${escH(nome)}"
           allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
           allowfullscreen loading="lazy"></iframe></div>
         <a class="et" style="display:block;text-align:center;margin-top:8px;color:var(--blu)"
            href="${urlSicuro(lib.v)}" target="_blank" rel="noopener">apri su YouTube ↗</a>`
      : `<div class="video-vuoto"><span>▶</span></div>
         <p class="et" style="margin-top:12px">Video non ancora disponibile per questo esercizio.</p>`}`);
}
// scheda "come si fa" di un esercizio dato solo il nome (usata nella seduta di palestra dell'atleta)
function mostraSchedaEsercizio(nome) {
  const lib = typeof cercaLibreria === "function" ? cercaLibreria(nome) : null;
  const emb = lib && lib.v && typeof ytEmbed === "function" ? ytEmbed(lib.v) : "";
  mostraFoglio(`
    <div class="foglio-top"><h3 style="flex:1;text-align:center">${escH(nome)}</h3>
      <button class="chiudi" onclick="chiudiScheda()" aria-label="Chiudi">✕</button></div>
    ${lib && lib.cue ? `<p style="font-size:14px;line-height:1.6;margin-bottom:10px">${lib.cue}</p>` : ""}
    ${emb
      ? `<div class="yt-wrap"><iframe src="${emb}" title="${escH(nome)}"
           allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
           allowfullscreen loading="lazy"></iframe></div>
         <a class="et" style="display:block;text-align:center;margin-top:8px;color:var(--blu)"
            href="${urlSicuro(lib.v)}" target="_blank" rel="noopener">apri su YouTube ↗</a>`
      : `<div class="video-vuoto"><span>▶</span></div>
         <p class="et" style="margin-top:12px">Video non ancora disponibile per questo esercizio. Puoi cercarlo nella libreria (Sala).</p>`}`);
}

// recupero in secondi -> "3'" oppure "1'30"
function fmtRec(sec) { if (!sec) return ""; const m = Math.floor(sec / 60), s = sec % 60; return s ? m + "'" + String(s).padStart(2, "0") : m + "'"; }
function volumeKg(x) { return x.peso ? x.serie * x.rep * x.peso : null; }
function volumePista(s) { return (s.elementi || []).reduce((t, e) => t + (e.salti || e.misure ? 0 : e.scala ? (e.distanze || []).reduce((a, d) => a + Number(d), 0) : (Number(e.ripetute) || 0) * (Number(e.distanza) || 0)), 0); }
// n° di salti della seduta (righe 🦘 dei saltatori)
function saltiSeduta(s) { return (s.elementi || []).reduce((t, e) => t + (e.salti ? (Number(e.ripetute) || 0) : 0), 0); }
// card SALTI: n° salti, rincorsa, misure facoltative (m) — la migliore in verde
function _cardSaltiPista(s, e) {
  const esc = v => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const mis = e.misureSalti || [];
  const fatte = mis.filter(v => v != null), best = fatte.length ? Math.max.apply(null, fatte) : null;
  const caselle = mis.map((v, i) => `<input class="tempo avanza${best != null && v === best ? " bene" : ""}" inputmode="decimal" value="${v == null ? "" : v}" placeholder="m"
      onchange="segnaMisuraSalto('${s.id}','${e.id}',${i},this)">`).join("");
  const meta = [e.rincorsa ? "rincorsa " + esc(e.rincorsa) : "", e.recupero ? "rec " + esc(e.recupero) : ""].filter(Boolean).join(" · ");
  return `<div class="card" style="border-color:rgba(77,154,255,.35)">
    ${e.contenuto ? `<p style="font-weight:600;font-size:15px;margin:0 0 6px;line-height:1.35">${esc(e.contenuto)}</p>` : ""}
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
      <h3 style="margin:0">🦘 ${e.ripetute} salti</h3>
      <span class="et" style="margin:0">${meta}</span>
    </div>
    <p class="et" style="margin:6px 0 6px">Se vuoi, segna le misure (m)${best != null ? ` · <b style="color:var(--verde)">meglio ${best.toFixed(2)} m</b>` : ""}</p>
    <div class="tempi">${caselle}</div>
    ${bloccoSforzoPista(s.id, e)}
  </div>`;
}
function segnaMisuraSalto(sid, eid, i, el) {
  const s = sedutaDaId(sid), e = s && (s.elementi || []).find(x => x.id === eid);
  if (!e) return;
  if (!Array.isArray(e.misureSalti)) e.misureSalti = [];
  const val = (el && el.value !== undefined) ? el.value : el;
  const n = parseFloat(String(val).replace(",", "."));
  e.misureSalti[i] = isNaN(n) ? null : n;
  if (typeof salvaBozzaSeduta === "function") salvaBozzaSeduta(s);
  if (typeof _avanzaCasella === "function") _avanzaCasella(el, disegna); else disegna();
}

// card per una SCALA di distanze (es. 3 × 40-50-60): un blocco per volta, ogni ripetuta con la sua distanza e il suo obiettivo
function _cardScalaPista(s, e) {
  const soglia = (CONFIG.soglie && CONFIG.soglie.pistaPeggioPct) || 3;
  const vol = (e.distanze || []).reduce((a, d) => a + Number(d), 0);
  const nSeq = (e.scala || []).length || 1;
  let blocchiHtml = "";
  for (let b = 0; b < (e.blocchi || 1); b++) {
    let reps = "";
    for (let k = 0; k < nSeq; k++) {
      const i = b * nSeq + k, tgt = e.targets ? e.targets[i] : null, val = e.tempi[i];
      reps += `<div class="serie" style="align-items:flex-end">
        <span class="n" style="width:46px;flex:none;padding-bottom:12px">${e.distanze[i]} m</span>
        ${_tbox(s.id, e.id, i, val, e.distanze[i], tgt)}
        <span class="et" style="flex:1;text-align:right;padding-bottom:12px">${tgt != null ? "obiett. " + tgt.toFixed(2) : ""}</span>
      </div>`;
    }
    blocchiHtml += `<p class="et" style="margin:8px 0 4px;font-weight:600;color:var(--txt2)">Blocco ${b + 1}</p>${reps}`;
    if (e.recuperoSerie && b < (e.blocchi || 1) - 1) blocchiHtml += `<p class="et" style="margin:2px 0 0;color:var(--blu)">⏸ rec ${e.recuperoSerie} prima del blocco ${b + 2}</p>`;
  }
  const meta = [e.percentuale != null ? e.percentuale + "%" : "", e.recupero ? "rec " + e.recupero + (e.recuperoSerie ? " tra rip." : "") : "", e.recuperoSerie ? "rec " + e.recuperoSerie + " tra blocchi" : ""].filter(Boolean).join(" · ");
  const cont = e.contenuto ? String(e.contenuto).replace(/&/g, "&amp;").replace(/</g, "&lt;") : "";
  return `<div class="card">
    ${cont ? `<p style="font-weight:600;font-size:15px;margin:0 0 6px;line-height:1.35">${cont}</p>` : ""}
    <div style="display:flex;justify-content:space-between;align-items:baseline">
      <h3>${e.blocchi} × (${(e.scala || []).join("-")}) m</h3>
      <span class="et" style="margin:0">${meta}</span>
    </div>
    <p class="et" style="margin:4px 0 6px">volume ${vol} m</p>
    ${blocchiHtml}
    ${bloccoSforzoPista(s.id, e)}
  </div>`;
}

// ---------- BICI (seduta in bicicletta: prescrizione a tempo, chiusura con FC) ----------
function vistaPistaBici(s) {
  const esc = v => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const cards = (s.elementi || []).map(e => {
    const meta = [e.tipo || "", e.rpe ? ("RPE " + e.rpe) : "", e.fc ? ("FC " + esc(e.fc)) : "", e.recupero ? ("rec " + esc(e.recupero)) : ""].filter(Boolean).join(" · ");
    return `<div class="card">
      ${e.contenuto ? `<p style="font-weight:600;font-size:15px;margin:0 0 6px;line-height:1.35">${esc(e.contenuto)}</p>` : ""}
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <span class="pill" style="background:rgba(77,154,255,.15);color:var(--blu)">🚴 Bici</span>
        <h3 style="margin:0">${e.min ? esc(e.min) + " min" : "—"}</h3>
      </div>
      <p class="et" style="margin:6px 0 0">${meta || "—"}</p>
    </div>`;
  }).join("");
  return `${typeof bloccoRiscaldamento === "function" ? bloccoRiscaldamento(s) : ""}
  <div class="card" style="border-color:rgba(77,154,255,.35)"><p class="et" style="margin:0">🚴 <b>Seduta in bici.</b> Fai il lavoro indicato, poi segna qui sotto durata, RPE e — se ce l'hai — la frequenza cardiaca.</p></div>
  ${cards}
  ${bloccoChiusura(s)}`;
}

// ---------- PISTA ----------
function vistaPista(s) {
  if (s.bici && typeof vistaPistaBici === "function") return vistaPistaBici(s);      // seduta in bicicletta
  if (s.mezzo && typeof vistaPistaMezzo === "function") return vistaPistaMezzo(s);   // seduta mezzofondo/fondo
  if (s.lanci && typeof vistaPistaLanci === "function") return vistaPistaLanci(s);   // seduta lanci
  return `${bloccoRiscaldamento(s)}
  ${typeof bloccoPliometria === "function" ? bloccoPliometria(s) : ""}
  ${typeof bloccoCore === "function" ? bloccoCore(s) : ""}
  ${typeof bloccoSpeciali === "function" ? bloccoSpeciali(s) : ""}
  ${s.elementi.map(e => {
    if (e.salti) return _cardSaltiPista(s, e);   // salti (saltatori): si contano i salti
    if (e.scala) return _cardScalaPista(s, e);   // scala di distanze (40-50-60 × n)
    const caselle = e.tempi.map((t, i) => _tbox(s.id, e.id, i, t, e.distanza, e.target)).join("");
    const meta = [e.percentuale != null ? e.percentuale + "%" : "", e.recupero ? "rec " + e.recupero : ""].filter(Boolean).join(" · ");
    const cont = e.contenuto ? String(e.contenuto).replace(/&/g, "&amp;").replace(/</g, "&lt;") : "";
    return `<div class="card">
      ${cont ? `<p style="font-weight:600;font-size:15px;margin:0 0 6px;line-height:1.35">${cont}</p>` : ""}
      <div style="display:flex;justify-content:space-between;align-items:baseline">
        <h3>${e.ripetute} × ${e.distanza} m</h3>
        <span class="et" style="margin:0">${meta}</span>
      </div>
      <p class="et" style="margin:4px 0 10px">${e.target != null ? "obiettivo <b>" + e.target.toFixed(2) + " s</b> · " : ""}volume ${e.ripetute * e.distanza} m</p>
      <div class="tempi">${caselle}</div>
      ${bloccoSforzoPista(s.id, e)}
    </div>`;
  }).join("")}
  <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
    <span class="et" style="margin:0">Volume totale della seduta</span>
    <b style="font-size:17px">${volumePista(s) || !saltiSeduta(s) ? volumePista(s) + " m" : ""}${saltiSeduta(s) ? `${volumePista(s) ? " · " : ""}<span style="color:var(--blu)">🦘 ${saltiSeduta(s)} salti</span>` : ""}${(typeof plioTotali === "function" && (s.plio || []).length) ? (() => { const t = plioTotali(s.plio); return t.contatti || t.lanci ? `<span class="et" style="display:block;text-align:right;font-weight:400;margin-top:2px">+ pliometria: ${[t.contatti ? t.contatti + " contatti" : "", t.lanci ? t.lanci + " lanci" : ""].filter(Boolean).join(" · ")}</span>` : ""; })() : ""}</b>
  </div>
  ${bloccoChiusura(s)}`;
}

// Dopo aver inserito un valore in una casella (tempo/misura/VBT), ricostruisce la pagina
// e poi sposta il focus alla casella SUCCESSIVA (classe .avanza, in ordine di pagina).
// Così la pagina non "torna in alto" (la casella successiva viene riportata in vista) e
// l'atleta/allenatore passa da un tempo al successivo fino all'ultimo senza riselezionare.
function _avanzaCasella(el, render) {
  let idx = -1;
  if (el && el.classList && el.classList.contains("avanza")) {
    idx = Array.prototype.indexOf.call(document.querySelectorAll("input.avanza"), el);
  }
  (render || disegna)();
  if (idx < 0) return;
  const dopo = document.querySelectorAll("input.avanza")[idx + 1];
  if (dopo) { try { dopo.focus(); if (dopo.select) dopo.select(); } catch (_) { } }
  else if (el) { try { el.blur(); } catch (_) { } }   // era l'ultima: chiude la tastiera
}

function segnaTempo(sid, eid, i, el) {
  const s = sedutaDaId(sid), e = s.elementi.find(x => x.id === eid);
  const val = (el && el.value !== undefined) ? el.value : el;   // tollera vecchia firma (stringa)
  const n = parseFloat(String(val).replace(",", "."));
  e.tempi[i] = isNaN(n) ? null : n;
  salvaBozzaSeduta(s);
  _avanzaCasella(el, disegna);
}

// ---------- TEMPI a caselle separate (min · sec · cent), adattive alla distanza, con salto automatico ----------
// Sostituisce la vecchia casella decimale/«m:ss.cc»: più immediato per tecnici e atleti.
// sec = valore attuale in secondi (null se vuoto); dist = metri della ripetuta (decide se serve "min"); target = obiettivo (s).
function _tbox(sid, eid, i, sec, dist, target) {
  const grp = eid + "_" + i;
  const base = Math.max(Number(target) || 0, Number(sec) || 0);
  const d = Number(dist) || 0;
  const needHour = base >= 3300;
  const needMin = needHour || base >= 38 || d >= 300;   // 400m & oltre (o ~≥38s) mostrano i minuti
  const units = needHour ? ["h", "m", "s", "cc"] : needMin ? ["m", "s", "cc"] : ["s", "cc"];
  const V = {};
  if (sec != null && !isNaN(sec)) {
    let tc = Math.round(Number(sec) * 100);
    V.cc = tc % 100; let ts = Math.floor(tc / 100);
    V.s = ts % 60; let tm = Math.floor(ts / 60);
    V.m = tm % 60; V.h = Math.floor(tm / 60);
  }
  const LAB = { h: "h", m: "min", s: "sec", cc: "cent" }, PH = { h: "h", m: "mm", s: "ss", cc: "cc" };
  const cells = units.map((u, k) => {
    const raw = V[u];
    const val = raw == null ? "" : (k === 0 ? String(raw) : String(raw).padStart(2, "0"));
    const sep = (k < units.length - 1) ? `<span class="tsep">${units[k + 1] === "cc" ? "″" : ":"}</span>` : "";
    return `<div class="tcell">
        <input class="tbox" inputmode="numeric" maxlength="2" value="${val}" placeholder="${PH[u]}"
          data-sid="${sid}" data-grp="${grp}" data-u="${u}"${target != null ? ` data-tgt="${target}"` : ""}
          oninput="setTempoBox(this)" onfocus="try{this.select()}catch(e){}"><span class="tlab">${LAB[u]}</span>
      </div>${sep}`;
  }).join("");
  let cls = "";
  if (sec != null && target != null && target > 0) { const p = (sec - target) / target * 100; cls = p > ((CONFIG.soglie && CONFIG.soglie.pistaPeggioPct) || 3) ? "male" : "bene"; }
  return `<div class="trow ${cls}"><span class="tnum">${Number(i) + 1}</span>${cells}</div>`;
}
// scrive il tempo assemblando le caselle del gruppo → secondi, salva la bozza, colora e salta alla casella dopo.
// NON ri-disegna (così la digitazione resta fluida e il focus non salta).
function setTempoBox(el) {
  const sid = el.getAttribute("data-sid"), grp = el.getAttribute("data-grp");
  const parts = grp.split("_"); const i = Number(parts.pop()); const eid = parts.join("_");
  const boxes = Array.prototype.filter.call(document.querySelectorAll("input.tbox"), b => b.getAttribute("data-grp") === grp && b.getAttribute("data-sid") === sid);
  let hh = 0, mm = 0, ss = 0, cc = 0, any = false;
  boxes.forEach(b => { const u = b.getAttribute("data-u"); const raw = (b.value || "").replace(/\D/g, ""); if (raw !== "") any = true; const v = parseInt(raw, 10) || 0; if (u === "h") hh = v; else if (u === "m") mm = v; else if (u === "s") ss = v; else if (u === "cc") cc = v; });
  const sec = any ? (hh * 3600 + mm * 60 + ss + cc / 100) : null;
  const s = (typeof sedutaDaId === "function") ? sedutaDaId(sid) : null;
  const e = s && s.elementi && s.elementi.find(x => x.id === eid);
  if (e && e.tempi) { e.tempi[i] = sec; if (typeof salvaBozzaSeduta === "function") salvaBozzaSeduta(s); }
  const tgt = parseFloat(el.getAttribute("data-tgt")), row = el.closest(".trow");
  if (row) { row.classList.remove("bene", "male"); if (sec != null && !isNaN(tgt) && tgt > 0) { const p = (sec - tgt) / tgt * 100; row.classList.add(p > ((CONFIG.soglie && CONFIG.soglie.pistaPeggioPct) || 3) ? "male" : "bene"); } }
  const raw = (el.value || "").replace(/\D/g, "");
  if (raw.length >= parseInt(el.getAttribute("maxlength") || "2", 10)) {   // casella piena → vai alla prossima
    const all = Array.prototype.slice.call(document.querySelectorAll("input.tbox"));
    const nx = all[all.indexOf(el) + 1];
    if (nx) { try { nx.focus(); nx.select && nx.select(); } catch (_) { } } else { try { el.blur(); } catch (_) { } }
  }
}

// ---------- sforzo percepito (RPE) + "non chiuse/non completato" per singolo lavoro ----------
// Blocco per un ELEMENTO di pista (ripetute velocità / mezzo / lanci): RPE + segnalazione se non chiuse.
function bloccoSforzoPista(sid, e) {
  return `<div style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px">
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
      <label class="lab" style="margin:0">Sforzo percepito (RPE 1-10)</label>
      <input inputmode="decimal" value="${e.rpe ?? ""}" placeholder="es. 8.5" style="width:90px"
        onchange="setEsitoPista('${sid}','${e.id}','rpe',this.value)">
    </div>
    <label class="check" style="margin-top:8px">
      <input type="checkbox" ${e.nonCompletato ? "checked" : ""} onchange="setEsitoPista('${sid}','${e.id}','nonCompletato',this.checked)">
      <span>Non ho chiuso le ripetute</span></label>
    ${e.nonCompletato ? `<textarea rows="2" style="margin-top:6px" placeholder="Cosa è successo? (es. fermato dopo la 3ª, fastidio al polpaccio...)"
       onchange="setEsitoPista('${sid}','${e.id}','notaAtleta',this.value)">${e.notaAtleta || ""}</textarea>` : ""}
  </div>`;
}
function setEsitoPista(sid, eid, campo, val) {
  const s = sedutaDaId(sid), e = s && (s.elementi || []).find(x => x.id === eid);
  if (!e) return;
  if (campo === "nonCompletato") { e.nonCompletato = val; salvaBozzaSeduta(s); disegna(); return; }
  else if (campo === "rpe") e.rpe = (val === "" ? null : Number(String(val).replace(",", ".")));
  else e[campo] = val;
  salvaBozzaSeduta(s);
}
// Blocco per un ESERCIZIO di palestra: RPE + "non chiuso" con serie/rep effettive.
function bloccoSforzoEs(sid, x) {
  return `<div style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px">
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
      <label class="lab" style="margin:0">Sforzo percepito (RPE 1-10)</label>
      <input inputmode="decimal" value="${x.rpe ?? ""}" placeholder="es. 8.5" style="width:90px"
        onchange="setEsitoEs('${sid}','${x.id}','rpe',this.value)">
    </div>
    <label class="check" style="margin-top:8px">
      <input type="checkbox" ${x.nonCompletato ? "checked" : ""} onchange="setEsitoEs('${sid}','${x.id}','nonCompletato',this.checked)">
      <span>Non ho chiuso — ho fatto meno del previsto</span></label>
    ${x.nonCompletato ? `<div class="griglia2" style="margin-top:6px">
        <div><label class="lab">Serie fatte</label><input inputmode="numeric" value="${x.serieFatte ?? ""}" placeholder="es. 2"
          onchange="setEsitoEs('${sid}','${x.id}','serieFatte',this.value)"></div>
        <div><label class="lab">Rep dell'ultima</label><input inputmode="numeric" value="${x.repFatte ?? ""}" placeholder="es. 6"
          onchange="setEsitoEs('${sid}','${x.id}','repFatte',this.value)"></div>
      </div>
      <textarea rows="2" style="margin-top:6px" placeholder="Cosa è successo? (es. carico troppo alto, fastidio...)"
        onchange="setEsitoEs('${sid}','${x.id}','notaAtleta',this.value)">${x.notaAtleta || ""}</textarea>` : ""}
  </div>`;
}
function setEsitoEs(sid, xid, campo, val) {
  const s = sedutaDaId(sid), x = s && (s.esercizi || []).find(e => e.id === xid);
  if (!x) return;
  if (campo === "nonCompletato") { x.nonCompletato = val; salvaBozzaSeduta(s); disegna(); return; }
  else if (campo === "rpe" || campo === "serieFatte" || campo === "repFatte") x[campo] = (val === "" ? null : Number(String(val).replace(",", ".")));
  else x[campo] = val;
  salvaBozzaSeduta(s);
}

// ---------- PALESTRA ----------
function vistaPalestra(s) {
  return `${bloccoRiscaldamento(s)}
  ${typeof bloccoPliometria === "function" ? bloccoPliometria(s) : ""}
  ${typeof bloccoCore === "function" ? bloccoCore(s) : ""}
  ${typeof bloccoSpeciali === "function" ? bloccoSpeciali(s) : ""}
  <p class="et" style="margin:0 2px 8px">Tocca l'esercizio da cui parti</p>
  ${eserciziConSuperset(s)}
  ${bloccoChiusura(s)}`;
}

// Lista esercizi palestra: raggruppa visivamente gli esercizi consecutivi con la stessa lettera di superset (ss),
// così l'atleta capisce che vanno fatti uno dietro l'altro (recupero solo alla fine del giro).
function eserciziConSuperset(s) {
  const es = s.esercizi || [];
  const cardOf = x => x.id === T.id ? esercizioAperto(s, x) : esercizioChiuso(s, x);
  let out = "", i = 0;
  while (i < es.length) {
    const ss = (es[i].ss || "").trim();
    if (ss) {
      const gruppo = [];
      while (i < es.length && (es[i].ss || "").trim() === ss) { gruppo.push(es[i]); i++; }
      if (gruppo.length > 1) {
        out += `<div style="border:1px solid var(--line2);border-left:3px solid var(--verde);border-radius:14px;padding:8px;margin-bottom:11px;background:var(--verde-bg)">
          <p class="et" style="margin:2px 2px 8px;font-weight:600;color:var(--verde)">🔗 Superset ${ss} · esegui gli esercizi di fila, poi recupera</p>
          ${gruppo.map(cardOf).join("")}
        </div>`;
      } else {
        out += cardOf(gruppo[0]);   // lettera su un solo esercizio: nessun raggruppamento
      }
    } else {
      out += cardOf(es[i]); i++;
    }
  }
  return out;
}

// "fatte" = quali serie l'atleta ha spuntato come eseguite (indipendente dai m/s, che sono facoltativi).
// Compatibilità: se il flag non c'è (sedute vecchie), una serie con m/s inseriti conta come fatta.
function _ensureFatte(x) {
  const n = x.serie || (x.vbt ? x.vbt.length : 0);
  if (!Array.isArray(x.fatte) || x.fatte.length !== n) {
    const nuovo = Array(n).fill(false);
    if (Array.isArray(x.fatte)) x.fatte.forEach((f, i) => { if (f) nuovo[i] = true; });
    if (Array.isArray(x.vbt)) x.vbt.forEach((v, i) => { if (v != null && i < n) nuovo[i] = true; });
    x.fatte = nuovo;
  }
  return x.fatte;
}
function _serieFatta(x, i) { return !!_ensureFatte(x)[i]; }
function _nSerieFatte(x) { return _ensureFatte(x).filter(Boolean).length; }

function esercizioChiuso(s, x) {
  const fatte = _nSerieFatte(x);
  const nMs = (x.vbt || []).filter(v => v !== null).length;
  const finito = x.serie > 0 && fatte === x.serie;
  const vol = volumeKg(x);
  const presc = `${x.serie} × ${escH(x.repTxt || x.rep)}${x.peso ? " · " + x.peso + " kg" : ""}${x.tut ? " · TUT " + x.tut : ""}${vol ? " · vol " + vol + " kg" : ""}`;
  let cls = "", stato = "";
  if (finito && x.vbtTarget && nMs > 0) {
    const m = media(x.vbt);
    const sotto = (x.vbtTarget - m) / x.vbtTarget * 100;
    cls = sotto > CONFIG.soglie.vbtSottoPct ? "male" : "bene";
    stato = `media ${m.toFixed(2)} m/s` + (cls === "male" ? ` · sotto ${x.vbtTarget}` : " · in linea");
  } else if (fatte) stato = `${fatte}/${x.serie} serie`;

  return `<div class="card es ${cls}" onclick="apriEsercizio('${x.id}')">
    <div style="display:flex;align-items:center;gap:10px">
      <span class="spunta ${finito ? (cls === "male" ? "w" : "v") : ""}">${finito ? "✓" : ""}</span>
      <div style="flex:1;min-width:0">
        <h3>${x.nome}</h3>
        <p class="et" style="margin-top:2px">${presc}</p>
        ${stato ? `<p class="et" style="margin-top:1px">${stato}</p>` : ""}
      </div>
      <span class="freccia">›</span>
    </div></div>`;
}

function esercizioAperto(s, x) {
  _ensureFatte(x);
  const righe = x.vbt.map((v, i) => {
    const fatta = _serieFatta(x, i);
    return `
    <div class="serie">
      <span class="n">S${i + 1}</span>
      <input class="avanza" inputmode="decimal" value="${v === null ? "" : v}" placeholder="m/s"
        onchange="segnaVbt('${s.id}','${x.id}',${i},this)">
      <button type="button" class="serie-fatta ${fatta ? "on" : ""}" aria-label="Serie ${i + 1} fatta"
        title="Spunta quando hai fatto la serie: parte il recupero" onclick="spuntaSerie('${s.id}','${x.id}',${i})">${fatta ? "✓" : ""}</button>
    </div>`;
  }).join("");

  const nMs = x.vbt.filter(v => v !== null).length;
  const parziale = nMs ? `<p class="et" style="margin-top:8px">media finora <b>${media(x.vbt).toFixed(2)} m/s</b></p>` : "";

  return `<div class="card aperto">
    <div style="display:flex;justify-content:space-between;align-items:baseline">
      <h3>${x.nome}</h3>
      <span class="et" style="margin:0">${x.serie} × ${escH(x.repTxt || x.rep)}${x.percentuale ? " · " + x.percentuale + "%" : ""}</span>
    </div>
    <p class="et" style="margin:4px 0 8px">
      ${x.peso ? x.peso + " kg" : "corpo libero"}${x.tut ? " · TUT " + x.tut : ""}${x.recuperoSec ? " · rec " + fmtRec(x.recuperoSec) : ""}${x.vbtTarget ? " · vel. " + x.vbtTarget.toFixed(2) + " m/s" : ""}${volumeKg(x) ? " · vol " + volumeKg(x) + " kg" : ""}
    </p>
    <button class="btn btn-2" style="width:auto;padding:7px 12px;font-size:13px;margin-bottom:10px" onclick="mostraSchedaEsercizio('${String(x.nome).replace(/\\/g, "\\\\").replace(/'/g, "\\'")}')">▶ Come si fa</button>
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
      <label class="lab" style="margin:0">Peso usato (kg)</label>
      <input inputmode="decimal" value="${x.pesoFatto != null ? x.pesoFatto : ""}" placeholder="${x.peso ? x.peso : "kg"}" style="width:110px"
        onchange="setPesoFatto('${s.id}','${x.id}',this.value)">
    </div>
    <p class="et" style="margin:2px 0 6px">Spunta ✓ ogni serie quando l'hai fatta: parte il recupero. I m/s sono facoltativi.</p>
    ${righe}${parziale}
    <button class="btn btn-2" style="width:auto;padding:8px 14px;font-size:13px;margin-top:8px" onclick="avviaRecupero('${s.id}','${x.id}')">⏱ Avvia recupero${x.recuperoSec > 0 ? " · " + fmtRec(x.recuperoSec) : ""}</button>
    ${bloccoSforzoEs(s.id, x)}
  </div>`;
}

// l'atleta segna il peso davvero usato in un esercizio. Se la seduta è GIÀ chiusa (lo aggiunge dopo),
// si salva subito nel DB senza dover richiudere.
function setPesoFatto(sid, xid, val) {
  const s = sedutaDaId(sid), x = s && (s.esercizi || []).find(e => e.id === xid);
  if (!x) return;
  const n = Number(String(val).replace(",", "."));
  x.pesoFatto = (val === "" || !Number.isFinite(n)) ? null : n;
  if (s.chiusa) { if (typeof salvaSedutaSvoltaDB === "function") salvaSedutaSvoltaDB(s); }
  else salvaBozzaSeduta(s);
}
function media(a) { const v = a.filter(x => x !== null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0; }

function apriEsercizio(id) { T.id = (T.id === id ? null : id); disegna(); }   // il recupero NON si ferma cambiando esercizio: continua galleggiante

function segnaVbt(sid, xid, i, el) {
  const s = sedutaDaId(sid), x = s.esercizi.find(e => e.id === xid);
  const val = (el && el.value !== undefined) ? el.value : el;
  const n = parseFloat(String(val).replace(",", "."));
  x.vbt[i] = isNaN(n) ? null : n;
  const f = _ensureFatte(x);
  if (!isNaN(n)) f[i] = true;                 // inserire i m/s segna anche la serie come fatta
  const restano = f.some(v => !v);
  if (!isNaN(n) && restano) avviaTimer(x.recuperoSec); else if (!restano) fermaTimer();
  salvaBozzaSeduta(s);
  _avanzaCasella(el, disegna);
}
// Spunta/togli la spunta di una serie (anche senza m/s): se segni e restano serie → parte il recupero.
function spuntaSerie(sid, xid, i) {
  const s = sedutaDaId(sid), x = s && s.esercizi && s.esercizi.find(e => e.id === xid);
  if (!x) return;
  const f = _ensureFatte(x);
  f[i] = !f[i];
  const restano = f.some(v => !v);
  if (f[i] && restano) avviaTimer(x.recuperoSec);   // serie fatta e ne restano → recupero
  else if (!restano) fermaTimer();                   // tutte fatte → stop
  salvaBozzaSeduta(s);
  if (s.chiusa && typeof salvaSedutaSvoltaDB === "function") salvaSedutaSvoltaDB(s);   // correzione su seduta già chiusa
  disegna();
}
// avvia il recupero a mano (senza dover segnare i m/s): usa il recupero prescritto, o 90s di default
function avviaRecupero(sid, xid) {
  const s = sedutaDaId(sid), x = s && (s.esercizi || []).find(e => e.id === xid);
  const rec = (x && x.recuperoSec > 0) ? x.recuperoSec : 90;
  avviaTimer(rec);
}

// ---------- timer di recupero (GALLEGGIANTE: continua anche navigando; va in negativo e in ROSSO se si sfora) ----------
// Elemento fisso attaccato al <body>: NON dipende da disegna(), così resta mentre l'atleta gira per l'app.
function _timerEl() {
  let el = document.getElementById("timer-flt");
  if (!el) {
    el = document.createElement("div");
    el.id = "timer-flt";
    el.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:6000;display:flex;align-items:center;gap:10px;padding:9px 14px;border-radius:14px;background:var(--card2,#171c28);border:1px solid var(--line2,#2a3550);box-shadow:0 6px 22px rgba(0,0,0,.45);font-size:15px;color:var(--txt,#e6ebf5);max-width:92vw";
    el.innerHTML = `<span id="timer-flt-txt"></span><button onclick="fermaTimer()" style="border:none;background:transparent;color:inherit;font-size:13px;cursor:pointer;opacity:.75;padding:4px 6px">✕ stop</button>`;
    document.body.appendChild(el);
  }
  return el;
}
function _mmss(s) { s = Math.max(0, s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
function _timerRender() {
  const el = _timerEl(), txt = el.querySelector("#timer-flt-txt");
  if (T.over) {
    el.style.borderColor = "var(--rosso,#b02a37)"; el.style.background = "rgba(176,42,55,.16)"; el.style.color = "var(--rosso,#e0556a)";
    txt.innerHTML = `⏱ recupero finito · <b>+${_mmss(T.sec)}</b>`;
  } else {
    el.style.borderColor = "var(--line2,#2a3550)"; el.style.background = "var(--card2,#171c28)"; el.style.color = "var(--txt,#e6ebf5)";
    txt.innerHTML = `⏱ recupero <b>${_mmss(T.sec)}</b>`;
  }
}
// il timer è ancorato a un ISTANTE DI FINE (wall-clock): resta corretto anche se il telefono mette Metis in
// pausa (cambio app, schermo spento) — al ritorno ricalcola dal tempo reale e non si resetta né sbaglia.
function _timerTick() {
  if (T.endAt == null) return;
  const remMs = T.endAt - Date.now();
  T.over = remMs <= 0;
  T.sec = T.over ? Math.floor((Date.now() - T.endAt) / 1000) : Math.ceil(remMs / 1000);
  if (T.over && !T.suonato) { T.suonato = true; _allarmeRecupero(); }   // scaduto → avviso (vibrazione + suono + notifica)
  _timerRender();
}
function avviaTimer(sec) {
  if (T.handle) clearInterval(T.handle);
  T.endAt = Date.now() + (sec || 0) * 1000; T.over = false; T.suonato = false;
  try { localStorage.setItem("metis_rec_end", String(T.endAt)); } catch (e) { }   // per riprenderlo dopo un reload
  _primeAudio();                 // "sblocca" l'audio sul gesto dell'utente, così il beep finale può suonare
  _chiediNotifSeServe();         // permesso notifiche (per l'avviso quando sei su un'altra app / schermo spento)
  _acquisisciWakeLock();         // tiene lo schermo acceso durante il recupero (niente standby)
  _timerTick();
  T.handle = setInterval(_timerTick, 250);   // 250ms = conteggio fluido e sempre allineato all'orario reale
}
function fermaTimer() {
  if (T.handle) clearInterval(T.handle);
  T.handle = null; T.sec = 0; T.endAt = null; T.over = false; T.suonato = false;
  try { localStorage.removeItem("metis_rec_end"); } catch (e) { }
  _rilasciaWakeLock();
  const el = document.getElementById("timer-flt"); if (el) el.remove();
}
// ----- avviso di fine recupero: vibrazione + suono + notifica di sistema (sveglia lo schermo anche in standby) -----
let _recAudioCtx = null;
function _primeAudio() {
  try {
    if (!_recAudioCtx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) _recAudioCtx = new AC(); }
    if (_recAudioCtx && _recAudioCtx.state === "suspended") _recAudioCtx.resume();
  } catch (e) { }
}
function _beepRecupero() {
  try {
    _primeAudio(); if (!_recAudioCtx) return;
    const t0 = _recAudioCtx.currentTime;
    [0, 0.32, 0.64].forEach(off => {
      const o = _recAudioCtx.createOscillator(), g = _recAudioCtx.createGain();
      o.type = "sine"; o.frequency.value = 880; o.connect(g); g.connect(_recAudioCtx.destination);
      g.gain.setValueAtTime(0.0001, t0 + off);
      g.gain.exponentialRampToValueAtTime(0.5, t0 + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.28);
      o.start(t0 + off); o.stop(t0 + off + 0.3);
    });
  } catch (e) { }
}
function _notificaFineRecupero() {
  try {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const opts = { body: "Recupero finito 💪 torna all'esercizio.", tag: "recupero-metis", renotify: true, vibrate: [500, 150, 500, 150, 500], icon: "icon-192.png", badge: "icon-192.png" };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(reg => { try { reg.showNotification("⏱ Recupero finito", opts); } catch (e) { try { new Notification("⏱ Recupero finito", opts); } catch (_) { } } }).catch(() => { try { new Notification("⏱ Recupero finito", opts); } catch (e) { } });
    } else { try { new Notification("⏱ Recupero finito", opts); } catch (e) { } }
  } catch (e) { }
}
function _allarmeRecupero() {
  try { if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate([500, 150, 500, 150, 500]); } catch (e) { }
  _beepRecupero();
  _notificaFineRecupero();
  _rilasciaWakeLock();   // recupero finito: lascia che lo schermo possa spegnersi
}
function _chiediNotifSeServe() {
  try {
    if (typeof Notification === "undefined" || Notification.permission !== "default") return;
    let chiesto = false; try { chiesto = localStorage.getItem("metis_notif_rec") === "1"; } catch (e) { }
    if (chiesto) return;
    try { localStorage.setItem("metis_notif_rec", "1"); } catch (e) { }
    Notification.requestPermission().catch(() => { });
  } catch (e) { }
}
// ----- Wake Lock: schermo acceso durante il recupero (si rilascia da solo quando la pagina va in background) -----
let _recWakeLock = null;
async function _acquisisciWakeLock() {
  try { if ("wakeLock" in navigator && document.visibilityState === "visible") { _recWakeLock = await navigator.wakeLock.request("screen"); _recWakeLock.addEventListener && _recWakeLock.addEventListener("release", () => { _recWakeLock = null; }); } } catch (e) { }
}
function _rilasciaWakeLock() { try { if (_recWakeLock) { _recWakeLock.release(); _recWakeLock = null; } } catch (e) { } }
// al ritorno in primo piano aggiorna subito (lo sleep in background può aver "congelato" il conteggio) e riprende il wake lock
if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && T.endAt != null) { _timerTick(); if (!T.over) _acquisisciWakeLock(); }
  });
}
// riprende il recupero dopo un reload della pagina (auto-aggiornamento o app ricaricata dal sistema)
function _ripristinaTimer() {
  try {
    const raw = localStorage.getItem("metis_rec_end"); if (!raw) return;
    const endAt = parseInt(raw); if (!endAt) return;
    if (Date.now() - endAt > 20 * 60 * 1000) { localStorage.removeItem("metis_rec_end"); return; }   // troppo vecchio: scarta
    if (T.handle) clearInterval(T.handle);
    T.endAt = endAt; T.suonato = (Date.now() >= endAt);   // se è già scaduto non risuonare
    _timerTick(); T.handle = setInterval(_timerTick, 250);
  } catch (e) { }
}

// ---------- chiusura seduta ----------
function bloccoChiusura(s) {
  const esc = v => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const trail = (s.superficie === "strada" || s.superficie === "trail");
  const fcBlocco = s.bici ? `<div style="margin-top:12px"><label class="lab">Frequenza cardiaca media (battiti) <span style="color:var(--txt3)">(se ce l'hai)</span></label>
      <input inputmode="text" value="${esc(s.fcReale)}" placeholder="es. 142" onchange="segnaTestoSeduta('${s.id}','fcReale',this.value)" style="margin-top:6px;max-width:170px"></div>` : "";
  const trailBlocco = trail ? `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)">
      <p class="et" style="margin:0 0 6px">${s.superficie === "trail" ? "⛰ Trail" : "🛣 Strada"}${(s.dPosTarget || s.dNegTarget) ? ` · obiettivo ${s.dPosTarget ? ("+" + s.dPosTarget) : ""}${s.dNegTarget ? (" / −" + s.dNegTarget) : ""} m` : ""} — segna il dislivello reale e com'era il percorso.</p>
      <div class="griglia2">
        <div><label class="lab">Dislivello + reale (m)</label>
          <input inputmode="numeric" value="${s.dPos ?? ""}" placeholder="es. 320" onchange="segnaChiusura('${s.id}','dPos',this.value)" style="margin-top:4px"></div>
        <div><label class="lab">Dislivello − reale (m)</label>
          <input inputmode="numeric" value="${s.dNeg ?? ""}" placeholder="es. 300" onchange="segnaChiusura('${s.id}','dNeg',this.value)" style="margin-top:4px"></div>
      </div>
      <label class="lab" style="display:block;margin-top:10px">Com'era il percorso?</label>
      <textarea rows="2" style="margin-top:6px" placeholder="Es. sterrato tecnico, salita lunga al km 3, un po' di fango..." onchange="segnaTestoSeduta('${s.id}','notaPercorso',this.value)">${esc(s.notaPercorso)}</textarea>
    </div>` : "";
  // FC dall'orologio: DENTRO l'allenamento, prima della chiusura (grafico + ripetute riconosciute)
  const fcOrologio = typeof _fcSedutaBlocco === "function" ? _fcSedutaBlocco(s) : "";
  return `${fcOrologio}<div class="card">
    <p class="et">A fine allenamento</p>
    <div class="griglia2">
      <div><label class="lab">Durata (min)</label>
        <input inputmode="numeric" value="${s.durata ?? ""}" placeholder="es. 75"
          onchange="segnaChiusura('${s.id}','durata',this.value)">${(() => { const fd = s.tipo === "pista" && typeof _fcForDate === "function" ? _fcForDate(s.atletaId, s.dataISO) : null; return fd && fd.durataTot ? `<p class="et" style="margin:4px 0 0;color:var(--txt3)">⌚ orologio: ${_fcMMSS(fd.durataTot)}</p>` : ""; })()}</div>
      <div><label class="lab">RPE (1-10, anche mezzi)</label>
        <input inputmode="decimal" value="${s.rpe ?? ""}" placeholder="es. 8.5"
          onchange="segnaChiusura('${s.id}','rpe',this.value)"></div>
    </div>
    ${fcBlocco}
    ${trailBlocco}
    <label class="check" style="margin-top:12px">
      <input type="checkbox" ${s.fastidi ? "checked" : ""}
        onchange="segnaChiusura('${s.id}','fastidi',this.checked)">
      <span>Ho avuto un fastidio durante l'allenamento</span>
    </label>
    ${S.utente.ruolo !== "coach"
      ? `<div style="margin-top:14px">
           <label class="lab">Come ti sei sentito? Sensazioni sull'allenamento <span style="color:var(--txt3)">(le vede il coach)</span></label>
           <textarea rows="3" style="margin-top:6px" placeholder="Es. gambe pesanti all'inizio poi meglio · buone sensazioni sui 60 · un po' stanco..."
             onchange="segnaTestoSeduta('${s.id}','notaSessione',this.value)">${(s.notaSessione || "").replace(/</g, "&lt;")}</textarea>
         </div>`
      : (s.notaSessione ? `<div style="margin-top:14px;padding:10px 12px;border-radius:10px;background:var(--blu-bg);border:1px solid rgba(77,154,255,.3)">
           <p class="et" style="margin:0 0 3px;color:var(--blu)">💬 Sensazioni dell'atleta</p>
           <p style="margin:0;font-size:14px;line-height:1.5">${String(s.notaSessione).replace(/</g, "&lt;")}</p></div>` : "")}
    ${S.utente.ruolo === "coach"
      ? `<div style="margin-top:14px">
           <label class="lab">Nota dell'allenatore — promemoria su cosa lavorare <span style="color:var(--txt3)">(la vedi solo tu)</span></label>
           <textarea rows="3" style="margin-top:6px" placeholder="Es. curare l'uscita, controllare la caviglia, alzare il carico la prossima volta..."
             onchange="segnaTestoSeduta('${s.id}','notaCoach',this.value)">${s.notaCoach || ""}</textarea>
         </div>`
      : ""}
    <button class="btn" style="margin-top:14px" onclick="chiudiSeduta('${s.id}')">
      ${s.chiusa ? "Allenamento salvato ✓" : "Chiudi allenamento e segna presenza"}
    </button>
    ${S.utente && S.utente.ruolo !== "coach" && typeof apriCondividi === "function"
      ? `<button class="btn btn-2" style="margin-top:8px" onclick="apriCondividi('${s.id}')">📸 Condividi l'allenamento (card Metis)</button>`
      : ""}
  </div>`;
}
function segnaChiusura(sid, campo, val) {
  const s = sedutaDaId(sid);
  if (campo === "fastidi") { s[campo] = val; salvaBozzaSeduta(s); return; }
  const n = Number(String(val).replace(",", "."));
  s[campo] = (val === "" || !Number.isFinite(n)) ? null : n;   // scarta NaN (es. testo) invece di salvarlo
  salvaBozzaSeduta(s);
}
async function chiudiSeduta(sid) {
  const s = sedutaDaId(sid);
  // l'atleta della seduta (per l'atleta = sé; per il coach che corregge = l'atleta di cui vede la seduta)
  const aid = s.atletaId || (S.utente && S.utente.atletaId) || (DEMO.atleti[0] && DEMO.atleti[0].id);
  if (typeof atletaBloccato === "function" && atletaBloccato(aid)) { alert("🔒 Scheda dimostrativa in sola lettura: l'allenamento non viene salvato."); return; }
  if (s.durata === null || s.rpe === null) { alert("Scrivi durata e RPE prima di chiudere."); return; }
  if (!(s.rpe >= 1 && s.rpe <= 10)) { alert("L'RPE va da 1 a 10."); return; }
  if (!(s.durata > 0 && s.durata <= 300)) { alert("Controlla la durata: va scritta in minuti (es. 90), massimo 300."); return; }   // = limite del calcolo del carico
  // seduta GIÀ chiusa che l'atleta riapre e corregge: i registri in memoria li ha già → non duplicarli
  // (il salvataggio sul DB invece si rifà, così le correzioni arrivano al coach)
  const giaChiusa = !!s.chiusa;
  // palestra: registra la seduta (Serie/Rep/Peso/Volume/RPE/VBT) → Monitoraggio VBT + Andamento Palestra
  if (!giaChiusa && s.tipo === "palestra" && typeof registraVbt === "function") {
    (s.esercizi || []).forEach(x => {
      const fatte = x.vbt.filter(v => v !== null);
      const vbtMedia = fatte.length ? media(x.vbt) : null;
      const pw = (x.pesoFatto != null && x.pesoFatto !== "" ? Number(x.pesoFatto) : x.peso);   // peso reale usato se segnato
      // serie FATTE (spuntate): se l'atleta ne ha spuntata almeno una, il volume conta solo quelle (prima: tutte le prescritte)
      const nS = Array.isArray(x.fatte) && x.fatte.some(Boolean) ? x.fatte.filter(Boolean).length : x.serie;
      if (!(nS > 0) && !fatte.length && !(x.pesoFatto != null && x.pesoFatto !== "")) return;   // esercizio non fatto per niente: non lo registro
      registraVbt(aid, x.nome, pw || null, vbtMedia, x.vbtTarget || null,
        { serie: nS != null ? nS : null, rep: x.rep != null ? x.rep : null, volume: (pw && nS && x.rep) ? nS * x.rep * pw : null, rpe: s.rpe });
    });
  }
  // lanci: registra mezzo / attrezzo / n. lanci / miglior misura → registro lanci
  if (!giaChiusa && s.lanci && typeof registraLancio === "function") {
    (s.elementi || []).filter(e => !e.corsa).forEach(e => {   // le righe di CORSA dei lanciatori non sono lanci
      const fatte = (e.misure || []).filter(v => v !== null);
      registraLancio(aid, e.mezzo, e.kg, e.tipo, e.lanci, fatte.length ? Math.max(...fatte) : null);
    });
  }
  // pista: registra Tempo (media eseguita) / Volume (m) / Vel per distanza → Andamento Pista
  if (!giaChiusa && s.tipo === "pista" && typeof registraPista === "function") {
    (s.elementi || []).forEach(e => {
      if (e.salti || e.seg || e.fk || Array.isArray(e.misure)) return;   // salti / corsa a tratti / fartlek / lanci: non sono tempi su una distanza
      // tempi raggruppati per DISTANZA: nelle scale (40-50-60) ogni ripetuta ha la sua distanza.
      // Prima la scala finiva nel PB come "40-50-60 m" e le distanze scritte a testo come "NaN m".
      const perDist = {};
      (e.tempi || []).forEach((t, i) => {
        if (t == null || !(Number(t) > 0)) return;
        const d = Number(Array.isArray(e.distanze) && e.distanze[i] != null ? e.distanze[i] : e.distanza);
        if (!(d > 0)) return;
        (perDist[d] = perDist[d] || []).push(Number(t));
      });
      Object.keys(perDist).forEach(dk => {
        const d = Number(dk), fatti = perDist[dk];
        const tmedio = fatti.reduce((a, b) => a + b, 0) / fatti.length;
        registraPista(aid, d, tmedio, fatti.length * d, tmedio ? d / tmedio : null, fatti);
        // miglior tempo della seduta su questa distanza → aggiorna PB in allenamento.
        // NON per il mezzofondo: le ripetute si corrono a ritmo prescritto (non al massimo) → eviterei falsi PB.
        if (!s.mezzo && typeof aggiornaPbAllenamento === "function") aggiornaPbAllenamento(aid, d + " m", Math.min(...fatti), s.dataISO);
      });
    });
  }
  s.chiusa = true; s.daConfermare = false;
  if (DEMO.cronoDaConfermare && DEMO.cronoDaConfermare[aid]) DEMO.cronoDaConfermare[aid] = DEMO.cronoDaConfermare[aid].filter(c => !(c.data === s.dataISO && (c.giorno == null || s.giorno == null || c.giorno === s.giorno)));   // confermata: non riproporre il cronometro
  if (typeof _rimuoviBozza === "function") _rimuoviBozza(s);   // chiusa: la bozza locale non serve più (ora è nel DB/coda)
  // TAPPA 4: la seduta svolta va al coach (DB) → screening/andamento/VBT/carico reali
  if (typeof salvaSedutaSvoltaDB === "function") { try { await salvaSedutaSvoltaDB(s); } catch (e) { /* offline: resta in coda */ } }
  fermaTimer(); S.seduta = null;
  if (typeof _applicaAggiornamentoSeInSospeso === "function") _applicaAggiornamentoSeInSospeso();   // aggiornamento rimandato: ora si può
  // l'atleta torna a "oggi"; il coach torna alla lista degli allenamenti svolti dell'atleta
  if (!(S.utente && S.utente.ruolo === "coach")) S.vista = "oggi";
  disegna();
}

// ---------- ingresso ----------
function vistaSeduta() {
  const s = sedutaDaId(S.seduta);
  if (!s) return `<button class="indietro" onclick="tornaIndietro()">‹ Indietro</button>
    <div class="card"><p class="et">Questa seduta non è più disponibile (il programma è cambiato). Torna indietro.</p></div>`;
  const corpo = s.tipo === "pista" ? vistaPista(s) : vistaPalestra(s);
  return `<button class="indietro" onclick="tornaIndietro()">‹ Indietro</button>
    <div class="card" style="background:var(--blu);color:#fff;border:0">
      <p class="et" style="color:#fff;opacity:.85">${s.data}</p>
      <h3 style="color:#fff">${s.tipo === "pista" ? "Pista" : "Palestra"} · giorno ${s.giorno}</h3>
      <p style="font-size:13px;margin-top:6px;opacity:.9">${s.focus}</p>
    </div>
    ${s.chiusa ? `<div class="card" style="border-color:var(--verde);background:var(--verde-bg)"><p style="margin:0;font-weight:600;color:var(--verde)">✓ Allenamento già svolto${s.rpe ? " · RPE " + s.rpe : ""}${s.durata ? " · " + s.durata + "′" : ""}</p><p class="et" style="margin:4px 0 0">${S.utente && S.utente.ruolo === "coach" ? "Chiuso dall'atleta: stai vedendo <b>i suoi dati</b>. Puoi correggere qualcosa se serve e richiudere." : "Lo stai <b>rivedendo</b>: i tuoi dati sono già salvati. Puoi correggere qualcosa se serve e richiudere."}</p></div>` : ""}
    ${s.daMod ? `<div class="card" style="border-color:var(--blu);background:var(--blu-bg)"><p style="margin:0;font-weight:600;color:var(--blu)">✏️ Allenamento modificato dall'allenatore per questo giorno</p></div>` : ""}
    ${(s.daConfermare && !s.chiusa) ? `<div class="card" style="border-color:rgba(230,168,60,.55);background:var(--giallo-bg,rgba(230,168,60,.09))"><p style="margin:0;font-weight:600;color:var(--ambra,#e6a83c)">⏱ Tempi presi dall'allenatore col cronometro${s.cronoContenuto ? " · " + String(s.cronoContenuto).replace(/</g, "&lt;") : ""}</p><p class="et" style="margin:4px 0 0">Controllali (correggi se serve), poi metti <b>durata</b> e <b>RPE</b> in fondo e chiudi per <b>confermare</b>.</p></div>` : ""}
    ${_notaExtraGiorno(s)}
    ${bloccoObiettivi(s)}
    <button class="btn-2" style="margin-bottom:11px" onclick="segnalaInfortunioSeduta()">🩹 Segnala infortunio / fastidio</button>
    ${_modBtnSeduta(s)}
    ${_adattaBtnSeduta(s)}
    ${_extraBtnSeduta()}
    ${corpo}
    `;
}
// pulsante "Adatta la seduta" — SOLO per l'atleta PRO, sul proprio allenamento non ancora chiuso:
// apre l'editor del programma su questo giorno/settimana (può cambiare/aggiungere/togliere esercizi o ripetute).
function _adattaBtnSeduta(s) {
  if (!s || s.chiusa) return "";
  if (!(S.utente && S.utente.ruolo === "atleta")) return "";
  if (typeof _puoAdattareSelf !== "function" || !_puoAdattareSelf()) return "";
  if (typeof apriAdattaDaSeduta !== "function") return "";
  return `<button class="btn btn-2" style="margin-bottom:11px" onclick="apriAdattaDaSeduta('${s.id}')">✎ Adatta la seduta (cambia esercizi / ripetute)</button>`;
}
// pulsante "modifica live" — SOLO l'allenatore, sull'allenamento di un atleta (non su seduta già chiusa)
function _modBtnSeduta(s) {
  if (!s || s.chiusa) return "";
  if (!(S.utente && S.utente.ruolo === "coach")) return "";
  if (typeof atletaBloccato === "function" && atletaBloccato(s.atletaId)) return "";
  if (typeof apriModSeduta !== "function") return "";
  return `<button class="btn btn-2" style="margin-bottom:11px" onclick="apriModSeduta('${s.id}')">✏️ Modifica questo allenamento (solo oggi)</button>`;
}
// pulsante "allenamento in più" nella seduta — per l'ATLETA: corsa (mezzofondo) o pista/palestra (velocisti/lanciatori)
function _extraBtnSeduta() {
  if (S.utente && S.utente.ruolo === "coach") return "";
  const a = (typeof atletaCorrente === "function") ? atletaCorrente() : null;
  if (!a || typeof gruppoDi !== "function") return "";
  const gen = (typeof apriExtraGen === "function") ? `<button class="btn btn-2" style="margin-bottom:11px" onclick="apriExtraGen()">➕ ${gruppoDi(a) === "mezzo" ? "Altro allenamento in più (palestra / bici)" : "Ho fatto un allenamento in più"}</button>` : "";
  if (gruppoDi(a) === "mezzo") return ((typeof apriExtra === "function") ? `<button class="btn btn-2" style="margin-bottom:11px" onclick="apriExtra()">➕ Ho corso in più (aggiungi km · corsa extra)</button>` : "") + gen;
  return gen;
}
// nota "corsa in più" nel giorno della seduta (la vede il coach aprendo la giornata e l'atleta): km · passo · RPE
function _extraDelGiorno(aid, dataISO) {
  return ((DEMO.seduteSvolte && DEMO.seduteSvolte[aid]) || []).filter(sv => sv.tipo === "extra" && sv.data === dataISO);
}
function _notaExtraGiorno(s) {
  if (!s || !s.atletaId) return "";
  const ex = _extraDelGiorno(s.atletaId, s.dataISO);
  if (!ex.length) return "";
  const righe = ex.map(sv => {
    const inf = (typeof _extraInfo === "function") ? _extraInfo(sv) : { icona: "➕", titolo: "Allenamento in più", riga: "" };
    return `${inf.icona} <b>${inf.titolo}</b>${inf.riga ? " · " + inf.riga : ""}${sv.rpe != null ? " · RPE " + sv.rpe : ""}`;
  }).join("<br>");
  return `<div class="card" style="border-color:rgba(124,194,67,.5);background:var(--verde-bg)">
    <p style="margin:0;font-weight:600;color:var(--verde)">➕ Allenamento in più in questo giorno</p>
    <p class="et" style="margin:4px 0 0">${righe}</p></div>`;
}
function segnalaInfortunioSeduta() {
  // l'atleta della seduta APERTA (il coach che guarda la seduta di X segnala per X, non per il primo della lista)
  const sOpen = (S.seduta && typeof sedutaDaId === "function") ? sedutaDaId(S.seduta) : null;
  const aid = (sOpen && sOpen.atletaId && sOpen.atletaId !== "x" ? sOpen.atletaId : "") || (S.utente && S.utente.atletaId) || (DEMO.atleti[0] && DEMO.atleti[0].id) || "";
  if (typeof apriInfortunio === "function") apriInfortunio(aid, "seduta");
}
function tornaIndietro() { T.id = null; S.seduta = null; if (typeof _applicaAggiornamentoSeInSospeso === "function") _applicaAggiornamentoSeInSospeso(); disegna(); }   // esce dalla seduta ma il recupero continua (galleggiante) finché non scade/stop

// ============================================================================
// MODIFICA LIVE (solo allenatore) — cambia l'allenamento di un atleta SOLO per quel giorno.
// Si può cambiare il lavoro o passare pista↔palestra. Stato in S.modEdit; salvato in DEMO.modGiorno.
// ============================================================================
// apre l'editor partendo da una seduta già aperta (dal calendario squadra / scheda atleta)
function apriModSeduta(sedutaId) {
  const s = (typeof sedutaDaId === "function") ? sedutaDaId(sedutaId) : null;
  if (!s) return;
  const a = (DEMO.atleti || []).find(x => x.id === s.atletaId); if (!a) return;
  const origTipo = s.tipo === "palestra" ? "palestra" : "pista";
  const base = (typeof righeGiornoAtleta === "function") ? righeGiornoAtleta(a, s.dataISO, origTipo) : [];
  const ex = (typeof _modGiornoDi === "function") ? _modGiornoDi(a.id, s.dataISO) : null;
  S.modEdit = {
    atletaId: a.id, nome: a.nome, dataISO: s.dataISO, giorno: s.giorno || 1,
    tipo: ex ? ex.tipo : origTipo, origTipo, baseRighe: base,
    righe: ex ? JSON.parse(JSON.stringify(ex.righe || [])) : JSON.parse(JSON.stringify(base)),
    byTipo: {}, fromSeduta: sedutaId
  };
  S.seduta = null; disegna(); window.scrollTo(0, 0);
}
// apre l'editor da una DATA (usato da "Adatta contenuto")
function apriModData(atletaId, dataISO, tipo) {
  const a = (DEMO.atleti || []).find(x => x.id === atletaId); if (!a || !dataISO) return;
  const ex = (typeof _modGiornoDi === "function") ? _modGiornoDi(atletaId, dataISO) : null;
  const origTipo = tipo === "palestra" ? "palestra" : "pista";
  const base = (typeof righeGiornoAtleta === "function") ? righeGiornoAtleta(a, dataISO, origTipo) : [];
  const gio = (typeof giornoDataAtleta === "function") ? giornoDataAtleta(a, dataISO, origTipo) : 1;
  S.modEdit = {
    atletaId: a.id, nome: a.nome, dataISO, giorno: (ex && ex.giorno) || gio,
    tipo: ex ? ex.tipo : origTipo, origTipo, baseRighe: base,
    righe: ex ? JSON.parse(JSON.stringify(ex.righe || [])) : JSON.parse(JSON.stringify(base)),
    byTipo: {}, fromAdatta: true
  };
  S.adatta = null; disegna(); window.scrollTo(0, 0);
}
function annullaMod() { const m = S.modEdit; S.modEdit = null; if (m && m.fromSeduta) S.seduta = m.fromSeduta; disegna(); window.scrollTo(0, 0); }
// cambio Pista/Palestra: memorizza le righe del tipo corrente; per il tipo originale riparte dalla base, per l'altro da vuoto
function setModTipo(t) {
  const m = S.modEdit; if (!m || m.tipo === t) return;
  m.byTipo = m.byTipo || {};
  m.byTipo[m.tipo] = m.righe;
  if (m.byTipo[t] == null) m.byTipo[t] = (t === m.origTipo) ? JSON.parse(JSON.stringify(m.baseRighe || [])) : [];
  m.tipo = t; m.righe = m.byTipo[t];
  disegna(); window.scrollTo(0, 0);
}
function setModRigaVal(campo, i, val) { const r = (S.modEdit && S.modEdit.righe) || []; if (r[i]) r[i][campo] = val; }
function setModRiga(campo, i, val) { setModRigaVal(campo, i, val); disegna(); }
function setModEsercizio(i, val) {
  if (val === "__altro__") { const t = (typeof prompt === "function") ? prompt("Nome dell'esercizio (scrivilo a mano):", "") : ""; if (t && t.trim()) setModRiga("esercizio", i, t.trim()); else disegna(); return; }
  setModRiga("esercizio", i, val);
}
function addModRiga() {
  const m = S.modEdit; if (!m) return; m.righe = m.righe || [];
  const a = (DEMO.atleti || []).find(x => x.id === m.atletaId);
  const gr = (a && typeof gruppoDi === "function") ? gruppoDi(a) : "vel";
  if (m.tipo !== "pista") m.righe.push({ esercizio: "", serie: "", rep: "", perc: "", rec: "", tut: "", vbt: "", peso: "" });
  else if (gr === "mezzo") m.righe.push({ contenuto: "", mezzo: "", distanza: "", n: "", min: "", rec: "" });
  else if (gr === "lanci") m.righe.push({ contenuto: "", mezzo: "", kg: "", tipo: "", n: "", rec: "" });
  else m.righe.push({ contenuto: "", distanza: "", n: "", rec: "", perc: "" });
  disegna();
}
function delModRiga(i) { const m = S.modEdit; if (m && m.righe) { m.righe.splice(i, 1); disegna(); } }
function salvaMod() {
  const m = S.modEdit; if (!m) return;
  const righe = (m.righe || []).filter(r => r && (r.esercizio || r.distanza || r.min || r.mezzo || r.contenuto || r.n));
  if (!righe.length) { alert("Aggiungi almeno una riga (o annulla)."); return; }
  DEMO.modGiorno = DEMO.modGiorno || {};
  const per = DEMO.modGiorno[m.atletaId] = DEMO.modGiorno[m.atletaId] || {};
  per[m.dataISO] = { tipo: m.tipo, giorno: m.giorno || 1, righe: JSON.parse(JSON.stringify(righe)), stato: "ok", richiedente: "coach", quando: (typeof oggiISO === "function" ? oggiISO() : ""), orig: m.origTipo };
  if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen();
  if (typeof salvaCustom === "function") salvaCustom();
  S.modEdit = null;
  alert("✓ Allenamento modificato per " + (m.nome || "l'atleta") + " · " + (typeof dataLunga === "function" ? dataLunga(m.dataISO) : m.dataISO) + " (solo questo giorno).");
  disegna(); window.scrollTo(0, 0);
}
// rimuove la modifica del giorno → torna all'allenamento originale del programma
function annullaModGiorno() {
  const m = S.modEdit; if (!m) return;
  const per = DEMO.modGiorno && DEMO.modGiorno[m.atletaId];
  if (per && per[m.dataISO]) { delete per[m.dataISO]; if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen(); if (typeof salvaCustom === "function") salvaCustom(); }
  S.modEdit = null; alert("↺ Ripristinato l'allenamento originale del programma.");
  disegna(); window.scrollTo(0, 0);
}
function vistaModSeduta() {
  const m = S.modEdit; if (!m) return "";
  const a = (DEMO.atleti || []).find(x => x.id === m.atletaId);
  const gr = (a && typeof gruppoDi === "function") ? gruppoDi(a) : "vel";
  const tab = `<div class="tabbar">
    <button class="${m.tipo === "pista" ? "on" : ""}" onclick="setModTipo('pista')">Pista</button>
    <button class="${m.tipo === "palestra" ? "on" : ""}" onclick="setModTipo('palestra')">Palestra</button></div>`;
  const tabella = m.tipo === "palestra" ? _modTabPal(a, m.righe)
    : gr === "mezzo" ? _modTabMezzo(a, m.righe)
      : gr === "lanci" ? _modTabLanci(a, m.righe)
        : _modTabVel(a, m.righe);
  const esisteMod = !!(DEMO.modGiorno && DEMO.modGiorno[m.atletaId] && DEMO.modGiorno[m.atletaId][m.dataISO]);
  return `<button class="indietro" onclick="annullaMod()">‹ Annulla</button>
    <div class="card" style="background:var(--blu);color:#fff;border:0">
      <p class="et" style="color:#fff;opacity:.85">${typeof dataLunga === "function" ? dataLunga(m.dataISO) : m.dataISO}</p>
      <h3 style="color:#fff">✏️ Modifica allenamento · ${m.nome || ""}</h3>
      <p style="font-size:13px;margin-top:6px;opacity:.9">Vale <b>solo per questo giorno</b>. Scegli Pista o Palestra, poi imposta il lavoro.</p></div>
    ${tab}
    ${m.tipo !== m.origTipo ? `<div class="card" style="border-color:var(--blu)"><p class="et" style="margin:0;color:var(--blu)">Hai cambiato tipo (era <b>${m.origTipo}</b>): componi il nuovo allenamento da zero.</p></div>` : ""}
    ${tabella}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
      <button class="btn" style="flex:1;min-width:150px" onclick="salvaMod()">💾 Salva (solo oggi)</button>
      ${esisteMod ? `<button class="btn btn-2" style="width:auto;padding:11px 14px" onclick="annullaModGiorno()">↺ Ripristina originale</button>` : ""}
    </div>`;
}
// tabelle editor (scrivono su S.modEdit.righe) — stesse colonne di "Adatta contenuto"
function _modTabVel(a, righe) {
  const prof = (typeof pistaDi === "function" && typeof gruppoDi === "function") ? pistaDi(gruppoDi(a)).profilo : (DEMO.pista && DEMO.pista.profilo);
  const rows = (righe || []).map((r, i) => {
    const t = (typeof pistaTempoAtleta === "function") ? pistaTempoAtleta(a, r.distanza, r.perc) : null;
    return `<tr>
      <td><input value="${(r.contenuto || "").replace(/"/g, "&quot;")}" placeholder="lavoro" oninput="setModRigaVal('contenuto',${i},this.value)" style="min-width:110px"></td>
      <td><input inputmode="numeric" value="${r.distanza || ""}" placeholder="m" oninput="setModRigaVal('distanza',${i},this.value)" onchange="disegna()" style="min-width:58px"></td>
      <td><input inputmode="numeric" value="${r.n || ""}" placeholder="n°" oninput="setModRigaVal('n',${i},this.value)" onchange="disegna()" style="min-width:48px"></td>
      <td><input inputmode="numeric" value="${r.perc || ""}" placeholder="%" oninput="setModRigaVal('perc',${i},this.value)" onchange="disegna()" style="min-width:48px"></td>
      <td><input value="${(r.rec || "").replace(/"/g, "&quot;")}" placeholder="rec" oninput="setModRigaVal('rec',${i},this.value)" style="min-width:60px"></td>
      <td class="pauto">${t != null ? t.toFixed(2) : "—"}</td>
      <td><button class="chiudi" style="font-size:14px" onclick="delModRiga(${i})" aria-label="Rimuovi">✕</button></td></tr>`;
  }).join("");
  return `<div class="card"><div class="p-scroll"><table class="ptab pista-w">
    <thead><tr><th>Contenuto</th><th>Dist.</th><th>n°</th><th>% vel</th><th>Rec</th><th>Tempo</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="7"><span class="et">Nessuna riga — aggiungine una.</span></td></tr>`}</tbody></table></div>
    <button class="btn btn-2" style="width:auto;padding:8px 14px;margin-top:8px" onclick="addModRiga()">＋ riga</button></div>`;
}
function _modTabMezzo(a, righe) {
  const MZ = (typeof MZ_MEZZI !== "undefined") ? MZ_MEZZI : [];
  const optMezzo = val => `<option value="">—</option>` + MZ.map(x => `<option value="${String(x).replace(/"/g, "&quot;")}" ${String(val) === String(x) ? "selected" : ""}>${x}</option>`).join("");
  const rows = (righe || []).map((r, i) => `<tr>
      <td><input value="${(r.contenuto || "").replace(/"/g, "&quot;")}" placeholder="focus" oninput="setModRigaVal('contenuto',${i},this.value)" style="min-width:100px"></td>
      <td><select onchange="setModRiga('mezzo',${i},this.value)">${optMezzo(r.mezzo)}</select></td>
      <td><input inputmode="numeric" value="${r.distanza || ""}" placeholder="m" oninput="setModRigaVal('distanza',${i},this.value)" onchange="disegna()" style="min-width:56px"></td>
      <td><input inputmode="numeric" value="${r.n || ""}" placeholder="n°" oninput="setModRigaVal('n',${i},this.value)" onchange="disegna()" style="min-width:44px"></td>
      <td><input inputmode="numeric" value="${r.min || ""}" placeholder="min" oninput="setModRigaVal('min',${i},this.value)" onchange="disegna()" style="min-width:48px"></td>
      <td><input value="${(r.rec || "").replace(/"/g, "&quot;")}" placeholder="rec" oninput="setModRigaVal('rec',${i},this.value)" style="min-width:56px"></td>
      <td><button class="chiudi" style="font-size:14px" onclick="delModRiga(${i})" aria-label="Rimuovi">✕</button></td></tr>`).join("");
  return `<div class="card"><div class="p-scroll"><table class="ptab pista-w">
    <thead><tr><th>Focus</th><th>Mezzo</th><th>Dist (m)</th><th>n°</th><th>Min</th><th>Rec</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="7"><span class="et">Nessuna riga — aggiungine una.</span></td></tr>`}</tbody></table></div>
    <button class="btn btn-2" style="width:auto;padding:8px 14px;margin-top:8px" onclick="addModRiga()">＋ riga</button></div>`;
}
function _modTabPal(a, righe) {
  const dISO = (S.modEdit && S.modEdit.dataISO) || (typeof oggiISO === "function" ? oggiISO() : "");
  const rows = (righe || []).map((r, i) => {
    const target = (typeof palPesoAtleta === "function") ? palPesoAtleta(a, r) : null;
    const peso = target != null ? target : (typeof pesoRifAtleta === "function" ? pesoRifAtleta(a, r, dISO) : null);
    const pesoCell = target != null ? target + " kg" : (peso != null ? `<span title="peso usato nel blocco precedente" style="color:var(--txt3)">~${peso} kg</span>` : "—");
    return `<tr>
      <td><select onchange="setModEsercizio(${i},this.value)" style="min-width:150px">${typeof optEsercizioPal === "function" ? optEsercizioPal(r.esercizio) : `<option>${r.esercizio || ""}</option>`}</select></td>
      <td><input inputmode="numeric" value="${r.serie || ""}" placeholder="s" oninput="setModRigaVal('serie',${i},this.value)" onchange="disegna()" style="min-width:42px"></td>
      <td><input inputmode="numeric" value="${r.rep || ""}" placeholder="r" oninput="setModRigaVal('rep',${i},this.value)" onchange="disegna()" style="min-width:42px"></td>
      <td><input inputmode="numeric" value="${r.perc || ""}" placeholder="%" oninput="setModRigaVal('perc',${i},this.value)" onchange="disegna()" style="min-width:48px"></td>
      <td><input value="${(r.rec || "").replace(/"/g, "&quot;")}" placeholder="rec" oninput="setModRigaVal('rec',${i},this.value)" style="min-width:56px"></td>
      <td class="pauto">${pesoCell}</td>
      <td><button class="chiudi" style="font-size:14px" onclick="delModRiga(${i})" aria-label="Rimuovi">✕</button></td></tr>`;
  }).join("");
  return `<div class="card"><div class="p-scroll"><table class="ptab pista-w">
    <thead><tr><th>Esercizio</th><th>Serie</th><th>Rep</th><th>%1RM</th><th>Rec</th><th>Peso</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="7"><span class="et">Nessuna riga — aggiungine una.</span></td></tr>`}</tbody></table></div>
    <button class="btn btn-2" style="width:auto;padding:8px 14px;margin-top:8px" onclick="addModRiga()">＋ esercizio</button></div>`;
}
function _modTabLanci(a, righe) {
  const rows = (righe || []).map((r, i) => `<tr>
      <td><input value="${(r.contenuto || "").replace(/"/g, "&quot;")}" placeholder="focus" oninput="setModRigaVal('contenuto',${i},this.value)" style="min-width:90px"></td>
      <td><input value="${(r.mezzo || "").replace(/"/g, "&quot;")}" placeholder="attrezzo" oninput="setModRigaVal('mezzo',${i},this.value)" style="min-width:90px"></td>
      <td><input inputmode="decimal" value="${r.kg || ""}" placeholder="kg" oninput="setModRigaVal('kg',${i},this.value)" style="min-width:54px"></td>
      <td><input value="${(r.tipo || "").replace(/"/g, "&quot;")}" placeholder="tipo" oninput="setModRigaVal('tipo',${i},this.value)" style="min-width:80px"></td>
      <td><input inputmode="numeric" value="${r.n || ""}" placeholder="n°" oninput="setModRigaVal('n',${i},this.value)" onchange="disegna()" style="min-width:44px"></td>
      <td><input value="${(r.rec || "").replace(/"/g, "&quot;")}" placeholder="rec" oninput="setModRigaVal('rec',${i},this.value)" style="min-width:54px"></td>
      <td><button class="chiudi" style="font-size:14px" onclick="delModRiga(${i})" aria-label="Rimuovi">✕</button></td></tr>`).join("");
  return `<div class="card"><div class="p-scroll"><table class="ptab pista-w">
    <thead><tr><th>Focus</th><th>Attrezzo</th><th>Kg</th><th>Tipo</th><th>n°</th><th>Rec</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="7"><span class="et">Nessuna riga — aggiungine una.</span></td></tr>`}</tbody></table></div>
    <button class="btn btn-2" style="width:auto;padding:8px 14px;margin-top:8px" onclick="addModRiga()">＋ lancio</button></div>`;
}
