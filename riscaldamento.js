// Creazione e modifica delle routine di riscaldamento (lato allenatore).
// Le routine stanno in DEMO.schede: {nome: [esercizio+dose, ...]}. L'atleta le usa nella seduta.

function vistaRiscaldamento() {
  if (S.routineEdit) return editorRoutine();
  if (S.esercizioEdit) return editorEsercizio();
  const nomi = Object.keys(DEMO.schede);
  let h = `<div class="card"><h3>Riscaldamento</h3>
      <p class="et" style="margin-top:2px">Crea le routine e aggiungi esercizi nuovi. L'atleta le trova nella sua seduta e, toccando un esercizio, ne vede il video.</p></div>
    <div style="display:flex;gap:8px;margin-bottom:12px">
      <button class="btn" style="flex:1" onclick="nuovaRoutine()">＋ Nuova routine</button>
      <button class="btn btn-2" style="flex:1" onclick="nuovoEsercizio()">＋ Nuovo esercizio</button>
    </div>`;
  h += nomi.map((n, i) => `<div class="lib-row" onclick="modificaRoutine(${i})">
      <div style="flex:1;min-width:0"><div style="font-weight:500">${n}</div>
        <div class="et" style="margin-top:1px">${DEMO.schede[n].length} esercizi</div></div>
      <span class="freccia">›</span></div>`).join("");
  const nomiCore = Object.keys(DEMO.coreRoutine || {});
  if (nomiCore.length) h += `<p class="sez">🧱 Routine di core</p>` + nomiCore.map((n, i) => `<div class="lib-row" onclick="modificaRoutineCore(${i})">
      <div style="flex:1;min-width:0"><div style="font-weight:500">${n}</div>
        <div class="et" style="margin-top:1px">${DEMO.coreRoutine[n].length} esercizi · core</div></div>
      <span class="freccia">›</span></div>`).join("");
  return h;
}
// apre una routine di CORE (store a parte, con parametri serie/q) nell'editor routine
function modificaRoutineCore(i) {
  const nome = Object.keys(DEMO.coreRoutine || {})[i]; if (!nome) return;
  const rows = DEMO.coreRoutine[nome] || [];
  S.routineEdit = { nome: nome, voci: rows.map(x => x.es), orig: nome, origCore: true, tipo: "Core" };
  disegna(); window.scrollTo(0, 0);
}

// ---------- nuovo esercizio (non arriva dall'Excel) ----------
function nuovoEsercizio() { S.esercizioEdit = { lib: "mobilita", g: "", n: "", m: "", cue: "", v: "" }; disegna(); window.scrollTo(0, 0); }

function editorEsercizio() {
  const e = S.esercizioEdit;
  const libs = [["mobilita", "Mobilità"], ["sala", "Sala (palestra)"], ["pliometria", "Pliometria"]];
  return `<button class="indietro" onclick="annullaEsercizio()">‹ Indietro</button>
    <div class="card"><h3>Nuovo esercizio</h3>
      <p class="et" style="margin-top:2px">Aggiungi un esercizio tuo, non presente nell'Excel. Finisce nella libreria scelta ed è subito usabile nelle routine.</p></div>
    <div class="card">
      <label class="lab">In quale libreria</label>
      <select onchange="S.esercizioEdit.lib=this.value" style="margin-top:6px">
        ${libs.map(([k, l]) => `<option value="${k}" ${e.lib === k ? "selected" : ""}>${l}</option>`).join("")}
      </select>

      <label class="lab" style="display:block;margin-top:12px">Nome esercizio</label>
      <input value="${(e.n || "").replace(/"/g, "&quot;")}" placeholder="Es. Wall drill a parete"
        oninput="S.esercizioEdit.n=this.value" style="margin-top:6px">

      <label class="lab" style="display:block;margin-top:12px">Distretto / zona / gruppo <span style="color:var(--txt3)">(opz.)</span></label>
      <input value="${(e.g || "").replace(/"/g, "&quot;")}" placeholder="Es. Caviglia"
        oninput="S.esercizioEdit.g=this.value" style="margin-top:6px">

      <label class="lab" style="display:block;margin-top:12px">Muscoli / a cosa serve</label>
      <input value="${(e.m || "").replace(/"/g, "&quot;")}" placeholder="Es. polpaccio, stiffness caviglia"
        oninput="S.esercizioEdit.m=this.value" style="margin-top:6px">

      <label class="lab" style="display:block;margin-top:12px">Indicazioni (come si esegue)</label>
      <textarea rows="3" placeholder="Descrizione breve..."
        oninput="S.esercizioEdit.cue=this.value" style="margin-top:6px">${e.cue || ""}</textarea>

      <label class="lab" style="display:block;margin-top:12px">Link YouTube</label>
      <input value="${(e.v || "").replace(/"/g, "&quot;")}" placeholder="https://youtu.be/..."
        oninput="S.esercizioEdit.v=this.value" style="margin-top:6px">
    </div>
    <button class="btn" onclick="salvaEsercizio()">Salva esercizio</button>`;
}
function annullaEsercizio() { S.esercizioEdit = null; disegna(); window.scrollTo(0, 0); }
function salvaEsercizio() {
  const e = S.esercizioEdit;
  if (!(e.n || "").trim()) { alert("Scrivi almeno il nome dell'esercizio."); return; }
  aggiungiEsercizioCustom(e.lib, {
    g: (e.g || "").trim(), n: e.n.trim(), m: (e.m || "").trim(),
    cue: (e.cue || "").trim(), v: (e.v || "").trim()
  });
  S.esercizioEdit = null; disegna(); window.scrollTo(0, 0);
  alert("Esercizio aggiunto alla libreria. ✓");
}

const RISC_TIPI = ["Attivazione", "Mobilità", "Andature", "Ostacoli", "Core"];

// Esercizi disponibili per tipo, RAGGRUPPATI: [{cat, items:[{n,v}]}] → la tendina usa gli <optgroup>.
function eserciziTipo(tipo) {
  const V = LIBRERIE.video || [];
  const cat = n => (V.find(c => c.cat === n) || { items: [] }).items;
  if (tipo === "Attivazione")
    return [{ cat: "Glutei e femorali", items: cat("Glutei e femorali") }];   // solo glutei e femorali
  if (tipo === "Mobilità") {
    const zone = [];   // mobilità divisa per zona del corpo (compresi i TAM)
    (LIBRERIE.mobilita || []).forEach(x => {
      let z = zone.find(g => g.cat === (x.g || "Mobilità"));
      if (!z) { z = { cat: x.g || "Mobilità", items: [] }; zone.push(z); }
      z.items.push({ n: x.n, v: x.v });
    });
    zone.push({ cat: "Mobility drills", items: cat("Mobility drills") });
    return zone.filter(g => g.items.length);
  }
  if (tipo === "Andature") {   // tutti i video della Libreria Video, divisi per categoria (named first)
    const ordine = ["Mobility drills", "Basic taps (piedi e caviglia)", "Running drills (andature)", "Starting point"];
    const nomi = ordine.concat(V.map(c => c.cat).filter(n => ordine.indexOf(n) < 0));
    return nomi.map(n => ({ cat: n, items: cat(n) })).filter(g => g.items.length);
  }
  if (tipo === "Ostacoli")
    return [{ cat: "Ostacoli", items: cat("Ostacoli") }];
  // (helper di ordinamento definiti sotto: ordinaVociRisc / _normalizzaOrdineRisc)
  if (tipo === "Core") {   // esercizi di core (dalla libreria sala, gruppi "CORE…"), raggruppati per zona
    const voci = (typeof _coreLibVoci === "function") ? _coreLibVoci() : [];
    const zone = [];
    voci.forEach(x => { let z = zone.find(g => g.cat === (x.g || "Core")); if (!z) { z = { cat: x.g || "Core", items: [] }; zone.push(z); } z.items.push({ n: x.n, v: x.v }); });
    return zone.filter(g => g.items.length);
  }
  return [];
}

// ordina le voci di una routine secondo l'ordine delle categorie del suo tipo (lo stesso del selettore):
// es. Andature → Mobility drills · Basic taps · Running drills · Starting point. Le voci scritte a mano
// (non presenti in libreria) restano in fondo, nell'ordine in cui sono state inserite.
function ordinaVociRisc(voci, tipo) {
  const arr = Array.isArray(voci) ? voci.slice() : [];
  if (arr.length < 2 || typeof eserciziTipo !== "function") return arr;
  let gruppi = [];
  try { gruppi = eserciziTipo(tipo) || []; } catch (e) { return arr; }
  const rank = {};
  gruppi.forEach((g, ci) => (g.items || []).forEach((it, ii) => { if (rank[it.n] === undefined) rank[it.n] = ci * 1000 + ii; }));
  const rk = v => {
    if (rank[v] !== undefined) return rank[v];
    let best = 1e9;   // voce con dose attaccata o scritta a mano: match per prefisso, altrimenti in fondo
    Object.keys(rank).forEach(n => { if (String(v).indexOf(n) === 0 && rank[n] < best) best = rank[n]; });
    return best;
  };
  return arr.map((v, i) => ({ v, i, r: rk(v) })).sort((a, b) => (a.r - b.r) || (a.i - b.i)).map(o => o.v);
}
// riordina IN MEMORIA tutte le routine salvate (chiamata quando si carica il bundle): le andature già
// create si vedono subito in ordine, senza riscrivere nulla sul DB (si persiste al prossimo salvataggio).
function _normalizzaOrdineRisc() {
  if (!DEMO || !DEMO.schede) return;
  const tipi = DEMO.schedeTipo || {};
  Object.keys(DEMO.schede).forEach(n => {
    if (Array.isArray(DEMO.schede[n])) DEMO.schede[n] = ordinaVociRisc(DEMO.schede[n], tipi[n] || "Attivazione");
  });
}

function nuovaRoutine() { S.routineEdit = { nome: "", voci: [], orig: null, tipo: "Attivazione" }; disegna(); window.scrollTo(0, 0); }
function modificaRoutine(i) {
  const n = Object.keys(DEMO.schede)[i];
  S.routineEdit = { nome: n, voci: [...DEMO.schede[n]], orig: n, tipo: (DEMO.schedeTipo && DEMO.schedeTipo[n]) || "Attivazione" };
  disegna(); window.scrollTo(0, 0);
}

function editorRoutine() {
  const r = S.routineEdit;
  const gruppi = eserciziTipo(r.tipo);
  const nTot = gruppi.reduce((s, g) => s + g.items.length, 0);
  return `<button class="indietro" onclick="annullaRoutine()">‹ Indietro</button>
    <div class="card">
      <label class="lab">Nome della routine</label>
      <input value="${(r.nome || "").replace(/"/g, "&quot;")}" placeholder="Es. Attivazione sprint"
        oninput="S.routineEdit.nome=this.value" style="margin-top:6px">
    </div>
    <div class="card">
      <p class="et" style="margin-bottom:6px">Esercizi della routine (${r.voci.length})</p>
      ${r.voci.length
        ? r.voci.map((v, i) => `<div class="riga"><span>${v}</span>
            <button class="chiudi" onclick="rimuoviVoce(${i})" aria-label="Rimuovi">✕</button></div>`).join("")
        : `<p class="et" style="margin-top:6px">Ancora nessun esercizio: aggiungline qui sotto.</p>`}

      <p class="et" style="margin-top:16px;margin-bottom:6px">Aggiungi dalle librerie</p>
      <label class="lab">Tipo</label>
      <div class="segm" style="margin:6px 0 10px">
        ${RISC_TIPI.map(t => `<button class="${r.tipo === t ? "on" : ""}" onclick="setTipoRisc('${t}')">${t}</button>`).join("")}
      </div>
      <label class="lab">Esercizi di «${r.tipo}» (${nTot}) — spunta quelli che vuoi</label>
      <div style="display:flex;gap:8px;margin:6px 0 2px">
        <button class="btn btn-2" style="width:auto;padding:6px 10px;font-size:12px" onclick="rcTutti(true)">Seleziona tutti</button>
        <button class="btn btn-2" style="width:auto;padding:6px 10px;font-size:12px" onclick="rcTutti(false)">Nessuno</button>
      </div>
      <div style="max-height:320px;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:4px 10px">
        ${nTot ? _checklistRisc(gruppi, r.voci) : `<p class="et" style="margin:8px 2px">Nessun esercizio in questo tipo.</p>`}
      </div>
      <button class="btn" style="margin-top:10px" onclick="aggiungiSelezionati()">＋ Aggiungi i selezionati</button>

      <p class="et" style="margin-top:14px;margin-bottom:6px">Oppure scrivi a mano</p>
      <div style="display:flex;gap:8px">
        <input id="nuovaVoce" placeholder="Esercizio + dose libero" style="flex:1"
          onkeydown="if(event.key==='Enter'){aggiungiVoce();}">
        <button class="btn btn-2" style="width:auto;padding:0 16px" onclick="aggiungiVoce()">＋</button>
      </div>
    </div>
    <button class="btn" onclick="salvaRoutine()">Salva routine</button>
    ${r.orig ? `<button class="btn btn-2" style="margin-top:8px" onclick="eliminaRoutine()">Elimina routine</button>` : ""}`;
}

// lista a caselle degli esercizi di un tipo, raggruppati per categoria (quelli già in routine: spuntati e disabilitati)
function _checklistRisc(gruppi, voci) {
  const giaIn = nome => (voci || []).some(v => v === nome || String(v).indexOf(nome) === 0);
  return gruppi.map(g => {
    const items = g.items.map(x => {
      const gia = giaIn(x.n);
      const nm = String(x.n).replace(/"/g, "&quot;");
      return `<label style="display:flex;align-items:center;gap:10px;padding:7px 2px;border-bottom:1px solid var(--line)${gia ? ";opacity:.5" : ""}">`
        + `<input type="checkbox" class="rcEx" value="${nm}" ${gia ? "disabled checked" : ""} style="width:18px;height:18px;flex:none">`
        + `<span>${x.n}${gia ? ' <span class="et">· già in routine</span>' : ""}</span></label>`;
    }).join("");
    return `<p class="et" style="margin:10px 0 2px;color:var(--txt3)">${g.cat}</p>${items}`;
  }).join("");
}
function setTipoRisc(t) { S.routineEdit.tipo = t; disegna(); }
function aggiungiDaTipo() {
  const sel = document.getElementById("esSel");
  const nome = sel ? sel.value : "";
  const dose = ((document.getElementById("doseEs") || {}).value || "").trim();
  if (nome) { S.routineEdit.voci.push(dose ? nome + " " + dose : nome); disegna(); }
}
// seleziona/deseleziona tutte le caselle della lista esercizi (escluse quelle già in routine, disabilitate)
function rcTutti(v) { document.querySelectorAll(".rcEx:not(:disabled)").forEach(c => { c.checked = v; }); }
// aggiunge in un colpo solo TUTTI gli esercizi spuntati (metodo veloce)
function aggiungiSelezionati() {
  const sel = Array.from(document.querySelectorAll(".rcEx:checked:not(:disabled)")).map(c => c.value);
  if (!sel.length) { alert("Spunta almeno un esercizio."); return; }
  const r = S.routineEdit;
  sel.forEach(n => { if (!r.voci.some(v => v === n || String(v).indexOf(n) === 0)) r.voci.push(n); });
  r.voci = ordinaVociRisc(r.voci, r.tipo);   // mostra subito gli esercizi in ordine di categoria
  disegna(); window.scrollTo(0, 0);
}
function aggiungiVoce() {
  const el = document.getElementById("nuovaVoce");
  const v = (el && el.value || "").trim();
  if (v) { S.routineEdit.voci.push(v); disegna(); }
}
function rimuoviVoce(i) { S.routineEdit.voci.splice(i, 1); disegna(); }
function annullaRoutine() { S.routineEdit = null; disegna(); window.scrollTo(0, 0); }

function salvaRoutine() {
  const r = S.routineEdit, nome = (r.nome || "").trim();
  if (!nome) { alert("Dai un nome alla routine."); return; }
  if (!r.voci.length) { alert("Aggiungi almeno un esercizio."); return; }
  // un'ALTRA routine con lo stesso nome verrebbe sovrascritta senza avviso: chiedo
  const versoCore = r.tipo === "Core";
  const stessaRoutine = r.orig === nome && !!r.origCore === versoCore;
  const esiste = versoCore ? !!(DEMO.coreRoutine && DEMO.coreRoutine[nome]) : !!(DEMO.schede && DEMO.schede[nome]);
  if (esiste && !stessaRoutine && !confirm(`Esiste già una routine chiamata «${nome}».\nSostituirla con questa?`)) return;
  // cambio di Tipo tra Core e gli altri: la routine cambia "cassetto" → tolgo la vecchia copia (prima restava doppia)
  if (r.orig && !!r.origCore !== versoCore) {
    if (r.origCore) { if (DEMO.coreRoutine) delete DEMO.coreRoutine[r.orig]; }
    else { delete DEMO.schede[r.orig]; if (DEMO.schedeTipo) delete DEMO.schedeTipo[r.orig]; }
  }
  // ROUTINE DI CORE: va nello store delle routine core (DEMO.coreRoutine), con righe {es,serie,q,modo,rec}.
  // Preserva i parametri (serie/q/modo/rec) degli esercizi invariati (match per nome); i nuovi partono vuoti.
  if (r.tipo === "Core") {
    DEMO.coreRoutine = DEMO.coreRoutine || {};
    const prev = (r.origCore && DEMO.coreRoutine[r.orig]) ? DEMO.coreRoutine[r.orig] : [];
    const byName = {}; prev.forEach(x => { byName[x.es] = x; });
    const rows = r.voci.map(v => { const n = String(v).trim(); return byName[n] ? byName[n] : { es: n, serie: "", q: "", modo: "rip", rec: "" }; });
    if (r.origCore && r.orig && r.orig !== nome) delete DEMO.coreRoutine[r.orig];   // rinominata
    DEMO.coreRoutine[nome] = rows;
    if (typeof salvaCustom === "function") salvaCustom();
    S.routineEdit = null; disegna(); window.scrollTo(0, 0);
    return;
  }
  DEMO.schedeTipo = DEMO.schedeTipo || {};
  if (r.orig && !r.origCore && r.orig !== nome) { delete DEMO.schede[r.orig]; delete DEMO.schedeTipo[r.orig]; }  // rinominata
  DEMO.schede[nome] = ordinaVociRisc(r.voci, r.tipo || "Attivazione");   // salva già in ordine di categoria
  DEMO.schedeTipo[nome] = r.tipo || "Attivazione";   // tipo della routine (per il riscaldamento della pista)
  if (typeof salvaCustom === "function") salvaCustom();
  S.routineEdit = null; disegna(); window.scrollTo(0, 0);
}
function eliminaRoutine() {
  const r = S.routineEdit;
  if (r.origCore) {   // routine di core: sta nello store a parte
    if (r.orig && confirm("Eliminare questa routine di core?")) { if (DEMO.coreRoutine) delete DEMO.coreRoutine[r.orig]; }
    else if (r.orig) return;
  } else {
    if (r.orig && confirm("Eliminare questa routine?")) { delete DEMO.schede[r.orig]; if (DEMO.schedeTipo) delete DEMO.schedeTipo[r.orig]; }
    else if (r.orig) return;
  }
  if (typeof salvaCustom === "function") salvaCustom();
  S.routineEdit = null; disegna(); window.scrollTo(0, 0);
}
