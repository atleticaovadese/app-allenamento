// TAPPA 3a — genera le sedute dell'atleta dal programma madre (pista/palestra) in base alla data.
// Il programma madre è UNO (DEMO.pista / DEMO.palestra). Ogni "giorno" ha un giornoSett (lun..dom)
// e il contenuto per settimana. Da data → mesociclo attivo → indice settimana → seduta del giorno.

const GG_ISO = ["lun", "mar", "mer", "gio", "ven", "sab", "dom"];
const GG_FULL = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"];
const MESI_FULL = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
function isoDiData(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); } // data LOCALE (no UTC shift)
function oggiISO() { return isoDiData(new Date()); }
function wdIdx(dataISO) { return (new Date(dataISO + "T00:00:00").getDay() + 6) % 7; } // 0 = lunedì
function dataLunga(dataISO) { const d = new Date(dataISO + "T00:00:00"); return GG_FULL[wdIdx(dataISO)] + " " + d.getDate() + " " + MESI_FULL[d.getMonth()]; }
function nSettDi(m) { return typeof nSettimaneMeso === "function" ? nSettimaneMeso(m) : ((m.settimane && m.settimane.length) || (m.giorni && m.giorni[0] && m.giorni[0].settimane.length) || 4); }

// mesociclo attivo per una data (clamp=true → se fuori range usa il più vicino, così il calendario mostra sempre qualcosa)
function mesoAttivo(prog, dataISO, clamp) {
  const mc = ((prog && prog.mesocicli) || []).filter(m => m.inizio);
  if (!mc.length) return null;
  // giorni tra due date ISO, robusto all'ora legale (Math.round assorbe l'ora del cambio CEST/CET)
  const gg = (aISO, bISO) => Math.round((new Date(bISO + "T00:00:00") - new Date(aISO + "T00:00:00")) / 86400000);
  for (const m of mc) {
    const d = gg(m.inizio, dataISO), tot = nSettDi(m) * 7;
    if (d >= 0 && d < tot) return { m, settIdx: Math.floor(d / 7) };
  }
  if (!clamp) return null;
  const primo = mc[0], ultimo = mc[mc.length - 1];
  if (gg(primo.inizio, dataISO) < 0) return { m: primo, settIdx: 0 };
  return { m: ultimo, settIdx: nSettDi(ultimo) - 1 };
}
// inizio del mesociclo ATTUALE dell'atleta (il blocco che copre oggi, pista o palestra): serve per calcolare
// presenze/aderenza SOLO sul periodo che ha davvero un programma (evita di conteggiare periodi senza programma).
function _mesoInizioAtleta(a) {
  const oggi = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
  let best = null;
  [(typeof _progPista === "function") ? _progPista(a) : null, (typeof _progPal === "function") ? _progPal(a) : null].forEach(prog => {
    const pa = mesoAttivo(prog, oggi, false);
    if (pa && pa.m && pa.m.inizio && (!best || pa.m.inizio < best)) best = pa.m.inizio;   // il più antico dei blocchi attivi (pista/palestra)
  });
  return best;   // null se nessun blocco attivo oggi
}
// inizio del PRIMO mesociclo (pista o palestra) dell'atleta = inizio REALE della programmazione.
// Serve a NON conteggiare presenze/allenamenti di periodi orfani (es. blocco sovrascritto per errore:
// "meso 2 su meso 1"), così le presenze partono dal primo mesociclo vero e non da date precedenti senza programma.
function _primoMesoInizio(a) {
  let best = null;
  [(typeof _progPista === "function") ? _progPista(a) : null, (typeof _progPal === "function") ? _progPal(a) : null].forEach(prog => {
    ((prog && prog.mesocicli) || []).forEach(m => { if (m.inizio && (!best || m.inizio < best)) best = m.inizio; });
  });
  return best;   // null se nessun mesociclo con data d'inizio
}

// cache delle sedute generate: stesso id → stesso oggetto (così i dati inseriti non si perdono al re-render)
function _cacheSeduta(s) {
  DEMO.seduteGen = DEMO.seduteGen || [];
  const e = DEMO.seduteGen.find(x => x.id === s.id);
  if (e) return e;
  DEMO.seduteGen.push(s); return s;
}
function sedutaGen(id) { return (DEMO.seduteGen || []).find(s => s.id === id); }
// quando il coach modifica il programma madre, le anteprime NON chiuse vanno rigenerate (altrimenti la cache
// mostra la versione vecchia). Teniamo quelle chiuse (dati già inseriti) che comunque si riapplicano dalla svolta.
function _invalidaSeduteGen() { if (DEMO.seduteGen) DEMO.seduteGen = DEMO.seduteGen.filter(s => s.chiusa); }

function generaSedutaPista(g, giornoNum, settIdx, dataISO, meso, atleta, prog) {
  if (g && g.bici) return _generaSedutaBici(g, giornoNum, settIdx, dataISO, meso, atleta, prog);   // giorno in bici
  const sett = g.settimane && g.settimane[settIdx];
  const _mi = (prog && prog.mesocicli) ? prog.mesocicli.indexOf(meso) : -1;
  const ovR = overrideRighe(atleta, "pista", _mi, giornoNum - 1, settIdx);
  const allRighe = (ovR || (sett && sett.righe) || []);
  // gruppo Mezzofondo/Fondo: seduta a mezzi/ritmi (ripetute o corsa continua)
  if (atleta && typeof gruppoDi === "function" && gruppoDi(atleta) === "mezzo" && typeof _generaSedutaPistaMezzo === "function")
    return _generaSedutaPistaMezzo(g, giornoNum, settIdx, dataISO, meso, atleta, prog, sett, allRighe);
  if (atleta && typeof gruppoDi === "function" && gruppoDi(atleta) === "lanci" && typeof _generaSedutaPistaLanci === "function")
    return _generaSedutaPistaLanci(g, giornoNum, settIdx, dataISO, meso, atleta, prog, sett, allRighe);
  const righe = allRighe.filter(r => _rigaValidaPista(r, "vel"));
  if (!righe.length) return null;
  const aid = (atleta && atleta.id) || "x";
  const profilo = prog && prog.profilo;   // il profilo velocità del programma del GRUPPO dell'atleta
  const elementi = righe.map((r, i) => {
    const perc = (parseFloat(String(r.perc).replace(",", ".")) || null);
    // SALTI (saltatori): n° di salti, rincorsa facoltativa; caselle per le misure (m) come i lanci, ma NON finiscono nei lanci
    if (r.salti) {
      const n = Number(r.n) || 0;
      return { id: "e" + i, contenuto: r.contenuto || "", salti: true, distanza: 0, ripetute: n, rincorsa: String(r.distanza || "").trim(), recupero: r.rec || "", tempi: [], misureSalti: Array(Math.min(Math.max(n, 1), 12)).fill(null) };
    }
    // SCALA di distanze (es. 40-50-60): l'atleta fa la sequenza × n blocchi; tempi e volume per ogni distanza
    const scala = (typeof _scalaDist === "function") ? _scalaDist(r.distanza) : null;
    if (scala) {
      const mult = (typeof _scalaMult === "function") ? _scalaMult(r.distanza) : 1;   // "2x250-180" → 2 blocchi
      const blocchi = (Number(r.n) || 1) * mult, distanze = [], targets = [];
      for (let b = 0; b < blocchi; b++) scala.forEach(d => {
        const t = (atleta && typeof pistaTempoAtleta === "function") ? pistaTempoAtleta(atleta, d, r.perc, profilo) : (typeof pistaTempo === "function" ? pistaTempo(d, r.perc) : null);
        distanze.push(d); targets.push(t != null ? Math.round(t * 100) / 100 : null);
      });
      return { id: "e" + i, contenuto: r.contenuto || "", scala: scala, blocchi: blocchi, distanza: scala.join("-"), ripetute: distanze.length, percentuale: perc, recupero: r.rec || "", recuperoSerie: r.recSerie || "", distanze: distanze, targets: targets, tempi: Array(distanze.length).fill(null) };
    }
    const n = Number(r.n);
    const t = (atleta && typeof pistaTempoAtleta === "function") ? pistaTempoAtleta(atleta, r.distanza, r.perc, profilo)
      : (typeof pistaTempo === "function" ? pistaTempo(r.distanza, r.perc) : null);
    return { id: "e" + i, contenuto: r.contenuto || "", distanza: Number(r.distanza), ripetute: n, percentuale: perc, recupero: r.rec || "", target: t != null ? Math.round(t * 100) / 100 : null, tempi: Array(n).fill(null) };
  });
  return _cacheSeduta({
    id: "gen-p-" + aid + "-" + dataISO + "-g" + giornoNum, tipo: "pista", giorno: giornoNum, quando: "", data: dataLunga(dataISO), dataISO: dataISO, atletaId: aid,
    _gi: giornoNum - 1, _wk: settIdx, _tipoAdatta: "pista",
    focus: (meso && meso.focus) || "", obiettivi: (sett && sett.nota) || "", notaCoach: "", riscaldamento: (typeof riscLista === "function" ? riscLista(g) : []), riscVoci: (typeof riscVociMap === "function" ? riscVociMap(g) : null),
    plio: (g.plio || []).filter(r => r.es),
    core: (g.core || []).filter(r => r.es),
    speciali: (g.speciali || []).filter(r => r.es),
    elementi, durata: null, rpe: null, fastidi: false, chiusa: false
  });
}
// GIORNO IN BICI → seduta "bici": prescrizione a tempo (min · tipo · RPE · FC). L'atleta la vede e la chiude
// con durata/RPE + FC reale + nota. Niente caselle tempi: la bici non si cronometra per ripetuta.
function _generaSedutaBici(g, giornoNum, settIdx, dataISO, meso, atleta, prog) {
  const sett = g.settimane && g.settimane[settIdx];
  const righe = ((sett && sett.righe) || []).filter(r => r && (String(r.bMin || "").trim() || String(r.contenuto || "").trim() || (r.bTipo && r.bTipo !== "continuo")));
  if (!righe.length) return null;
  const aid = (atleta && atleta.id) || "x";
  const elementi = righe.map((r, i) => ({
    id: "e" + i, bici: true, contenuto: r.contenuto || "", min: r.bMin || "", tipo: r.bTipo || "continuo",
    rpe: r.bRpe || "", fc: r.bFc || "", recupero: r.rec || "", tempi: null
  }));
  return _cacheSeduta({
    id: "gen-p-" + aid + "-" + dataISO + "-g" + giornoNum, tipo: "pista", bici: true, giorno: giornoNum,
    _gi: giornoNum - 1, _wk: settIdx, _tipoAdatta: "pista",
    quando: "", data: dataLunga(dataISO), dataISO: dataISO, atletaId: aid,
    focus: (meso && meso.focus) || "", obiettivi: (sett && sett.nota) || "", notaCoach: "",
    riscaldamento: (typeof riscLista === "function" ? riscLista(g) : []), riscVoci: (typeof riscVociMap === "function" ? riscVociMap(g) : null),
    elementi, durata: null, rpe: null, fastidi: false, chiusa: false
  });
}
// ultimo peso davvero usato dall'atleta per un esercizio, in una seduta di palestra PRECEDENTE a dataISO
// e (se dato) dallo stesso mesociclo in poi (winStartISO = inizio meso). Serve al copia-incolla carichi.
function _pesoFattoStorico(aid, esercizio, dataISO, winStartISO) {
  if (!aid || !esercizio) return null;
  const arr = ((DEMO.seduteSvolte || {})[aid] || [])
    .filter(sv => sv.tipo === "palestra" && sv.data && sv.data < dataISO && (!winStartISO || sv.data >= winStartISO))
    .sort((a, b) => a.data < b.data ? 1 : -1);   // più recente prima
  for (const sv of arr) {
    const e = ((sv.dati && sv.dati.esercizi) || []).find(x => (x.nome || "") === esercizio && x.pesoFatto != null && x.pesoFatto !== "");
    if (e) return Number(e.pesoFatto);
  }
  return null;
}
// peso di riferimento dal MESOCICLO PRECEDENTE: l'ultimo peso davvero usato per quell'esercizio,
// escludendo l'ULTIMA settimana del blocco (di solito scarico) → prende la penultima (carico pieno).
// Serve quando non c'è % o l'atleta non ha il massimale: non devi ricercare a mano i carichi del blocco prima.
function _pesoBloccoPrecedente(atleta, esercizio, dataISO) {
  if (!atleta || !esercizio || !dataISO) return null;
  const prog = (typeof _progPal === "function") ? _progPal(atleta) : null;
  const mc = ((prog && prog.mesocicli) || []).filter(m => m.inizio).slice().sort((a, b) => a.inizio < b.inizio ? -1 : 1);
  if (!mc.length) return null;
  let curIdx = -1;
  mc.forEach((m, i) => { if (m.inizio <= dataISO) curIdx = i; });   // blocco corrente = ultimo iniziato entro la data
  const prev = curIdx > 0 ? mc[curIdx - 1] : null;
  if (!prev) return null;
  const nS = (typeof nSettDi === "function") ? nSettDi(prev) : ((prev.settimane && prev.settimane.length) || 4);
  const cut = nS >= 2 ? nS - 1 : nS;   // tieni fino alla PENULTIMA settimana (escludi l'ultima = scarico)
  const inizio = new Date(prev.inizio + "T00:00:00");
  const dalISO = prev.inizio;
  const alISO = isoDiData(new Date(inizio.getFullYear(), inizio.getMonth(), inizio.getDate() + cut * 7 - 1));
  const arr = ((DEMO.seduteSvolte || {})[atleta.id] || [])
    .filter(sv => sv.tipo === "palestra" && sv.data >= dalISO && sv.data <= alISO)
    .sort((a, b) => a.data < b.data ? 1 : -1);   // più recente prima
  for (const sv of arr) {
    const e = ((sv.dati && sv.dati.esercizi) || []).find(x => (x.nome || "") === esercizio && x.pesoFatto != null && x.pesoFatto !== "");
    if (e) return Number(e.pesoFatto);
  }
  return null;
}
// peso di RIFERIMENTO completo per un esercizio a una data: 1) % × massimale o peso manuale del coach;
// 2) ultimo peso usato NEL mesociclo corrente; 3) peso della penultima settimana del mesociclo PRECEDENTE.
function pesoRifAtleta(atleta, r, dataISO) {
  let p = (atleta && typeof palPesoAtleta === "function") ? palPesoAtleta(atleta, r) : (typeof palPeso === "function" ? palPeso(r) : null);
  if (p != null || !atleta || !dataISO) return p;
  const pa = (typeof mesoAttivo === "function") ? mesoAttivo(_progPal(atleta), dataISO, false) : null;
  const winStart = pa && pa.m && pa.m.inizio ? pa.m.inizio : null;
  p = _pesoFattoStorico(atleta.id, r.esercizio, dataISO, winStart);
  if (p == null) p = _pesoBloccoPrecedente(atleta, r.esercizio, dataISO);
  if (p == null) p = _pesoFattoStorico(atleta.id, r.esercizio, dataISO, null);   // ultima rete: l'ultimo peso MAI usato (es. atleta passato dal madre al programma personale)
  return p;
}
// interpreta il recupero scritto dal coach in SECONDI (per il timer di palestra).
// "1'30"/"1:30" = 1 min 30 s · "2'"/"2 min"/"2m" = minuti · 90"/90s/45 sec = secondi ·
// numero secco: ≤10 = minuti (es. 1 → 60 s), >10 = secondi (es. 90 → 90 s).
function _parseRecSec(rec) {
  if (rec == null) return null;
  // normalizzo i simboli: '' (due apostrofi) / ” / “ / ″ = SECONDI · ’ ‘ ′ = MINUTI (tastiera iPhone = virgolette curve)
  // prima "90''" veniva letto come 90 MINUTI e "1’30" come 60 s.
  const s = String(rec).trim().toLowerCase().replace(",", ".").replace(/''/g, '"').replace(/[”“″]/g, '"').replace(/[’‘′]/g, "'");
  if (!s) return null;
  const mm = s.match(/^(\d+(?:\.\d+)?)\s*[':]\s*(\d{1,2})?/);   // 2'  1'30  1:30
  if (mm) return Math.round((parseFloat(mm[1]) || 0) * 60 + (mm[2] ? parseInt(mm[2], 10) : 0));
  const n = parseFloat(s);
  if (isNaN(n)) return null;
  if (s.indexOf("m") >= 0) return Math.round(n * 60);                                   // 2 min / 2m
  if (s.indexOf('"') >= 0 || s.indexOf("s") >= 0) return Math.round(n);  // 90" / 90s / 45 sec
  return Math.round(n <= 10 ? n * 60 : n);                                              // numero secco
}
// peso PRESCRITTO nella prima settimana (settimana 0) dello stesso giorno, per lo stesso esercizio:
// così scrivendo il peso solo nella settimana 1 le settimane successive lo usano in automatico.
function _pesoSett1Atleta(atleta, g, giornoNum, esercizio, mesoIdx) {
  const ov0 = (typeof overrideRighe === "function") ? overrideRighe(atleta, "palestra", mesoIdx != null ? mesoIdx : -1, giornoNum - 1, 0) : null;
  const righe0 = ov0 || (g && g.settimane && g.settimane[0] && g.settimane[0].righe) || [];
  const r0 = righe0.find(x => x && x.esercizio === esercizio);
  if (!r0) return null;
  return (atleta && typeof palPesoAtleta === "function") ? palPesoAtleta(atleta, r0) : (typeof palPeso === "function" ? palPeso(r0) : null);
}
// peso prescritto nell'ULTIMA settimana PRECEDENTE (a scendere da settIdx-1 fino alla 1) che ha un peso esplicito,
// per lo stesso esercizio/giorno: scrivi il peso nella settimana 1 → vale per le successive; cambialo nella 2 → vale
// dalla 3 in poi, ecc. (solo esercizi SENZA % di carico: con la % il peso esce dal massimale settimana per settimana).
function _pesoSettPrecAtleta(atleta, g, giornoNum, esercizio, mesoIdx, settIdx) {
  for (let w = Number(settIdx) - 1; w >= 0; w--) {
    const ov = (typeof overrideRighe === "function") ? overrideRighe(atleta, "palestra", mesoIdx != null ? mesoIdx : -1, giornoNum - 1, w) : null;
    const righe = ov || (g && g.settimane && g.settimane[w] && g.settimane[w].righe) || [];
    const r0 = righe.find(x => x && x.esercizio === esercizio);
    if (!r0) continue;
    const p = (atleta && typeof palPesoAtleta === "function") ? palPesoAtleta(atleta, r0) : (typeof palPeso === "function" ? palPeso(r0) : null);
    if (p != null) return p;
  }
  return null;
}
function generaSedutaPal(g, giornoNum, settIdx, dataISO, meso, atleta) {
  const sett = g.settimane && g.settimane[settIdx];
  const _progPalRef = (typeof _progPal === "function") ? _progPal(atleta) : null;
  const _mi = (_progPalRef && _progPalRef.mesocicli) ? _progPalRef.mesocicli.indexOf(meso) : -1;
  const ovR = overrideRighe(atleta, "palestra", _mi, giornoNum - 1, settIdx);
  const righe = (ovR || (sett && sett.righe) || []).filter(r => r.esercizio);
  if (!righe.length) return null;
  const aid = (atleta && atleta.id) || "x";
  const winStart = meso && meso.inizio ? meso.inizio : null;   // inizio mesociclo → carry-forward SOLO dentro il meso
  // serie/rep scritte come intervallo ("3-4", "8-10") o con testo: prendo il primo numero per i calcoli
  // e tengo il testo originale per mostrarlo (prima diventavano 0 → "3 × 0" e niente serie da spuntare)
  const _num = v => { const n = Number(v); if (n > 0) return n; const m = String(v == null ? "" : v).match(/\d+(?:[.,]\d+)?/); return m ? Number(m[0].replace(",", ".")) : 0; };
  const esercizi = righe.map((r, i) => {
    const serie = Math.round(_num(r.serie));
    let peso = (atleta && typeof palPesoAtleta === "function") ? palPesoAtleta(atleta, r)
      : (typeof palPeso === "function" ? palPeso(r) : null);
    // se il coach non ha impostato un peso (né %/massimale né manuale): riprendi l'ultimo peso —
    // 1) l'ultimo davvero usato nel mesociclo corrente (copia-incolla carichi),
    // 2) il peso PRESCRITTO nella settimana 1 dello stesso giorno (scrivi una volta → vale per tutte le settimane),
    // 3) la penultima settimana (ultima di carico) del blocco precedente.
    if (peso == null && atleta) {
      let p = _pesoFattoStorico(aid, r.esercizio, dataISO, winStart);
      if (p == null && settIdx > 0) p = _pesoSettPrecAtleta(atleta, g, giornoNum, r.esercizio, _mi, settIdx);   // cascata: eredita dall'ultima settimana precedente col peso
      if (p == null && typeof _pesoBloccoPrecedente === "function") p = _pesoBloccoPrecedente(atleta, r.esercizio, dataISO);
      if (p == null) p = _pesoFattoStorico(aid, r.esercizio, dataISO, null);   // ultima rete: l'ultimo peso MAI usato per l'esercizio
      if (p != null) peso = p;
    }
    const recSec = _parseRecSec(r.rec);
    const repTxt = (r.rep != null && String(r.rep).trim() && !(Number(r.rep) > 0)) ? String(r.rep).trim() : "";
    return { id: "x" + i, nome: r.esercizio, serie, rep: _num(r.rep), repTxt, percentuale: (parseFloat(String(r.perc).replace(",", ".")) || null), peso, tut: r.tut || "", vbtTarget: r.vbt ? Number(r.vbt) : null, recuperoSec: recSec, ss: r.ss || "", pesoFatto: null, vbt: Array(serie).fill(null), fatte: Array(serie).fill(false) };
  });
  return _cacheSeduta({
    id: "gen-l-" + aid + "-" + dataISO + "-g" + giornoNum, tipo: "palestra", giorno: giornoNum, quando: "", data: dataLunga(dataISO), dataISO: dataISO, atletaId: aid,
    _gi: giornoNum - 1, _wk: settIdx, _tipoAdatta: "palestra",
    focus: (meso && meso.focus) || "", obiettivi: (sett && sett.nota) || "", notaCoach: "", riscaldamento: (typeof riscLista === "function" ? riscLista(g) : []), riscVoci: (typeof riscVociMap === "function" ? riscVociMap(g) : null),
    plio: (g.plio || []).filter(r => r.es),
    core: (g.core || []).filter(r => r.es),
    speciali: (g.speciali || []).filter(r => r.es),
    esercizi, durata: null, rpe: null, fastidi: false, chiusa: false
  });
}

// giorno-settimana EFFETTIVO di un giorno del programma per un atleta, in una certa settimana:
// precedenza: override PER-SETTIMANA (overrideGiorniSett[aid][tipo][gi][weekIdx]) → override globale
// (overrideGiorni[aid][tipo][gi], vale per tutte le settimane) → giorno del madre.
function giornoSettEff(atleta, tipo, gi, g, weekIdx) {
  const aid = atleta && atleta.id;
  if (aid) {
    if (weekIdx != null) {
      const s = DEMO.overrideGiorniSett && DEMO.overrideGiorniSett[aid] && DEMO.overrideGiorniSett[aid][tipo] && DEMO.overrideGiorniSett[aid][tipo][gi];
      const ws = s && s[weekIdx];
      if (ws) return ws === "_madre_" ? g.giornoSett : ws;   // "_madre_" = esplicitamente il giorno del madre per quella settimana
    }
    const ov = DEMO.overrideGiorni && DEMO.overrideGiorni[aid];
    const w = ov && ov[tipo] && ov[tipo][gi];
    if (w) return w;
  }
  return g.giornoSett;
}

// TAPPA 3c — righe di contenuto personalizzate per un atleta (giorno gi, settimana wk): null se usa il madre
// un atleta è "pro" se il coach gli ha attivato l'auto-adattamento del programma (flag nel bundle, deciso da app)
function atletaPro(id) { return !!(id && DEMO.atletaPro && DEMO.atletaPro[id]); }
// chiave giorno degli override: ora include il MESOCICLO ("<mesoIdx>_<gi>") così un adattamento di un meso
// NON si trascina su quello successivo. Retro-compat: le chiavi vecchie (solo "<gi>") valgono SOLO per il 1° meso (indice 0).
function _ovLook(store, aid, tipo, mesoIdx, gi, wk) {
  const o = store && store[aid] && store[aid][tipo];
  if (!o) return null;
  const kNew = mesoIdx + "_" + gi;
  if (o[kNew] && o[kNew][wk]) return o[kNew][wk];
  if (Number(mesoIdx) === 0 && o[gi] && o[gi][wk]) return o[gi][wk];   // compat vecchi override (senza meso) → solo meso 1
  return null;
}
function overrideRighe(atleta, tipo, mesoIdx, gi, wk) {
  const aid = atleta && atleta.id;
  if (!aid) return null;
  // precedenza: adattamento FATTO DALL'ATLETA (pro) → poi override del coach → poi madre (null)
  return _ovLook(DEMO.adattaSelf, aid, tipo, mesoIdx, gi, wk) || _ovLook(DEMO.overrideContenuto, aid, tipo, mesoIdx, gi, wk);
}

// TAPPA 4 — conta le sedute PROGRAMMATE per un atleta tra due date ISO (rispetta sposta-giorni + override contenuto)
// programma del GRUPPO dell'atleta (per-disciplina). Se manca l'atleta → gruppo "vel".
// un atleta segue il programma madre solo se ASSEGNATO (default sì; il coach toglie il flag a chi non deve seguirlo)
function programmaAssegnatoA(id) { return !(DEMO.programmaAssegnato && DEMO.programmaAssegnato[id] === false); }
function _progVuoto() { return { mesocicli: [] }; }
function _progPista(atleta) {
  if (typeof pistaDi !== "function") return DEMO.pista;
  // programma PERSONALE dell'atleta (se creato) → ha la precedenza sul madre e sul flag
  if (atleta && DEMO.pistaAtleta && DEMO.pistaAtleta[atleta.id] && (DEMO.pistaAtleta[atleta.id].mesocicli || []).length) return DEMO.pistaAtleta[atleta.id];
  if (atleta && !programmaAssegnatoA(atleta.id)) return _progVuoto();
  if (atletaSoloPalestra(atleta)) return _progVuoto();   // «Solo palestra»: dal madre prende SOLO la palestra, mai la pista
  const g = (atleta && typeof gruppoDi === "function") ? gruppoDi(atleta) : "vel";
  return pistaDi(g);
}
function atletaSoloPalestra(a) { return !!(a && String(a.disciplina || "").toLowerCase() === "palestra"); }
function _progPal(atleta) {
  if (typeof palDi !== "function") return DEMO.palestra;
  if (atleta && DEMO.palAtleta && DEMO.palAtleta[atleta.id] && (DEMO.palAtleta[atleta.id].mesocicli || []).length) return DEMO.palAtleta[atleta.id];
  if (atleta && !programmaAssegnatoA(atleta.id)) return _progVuoto();
  const g = (atleta && typeof gruppoDi === "function") ? gruppoDi(atleta) : "vel";
  return palDi(g);
}
// ---------- PROGRAMMA PERSONALE FINITO (v3.57) ----------
// Il personale ha la PRECEDENZA sul madre: quando i suoi mesocicli finiscono l'atleta NON riceve i nuovi mesocicli
// del madre e resta SENZA allenamenti (caso reale: personale palestra finito il 13/12, il madre continua col Meso 4).
// Ritorna null se è tutto a posto; altrimenti { a, tipo, fine, prossimo, senzaData, mm (meso madre attivo), mi }.
function _fineMesoISO(m) { const d = new Date(m.inizio + "T00:00:00"); d.setDate(d.getDate() + nSettDi(m) * 7 - 1); return isoDiData(d); }
function persFinito(a, tipo, dataISO, forza) {
  if (!a || a.bloccato || a.sospeso) return null;
  const pal = tipo === "palestra";
  const p = pal ? (DEMO.palAtleta && DEMO.palAtleta[a.id]) : (DEMO.pistaAtleta && DEMO.pistaAtleta[a.id]);
  if (!p || !(p.mesocicli || []).length) return null;
  if (!forza && !programmaAssegnatoA(a.id)) return null;   // il coach ha scelto che NON segua il madre: niente avviso
  if (!pal && atletaSoloPalestra(a)) return null;
  const d = dataISO || ((typeof oggiISO === "function") ? oggiISO() : isoDiData(new Date()));
  if (mesoAttivo(p, d, false)) return null;                 // il personale copre la data: tutto ok
  const g = (typeof gruppoDi === "function") ? gruppoDi(a) : "vel";
  const madre = pal ? palDi(g) : pistaDi(g);
  const mm = mesoAttivo(madre, d, false);
  if (!mm) return null;                                     // anche il madre è fermo: niente da segnalare
  const conData = p.mesocicli.filter(m => m.inizio);
  const fini = conData.filter(m => m.inizio <= d).map(_fineMesoISO).filter(f => f < d).sort();
  const futuri = conData.filter(m => m.inizio > d).map(m => m.inizio).sort();
  return { a, tipo, fine: fini.length ? fini[fini.length - 1] : "", prossimo: futuri[0] || "", senzaData: p.mesocicli.length - conData.length, mm: mm.m, mi: (madre.mesocicli || []).indexOf(mm.m) };
}
function persFinitiDi(lista, dataISO) {
  const out = [];
  (lista || []).forEach(a => ["palestra", "pista"].forEach(t => { const r = persFinito(a, t, dataISO); if (r) out.push(r); }));
  return out;
}
// testo breve: «palestra: personale finito il 13/12 · il madre continua (Meso 4 dal 14/12)»
function persFinitoTesto(r) {
  const lab = r.tipo === "palestra" ? "palestra" : "pista";
  const perche = r.fine ? `il suo programma personale di ${lab} è finito il ${_dataItBreve(r.fine)}`
    : r.prossimo ? `il suo programma personale di ${lab} riprende solo il ${_dataItBreve(r.prossimo)}`
    : `nel suo programma personale di ${lab} nessun mesociclo ha la data d'inizio per oggi`;
  return `${perche}; il madre continua (Meso ${r.mi + 1}, dal ${_dataItBreve(r.mm.inizio)}) ma non arriva a chi ha un programma personale`;
}
// pulsanti: «📥 Aggiungi il Meso N del madre» (se non c'è un personale già programmato dopo) + «✎ Apri il suo programma»
function persFinitoAzioni(r) {
  const dai = r.prossimo ? "" : `<button class="btn" style="width:auto;padding:7px 12px;font-size:13px" onclick="dareMesoMadre('${r.a.id}','${r.tipo}')">📥 Aggiungi il Meso ${r.mi + 1} del madre</button>`;
  return `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${dai}
    <button class="btn btn-2" style="width:auto;padding:7px 12px;font-size:13px" onclick="apriProgPersonale('${r.a.id}','${r.tipo}')">✎ Apri il suo programma</button></div>`;
}
// copia il mesociclo IN CORSO del madre nel programma personale (come «Estendi», ma per un solo atleta e subito)
function dareMesoMadre(aid, tipo) {
  const a = (DEMO.atleti || []).find(x => x.id === aid);
  const r = persFinito(a, tipo, null, true);
  if (!r) { alert("Questo atleta ha già un mesociclo per oggi (oppure il madre non ne ha uno in corso)."); disegna(); return; }
  const pal = tipo === "palestra", lab = pal ? "palestra" : "pista";
  const p = pal ? DEMO.palAtleta[aid] : DEMO.pistaAtleta[aid];
  if (typeof confirm === "function" && !confirm(`Copio il Meso ${r.mi + 1} del madre (${_dataItBreve(r.mm.inizio)} → ${_dataItBreve(_fineMesoISO(r.mm))}) nel programma di ${lab} personale di ${a.nome}.\n\nDa subito rivede gli allenamenti sul suo calendario. Poi, se vuoi, lo personalizzi dal suo programma.`)) return;
  const metti = prog => {
    if (!prog) return;
    prog.mesocicli = prog.mesocicli || [];
    const clone = JSON.parse(JSON.stringify(r.mm));
    const i = prog.mesocicli.findIndex(m => m.inizio === r.mm.inizio);
    if (i >= 0) prog.mesocicli[i] = clone; else prog.mesocicli.push(clone);
  };
  metti(p);
  const dk = pal ? "draftPalAtleta" : "draftPistaAtleta";
  if (DEMO[dk] && DEMO[dk][aid]) metti(DEMO[dk][aid]);   // bozza aperta nell'editor: stessa aggiunta, così un «Salva» dopo non la toglie
  if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen();
  if (typeof salvaCustom === "function") salvaCustom();
  alert(`✓ Fatto: ${a.nome} ha di nuovo il programma di ${lab} (Meso ${r.mi + 1} del madre). Lo vede subito.`);
  disegna();
}
// apre l'editor del programma personale di un atleta (pista o palestra) da qualsiasi schermata
function apriProgPersonale(aid, tipo) {
  const a = (DEMO.atleti || []).find(x => x.id === aid); if (!a) return;
  vai(tipo === "palestra" ? "palestra" : "pista");
  S.progAtleta = aid; S.progGruppo = (typeof gruppoDi === "function") ? gruppoDi(a) : "vel";
  S.pistaMeso = 0; S.pistaGiorno = 0; S.palMeso = 0; S.palGiorno = 0; S._mesoCtx = {};
  disegna(); window.scrollTo(0, 0);
}
// COACH — estende il mesociclo MOSTRATO del madre (gruppo corrente) ai programmi PERSONALI di atleti SCELTI
// → "rientrano nel madre" per quel blocco, senza toccare il resto del loro programma (es. meso 1 modificato,
// meso 2 uguale agli altri). Apre una finestra con le caselline per scegliere chi includere.
function _dataItBreve(iso) { return iso ? iso.split("-").reverse().join("/") : ""; }   // "2026-10-19" → "19/10/2026"
function estendiMesoAiPersonali(tipo) {
  if (S.progAtleta) return;   // vale solo editando il MADRE (non il programma di un singolo atleta)
  // con modifiche NON salvate si copierebbe la bozza agli atleti mentre il madre resta quello vecchio
  if (typeof _bozzaModificata === "function" && _bozzaModificata(tipo)) { alert("Hai modifiche non salvate in questo programma.\nPremi prima «💾 Salva programma», poi estendi il mesociclo."); return; }
  const pal = tipo === "palestra";
  const prog = pal ? palestraInit() : pistaInit();
  const mi = pal ? S.palMeso : S.pistaMeso;
  const src = prog && prog.mesocicli && prog.mesocicli[mi];
  if (!src) return;
  if (!src.inizio) { alert("Imposta prima la data di inizio di questo mesociclo: serve per sapere quando parte sul calendario dell'atleta."); return; }
  const g = S.progGruppo || "vel";
  const store = pal ? (DEMO.palAtleta = DEMO.palAtleta || {}) : (DEMO.pistaAtleta = DEMO.pistaAtleta || {});
  const conPerso = (DEMO.atleti || []).filter(a => a && !a.bloccato && gruppoDi(a) === g && store[a.id] && (store[a.id].mesocicli || []).length);
  if (!conPerso.length) { alert("Nessun atleta di questo gruppo ha un programma " + (pal ? "palestra" : "pista") + " personale: seguono già tutti il madre (e prendono questo mesociclo in automatico)."); return; }
  // chi ce l'ha già verrà AGGIORNATO (sovrascritto) col madre; chi non ce l'ha lo riceve nuovo. Tutti selezionabili.
  const righe = conPerso.map(a => ({ a, giaHa: (store[a.id].mesocicli || []).some(m => m.inizio === src.inizio) }))
    .sort((x, y) => x.a.nome.localeCompare(y.a.nome));
  const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const body = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px">
      <h3 style="margin:0">Estendi mesociclo</h3>
      <button class="chiudi" style="font-size:18px" onclick="_estendiChiudi()" aria-label="Chiudi">✕</button>
    </div>
    <p class="et" style="margin:0 0 12px;color:var(--txt3)">Copio il mesociclo <b style="color:var(--txt)">${esc(src.focus) || "(senza focus)"}</b> · inizio <b style="color:var(--txt)">${_dataItBreve(src.inizio)}</b> nel programma ${pal ? "palestra" : "pista"} personale degli atleti selezionati. Chi ha già un mesociclo che parte il ${_dataItBreve(src.inizio)} viene <b style="color:var(--ambra,#e6a83c)">aggiornato</b> (sovrascritto) con questo; gli altri giorni non si toccano.</p>
    <div style="display:flex;gap:8px;margin-bottom:6px">
      <button class="btn btn-2" style="width:auto;padding:6px 12px;font-size:12px" onclick="_estendiTutti(true)">Seleziona tutti</button>
      <button class="btn btn-2" style="width:auto;padding:6px 12px;font-size:12px" onclick="_estendiTutti(false)">Nessuno</button>
    </div>
    <div id="estendiLista" style="margin-bottom:4px">
      ${righe.map(r => `<label style="display:flex;align-items:center;gap:11px;padding:10px 2px;border-bottom:1px solid var(--line)">
        <input type="checkbox" class="estCk" value="${r.a.id}" checked style="width:19px;height:19px;flex:none">
        <span>${esc(r.a.nome)}${r.giaHa ? ` <span class="et" style="color:var(--ambra,#e6a83c)">— aggiorna (ha una versione vecchia)</span>` : ` <span class="et" style="color:var(--verde)">— nuovo</span>`}</span>
      </label>`).join("")}
    </div>
    <button class="btn" style="margin-top:12px" onclick="_estendiApplica('${tipo}','${src.inizio}')">📥 Applica ai selezionati</button>`;
  _estendiApri(body);
}
// finestra (bottom sheet) sul #velo — niente router, si legge lo stato delle caselline al momento dell'Applica
function _estendiApri(html) {
  const v = document.getElementById("velo");
  if (!v) return;
  v.innerHTML = `<div style="background:var(--card);color:var(--txt);width:100%;max-height:84vh;overflow:auto;border-radius:16px 16px 0 0;padding:16px 16px 22px;box-sizing:border-box">${html}</div>`;
  v.classList.add("on");
  v.onclick = e => { if (e.target === v) _estendiChiudi(); };   // tocco fuori = chiudi
}
function _estendiChiudi() { const v = document.getElementById("velo"); if (v) { v.classList.remove("on"); v.innerHTML = ""; v.onclick = null; } }
function _estendiTutti(val) { document.querySelectorAll("#estendiLista .estCk:not(:disabled)").forEach(c => { c.checked = val; }); }
function _estendiApplica(tipo, inizio) {
  const pal = tipo === "palestra";
  const prog = pal ? palestraInit() : pistaInit();
  const mi = pal ? S.palMeso : S.pistaMeso;
  const src = prog && prog.mesocicli && prog.mesocicli[mi];
  if (!src || src.inizio !== inizio) { _estendiChiudi(); disegna(); return; }   // il meso sotto è cambiato: annulla
  const store = pal ? (DEMO.palAtleta = DEMO.palAtleta || {}) : (DEMO.pistaAtleta = DEMO.pistaAtleta || {});
  const ids = Array.from(document.querySelectorAll(".estCk:checked")).map(c => c.value);
  if (!ids.length) { alert("Non hai selezionato nessun atleta."); return; }
  let nNew = 0, nAgg = 0;
  ids.forEach(id => {
    const p2 = store[id]; if (!p2 || !(p2.mesocicli || []).length) return;
    const clone = JSON.parse(JSON.stringify(src));
    const idx = p2.mesocicli.findIndex(m => m.inizio === src.inizio);
    if (idx >= 0) { p2.mesocicli[idx] = clone; nAgg++; }   // AGGIORNA il meso già presente (stessa data)
    else { p2.mesocicli.push(clone); nNew++; }             // oppure lo aggiunge nuovo
  });
  if (typeof salvaCustom === "function") salvaCustom();
  _estendiChiudi();
  alert(`Fatto ✔ ${nNew} aggiunt${nNew === 1 ? "o" : "i"} · ${nAgg} aggiornat${nAgg === 1 ? "o" : "i"}. Ora vedono questo mesociclo sul calendario.`);
  disegna();
}
function pistaEstendiAiPersonali() { estendiMesoAiPersonali("pista"); }
function palEstendiAiPersonali() { estendiMesoAiPersonali("palestra"); }

// ---------- COPIA un mesociclo DA un ALTRO atleta nel programma in costruzione (madre o personale) ----------
// gruppo del contesto corrente (serve per la pista: vel/lanci/mezzo hanno schemi di riga diversi)
function _gruppoCorrenteProg() {
  if (S.progAtleta) { const a = (DEMO.atleti || []).find(x => x.id === S.progAtleta); return (a && typeof gruppoDi === "function") ? gruppoDi(a) : "vel"; }
  return S.progGruppo || "vel";
}
// atleti con un programma PERSONALE del tipo richiesto (pista: stesso gruppo) e almeno un mesociclo
function _fontiCopiaMeso(tipo) {
  const pal = tipo === "palestra";
  const g = _gruppoCorrenteProg();
  const store = pal ? DEMO.palAtleta : DEMO.pistaAtleta;
  if (!store) return [];
  return (DEMO.atleti || []).filter(a => {
    if (!a || a.bloccato || a.id === S.progAtleta) return false;
    const prg = store[a.id];
    if (!prg || !(prg.mesocicli || []).length) return false;
    if (!pal && typeof gruppoDi === "function" && gruppoDi(a) !== g) return false;   // pista: solo stesso gruppo
    return true;
  }).sort((x, y) => String(x.nome || "").localeCompare(String(y.nome || ""), "it", { sensitivity: "base" }));
}
// card con il pulsante (mostrata solo se c'è almeno una fonte)
function _cardCopiaMesoDaAtleta(tipo) {
  if (!_fontiCopiaMeso(tipo).length) return "";
  const pal = tipo === "palestra";
  return `<div class="card" style="border-color:rgba(123,192,67,.4)">
      <p class="et" style="margin:0 0 8px">Puoi <b>copiare un mesociclo da un altro atleta</b> (${pal ? "palestra" : "pista, stesso gruppo"}) che ha un programma personale: lo aggiunge come <b>nuovo mesociclo</b> qui. Tempi e carichi restano calcolati sui dati ${S.progAtleta ? "di questo atleta" : "di ogni atleta"}.</p>
      <button class="btn btn-2" style="width:auto;padding:8px 14px" onclick="copiaMesoDaAtletaApri('${tipo}')">⧉ Copia un mesociclo da un altro atleta</button>
    </div>`;
}
// finestra (bottom sheet): elenco piatto degli atleti-fonte e dei loro mesocicli, con «Copia qui»
function copiaMesoDaAtletaApri(tipo) {
  const pal = tipo === "palestra";
  const fonti = _fontiCopiaMeso(tipo);
  if (!fonti.length) { alert("Nessun atleta con un programma " + (pal ? "palestra" : "pista di questo gruppo") + " personale da cui copiare."); return; }
  const store = pal ? DEMO.palAtleta : DEMO.pistaAtleta;
  const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const righe = fonti.map(a => {
    const mc = (store[a.id].mesocicli || []);
    const voci = mc.map((m, i) => {
      const et = (m.focus || m.blocco || ("Meso " + (i + 1)));
      const dt = m.inizio ? " · dal " + _dataItBreve(m.inizio) : "";
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 2px;border-bottom:1px solid var(--line)">
        <span>Meso ${i + 1}: <b>${esc(et)}</b><span class="et">${dt}</span></span>
        <button class="btn btn-2" style="width:auto;padding:6px 12px;font-size:12px;flex:none" onclick="copiaMesoDaAtletaFai('${tipo}','${a.id}',${i})">Copia qui</button>
      </div>`;
    }).join("");
    return `<div style="margin-bottom:12px"><p class="sez" style="margin:4px 0 2px">${esc(a.nome)}</p>${voci}</div>`;
  }).join("");
  const body = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px">
      <h3 style="margin:0">Copia da un altro atleta</h3>
      <button class="chiudi" style="font-size:18px" onclick="_estendiChiudi()" aria-label="Chiudi">✕</button>
    </div>
    <p class="et" style="margin:0 0 12px;color:var(--txt3)">Scegli il mesociclo: verrà aggiunto come <b style="color:var(--txt)">nuovo mesociclo</b> nel programma ${pal ? "palestra" : "pista"} ${S.progAtleta ? "di questo atleta" : "madre del gruppo"}. Poi controlla la <b>data d'inizio</b> e premi <b>Salva programma</b>.</p>
    ${righe}`;
  _estendiApri(body);
}
function copiaMesoDaAtletaFai(tipo, aid, mi) {
  const pal = tipo === "palestra";
  const store = pal ? DEMO.palAtleta : DEMO.pistaAtleta;
  const src = store && store[aid] && (store[aid].mesocicli || [])[mi];
  if (!src) { _estendiChiudi(); return; }
  const dest = pal ? palestraInit() : pistaInit();
  if (!dest || !Array.isArray(dest.mesocicli)) { _estendiChiudi(); return; }
  const copia = JSON.parse(JSON.stringify(src));
  if (typeof _mesoFinito === "function" && _mesoFinito(copia)) copia.inizio = "";   // già finito: senza data, altrimenti andrebbe subito tra i terminati (sola lettura)
  dest.mesocicli.push(copia);
  const nuovo = dest.mesocicli.length - 1;
  if (pal) { S.palMeso = nuovo; S.palGiorno = 0; } else { S.pistaMeso = nuovo; S.pistaGiorno = 0; }
  _estendiChiudi();
  const a = (DEMO.atleti || []).find(x => x.id === aid);
  disegna(); window.scrollTo(0, 0);
  if (typeof alert === "function") alert("✓ Mesociclo copiato da " + ((a && a.nome) || "atleta") + " come nuovo Meso " + (nuovo + 1) + ".\nControlla la data d'inizio, poi premi «Salva programma».");
}
// flag on/off "questo atleta segue il madre"
function toggleAssegna(id) {
  DEMO.programmaAssegnato = DEMO.programmaAssegnato || {};
  DEMO.programmaAssegnato[id] = programmaAssegnatoA(id) ? false : true;
  if (typeof salvaCustom === "function") salvaCustom();
  disegna();
}
// in cima agli editor (dentro la card «Programma per»): chi segue il madre → si sceglie in una FINESTRA + stampa PDF
function _barraProgrammaMadre(g) {
  const atl = (typeof atletiDelGruppo === "function") ? atletiDelGruppo(g) : [];
  const fuori = atl.filter(a => !programmaAssegnatoA(a.id));
  const esc = v => (typeof escH === "function") ? escH(v) : String(v == null ? "" : v);
  // chi ha un programma PERSONALE di questo tipo NON riceve il madre (prima risultava tra «chi lo segue»: ingannava)
  const tipo = S.vista === "palestra" ? "palestra" : "pista";
  const store = tipo === "palestra" ? DEMO.palAtleta : DEMO.pistaAtleta;
  const conPers = atl.filter(a => programmaAssegnatoA(a.id) && store && store[a.id] && (store[a.id].mesocicli || []).length);
  const nMadre = atl.length - fuori.length - conPers.length;
  const nomi = l => `${l.slice(0, 4).map(a => esc(a.nome)).join(", ")}${l.length > 4 ? ` e altri ${l.length - 4}` : ""}`;
  const nota = !atl.length ? "Nessun atleta in questo gruppo."
    : (!fuori.length && !conPers.length) ? "Lo seguono tutti gli atleti del gruppo."
    : [fuori.length ? `Non lo seguono: ${nomi(fuori)}.` : "",
       conPers.length ? `👤 Con programma personale (le modifiche del madre <b>non</b> arrivano a loro: per dargli un mesociclo usa «Estendi ai personali»): ${nomi(conPers)}.` : ""].filter(Boolean).join("<br>");
  // ⚠️ personale FINITO mentre il madre continua → quell'atleta oggi non ha allenamenti di questo tipo
  const finiti = (typeof persFinitiDi === "function") ? persFinitiDi(atl).filter(r => r.tipo === tipo) : [];
  const avvisi = finiti.map(r => `<div class="card" style="border-color:rgba(240,80,80,.6);margin:10px 0 0">
      <p class="et" style="margin:0;color:var(--rosso)">⚠️ <b>${esc(r.a.nome)} non ha allenamenti di ${tipo}</b>: ${persFinitoTesto(r)}.</p>${persFinitoAzioni(r)}</div>`).join("");
  return `<button class="btn btn-2" style="margin-top:12px;text-align:left;display:flex;align-items:center;gap:10px" onclick="apriChiSegue('${g}')">
      <span style="font-size:20px">👥</span><span style="flex:1"><b>Chi segue questo programma</b><br><span class="et" style="margin:0">${nMadre} su ${atl.length} atleti${conPers.length ? ` · ${conPers.length} con programma personale` : ""} · tocca per scegliere</span></span><span class="freccia">›</span></button>
    <p class="et" style="margin:6px 0 0">${nota}</p>${avvisi}
    <button class="btn btn-2" style="width:auto;padding:7px 12px;font-size:13px;margin-top:10px" onclick="apriStampaProgramma('${g}')">🖨 Stampa in PDF</button>`;
}
// finestra «chi segue il madre»: cerca, spunta/togli, tutti/nessuno (senza 200 nomi in pagina)
function apriChiSegue(g) {
  const atl = ((typeof atletiDelGruppo === "function") ? atletiDelGruppo(g) : []).slice().sort((x, y) => String(x.nome).localeCompare(String(y.nome)));
  const esc = v => (typeof escH === "function") ? escH(v) : String(v == null ? "" : v);
  const tipo = S.vista === "palestra" ? "palestra" : "pista";
  const haPers = id => tipo === "palestra" ? !!(DEMO.palAtleta && DEMO.palAtleta[id]) : !!(DEMO.pistaAtleta && DEMO.pistaAtleta[id]);
  const nomeG = (typeof GRUPPI_PROG !== "undefined" && (GRUPPI_PROG.find(x => x[0] === g) || [])[1]) || "";
  const nAss = atl.filter(a => programmaAssegnatoA(a.id)).length;
  const righe = atl.map(a => { const on = programmaAssegnatoA(a.id); return `
      <label class="fr" data-g="x" data-n="${esc(String(a.nome).toLowerCase())}" style="display:flex;align-items:center;gap:10px;padding:9px 2px;border-bottom:1px solid var(--line);cursor:pointer">
        <input type="checkbox" ${on ? "checked" : ""} onchange="setAssegnaChk('${a.id}',this.checked,'${g}')" style="width:19px;height:19px;flex:none">
        <span style="flex:1">${esc(a.nome)}${haPers(a.id) ? ' <span class="et" style="margin:0">· ha un programma personale</span>' : ""}</span></label>`; }).join("");
  const f = document.querySelector("#velo .foglio"), top = f ? f.scrollTop : 0;
  mostraFoglio(`
    <div class="foglio-top"><h3>Chi segue il madre</h3>
      <button class="chiudi" onclick="chiudiChiSegue()" aria-label="Chiudi">✕</button></div>
    <p class="et" style="margin-bottom:8px"><b>${nomeG}</b> · <b id="csConta">${nAss}</b> su ${atl.length} lo seguono. Togli la spunta a chi NON deve seguirlo (programma su misura, infortunato…): senza spunta non vede sedute finché non la rimetti.</p>
    <input id="csCerca" placeholder="🔍 Cerca un nome" oninput="_filtraNomi('csLista',this.value)" style="margin-bottom:6px">
    <div style="display:flex;gap:8px;margin-bottom:4px">
      <button class="btn btn-2" style="width:auto;padding:6px 12px;font-size:12px" onclick="assegnaTutti('${g}',true)">☑ Tutti</button>
      <button class="btn btn-2" style="width:auto;padding:6px 12px;font-size:12px" onclick="assegnaTutti('${g}',false)">☐ Nessuno</button></div>
    <div id="csLista">${righe || '<p class="et">Nessun atleta in questo gruppo.</p>'}</div>
    <button class="btn" style="margin-top:12px" onclick="chiudiChiSegue()">✓ Fatto</button>`);
  const f2 = document.querySelector("#velo .foglio"); if (f2) f2.scrollTop = top;
}
function setAssegnaChk(id, on, g) {
  DEMO.programmaAssegnato = DEMO.programmaAssegnato || {};
  DEMO.programmaAssegnato[id] = !!on;
  if (typeof salvaCustom === "function") salvaCustom();
  const atl = (typeof atletiDelGruppo === "function") ? atletiDelGruppo(g) : [];
  const el = document.getElementById("csConta"); if (el) el.textContent = atl.filter(a => programmaAssegnatoA(a.id)).length;
}
function assegnaTutti(g, on) {
  const atl = (typeof atletiDelGruppo === "function") ? atletiDelGruppo(g) : [];
  if (!on && atl.length && typeof confirm === "function" && !confirm(`Togliere il programma madre a tutti i ${atl.length} atleti del gruppo?\nNon vedranno sedute finché non rimetti la spunta.`)) return;
  DEMO.programmaAssegnato = DEMO.programmaAssegnato || {};
  atl.forEach(a => { DEMO.programmaAssegnato[a.id] = !!on; });
  if (typeof salvaCustom === "function") salvaCustom();
  apriChiSegue(g);
}
function chiudiChiSegue() { chiudiScheda(); disegna(); }

function contaProgrammate(atleta, fromISO, toISO) {
  let n = 0, guard = 0;
  const to = new Date(toISO + "T00:00:00").getTime();
  const d = new Date(fromISO + "T00:00:00");
  const progs = [["pista", _progPista(atleta)], ["palestra", _progPal(atleta)]];
  while (d.getTime() <= to && guard++ < 800) {
    const dataISO = isoDiData(d), wd = GG_ISO[wdIdx(dataISO)];
    progs.forEach(([tipo, prog]) => {
      const pa = mesoAttivo(prog, dataISO, false);
      if (!pa) return;
      const _mi = (prog.mesocicli || []).indexOf(pa.m);
      (pa.m.giorni || []).forEach((g, gi) => {
        if (giornoSettEff(atleta, tipo, gi, g, pa.settIdx) !== wd) return;
        const sett = g.settimane && g.settimane[pa.settIdx];
        const righe = overrideRighe(atleta, tipo, _mi, gi, pa.settIdx) || (sett && sett.righe) || [];
        const gr = (typeof gruppoDi === "function") ? gruppoDi(atleta) : "vel";
        const ok = tipo === "pista" ? righe.some(r => _rigaValidaPista(r, gr)) : righe.some(r => r.esercizio);
        if (ok) n++;
      });
    });
    d.setDate(d.getDate() + 1);
  }
  return n;
}

// sedute (pista + palestra) del programma madre per una data, personalizzate sul PB/massimale dell'ATLETA
// e sui giorni spostati per lui (Tappa 3b)
function seduteDelGiorno(dataISO, clamp, atleta) {
  atleta = atleta || (typeof atletaCorrente === "function" ? atletaCorrente() : null);
  // MODIFICA "una tantum" del coach per questo atleta e questa data → sostituisce la giornata
  const modOk = atleta ? _modApprovataDi(atleta.id, dataISO) : null;
  let sm = null;
  if (modOk) {
    sm = _sedutaDaMod(atleta, dataISO, modOk);
    if (!modOk.orig) return sm ? [_applicaSvolta(sm)] : [];   // modifiche vecchie (senza tipo d'origine): come prima
  }
  const wd = GG_ISO[wdIdx(dataISO)], out = [];
  const progP = _progPista(atleta), progL = _progPal(atleta);
  const pa = mesoAttivo(progP, dataISO, clamp);
  if (pa) (pa.m.giorni || []).forEach((g, gi) => { if (giornoSettEff(atleta, "pista", gi, g, pa.settIdx) === wd) { const s = generaSedutaPista(g, gi + 1, pa.settIdx, dataISO, pa.m, atleta, progP); if (s) out.push(_applicaSvolta(s)); } });
  const pl = mesoAttivo(progL, dataISO, clamp);
  if (pl) (pl.m.giorni || []).forEach((g, gi) => { if (giornoSettEff(atleta, "palestra", gi, g, pl.settIdx) === wd) { const s = generaSedutaPal(g, gi + 1, pl.settIdx, dataISO, pl.m, atleta); if (s) out.push(_applicaSvolta(s)); } });
  // "Modifica solo oggi": sostituisce SOLO la seduta del tipo modificato (pista o palestra). Prima sostituiva
  // tutta la giornata → modificando la pista spariva la palestra dello stesso giorno.
  if (modOk) { const altri = out.filter(s => s.tipo !== modOk.orig); return sm ? [_applicaSvolta(sm)].concat(altri) : altri; }
  return out;
}
// ── Modifiche seduta "una tantum" (per singola data), fatte dal COACH — solo quel giorno ──
// modGiorno[aid][data] = { tipo, giorno, righe, stato:"ok", orig } nel bundle (societa_dati).
function _modGiornoDi(aid, dataISO) { return (aid && DEMO.modGiorno && DEMO.modGiorno[aid] && DEMO.modGiorno[aid][dataISO]) || null; }
function _modApprovataDi(aid, dataISO) { const m = _modGiornoDi(aid, dataISO); return (m && m.stato === "ok") ? m : null; }
// costruisce la seduta dalla modifica: riusa i generatori (target/tempi/carichi) con indice giorno "alto" (900+n)
// così l'id è univoco, non c'è override e non collide con la seduta normale in cache.
function _sedutaDaMod(atleta, dataISO, mod) {
  if (!atleta || !mod || !mod.tipo) return null;
  const gioReale = Number(mod.giorno) || 1, gioN = 900 + gioReale;
  const g = { giornoSett: "", risc: {}, plio: [], settimane: [{ righe: (mod.righe || []), nota: "" }] };
  const meso = { focus: "✏️ Allenamento modificato" };
  let s = null;
  if (mod.tipo === "palestra") s = (typeof generaSedutaPal === "function") ? generaSedutaPal(g, gioN, 0, dataISO, meso, atleta) : null;
  else s = (typeof generaSedutaPista === "function") ? generaSedutaPista(g, gioN, 0, dataISO, meso, atleta, _progPista(atleta)) : null;
  if (s) { s.giorno = gioReale; s.daMod = true; }
  return s;
}
// righe grezze del programma (personale/madre + override) per un atleta, data e tipo — per pre-riempire la modifica
function righeGiornoAtleta(atleta, dataISO, tipo) {
  if (!atleta) return [];
  const wd = GG_ISO[wdIdx(dataISO)];
  const prog = tipo === "palestra" ? _progPal(atleta) : _progPista(atleta);
  const pa = mesoAttivo(prog, dataISO, false);
  if (!pa) return [];
  let righe = [];
  const _mi = (prog.mesocicli || []).indexOf(pa.m);
  (pa.m.giorni || []).forEach((g, gi) => {
    if (giornoSettEff(atleta, tipo, gi, g, pa.settIdx) !== wd) return;
    const sett = g.settimane && g.settimane[pa.settIdx];
    const r = overrideRighe(atleta, tipo, _mi, gi, pa.settIdx) || (sett && sett.righe) || [];
    if (r.length) righe = r;
  });
  return JSON.parse(JSON.stringify(righe || []));
}
// numero del giorno (1-based) del programma che cade in quella data, per un tipo — per l'etichetta della modifica
function giornoDataAtleta(atleta, dataISO, tipo) {
  if (!atleta) return 1;
  const wd = GG_ISO[wdIdx(dataISO)];
  const prog = tipo === "palestra" ? _progPal(atleta) : _progPista(atleta);
  const pa = mesoAttivo(prog, dataISO, false); if (!pa) return 1;
  let gio = 1;
  (pa.m.giorni || []).forEach((g, gi) => { if (giornoSettEff(atleta, tipo, gi, g, pa.settIdx) === wd) gio = gi + 1; });
  return gio;
}
// se per quel giorno esiste già una seduta_svolta (chiusa dall'atleta), rimetti i dati e marcala chiusa:
// così non risulta di nuovo "da compilare" dopo un reload e l'atleta rivede cosa aveva fatto.
function _svoltaDi(s) {
  const arr = (DEMO.seduteSvolte && DEMO.seduteSvolte[s.atletaId]) || [];
  return arr.find(sv => sv.data === s.dataISO && sv.tipo === s.tipo && (sv.giorno == null || sv.giorno === s.giorno)) || null;
}
// innesta i tempi presi col CRONOMETRO dall'allenatore (seduta "da confermare") nell'elemento giusto
// della seduta generata, SENZA chiuderla: l'atleta li controlla, mette durata+RPE e conferma.
function _applicaCrono(s) {
  if (!s || s.chiusa || s.tipo !== "pista") return;
  const arr = (DEMO.cronoDaConfermare && DEMO.cronoDaConfermare[s.atletaId]) || [];
  const cr = arr.find(c => c.data === s.dataISO && (c.giorno == null || s.giorno == null || c.giorno === s.giorno));
  if (!cr || !(cr.tempi || []).length) return;
  const cand = (s.elementi || []).filter(e => Array.isArray(e.tempi));   // blocchi a ripetute (hanno le caselle tempi)
  if (!cand.length) return;
  // ogni tempo porta con sé la DISTANZA e il NUMERO di ripetuta scelti al momento del rilevamento.
  // (retro-compat: i vecchi salvataggi sono numeri → distanza = cr.distanza, ripetuta = ordine).
  const norm = (cr.tempi || []).map((x, i) => (x && typeof x === "object")
    ? { t: Number(x.t), dist: Number(x.dist) || Number(cr.distanza) || 0, rip: Number(x.rip) || (i + 1) }
    : { t: Number(x), dist: Number(cr.distanza) || 0, rip: i + 1 });
  // raggruppo per distanza: ogni distanza va sul SUO blocco (così i 60 non finiscono sui 3000)
  const byDist = {};
  norm.forEach(o => { if (!(o.t > 0)) return; (byDist[o.dist] = byDist[o.dist] || []).push(o); });
  const usati = [];
  let applied = false;
  Object.keys(byDist).forEach(dk => {
    const dist = Number(dk), group = byDist[dk];
    let tgt = dist ? cand.find(e => Number(e.distanza) === dist && usati.indexOf(e) < 0) : null;
    if (!tgt) tgt = cand.filter(e => usati.indexOf(e) < 0).sort((a, b) => (Number(b.ripetute) || 0) - (Number(a.ripetute) || 0))[0];
    if (!tgt) return;
    usati.push(tgt);
    const maxRip = Math.max(Number(tgt.ripetute) || 0, group.length, ...group.map(o => o.rip || 0));
    const tempi = Array.isArray(tgt.tempi) ? tgt.tempi.slice(0, maxRip) : [];
    while (tempi.length < maxRip) tempi.push(null);
    group.forEach((o, i) => { const idx = (o.rip ? o.rip - 1 : i); if (idx >= 0 && idx < maxRip) tempi[idx] = o.t; });   // ogni tempo alla SUA ripetuta
    tgt.tempi = tempi; tgt.ripetute = maxRip;
    applied = true;
  });
  if (applied) { s.daConfermare = true; s.cronoContenuto = cr.contenuto || ""; }
}
function _applicaSvolta(s) {
  if (!s || s.chiusa) return s;                 // già chiusa in questa sessione (edit live): non toccare
  const sv = _svoltaDi(s);
  if (!sv) {
    if (typeof _applicaCrono === "function") _applicaCrono(s);   // base: tempi dal cronometro (da confermare)
    if (typeof applicaBozza === "function") applicaBozza(s);     // poi la bozza locale (modifiche in corso) ha la precedenza
    return s;
  }
  // seduta GIÀ salvata: vale quella. Una bozza locale rimasta (altro dispositivo, o di prima del salvataggio)
  // NON va più mescolata ai dati salvati: la scarto.
  if (typeof _rimuoviBozza === "function") _rimuoviBozza(s);
  s._bozzaApplicata = true;
  s.chiusa = true;
  if (sv.durata_min != null) s.durata = sv.durata_min;
  if (sv.rpe != null) s.rpe = sv.rpe;
  s.fastidi = !!sv.fastidi;
  const d = sv.dati || {};
  if (d.notaSessione) s.notaSessione = d.notaSessione;   // sensazioni dell'atleta su quella seduta
  // campi della seduta di corsa/bici/trail: vanno ripristinati, altrimenti riaprendo e richiudendo si perdevano
  if (d.fcReale) s.fcReale = d.fcReale;
  if (d.superficie) s.superficie = d.superficie;
  if (d.dPos != null) s.dPos = d.dPos;
  if (d.dNeg != null) s.dNeg = d.dNeg;
  if (d.notaPercorso) s.notaPercorso = d.notaPercorso;
  // dati dell'atleta sugli elementi giusti (per identità, poi posizione solo se compatibile)
  if (typeof _sovrapponiDati === "function") _sovrapponiDati(s, d);
  return s;
}

// la settimana (lun→dom) a partire da oggi + off settimane; ogni giorno con le sue sedute
function settimanaProgramma(off) {
  off = off || 0;
  const base = new Date(oggiISO() + "T00:00:00");
  const lunedi = new Date(base.getFullYear(), base.getMonth(), base.getDate() - wdIdx(oggiISO()) + off * 7);
  const giorni = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(lunedi.getFullYear(), lunedi.getMonth(), lunedi.getDate() + i), dataISO = isoDiData(d);
    giorni.push({ dataISO, wd: GG_ISO[i], nomeGiorno: GG_FULL[i], oggi: dataISO === oggiISO(), sedute: seduteDelGiorno(dataISO, false) });
  }
  return giorni;
}
// posizione nel programma madre oggi (per la card "Dove sei nel programma") — null se nessun mesociclo attivo
function posizioneProgramma() {
  const oggi = oggiISO();
  const a = (typeof atletaCorrente === "function") ? atletaCorrente() : null;
  const pa = mesoAttivo(_progPista(a), oggi, false) || mesoAttivo(_progPal(a), oggi, false);
  if (!pa) return null;
  const m = pa.m, tot = nSettDi(m), sett = pa.settIdx + 1;
  const inizio = new Date(m.inizio + "T00:00:00");
  const fine = new Date(inizio.getFullYear(), inizio.getMonth(), inizio.getDate() + (tot * 7 - 1));
  const fmt = d => d.getDate() + " " + MESI_FULL[d.getMonth()].slice(0, 3);
  return {
    titolo: m.ciclo || m.blocco || m.focus || "Programma in corso",
    sett, tot, dal: fmt(inizio), al: fmt(fine)
  };
}

// riepilogo breve di una seduta generata
function riepilogoSeduta(s) {
  if (s.tipo === "pista") return (s.elementi || []).map(e => {
    if (e.soloTesto) return e.contenuto || "lavoro";
    if (e.min != null) return `${e.min}′ ${e.mezzo || "continuo"}`;
    if (e.lanci != null || Array.isArray(e.misure)) return `${e.mezzo || "lanci"}${e.lanci ? " ×" + e.lanci : ""}`;
    if (e.salti) return `${e.contenuto || "salti"}${e.ripetute ? " ×" + e.ripetute : ""}`;   // prima: "6×0 m"
    if (e.seg || e.fk) return e.contenuto || (e.fk ? "fartlek" : "corsa a tratti");
    const d = (Number(e.distanza) > 0) ? e.distanza : (Array.isArray(e.distanze) ? e.distanze.join("-") : "");
    if (!d) return e.contenuto || (e.ripetute ? e.ripetute + " rip." : "lavoro");
    return /-/.test(String(d)) ? `${d} m` : `${e.ripetute ? e.ripetute + "×" : ""}${d} m`;
  }).join(" · ");
  return (s.esercizi || []).slice(0, 3).map(e => e.nome).join(" · ") + ((s.esercizi || []).length > 3 ? "…" : "");
}

// allinea un eventuale programma DEMO alla settimana reale del browser (solo per l'anteprima demo)
function allineaDemoProgramma() {
  const lunISO = (() => { const b = new Date(); const off = (b.getDay() + 6) % 7; const l = new Date(b.getFullYear(), b.getMonth(), b.getDate() - off); return isoDiData(l); })();
  [DEMO.pista, DEMO.palestra].forEach(root => {
    if (!root) return;
    const progs = root.mesocicli ? [root] : Object.keys(root).map(k => root[k]);
    progs.forEach(prog => ((prog && prog.mesocicli) || []).forEach(m => { if (m._demo) m.inizio = lunISO; }));
  });
}
