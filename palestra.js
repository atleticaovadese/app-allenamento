// Programma PALESTRA — editor delle sedute in sala (fedele al foglio Excel).
// Mesociclo → 3 giorni → N settimane (dal ciclo). Il coach scrive esercizio/serie/rep/%1RM/rec/TUT/VBT target;
// il PESO esce da solo dai massimali dell'atleta (peso = %1RM/100 × 1RM), volume(kg) = serie × rep × peso.
// Riusa dal file pista.js: pistaCicliPiano, cicloDaLen, isoLocale, nSettimaneMeso, isScaricoIdx.

function palRigaVuota() { return { esercizio: "", serie: "", rep: "", perc: "", rec: "", tut: "", vbt: "", peso: "", ss: "" }; }
// tendina "superset": — (nessuno) oppure una lettera A..F. Righe con la stessa lettera = stesso superset (si eseguono di fila).
function optSuperset(val) {
  const lettere = ["A", "B", "C", "D", "E", "F"];
  let h = `<option value="" ${!val ? "selected" : ""}>—</option>`;
  h += lettere.map(L => `<option value="${L}" ${String(val) === L ? "selected" : ""}>${L}</option>`).join("");
  return h;
}
// libreria esercizi sala in ordine alfabetico (condivisa: editor completo + Adatta)
function _eserciziSala() {
  return ((typeof LIBRERIE !== "undefined" && LIBRERIE.sala) ? LIBRERIE.sala.map(x => x.n) : [])
    .slice().sort((a, b) => String(a).localeCompare(String(b), "it", { sensitivity: "base" }));
}
// <option> della tendina esercizio: tutta la libreria + il valore già scelto (anche personalizzato) + "Altro"
function optEsercizioPal(val) {
  const esercizi = _eserciziSala(), esc = x => String(x).replace(/"/g, "&quot;");
  let h = `<option value="">—</option>`;
  if (val && esercizi.indexOf(val) < 0) h += `<option value="${esc(val)}" selected>${val}</option>`;
  h += esercizi.map(x => `<option value="${esc(x)}" ${String(val) === String(x) ? "selected" : ""}>${x}</option>`).join("");
  return h + `<option value="__altro__">✎ Altro (scrivi a mano)…</option>`;
}
function palSettVuota() { return { righe: [palRigaVuota()], nota: "" }; }
function palGiornoVuoto() { return { giornoSett: "", settimane: [palSettVuota(), palSettVuota(), palSettVuota(), palSettVuota()] }; }
function palMesoVuoto() { return { ciclo: "", blocco: "", inizio: "", focus: "", giorni: [palGiornoVuoto(), palGiornoVuoto(), palGiornoVuoto()] }; }

// programma palestra PER DISCIPLINA: DEMO.palestra = { vel:{...}, lanci:{...}, mezzo:{...} }
function _emptyPal() { return { atletaRif: "", mesocicli: [palMesoVuoto()] }; }
function palDi(g) {
  if (!DEMO.palestra || DEMO.palestra.mesocicli) {
    const old = (DEMO.palestra && DEMO.palestra.mesocicli) ? DEMO.palestra : null;
    DEMO.palestra = { vel: old || _emptyPal(), lanci: _emptyPal(), mezzo: _emptyPal() };
  }
  if (!DEMO.palestra[g]) DEMO.palestra[g] = _emptyPal();
  return DEMO.palestra[g];
}
function palestraInit() {
  // PROGRAMMA PERSONALE dell'atleta: dentro l'editor si lavora su una BOZZA (come il madre); fuori si legge il committed.
  if (S.progAtleta && DEMO.palAtleta && DEMO.palAtleta[S.progAtleta]) {
    if (S.vista === "palestra") {
      DEMO.draftPalAtleta = DEMO.draftPalAtleta || {};
      if (!DEMO.draftPalAtleta[S.progAtleta]) DEMO.draftPalAtleta[S.progAtleta] = JSON.parse(JSON.stringify(DEMO.palAtleta[S.progAtleta]));
      return DEMO.draftPalAtleta[S.progAtleta];
    }
    return DEMO.palAtleta[S.progAtleta];
  }
  const g = S.progGruppo || "vel";
  // MADRE: bozza solo dentro l'editor (S.vista "palestra"); fuori sempre il committed (gli atleti non vedono le bozze)
  if (S.vista === "palestra") {
    DEMO.draftPal = DEMO.draftPal || {};
    if (!DEMO.draftPal[g]) DEMO.draftPal[g] = JSON.parse(JSON.stringify(palDi(g)));
    return DEMO.draftPal[g];
  }
  return palDi(g);
}
function savePalestra() {
  // sia madre sia personale lavorano su BOZZA: nessun salvataggio finché non premi «💾 Salva programma».
}
function palGiornoCorrente() { return palestraInit().mesocicli[S.palMeso].giorni[S.palGiorno]; }

// massimale dell'atleta di riferimento per un esercizio (dalla scheda)
function massimaleDi(esercizio) {
  // programma PERSONALE: il massimale è quello dell'atleta stesso (non l'«atleta di riferimento» del madre)
  if (S.progAtleta && esercizio) { const ap = (DEMO.atleti || []).find(x => x.id === S.progAtleta); if (ap) return massimaleAtleta(ap, esercizio); }
  const p = palestraInit();
  if (!p.atletaRif || !esercizio) return null;
  const a = DEMO.atleti.find(x => x.id === p.atletaRif);
  if (!a || !a.scheda) return null;
  const rows = (a.scheda.massimali || []).filter(m => m[0] === esercizio && m[1] != null);
  if (!rows.length) return null;
  // usa il massimale PIÙ RECENTE (data ISO in fondo alla riga): dopo un test i pesi si ricalibrano da soli
  rows.sort((x, y) => (x[5] || "") < (y[5] || "") ? -1 : (x[5] || "") > (y[5] || "") ? 1 : 0);
  return Number(rows[rows.length - 1][1]);
}
function palPeso(r) {
  const rm = massimaleDi(r.esercizio);
  const pc = parseFloat(String(r.perc).replace(",", "."));
  if (rm != null && pc > 0) return Math.round(rm * pc / 100);   // dal massimale
  const man = parseFloat(String(r.peso).replace(",", "."));
  return isNaN(man) ? null : man;                                            // manuale (accessori senza massimale)
}

// --- PER ATLETA: il peso si calcola sul massimale del singolo atleta (accessori senza massimale → peso manuale del madre) ---
function massimaleAtleta(atleta, esercizio) {
  if (!atleta || !atleta.scheda || !esercizio) return null;
  const rows = (atleta.scheda.massimali || []).filter(m => m[0] === esercizio && m[1] != null);
  if (!rows.length) return null;
  rows.sort((x, y) => (x[5] || "") < (y[5] || "") ? -1 : (x[5] || "") > (y[5] || "") ? 1 : 0);
  return Number(rows[rows.length - 1][1]);   // il più recente
}
function palPesoAtleta(atleta, r) {
  const rm = massimaleAtleta(atleta, r.esercizio);
  const pc = parseFloat(String(r.perc).replace(",", "."));
  if (rm != null && pc > 0) return Math.round(rm * pc / 100);
  const man = parseFloat(String(r.peso).replace(",", "."));
  return isNaN(man) ? null : man;
}
function volumePalSett(sett) {
  return (sett.righe || []).reduce((t, r) => { const w = palPeso(r); return t + (Number(r.serie) || 0) * (Number(r.rep) || 0) * (w || 0); }, 0);
}
function palSettimaneDelGiorno(m, g) {
  const n = nSettimaneMeso(m);
  while (g.settimane.length < n) g.settimane.push(palSettVuota());
  g.settimane.forEach(s => { if (s.nota === undefined) s.nota = ""; });
  return g.settimane.slice(0, n);
}

// ---------- handlers ----------
function setPalTop(campo, val) { const p = palestraInit(); p[campo] = val; savePalestra(); disegna(); }
function setPalMeso(campo, val) {
  const m = palestraInit().mesocicli[S.palMeso];
  if (campo === "inizio" && m.inizio && val && val !== m.inizio && typeof _mesoSvolteCount === "function") {
    const n = _mesoSvolteCount(m, "palestra");
    if (n > 0 && typeof confirm === "function" &&
      !confirm(`⚠️ In questo mesociclo ci sono già ${n} allenament${n === 1 ? "o" : "i"} SVOLT${n === 1 ? "O" : "I"} (blocco dal ${m.inizio}).\n\nSe sposti la data d'inizio, questo blocco “passato” non si vedrà più sul calendario come programma.\nPer un blocco NUOVO usa il pulsante ＋ (crea un nuovo mesociclo) invece di riscrivere questo.\n\nCambiare comunque la data?`)) {
      disegna(); return;
    }
  }
  m[campo] = val; savePalestra(); disegna();
}
function setPalMesoVal(campo, val) { palestraInit().mesocicli[S.palMeso][campo] = val; savePalestra(); }
function setPalGiorno(campo, val) { palestraInit().mesocicli[S.palMeso].giorni[S.palGiorno][campo] = val; savePalestra(); disegna(); }
// copia tutto il contenuto del giorno palestra corrente su un altro giorno (la destinazione tiene il suo giorno-settimana)
function copiaGiornoPal(targetIdx) {
  targetIdx = Number(targetIdx);
  const m = palestraInit().mesocicli[S.palMeso];
  if (!m || isNaN(targetIdx) || targetIdx === S.palGiorno) return;
  const src = m.giorni[S.palGiorno], dst = m.giorni[targetIdx];
  if (!src || !dst) return;
  if (typeof _giornoNonVuoto === "function" && _giornoNonVuoto(dst) && typeof confirm === "function"
    && !confirm(`Copiare il Giorno ${S.palGiorno + 1} sul Giorno ${targetIdx + 1}?\nIl contenuto attuale del Giorno ${targetIdx + 1} verrà sostituito.`)) return;
  const clone = JSON.parse(JSON.stringify(src));
  clone.giornoSett = dst.giornoSett;
  m.giorni[targetIdx] = clone;
  savePalestra(); disegna();
  if (typeof alert === "function") alert(`✓ Giorno ${S.palGiorno + 1} copiato sul Giorno ${targetIdx + 1}. Ricordati di «Salva programma».`);
}
function setPalRiga(s, i, campo, val) { palestraInit().mesocicli[S.palMeso].giorni[S.palGiorno].settimane[s].righe[i][campo] = val; savePalestra(); disegna(); }
// esercizio dalla tendina: "__altro__" chiede un nome scritto a mano, altrimenti salva la voce scelta
function setPalEsercizio(s, i, val) {
  if (val === "__altro__") {
    const t = (typeof prompt === "function") ? prompt("Nome dell'esercizio (scrivilo a mano):", "") : "";
    if (t && t.trim()) setPalRiga(s, i, "esercizio", t.trim()); else disegna();   // annullato → torna alla tendina
    return;
  }
  setPalRiga(s, i, "esercizio", val);
}
function setPalRigaVal(s, i, campo, val) { palestraInit().mesocicli[S.palMeso].giorni[S.palGiorno].settimane[s].righe[i][campo] = val; savePalestra(); }
// PROGRAMMA PERSONALE — peso di riferimento in grigio (come in Adatta): 1) settimana precedente dello stesso
// giorno con un peso (scritto o da massimale); 2) quello che l'atleta ha sollevato le ultime volte.
function _palRifEditor(s, r) {
  if (!S.progAtleta || !r || !r.esercizio) return null;
  const a = (DEMO.atleti || []).find(x => x.id === S.progAtleta); if (!a) return null;
  const m = palestraInit().mesocicli[S.palMeso], g = m && m.giorni && m.giorni[S.palGiorno];
  for (let w = Number(s) - 1; w >= 0; w--) {
    const r0 = g && g.settimane && g.settimane[w] && (g.settimane[w].righe || []).find(x => x && x.esercizio === r.esercizio);
    if (r0) { const p = palPesoAtleta(a, r0); if (p != null) return p; }
  }
  return (typeof pesoRifAtleta === "function") ? pesoRifAtleta(a, r, (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10))) : null;
}
// − / ＋ sul peso (±2.5 kg): se vuoto parte dal grigio di riferimento, non da zero
function palStepPeso(s, i, delta) {
  const r = palestraInit().mesocicli[S.palMeso].giorni[S.palGiorno].settimane[s].righe[i]; if (!r) return;
  let cur = parseFloat(String(r.peso).replace(",", "."));
  if (isNaN(cur) || cur === 0) { const rif = _palRifEditor(s, r); cur = (rif != null && !isNaN(Number(rif))) ? Number(rif) : 0; }
  r.peso = String(Math.max(0, Math.round((cur + delta) * 2) / 2));
  savePalestra(); disegna();
}
// riempie DAVVERO i pesi vuoti della settimana (solo esercizi senza massimale) con i carichi dell'ultima volta
function palCaricaUltimi(s) {
  const sett = palestraInit().mesocicli[S.palMeso].giorni[S.palGiorno].settimane[s]; if (!sett) return;
  let n = 0;
  (sett.righe || []).forEach(r => {
    if (!r.esercizio || massimaleDi(r.esercizio) != null) return;
    if (r.peso != null && String(r.peso).trim() !== "") return;
    const rif = _palRifEditor(s, r);
    if (rif != null) { r.peso = String(rif); n++; }
  });
  savePalestra(); disegna();
  if (!n) alert("Nessun carico da riprendere: per questi esercizi l'atleta non ha ancora pesi registrati (o hanno già il peso / il massimale).");
}
// − / ＋ su serie o rep (passo ±1, minimo 1)
function palStepN(s, i, campo, delta) {
  const r = palestraInit().mesocicli[S.palMeso].giorni[S.palGiorno].settimane[s].righe[i];
  if (!r) return;
  const cur = parseInt(String(r[campo] == null ? "" : r[campo]).replace(/[^\d-]/g, ""), 10) || 0;
  r[campo] = String(Math.max(1, cur + delta));
  savePalestra(); disegna();
}
function palAddRiga(s) { palestraInit().mesocicli[S.palMeso].giorni[S.palGiorno].settimane[s].righe.push(palRigaVuota()); savePalestra(); disegna(); }
function palDelRiga(s, i) { const r = palestraInit().mesocicli[S.palMeso].giorni[S.palGiorno].settimane[s].righe; if (r.length > 1) r.splice(i, 1); savePalestra(); disegna(); }
// sposta una riga esercizio su (-1) o giù (+1) nella settimana s
function palSpostaRiga(s, i, dir) {
  const r = palestraInit().mesocicli[S.palMeso].giorni[S.palGiorno].settimane[s].righe;
  const j = i + dir;
  if (j < 0 || j >= r.length) return;
  const tmp = r[i]; r[i] = r[j]; r[j] = tmp;
  savePalestra(); disegna();
}
function palAddMeso() { palestraInit().mesocicli.push(palMesoVuoto()); S.palMeso = palestraInit().mesocicli.length - 1; S.palGiorno = 0; savePalestra(); disegna(); window.scrollTo(0, 0); }
// nuovo mesociclo = COPIA di quello mostrato (così si costruisce in fretta il blocco successivo). La data d'inizio si azzera.
function palCopiaMesoPrec() {
  const p = palestraInit(), mc = p.mesocicli || [];
  const src = mc[S.palMeso] || mc[mc.length - 1];
  if (!src) { palAddMeso(); return; }
  mc.push(_cloneMesoPerSuccessivo(src));   // 1ª settimana = ultima di carico del precedente (continuità 3+1/2+1/1+1…)
  S.palMeso = mc.length - 1; S.palGiorno = 0;
  savePalestra(); disegna(); window.scrollTo(0, 0);
}
// CANCELLA il mesociclo mostrato — con DOPPIA conferma (per rimediare a mesocicli aggiunti per sbaglio).
// Ne resta sempre almeno uno (vuoto): così l'editor non resta senza e sei "pronto a iniziare col Meso 1".
function palDelMeso() {
  const p = palestraInit(), mc = p.mesocicli || [];
  const i = S.palMeso, m = mc[i]; if (!m) return;
  const n = i + 1;
  if (typeof confirm === "function") {
    if (!confirm("Cancellare il Mesociclo " + n + " con tutto il suo contenuto?")) return;
    if (!confirm("Confermi DAVVERO? Il Mesociclo " + n + " verrà eliminato e non si può recuperare.")) return;
  }
  mc.splice(i, 1);
  if (!mc.length) mc.push(palMesoVuoto());   // ne resta sempre almeno uno: l'editor non può restare senza mesocicli
  if (S.palMeso >= mc.length) S.palMeso = mc.length - 1;
  S.palGiorno = 0;
  if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen();
  savePalestra(); disegna(); window.scrollTo(0, 0);
}
function selPalMeso(i) { S.palMeso = i; S.palGiorno = 0; disegna(); }   // cambia mesociclo restando dove sei
function selPalGiorno(i) { S.palGiorno = i; disegna(); }                // cambia giorno restando dove sei
function palAddGiorno() {
  const m = palestraInit().mesocicli[S.palMeso];
  if ((m.giorni || []).length >= 5) return;              // massimo 5 giorni a settimana
  m.giorni.push(palGiornoVuoto());
  S.palGiorno = m.giorni.length - 1;
  savePalestra(); disegna(); window.scrollTo(0, 0);
}
function palDelGiorno(i) {
  const m = palestraInit().mesocicli[S.palMeso];
  if ((m.giorni || []).length <= 1) return;              // ne resta almeno uno
  if (typeof confirm === "function" && !confirm(`Rimuovere il Giorno ${i + 1} e tutto il suo contenuto?`)) return;
  m.giorni.splice(i, 1);
  if (S.palGiorno >= m.giorni.length) S.palGiorno = m.giorni.length - 1;
  savePalestra(); disegna(); window.scrollTo(0, 0);
}
// tab dei giorni palestra: pulsanti + «＋» (fino a 5) + rimuovi il giorno corrente
function tabGiorniPal(m) {
  const n = (m.giorni || []).length;
  const tabs = m.giorni.map((_, i) => `<button class="${i === S.palGiorno ? "on" : ""}" onclick="selPalGiorno(${i})">Giorno ${i + 1}</button>`).join("");
  const add = n < 5 ? `<button onclick="palAddGiorno()" title="Aggiungi un giorno">＋</button>` : "";
  const del = n > 1 ? `<div style="margin:6px 0 11px"><button class="btn btn-2" style="width:auto;padding:6px 11px;font-size:12px" onclick="palDelGiorno(${S.palGiorno})">🗑 Rimuovi Giorno ${S.palGiorno + 1}</button></div>` : "";
  return `<div class="tabbar">${tabs}${add}</div>${del}`;
}

function setPalMesoDaPiano(idx) {
  if (idx === "") return;
  const c = pistaCicliPiano()[Number(idx)];
  if (!c) return;
  const m = palestraInit().mesocicli[S.palMeso];
  m.ciclo = c.ciclo; m.inizio = isoLocale(c.data);
  if (c.blocco && !m.blocco) m.blocco = c.blocco;
  savePalestra(); disegna();
}

// copia la settimana 1 sulle altre; sullo scarico dimezza il volume (rep al 50%, intensità invariata)
// applica la scelta della "finestrella" (= madre / = copia Settimana X) alla settimana `toWk` del giorno corrente
function palSettImposta(toWk, val) {
  if (!val) return;
  const m = palestraInit().mesocicli[S.palMeso], g = m.giorni[S.palGiorno], n = nSettimaneMeso(m);
  while (g.settimane.length < n) g.settimane.push(palSettVuota());
  const dst = g.settimane[toWk]; if (!dst) return;
  let src = null, nomeSrc = "";
  if (val === "madre") { src = (typeof _settMadre === "function") ? _settMadre("palestra", toWk) : null; nomeSrc = "programma madre"; if (!src) { alert("Il programma madre non ha questa settimana."); return; } }
  else if (val.indexOf("copy:") === 0) { src = g.settimane[Number(val.slice(5))]; nomeSrc = "Settimana " + (Number(val.slice(5)) + 1); }
  if (!src) return;
  const piena = (dst.righe || []).some(r => r && (r.esercizio || r.serie || r.rep || r.perc || r.peso));
  if (piena && typeof confirm === "function" && !confirm(`Sostituire la Settimana ${toWk + 1} con «${nomeSrc}»?\nIl contenuto attuale verrà sostituito.`)) return;
  dst.righe = (src.righe || []).map(r => (typeof _clonaRiga === "function" ? _clonaRiga(r) : { ...r }));
  dst.nota = src.nota || "";
  savePalestra(); disegna();
}
function palCopiaSettimana() {
  const m = palestraInit().mesocicli[S.palMeso], g = m.giorni[S.palGiorno], n = nSettimaneMeso(m);
  while (g.settimane.length < n) g.settimane.push(palSettVuota());
  const src = g.settimane[0];
  // le settimane 2…N già compilate vengono sovrascritte: chiedo prima (come le altre copie)
  const piene = g.settimane.slice(1, n).some(w => (w.righe || []).some(r => r && (r.esercizio || r.serie || r.rep || r.perc || r.peso)));
  if (piene && typeof confirm === "function" && !confirm("Copiare la Settimana 1 su tutte le altre?\nLe settimane già compilate verranno sostituite.")) return;
  for (let s = 1; s < n; s++) {
    const righe = (src.righe || []).map(r => (typeof _clonaRiga === "function" ? _clonaRiga(r) : { ...r }));
    if (isScaricoIdx(m, s)) { const f = scaricoFattore(m); righe.forEach(r => { const rp = Number(r.rep); if (rp > 0) r.rep = String(Math.max(1, Math.round(rp * f))); }); }
    g.settimane[s].righe = righe;
    g.settimane[s].nota = src.nota || "";
  }
  savePalestra(); disegna();
}

// progressione: copia la settimana precedente aumentando Volume (rep) o Intensità (%1RM) di pct%
function applicaProgrPal(s) {
  if (s < 1) return;
  const tSel = document.getElementById("pgpt-" + s), pSel = document.getElementById("pgpp-" + s);
  const tipo = tSel ? tSel.value : "volume", pct = parseFloat(pSel ? pSel.value : "5");
  const g = palGiornoCorrente(), prev = g.settimane[s - 1], cur = g.settimane[s];
  if (!prev || !(prev.righe || []).some(r => r.rep || r.perc)) { alert("Compila prima la settimana precedente."); return; }
  const f = 1 + pct / 100;
  const base = cur.righe || [];
  const curVuota = !base.some(r => r.rep || r.perc || r.esercizio);
  // il valore modificato si calcola dalla settimana precedente; l'ALTRA dimensione (e le modifiche già fatte) restano.
  // Abbinamento per NOME dell'esercizio (prima per posizione: un esercizio aggiunto solo in questa settimana
  // spariva, e con righe riordinate rep/% finivano sull'esercizio sbagliato).
  const clona = r => (typeof _clonaRiga === "function" ? _clonaRiga(r) : { ...r });
  const progredisci = (nr, pr) => {
    if (tipo === "volume") { const rp = Number(pr.rep); if (rp > 0) nr.rep = String(Math.max(1, Math.round(rp * f))); }
    else { const p = parseFloat(String(pr.perc).replace(",", ".")); if (p > 0) nr.perc = String(Math.min(100, Math.round((p + pct) * 10) / 10)); } // additiva: 80 + 2.5 = 82.5
    return nr;
  };
  if (curVuota) cur.righe = prev.righe.map(pr => progredisci(clona(pr), pr));
  else {
    const usati = [];
    const nomiBase = new Set(base.map(r => (r && r.esercizio) || "").filter(Boolean));
    const nuove = base.map((br, i) => {
      let j = prev.righe.findIndex((pr, k) => !usati[k] && pr && br && (pr.esercizio || "") && (pr.esercizio || "") === (br.esercizio || ""));
      // esercizio RINOMINATO/sostituito in questa settimana: riga alla stessa posizione, se il suo nome qui non c'è più
      if (j < 0 && prev.righe[i] && !usati[i] && !nomiBase.has(prev.righe[i].esercizio || "")) j = i;
      if (j < 0) return clona(br);              // esercizio solo di questa settimana: resta com'è
      usati[j] = true;
      return progredisci(clona(br), prev.righe[j]);
    });
    // settimana corrente più corta della precedente: completo con gli esercizi mancanti (come prima)
    prev.righe.forEach((pr, k) => { if (!usati[k] && k >= base.length && pr && pr.esercizio) nuove.push(progredisci(clona(pr), pr)); });
    cur.righe = nuove;
  }
  if (curVuota) cur.nota = prev.nota || "";
  savePalestra(); disegna();
}
// scarico: riduce il volume (rep) della settimana precedente della % scelta dal tecnico, intensità invariata
function applicaScaricoPal(s) {
  if (s < 1) return;
  const f = scaricoFattore(palestraInit().mesocicli[S.palMeso]);
  const g = palGiornoCorrente(), prev = g.settimane[s - 1], cur = g.settimane[s];
  if (!prev || !(prev.righe || []).some(r => r.rep)) { alert("Compila prima la settimana precedente."); return; }
  cur.righe = prev.righe.map(r => { const nr = (typeof _clonaRiga === "function" ? _clonaRiga(r) : { ...r }); const rp = Number(r.rep); if (rp > 0) nr.rep = String(Math.max(1, Math.round(rp * f))); return nr; });
  cur.nota = prev.nota || "";
  savePalestra(); disegna();
}

function apriNotaPal(s) {
  const sett = palGiornoCorrente().settimane[s];
  mostraFoglio(`
    <div class="foglio-top"><h3>Focus del giorno · Settimana ${s + 1}</h3>
      <button class="chiudi" onclick="chiudiNotaPal()" aria-label="Chiudi">✕</button></div>
    <p class="et" style="margin-bottom:8px">Scrivi cosa vuoi dall'atleta in questa seduta: compare come <b>«Obiettivi e focus di oggi»</b> nel suo allenamento.</p>
    <textarea rows="5" placeholder="Es. massima intenzione in salita, controllo in discesa..." oninput="setNotaPal(${s},this.value)">${(sett.nota || "").replace(/</g, "&lt;")}</textarea>`);
}
function setNotaPal(s, v) { palGiornoCorrente().settimane[s].nota = v; savePalestra(); }
function chiudiNotaPal() { chiudiScheda(); disegna(); }

// ---------- vista ----------
function vistaProgrammaPalestra() {
  if (S.progAtleta && typeof _gateProgAtleta === "function") { const gate = _gateProgAtleta("palestra"); if (gate) return gate; }
  const p = palestraInit();
  if (S.palMeso >= p.mesocicli.length) S.palMeso = 0;
  const m = p.mesocicli[S.palMeso];
  if (S.palGiorno >= m.giorni.length) S.palGiorno = 0;   // giorno fuori range (es. dopo aver ridotto i giorni)
  const g = m.giorni[S.palGiorno];
  const esercizi = ((typeof LIBRERIE !== "undefined" && LIBRERIE.sala) ? LIBRERIE.sala.map(x => x.n) : [])
    .slice().sort((a, b) => String(a).localeCompare(String(b), "it", { sensitivity: "base" }));   // ordine alfabetico
  const optSel = (val, arr) => arr.map(x => `<option value="${String(x).replace(/"/g, "&quot;")}" ${String(val) === String(x) ? "selected" : ""}>${x}</option>`).join("");
  // tendina esercizio: tutta la libreria + il valore già scelto (anche se personalizzato/non in libreria) + "Altro"
  const optEsercizio = (val) => {
    const inLib = esercizi.indexOf(val) >= 0;
    const esc = x => String(x).replace(/"/g, "&quot;");
    let h = `<option value="">—</option>`;
    if (val && !inLib) h += `<option value="${esc(val)}" selected>${val}</option>`;
    h += esercizi.map(x => `<option value="${esc(x)}" ${String(val) === String(x) ? "selected" : ""}>${x}</option>`).join("");
    h += `<option value="__altro__">✎ Altro (scrivi a mano)…</option>`;
    return h;
  };

  const testa = `
    <div class="card"><h3>Programma Palestra</h3>
      <p class="et" style="margin-top:2px">Scrivi esercizio, serie, rep, %1RM, TUT e velocità target: il <b>peso</b> esce da solo dai massimali dell'atleta (%1RM × 1RM). Il volume in kg è automatico.</p>
      <p class="et" style="margin-top:8px;color:var(--ambra,#e6a83c)">${S.progAtleta ? "⚠️ Programma <b>personale</b>: le modifiche valgono per l'atleta <b>solo dopo</b> «💾 Salva programma» qui in fondo." : "⚠️ Il programma <b>madre</b> vale per gli atleti <b>solo dopo</b> aver premuto «💾 Salva programma» qui in fondo."}</p></div>
    ${S.progAtleta ? "" : `<div class="card" style="border-color:rgba(240,168,60,.55)">
      <p class="et" style="margin:0;color:var(--ambra,#e6a83c)">⚠️ Questo è il <b>programma MADRE del gruppo</b>: le modifiche valgono per <b>TUTTI</b> gli atleti che lo seguono. Per cambiare <b>solo un atleta</b> scegli il suo nome qui sopra in «Programma per», oppure dal suo dettaglio «Adatta contenuto».</p></div>`}
    <div class="card">
      <label class="lab">Atleta di riferimento <span style="color:var(--txt3)">(solo per calcolare i pesi dai massimali — NON limita le modifiche a lui)</span></label>
      <select onchange="setPalTop('atletaRif',this.value)" style="margin-top:6px">
        <option value="">🎯 Programma madre (peso a mano)</option>${DEMO.atleti.map(a => `<option value="${a.id}" ${p.atletaRif === a.id ? "selected" : ""}>${a.nome}</option>`).join("")}</select>
      <p class="et" style="margin-top:8px">${p.atletaRif ? "Serve solo a <b>vedere i pesi</b> di " + (DEMO.atleti.find(x => x.id === p.atletaRif) || {}).nome + " dai suoi massimali. Le righe che scrivi qui restano del <b>madre</b> (tutti). Il peso usa l'<b>ultimo</b> massimale e si ricalibra dopo un test (Analisi → Stima 1RM)." : "Scegli un atleta per <b>vedere</b> i pesi calcolati dai suoi massimali (non cambia a chi è destinato il programma)."}</p>
    </div>`;

  const tabMeso = `<div class="tabbar">${p.mesocicli.map((_, i) =>
    `<button class="${i === S.palMeso ? "on" : ""}" onclick="selPalMeso(${i})">Meso ${i + 1}</button>`).join("")}
    <button onclick="palAddMeso()" title="Nuovo mesociclo vuoto">＋</button>
    <button onclick="palCopiaMesoPrec()" title="Nuovo mesociclo copiando quello mostrato">⧉ copia</button></div>
    <div style="margin:6px 0 11px"><button class="btn btn-2" style="width:auto;padding:6px 11px;font-size:12px;color:var(--rosso);border-color:rgba(255,107,107,.4)" onclick="palDelMeso()">🗑 Cancella Meso ${S.palMeso + 1}</button></div>`;

  const cicli = pistaCicliPiano();
  const nSett = nSettimaneMeso(m);
  const testaMeso = `${typeof _avvisoInizioMeso === "function" ? _avvisoInizioMeso(m) : ""}<div class="card">
      <label class="lab">Mesociclo dal Piano &amp; Picco</label>
      <select onchange="setPalMesoDaPiano(this.value)" style="margin-top:6px">
        <option value="">— scegli (o imposta a mano) —</option>
        ${cicli.map((c, i) => `<option value="${i}">Ciclo ${c.ciclo} · ${c.nWeeks} sett · dal ${c.data.getDate()} ${MESI_IT[c.data.getMonth()]}</option>`).join("")}
      </select>
      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Ciclo (carico+scarico)</label>
          <select onchange="setPalMeso('ciclo',this.value)" style="margin-top:6px"><option value="">—</option>${optSel(m.ciclo, (typeof CICLI !== "undefined" ? CICLI : []))}</select></div>
        <div><label class="lab">Inizio Sett. 1</label>
          <input type="date" value="${m.inizio || ""}" onchange="setPalMeso('inizio',this.value)" style="margin-top:6px"></div>
      </div>
      <div class="griglia2" style="margin-top:12px">
        <div><label class="lab">Blocco</label>
          <select onchange="setPalMeso('blocco',this.value)" style="margin-top:6px"><option value="">—</option>${optSel(m.blocco, (typeof BLOCCHI !== "undefined" ? BLOCCHI : []))}</select></div>
        <div><label class="lab">Focus mesociclo</label>
          <input value="${(m.focus || "").replace(/"/g, "&quot;")}" placeholder="Es. forza massima" oninput="setPalMesoVal('focus',this.value)" onchange="disegna()" style="margin-top:6px"></div>
      </div>
      <div style="margin-top:12px">${typeof selScaricoMeso === "function" ? selScaricoMeso(m, "setPalMeso") : ""}</div>
      <p class="et" style="margin-top:10px">${m.ciclo ? `<b style="color:var(--txt)">${nSett} settimane</b> (ciclo ${m.ciclo}) · l'ultima è di scarico (−${scaricoPctVal(m)}% volume)` : "Scegli un ciclo (o prendilo dal Piano & Picco) per sapere quante settimane sono e quale è lo scarico."}</p>
    </div>`;

  const tabGiorno = tabGiorniPal(m);

  const testaGiorno = `<div class="card">
      <label class="lab">Giorno della settimana</label>
      <select onchange="setPalGiorno('giornoSett',this.value)" style="margin-top:6px"><option value="">—</option>${optSel(g.giornoSett, ["lun", "mar", "mer", "gio", "ven", "sab", "dom"])}</select>
      <label class="lab" style="display:block;margin-top:12px">Riscaldamento</label>
      <button class="btn btn-2" style="margin-top:6px;text-align:left" onclick="apriRiscPista()">${riscRiassunto(g)}</button>
      <label class="lab" style="display:block;margin-top:12px">Pliometria / policoncorrenza</label>
      <button class="btn btn-2" style="margin-top:6px;text-align:left" onclick="apriPlio()">${plioRiassunto(g)}</button>
      <label class="lab" style="display:block;margin-top:12px">Core stability</label>
      <button class="btn btn-2" style="margin-top:6px;text-align:left" onclick="apriCore()">${coreRiassunto(g)}</button>
      <label class="lab" style="display:block;margin-top:12px">Esercizi speciali</label>
      <button class="btn btn-2" style="margin-top:6px;text-align:left" onclick="apriSpeciali()">${specialiRiassunto(g)}</button>
      ${typeof _selCopiaGiorno === "function" ? _selCopiaGiorno(m.giorni, S.palGiorno, "copiaGiornoPal") : ""}
    </div>`;

  const listaSett = palSettimaneDelGiorno(m, g);
  const copiaBtn = listaSett.length > 1
    ? `<button class="btn btn-2" style="margin-bottom:11px" onclick="palCopiaSettimana()">⧉ Copia settimana 1 sulle altre${m.ciclo && m.ciclo !== "1" ? ` (scarico −${scaricoPctVal(m)}% auto)` : ""}</button>`
    : "";

  const settimane = listaSett.map((sett, s) => {
    const scar = isScaricoIdx(m, s);
    const nota = (sett.nota || "").trim();
    const righe = sett.righe.map((r, i) => {
      const rm = massimaleDi(r.esercizio);
      const w = palPeso(r);
      // programma PERSONALE senza massimale e senza peso scritto → grigio "~kg" = carico dell'ultima volta (come in Adatta)
      const vuoto = r.peso == null || String(r.peso).trim() === "";
      const rif = (S.progAtleta && rm == null && vuoto) ? _palRifEditor(s, r) : null;
      const wEff = w != null ? w : rif;
      const vol = (Number(r.serie) || 0) * (Number(r.rep) || 0) * (wEff || 0);
      const pesoCell = rm != null
        ? `<td class="pauto"${S.progAtleta ? ` title="dal massimale dell'atleta: ${rm} kg"` : ""}>${w != null ? w : "—"}</td>`
        : (S.progAtleta && typeof _stepCell === "function")
          ? `<td title="${rif != null ? "Grigio = carico dell'ultima volta (" + rif + " kg): l'atleta lo trova già in seduta. Scrivi per cambiarlo." : ""}">${_stepCell(r.peso, rif != null ? "~" + rif : "kg", "palStepPeso(" + s + "," + i + ",-2.5)", "palStepPeso(" + s + "," + i + ",2.5)", "setPalRigaVal(" + s + "," + i + ",'peso',this.value)", "50px")}</td>`
          : `<td><input inputmode="numeric" value="${r.peso || ""}" placeholder="kg" oninput="setPalRigaVal(${s},${i},'peso',this.value)" onchange="disegna()" style="min-width:56px"></td>`;
      return `<tr>
        <td>${_campoEsercizio(r.esercizio, "dl-pal", "setPalEsercizio(" + s + "," + i + ",this.value)", "min-width:150px")}</td>
        <td><select onchange="setPalRiga(${s},${i},'ss',this.value)" style="min-width:48px;padding:7px 4px" title="Superset: stessa lettera = esercizi da fare di fila">${optSuperset(r.ss)}</select></td>
        <td>${typeof _stepCell === "function" ? _stepCell(r.serie, "s", "palStepN(" + s + "," + i + ",'serie',-1)", "palStepN(" + s + "," + i + ",'serie',1)", "setPalRigaVal(" + s + "," + i + ",'serie',this.value)", "34px") : `<input inputmode="numeric" value="${r.serie || ""}" placeholder="s" oninput="setPalRigaVal(${s},${i},'serie',this.value)" onchange="disegna()" style="min-width:48px">`}</td>
        <td>${typeof _stepCell === "function" ? _stepCell(r.rep, "r", "palStepN(" + s + "," + i + ",'rep',-1)", "palStepN(" + s + "," + i + ",'rep',1)", "setPalRigaVal(" + s + "," + i + ",'rep',this.value)", "34px") : `<input inputmode="numeric" value="${r.rep || ""}" placeholder="r" oninput="setPalRigaVal(${s},${i},'rep',this.value)" onchange="disegna()" style="min-width:48px">`}</td>
        <td><input inputmode="decimal" value="${r.perc || ""}" placeholder="%" oninput="setPalRigaVal(${s},${i},'perc',this.value)" onchange="disegna()" style="min-width:48px"></td>
        <td><input value="${(r.rec || "").replace(/"/g, "&quot;")}" placeholder="rec" oninput="setPalRigaVal(${s},${i},'rec',this.value)" style="min-width:64px"></td>
        <td><input value="${(r.tut || "").replace(/"/g, "&quot;")}" placeholder="TUT" oninput="setPalRigaVal(${s},${i},'tut',this.value)" style="min-width:64px"></td>
        <td><input inputmode="decimal" value="${r.vbt || ""}" placeholder="m/s" oninput="setPalRigaVal(${s},${i},'vbt',this.value)" style="min-width:56px"></td>
        ${pesoCell}
        <td class="pauto">${vol ? (w == null && rif != null ? "~" : "") + vol.toLocaleString("it-IT") : "—"}</td>
        <td><div style="display:flex;gap:3px;align-items:center">
          <button class="btn btn-2" ${i === 0 ? "disabled" : ""} style="width:auto;padding:3px 7px;font-size:12px${i === 0 ? ";opacity:.35" : ""}" onclick="palSpostaRiga(${s},${i},-1)" title="Sposta su" aria-label="Sposta su">▲</button>
          <button class="btn btn-2" ${i === sett.righe.length - 1 ? "disabled" : ""} style="width:auto;padding:3px 7px;font-size:12px${i === sett.righe.length - 1 ? ";opacity:.35" : ""}" onclick="palSpostaRiga(${s},${i},1)" title="Sposta giù" aria-label="Sposta giù">▼</button>
          <button class="chiudi" style="font-size:14px" onclick="palDelRiga(${s},${i})" aria-label="Rimuovi">✕</button>
        </div></td>
      </tr>`;
    }).join("");
    return `<div class="card"${scar ? ' style="border-color:rgba(240,168,60,.55);background:rgba(240,168,60,.08)"' : ""}>
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
        <p style="font-weight:600;font-size:13px;margin:0">Settimana ${s + 1}</p>
        ${scar ? `<span class="pill p-giallo">scarico · −${scaricoPctVal(m)}% vol</span>` : ""}
        ${typeof _finestrellaSett === "function" ? _finestrellaSett("pal", s, listaSett.length) : ""}
      </div>
      <div class="p-scroll"><table class="ptab pista-w">
        <thead><tr><th>Esercizio</th><th>SS</th><th>Serie</th><th>Rep</th><th>%1RM</th><th>Rec</th><th>TUT</th><th>VBT tgt</th><th>Peso (kg)</th><th>Vol (kg)</th><th></th></tr></thead>
        <tbody>${righe}</tbody>
      </table></div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-2" style="width:auto;padding:8px 14px" onclick="palAddRiga(${s})">＋ esercizio</button>
          ${S.progAtleta ? `<button class="btn btn-2" style="width:auto;padding:8px 12px" onclick="palCaricaUltimi(${s})" title="Scrive nei pesi vuoti (esercizi senza massimale) i carichi che l'atleta ha usato le ultime volte">⤓ Carichi ultima volta</button>` : ""}
        </div>
        <span class="et">Volume: <b style="color:var(--verde);font-size:14px">${volumePalSett(sett).toLocaleString("it-IT")} kg</b></span>
      </div>
      ${s === 0 ? `<p class="et" style="margin-top:6px">🔗 <b>SS</b> = superset: dai la <b>stessa lettera</b> (A, B…) a due o più esercizi vicini e l'atleta li vedrà raggruppati, da fare uno dietro l'altro.</p>` : ""}
      ${s > 0 && !scar ? `<div style="display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap">
        <span class="et" style="margin:0">↑ da sett. ${s}:</span>
        <select id="pgpt-${s}" onchange="progSwitch('pgpt-${s}','pgpp-${s}')" style="padding:7px 8px;width:auto;flex:none"><option value="volume">Volume</option><option value="intensita">Intensità</option></select>
        <select id="pgpp-${s}" style="padding:7px 8px;width:auto;flex:none">${(typeof PROG_VOL !== "undefined" ? PROG_VOL : [5, 10, 15, 20, 30, 40]).map(o => `<option>${o}</option>`).join("")}</select>
        <button class="btn btn-2" style="width:auto;padding:7px 12px" onclick="applicaProgrPal(${s})">+% applica</button>
      </div>` : ""}
      ${s > 0 && scar ? `<button class="btn btn-2" style="margin-top:8px" onclick="applicaScaricoPal(${s})">⬇ Scarico: volume −${scaricoPctVal(m)}% dalla sett. ${s}</button>` : ""}
      <button class="btn btn-2" style="margin-top:8px;text-align:left;font-size:13px" onclick="apriNotaPal(${s})">📋 ${nota ? "Focus: " + (nota.length > 42 ? nota.slice(0, 42) + "…" : nota) : "Focus del giorno (lo vede l'atleta)"}</button>
    </div>`;
  }).join("");

  const dlPal = (typeof _datalistEsercizi === "function") ? _datalistEsercizi("dl-pal", _eserciziSala()) : "";
  const estendiPersonali = !S.progAtleta ? `<div class="card" style="border-color:rgba(77,154,255,.4)">
      <p class="et" style="margin:0 0 8px">Alcuni atleti hanno un <b>programma personale</b> e NON prendono in automatico i mesocicli del madre. Con questo tasto copi <b>il mesociclo mostrato</b> nei loro programmi — <b>scegli tu quali atleti</b> includere — es. un atleta col meso precedente modificato riparte col madre uguale agli altri.</p>
      <button class="btn btn-2" style="width:auto;padding:8px 14px" onclick="palEstendiAiPersonali()">📥 Estendi questo mesociclo agli atleti con programma personale</button>
    </div>` : "";
  return (typeof selettoreProgGruppo === "function" ? selettoreProgGruppo() : "") + (typeof _barraLock === "function" ? _barraLock() : "") + tabMeso + _lk(testa + testaMeso + estendiPersonali + (typeof _cardCopiaMesoDaAtleta === "function" ? _cardCopiaMesoDaAtleta("palestra") : "") + tabGiorno + testaGiorno + copiaBtn + settimane + dlPal) + (typeof _barraSalvaMadre === "function" ? _barraSalvaMadre("palestra") : "");
}
