// Collegamento al database Supabase: login reale e caricamento dati.
// Strategia: al login riempio l'oggetto DEMO con i dati veri (stessa forma),
// così tutte le viste restano uguali. Le parti non ancora nel DB (sedute,
// programma, monitoraggio calcolato) restano per ora sui dati demo.

// ---------- PROTEZIONE XSS al confine col database (v3.40) ----------
// Tutto il TESTO che arriva dal database (nomi, note, diario, esercizi, programmi…) viene "neutralizzato"
// PRIMA di entrare nell'app: < > " diventano ‹ › ” e le entità HTML (&#…; &nome;) vengono spezzate.
// Così un testo scritto apposta con codice HTML non può MAI eseguirsi nel browser di un altro utente
// (es. un atleta che si rinomina con del codice → girerebbe nella sessione del coach), ovunque venga mostrato.
// Gli apostrofi restano intatti (servono: "dell'anca", 2'30).
function _neutralizza(s) {
  if (s.indexOf("<") < 0 && s.indexOf(">") < 0 && s.indexOf('"') < 0 && s.indexOf("&") < 0) return s;
  return s.replace(/</g, "‹").replace(/>/g, "›").replace(/"/g, "”").replace(/&(?=#|[a-zA-Z][a-zA-Z0-9]{1,30};)/g, "＆");
}
function _neutralizzaJSON(x) {
  if (typeof x === "string") return _neutralizza(x);
  if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) x[i] = _neutralizzaJSON(x[i]); return x; }
  if (x && typeof x === "object") { const o = {}; Object.keys(x).forEach(k => { o[_neutralizza(k)] = _neutralizzaJSON(x[k]); }); return o; }
  return x;
}
async function _fetchSicuro(input, init) {
  const res = await fetch(input, init);
  try {
    const url = typeof input === "string" ? input : ((input && input.url) || String(input || ""));
    if (!/\/rest\/v1\//.test(url) || res.status === 204 || (init && init.method === "HEAD")) return res;   // solo i DATI (non login/storage)
    if (!/json/i.test(res.headers.get("content-type") || "")) return res;
    const txt = await res.text();
    let out = txt;
    if (/[<>&]|\\"/.test(txt)) { try { out = JSON.stringify(_neutralizzaJSON(JSON.parse(txt))); } catch (e) { out = txt; } }
    return new Response(out, { status: res.status, statusText: res.statusText, headers: res.headers });
  } catch (e) { return res; }
}
const sb = (typeof supabase !== "undefined" && typeof SUPA !== "undefined")
  ? supabase.createClient(SUPA.url, SUPA.anon, { global: { fetch: _fetchSicuro } })
  : null;

// Nessun dato demo agganciato per nome: gli atleti veri partono PULITI (mon/diario/presenze
// arrivano solo dai dati reali del DB). Evita che un vero "Leonardo Zetti" erediti dati d'esempio.
const _MON_DEMO = {}, _DIARI_DEMO = {}, _DAFARE_DEMO = {}, _PRES_DEMO = {};

const MESI_IT = ["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
const ORD_DIST = ["30 m lanciato","30 m blocchi","60 m","80 m","100 m","120 m","150 m","200 m","300 m","400 m"];
function fmtData(iso) { if (!iso) return ""; const d = new Date(iso + "T00:00:00"); return d.getDate() + " " + MESI_IT[d.getMonth()]; }
function fmtDataAnno(iso) { if (!iso) return ""; const d = new Date(iso + "T00:00:00"); return d.getDate() + " " + MESI_IT[d.getMonth()] + " " + d.getFullYear(); }
function rankDist(d) { const i = ORD_DIST.indexOf(d); return i < 0 ? 99 : i; }
function settimaneA(iso) { if (!iso) return 0; const d = new Date(iso + "T00:00:00"); return Math.max(0, Math.round((d - new Date()) / (7 * 86400000))); }
function monDefault() { return { stato: "v", acwr: "—", forma: "—", prontezza: "—", aderenza: 0, ultimo: "—", fv: "—", alert: [], settimana: ["","","","","","",""], done: [0,0,0,0,0,0,0] }; }
function diarioDefault() { return { compilato: false, ultimo: "—", prontezza: "—", sonno: null, nota: "" }; }

// ---------- login ----------
function mostraErroreLogin(msg) {
  const e = document.getElementById("loginErr");
  if (e) { e.textContent = msg; e.style.display = "block"; }
}

async function accedi(email, password) {
  if (!sb) { mostraErroreLogin("Collegamento al database non disponibile. Usa l'anteprima demo."); return; }
  if (!email || !password) { mostraErroreLogin("Scrivi email e password."); return; }
  mostraErroreLogin(""); const e = document.getElementById("loginErr"); if (e) e.style.display = "none";
  const btn = document.querySelector(".login .btn"); if (btn) { btn.textContent = "Accesso in corso…"; btn.disabled = true; }
  const { error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) {
    if (btn) { btn.textContent = "Entra"; btn.disabled = false; }
    const m = (error.message || "").toLowerCase();
    if (m.includes("not confirmed"))
      mostraErroreLogin("Utente non confermato. In Supabase → Authentication → Users, ricrealo con 'Auto Confirm User' spuntato.");
    else
      mostraErroreLogin("Email o password non corretti. Controlla la password, oppure reimpostala in Supabase.");
    return;
  }
  try { await sb.rpc("collega_atleta"); } catch (e) { /* collega l'atleta al primo accesso se ha l'email impostata dal coach */ }
  await caricaDati();
  if (typeof S !== "undefined" && S.accessoNegato) {
    const sosp = S.accessoNegato === "sospeso";
    S.accessoNegato = false;
    disegna();
    if (btn) { btn.textContent = "Entra"; btn.disabled = false; }
    mostraErroreLogin(sosp
      ? "Il tuo accesso è stato sospeso dall'allenatore. Contatta la società per riattivarlo."
      : "Il tuo accesso non è più attivo: l'allenatore ha rimosso la tua scheda. Contatta la società.");
    return;
  }
  disegna();
}

// registrazione atleta: si iscrive con l'email che il coach ha messo nella sua scheda, poi si collega da solo
async function registraAtleta(email, password) {
  if (!sb) { mostraErroreLogin("Collegamento al database non disponibile."); return; }
  if (!email || !password) { mostraErroreLogin("Scrivi email e password."); return; }
  if (password.length < 6) { mostraErroreLogin("La password deve avere almeno 6 caratteri."); return; }
  mostraErroreLogin(""); const e = document.getElementById("loginErr"); if (e) e.style.display = "none";
  const btn = document.querySelector(".login .btn"); if (btn) { btn.textContent = "Registrazione…"; btn.disabled = true; }
  // il link di conferma riporta all'app (deve stare anche nei Redirect URLs di Supabase)
  const { data, error } = await sb.auth.signUp({ email: email.trim().toLowerCase(), password, options: { emailRedirectTo: location.origin + location.pathname } });
  if (error) {
    if (btn) { btn.textContent = "Registrati"; btn.disabled = false; }
    const m = (error.message || "").toLowerCase();
    mostraErroreLogin(m.includes("already") ? "Email già registrata: usa «Entra»." : "Registrazione non riuscita: " + error.message);
    return;
  }
  if (data && data.session) {                 // conferma email disattivata → sei già dentro
    try { await sb.rpc("collega_atleta"); } catch (e) {}
    await caricaDati(); disegna();
  } else {                                     // conferma email attiva → serve il link via email
    if (btn) { btn.textContent = "Registrati"; btn.disabled = false; }
    mostraErroreLogin("Ti abbiamo inviato un'email di conferma. Aprila, conferma l'account, poi torna qui e fai «Entra».");
  }
}

// "Esci" chiude la sessione SOLO su questo dispositivo (prima scollegava anche tutti gli altri telefoni/PC)
async function disconnetti() { if (sb) { try { await sb.auth.signOut({ scope: "local" }); } catch (e) {} } }

// ---------- notifiche push (per chi ha l'app installata sulla Home) ----------
const VAPID_PUBLIC = "BJgukqxPXOOHCJDNCAT9AxhQm-p91fMRBIihfclm968x5G7tunphB5-RVkJp656tPlDuBleV786YiW46i4YPhOg";
function _urlB64ToUint8(base64) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + pad).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64), arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}
function pushSupportato() { return ("serviceWorker" in navigator) && ("PushManager" in window) && ("Notification" in window); }
function pushAttivo() { try { return typeof Notification !== "undefined" && Notification.permission === "granted" && localStorage.getItem("metis_push") === "on"; } catch (e) { return false; } }
async function attivaNotifiche() {
  if (!pushSupportato()) {
    alert("Per ricevere le notifiche apri l'app dall'icona che hai messo nella schermata Home del telefono (su iPhone è obbligatorio installarla). Dal browser normale non arrivano.");
    return;
  }
  try {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") { alert("Permesso notifiche non concesso. Puoi attivarlo dalle impostazioni del telefono, sezione Metis."); return; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: _urlB64ToUint8(VAPID_PUBLIC) });
    const j = sub.toJSON();
    const uid = S.utente && S.utente.id, aid = S.utente && S.utente.atletaId;
    if (sb && uid && j && j.keys) {
      const { error } = await sb.from("push_sub").upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, atleta_id: aid || null, profilo_id: uid }, { onConflict: "endpoint" });
      if (error) { alert("Attivazione non riuscita: " + error.message); return; }
    }
    try { localStorage.setItem("metis_push", "on"); } catch (e) { }
    alert("✓ Notifiche attivate! Se salti il diario, te lo ricordiamo qui sul telefono.");
    disegna();
  } catch (e) { alert("Non riuscito: " + ((e && e.message) || e)); }
}
async function disattivaNotifiche() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) { const ep = sub.endpoint; try { await sub.unsubscribe(); } catch (e) { } if (sb) { try { await sb.from("push_sub").delete().eq("endpoint", ep); } catch (e) { } } }
    try { localStorage.removeItem("metis_push"); } catch (e) { }
    alert("Notifiche disattivate.");
    disegna();
  } catch (e) { alert("Non riuscito: " + ((e && e.message) || e)); }
}
// ri-sincronizza SILENZIOSAMENTE l'iscrizione push a ogni avvio (chiamata a fine caricaDati).
// Le push subscription possono "ruotare"/scadere e venivano create SOLO all'attivazione → alcuni atleti
// smettevano di ricevere il promemoria diario senza accorgersene. Qui riallineo endpoint + atleta_id/profilo_id
// correnti, senza chiedere nulla. Così, appena un atleta riapre l'app, la sua iscrizione torna valida.
async function _syncPushSilenzioso() {
  try {
    if (typeof pushSupportato !== "function" || !pushSupportato()) return;
    let on = false; try { on = localStorage.getItem("metis_push") === "on"; } catch (e) { }
    if (!on) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const uid = S.utente && S.utente.id;
    if (!sb || !uid) return;
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) { try { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: _urlB64ToUint8(VAPID_PUBLIC) }); } catch (e) { return; } }
    const j = sub && sub.toJSON();
    if (!j || !j.keys) return;
    const aid = S.utente && S.utente.atletaId;
    await sb.from("push_sub").upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, atleta_id: aid || null, profilo_id: uid }, { onConflict: "endpoint" });
  } catch (e) { /* silenzioso: non deve mai disturbare l'avvio */ }
}

// ---------- recupero password (self-service, via email) ----------
// L'utente riceve un link via email e sceglie da solo la nuova password: l'app non gestisce mai password altrui.
async function recuperoPassword(email) {
  if (!sb) { mostraErroreLogin("Collegamento al database non disponibile."); return; }
  email = (email || "").trim().toLowerCase();
  if (!email) { mostraErroreLogin("Scrivi prima la tua email nel campo qui sopra, poi tocca «Password dimenticata?»."); return; }
  mostraErroreLogin("");
  const redirectTo = location.origin + location.pathname;   // il link riporta all'app (va anche messo nei Redirect URLs di Supabase)
  try {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) { mostraErroreLogin("Non riuscito: " + error.message); return; }
    alert("📧 Ti abbiamo inviato un'email per reimpostare la password a " + email + ".\nApri il link nell'email (controlla anche lo spam), poi scegli la nuova password.\nSe non arriva, l'indirizzo potrebbe non essere registrato.");
  } catch (e) { mostraErroreLogin("Non riuscito. Riprova."); }
}
// dopo aver aperto il link di reset: salva la nuova password (siamo in una sessione di recupero) ed entra
async function impostaNuovaPassword(pwd) {
  if (!sb) return;
  if (!pwd || pwd.length < 6) { mostraErroreLogin("La password deve avere almeno 6 caratteri."); return; }
  const btn = document.querySelector(".login .btn"); if (btn) { btn.textContent = "Salvataggio…"; btn.disabled = true; }
  try {
    const { error } = await sb.auth.updateUser({ password: pwd });
    if (error) { if (btn) { btn.textContent = "Salva la nuova password"; btn.disabled = false; } mostraErroreLogin("Non riuscito: " + error.message + ". Il link potrebbe essere scaduto: richiedine un altro dal login."); return; }
    S.recupero = false;
    try { history.replaceState(null, "", location.origin + location.pathname); } catch (e) { }
    await caricaDati();
    disegna();
    if (typeof alert === "function") alert("✓ Password aggiornata. Sei dentro.");
  } catch (e) { if (btn) { btn.textContent = "Salva la nuova password"; btn.disabled = false; } mostraErroreLogin("Non riuscito. Riprova."); }
}

// quando l'utente apre il link di reset, Supabase emette l'evento PASSWORD_RECOVERY → mostra il form nuova password
if (sb && sb.auth && typeof sb.auth.onAuthStateChange === "function") {
  sb.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY" && typeof S !== "undefined") { S.recupero = true; if (typeof disegna === "function") disegna(); }
  });
}

// ---------- caricamento dati veri nel DEMO ----------
async function caricaDati() {
  if (!sb) return;
  // prima di rileggere tutto, scrivo le modifiche del coach ancora in sospeso (altrimenti il ricaricamento le perderebbe)
  if (typeof flushDatiDB === "function") { try { await flushDatiDB(); } catch (e) { } }
  const { data: ures } = await sb.auth.getUser();
  const user = ures && ures.user;
  if (!user) return;
  const utentePrima = (typeof S !== "undefined") ? S.utente : null;

  // profilo dell'utente
  const { data: prof, error: eProf } = await sb.from("profilo").select("ruolo,societa_id,nome,super_admin").eq("id", user.id).maybeSingle();
  // errore di rete/server (timeout, 5xx…): NON è un accesso revocato → non buttare fuori l'utente, resta com'era
  if (eProf) { S.utente = utentePrima; S.erroreCarico = true; return; }
  // nessun profilo = accesso revocato (atleta eliminato) o mai collegato → NON entrare, mostra avviso
  if (!prof) { try { await sb.auth.signOut({ scope: "local" }); } catch (e) { } if (typeof S !== "undefined") { S.utente = null; S.accessoNegato = true; } return; }
  // dati locali di un'ALTRA società (stesso browser, account diverso): li butto e riparto pulito
  try {
    const socLoc = localStorage.getItem("metis_custom_soc");
    if (socLoc && socLoc !== prof.societa_id) {
      localStorage.removeItem(CHIAVE_SALVATAGGIO); localStorage.setItem("metis_custom_soc", prof.societa_id);
      location.reload(); return;
    }
    if (!socLoc) localStorage.setItem("metis_custom_soc", prof.societa_id);
  } catch (e) { }
  S.utente = { id: user.id, ruolo: prof.ruolo, nome: prof.nome, societaId: prof.societa_id, societaMadre: prof.societa_id, email: user.email, superAdmin: !!prof.super_admin };
  S.curiosando = null;   // all'avvio non sto curiosando nessun'altra società
  S.erroreCarico = false;

  // atleti + schede
  const { data: atl, error: eAtl } = await sb.from("atleta")
    .select("id,nome,disciplina,specialita,email,profilo_id,bloccato,sospeso,categoria,data_nascita,gamba_stacco,altezza_cm,peso_kg,pb(id,distanza,tempo,data,stagione,obiettivo,origine,vento),massimale(id,esercizio,kg,data,note),test(id,nome,valore,unita,data)")
    .order("creato_il");
  // errore temporaneo: non sostituisco la squadra con una lista vuota e non tratto l'atleta come "rimosso"
  if (eAtl) { S.utente = utentePrima; S.erroreCarico = true; return; }

  const nuoviMon = {}, nuoviDiari = {}, nuovaDaFare = {};
  DEMO.atleti = (atl || []).map(a => {
    const pres = _PRES_DEMO[a.nome] || { mese: [0, 0], stag: [0, 0] };
    const pb = (a.pb || []).slice().sort((x, y) => rankDist(x.distanza) - rankDist(y.distanza))
      .map(p => [p.distanza, p.tempo, fmtDataAnno(p.data), p.stagione, p.obiettivo, p.id, p.data || "", p.origine || "gara", p.vento]);
    const massimali = (a.massimale || []).map(m => [m.esercizio, m.kg, fmtDataAnno(m.data), m.note || "", m.id, m.data || ""]);
    const salti = (a.test || []).map(t => [t.nome, t.valore, t.unita, fmtDataAnno(t.data), t.id, t.data || ""]);
    const scheda = {
      anagrafica: {
        categoria: a.categoria, anno: a.data_nascita ? new Date(a.data_nascita).getFullYear() : "",
        nascita: a.data_nascita ? new Date(a.data_nascita).toLocaleDateString("it-IT") : "",
        gambaStacco: a.gamba_stacco, altezza: a.altezza_cm, peso: a.peso_kg
      }, pb, massimali, salti
    };
    nuoviMon[a.id] = _MON_DEMO[a.nome] || monDefault();
    nuoviDiari[a.id] = _DIARI_DEMO[a.nome] || diarioDefault();
    if (_DAFARE_DEMO[a.nome]) nuovaDaFare[a.id] = _DAFARE_DEMO[a.nome];
    return {
      id: a.id, nome: a.nome, disciplina: a.disciplina, specialita: a.specialita || "",   /* null dal DB → "" (prima si leggeva "null") */
      email: a.email || "", haAccesso: !!a.profilo_id, bloccato: !!a.bloccato, sospeso: !!a.sospeso, dataNascita: a.data_nascita || "",
      presenzeMese: pres.mese, presenzeStagione: pres.stag,
      test: salti.slice(0, 3).map(([n, v, u]) => [n, v + " " + u, ""]),
      pb: pb.map(p => [p[0], p[1]]), massimali: massimali.map(m => [m[0], m[1]]),
      scheda
    };
  });
  DEMO.atleti.sort((a, b) => String(a.nome || "").localeCompare(String(b.nome || ""), "it", { sensitivity: "base" }));   // ordine alfabetico ovunque
  DEMO.mon = nuoviMon;
  DEMO.diariCoach = nuoviDiari;
  DEMO.report.daFare = nuovaDaFare;
  DEMO.report.positivo = null;   // niente riassunto squadra demo (Leonardo Z./Marco B.): esce dai dati reali
  DEMO.report.settimana = null;

  // ri-aggancia per NOME i dati VBT demo (at1/at2/at3) ai veri atleti (uuid), così si vedono al login reale
  const _oldToName = { at1: "Leonardo Zetti", at2: "Marco Bianchi", at3: "Sara Moretti" };
  const _idByNome = {}; DEMO.atleti.forEach(a => { _idByNome[a.nome] = a.id; });
  DEMO.vbtLog = (DEMO.vbtLog || []).map(l => {
    const nm = _oldToName[l.atletaId];
    return (nm && _idByNome[nm]) ? { ...l, atletaId: _idByNome[nm] } : l;
  });
  DEMO.pistaLog = (DEMO.pistaLog || []).map(l => {
    const nm = _oldToName[l.atletaId];
    return (nm && _idByNome[nm]) ? { ...l, atletaId: _idByNome[nm] } : l;
  });
  // dati esempio Drop Jump/RSI: aggancia Leonardo (at1) al vero uuid così è già selezionato al login reale
  if (typeof djState !== "undefined" && _oldToName[djState.atletaRif] && _idByNome[_oldToName[djState.atletaRif]]) {
    djState.atletaRif = _idByNome[_oldToName[djState.atletaRif]];
  }
  // idem per i test di prevenzione (asimmetrie)
  if (typeof prevState !== "undefined" && _oldToName[prevState.atletaRif] && _idByNome[_oldToName[prevState.atletaRif]]) {
    prevState.atletaRif = _idByNome[_oldToName[prevState.atletaRif]];
  }
  // nelle società senza l'atleta d'esempio restava "at1" (atleta inesistente): i test salvati finivano orfani.
  // Se l'atleta preselezionato non esiste, si parte da "nessuno" (va scelto).
  const _esiste = id => DEMO.atleti.some(a => a.id === id);
  if (typeof djState !== "undefined" && djState.atletaRif && !_esiste(djState.atletaRif)) djState.atletaRif = "";
  if (typeof prevState !== "undefined" && prevState.atletaRif && !_esiste(prevState.atletaRif)) prevState.atletaRif = "";
  // sessioni di test complete salvate (snapshot): aggancia al vero uuid
  DEMO.testSessioni = (DEMO.testSessioni || []).map(s => {
    const nm = _oldToName[s.atletaId];
    return (nm && _idByNome[nm]) ? { ...s, atletaId: _idByNome[nm] } : s;
  });
  DEMO.risultatiGara = (DEMO.risultatiGara || []).map(s => {
    const nm = _oldToName[s.atletaId];
    return (nm && _idByNome[nm]) ? { ...s, atletaId: _idByNome[nm] } : s;
  });

  // se ha fatto login un atleta, aggancio il suo atletaId
  if (prof.ruolo === "atleta") {
    const mio = (atl || []).find(a => a.profilo_id === user.id);
    if (!mio) {
      // nessuna scheda atleta collegata (rimosso dall'allenatore): NON mostrare i dati di un altro atleta
      try { await sb.auth.signOut({ scope: "local" }); } catch (e) { }
      S.utente = null; S.accessoNegato = true; return;
    }
    if (mio.sospeso) {
      // accesso SOSPESO dall'allenatore: scheda e dati restano, ma non entra finché non lo riattiva
      try { await sb.auth.signOut({ scope: "local" }); } catch (e) { }
      S.utente = null; S.accessoNegato = "sospeso"; return;
    }
    S.utente.atletaId = mio.id;
    // primo accesso / profilo incompleto → avvia l'onboarding: apri subito "I miei dati"
    const a = DEMO.atleti.find(x => x.id === S.utente.atletaId);
    if (a && profiloIncompleto(a) && typeof apriModificaDati === "function") { S.onboarding = "dati"; apriModificaDati(a.id); }
  } else if (prof.ruolo === "coach") {
    // primo accesso di un allenatore/tecnico su questo dispositivo → tutorial allenatore
    try { if (!localStorage.getItem("metis_tut_coach")) S.onboarding = "tour"; } catch (e) { }
  }

  // infortuni aperti
  const { data: inf } = await sb.from("infortunio").select("id,atleta_id,zona,lato,tipo,gravita,stato,dal,data_inizio,data_rientro,nota").eq("aperto", true);
  DEMO.infortuni = (inf || []).map(i => ({ id: i.id, atleta: i.atleta_id, zona: i.zona, lato: i.lato, tipo: i.tipo, gravita: i.gravita, stato: i.stato, dal: i.dal, dataInizio: i.data_inizio || i.dal, dataRientro: i.data_rientro, nota: i.nota }));

  // gare (prossima + successive) dal calendario
  const { data: gare } = await sb.from("gara").select("id,data,luogo,gara,obiettivo,gruppo").order("data");
  _applicaGare(gare || []);

  // diario di OGGI: riparto sempre vuoto (niente risposte di un altro utente o di ieri), poi se c'è nel DB lo riempio
  if (typeof _diarioVuoto === "function") DEMO.diarioOggi = Object.assign(_diarioVuoto(), { _giorno: (typeof oggiISO === "function" ? oggiISO() : ""), _uid: S.utente.atletaId || S.utente.id });
  DEMO._diarioFull = {};   // la cronologia completa va riletta (caricaDati riporta lo storico a 60 giorni)
  // diari (storico giorno per giorno): coach vede la società, atleta vede i propri (RLS). Ultimi ~60 giorni.
  try {
    await _codaDiarioFlush();   // reinvia i diari compilati offline prima di rileggere (così rientrano nel select)
    const dd = new Date(Date.now() - 60 * 86400000);
    const dalISO = dd.getFullYear() + "-" + String(dd.getMonth() + 1).padStart(2, "0") + "-" + String(dd.getDate()).padStart(2, "0");
    const { data: diari } = await sb.from("diario").select("atleta_id,data,ore_sonno,sonno_qualita,stress,dolori,energia,peso,ciclo,fastidi,dove_fastidi,note").gte("data", dalISO).order("data", { ascending: false });
    DEMO.diariStorico = {};
    (diari || []).forEach(r => {
      const vc = { data: r.data, sonno_qualita: r.sonno_qualita, stress: r.stress, dolori: r.dolori, energia: r.energia, oreSonno: r.ore_sonno, peso: r.peso, ciclo: r.ciclo, fastidi: r.fastidi, doveFastidi: r.dove_fastidi || "", note: r.note || "" };
      const p = (typeof prontezza === "function") ? prontezza(vc) : null;
      vc.prontezza = p == null ? null : Math.round(p * 100) / 100;
      (DEMO.diariStorico[r.atleta_id] = DEMO.diariStorico[r.atleta_id] || []).push(vc);
    });
    Object.keys(DEMO.diariStorico).forEach(aid => {
      const ult = DEMO.diariStorico[aid][0];
      DEMO.diariCoach[aid] = { compilato: true, ultimo: (typeof fmtDataAnno === "function" ? fmtDataAnno(ult.data) : ult.data), prontezza: ult.prontezza != null ? String(ult.prontezza) : "—", sonno: ult.oreSonno, nota: ult.note };
      if (ult.prontezza != null && DEMO.mon[aid]) DEMO.mon[aid].prontezza = String(ult.prontezza);   // prontezza reale nel monitoraggio
    });
    if (prof.ruolo === "atleta" && S.utente.atletaId) {
      const oggiStr = (typeof oggiISO === "function") ? oggiISO() : new Date().toISOString().slice(0, 10);
      const og = (DEMO.diariStorico[S.utente.atletaId] || []).find(x => x.data === oggiStr);
      if (og) Object.assign(DEMO.diarioOggi, { oreSonno: og.oreSonno, sonno_qualita: og.sonno_qualita, stress: og.stress, dolori: og.dolori, energia: og.energia, peso: og.peso, ciclo: og.ciclo, fastidi: og.fastidi, doveFastidi: og.doveFastidi, note: og.note, salvato: true });
    }
  } catch (e) { /* tabella diario assente o offline: si usa il locale */ }

  // login reale: parto PULITO dai dati/programmi DEMO (Leonardo & co.), poi carico solo ciò che è salvato nel DB
  DEMO.vbtLog = []; DEMO.pistaLog = []; DEMO.segLog = []; DEMO.fkLog = []; DEMO.testSessioni = []; DEMO.risultatiGara = []; DEMO.overrideGiorni = {}; DEMO.overrideGiorniSett = {}; DEMO.overrideContenuto = {};
  DEMO.pista = {}; DEMO.palestra = {};   // programmi per-gruppo: creati vuoti su richiesta da pistaDi/palDi(gruppo)
  DEMO.pistaAtleta = {}; DEMO.palAtleta = {};   // programmi PERSONALI per atleta (override completo del madre)
  DEMO.atletaPro = {};   // flag "pro" per atleta (arriva dal bundle del coach)
  DEMO.atletaOnline = {};   // flag "online" per atleta (scheda a sé, arriva dal bundle del coach)
  DEMO.adattaSelf = {};  // auto-adattamenti del programma fatti dall'atleta pro (tabella atleta_adatta)

  // programmi & dati custom salvati nel DB (sovrascrivono demo/locale se presenti)
  await caricaDatiDB();
  await caricaAdattaDB();   // adattamenti fatti dagli atleti pro (atleta: il proprio; coach: tutti i suoi)

  // stato "visto" delle notifiche: PER ALLENATORE (tabella dedicata, non condiviso tra coach)
  DEMO.notifVisti = {};
  if (prof.ruolo === "coach") {
    try { const { data: nv } = await sb.from("notifica_vista").select("chiave").eq("profilo_id", user.id); (nv || []).forEach(r => DEMO.notifVisti[r.chiave] = 1); } catch (e) { /* tabella assente o offline */ }
  }

  // risultati di gara salvati come riga "gara" (quelli segnati dagli atleti): li riunisco al registro (senza doppioni)
  try {
    const { data: gareDb } = await sb.from("seduta_svolta").select("atleta_id,dati").eq("tipo", "gara");
    DEMO.risultatiGara = DEMO.risultatiGara || [];
    const ids = new Set(DEMO.risultatiGara.map(r => r.id));
    (gareDb || []).forEach(row => { const r = row.dati && row.dati.gara; if (r && r.id && !ids.has(r.id)) { DEMO.risultatiGara.push(Object.assign({}, r, { atletaId: row.atleta_id })); ids.add(r.id); } });
    DEMO.risultatiGara.sort((x, y) => String(y.data || "").localeCompare(String(x.data || "")));
  } catch (e) { /* offline: resta il registro del bundle */ }

  // TAPPA 4 — sedute svolte: pistaLog/vbtLog + carico + storico per la vista + presenze/aderenza reali
  try {
    await _codaFlush();   // reinvia le sedute chiuse offline prima di rileggere (così rientrano nel select)
    const isoL = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    // finestra: 180 giorni, ma se la stagione (primo mesociclo programmato) è iniziata prima, da lì (max ~13 mesi):
    // prima il report "Intera stagione" e le presenze stagione perdevano tutto quello oltre i 6 mesi
    let sv0 = new Date(Date.now() - 180 * 86400000);
    try {
      const lim = isoL(new Date(Date.now() - 400 * 86400000));
      (DEMO.atleti || []).forEach(a => { const p = (typeof _primoMesoInizio === "function") ? _primoMesoInizio(a) : null; if (p && p >= lim && p < isoL(sv0)) sv0 = new Date(p + "T00:00:00"); });
    } catch (e) { /* programmi non ancora pronti: resto sui 180 giorni */ }
    const { data: svolteDb } = await sb.from("seduta_svolta").select("atleta_id,data,tipo,giorno,durata_min,rpe,fastidi,dati").eq("chiusa", true).gte("data", isoL(sv0)).order("data", { ascending: false });
    // + le sedute ancora in coda (non sincronizzate): l'atleta le vede lo stesso come "svolte"
    const pend = _codaLeggi().map(p => ({ atleta_id: p.atleta_id, data: p.data, tipo: p.tipo, giorno: p.giorno, durata_min: p.durata_min, rpe: p.rpe, fastidi: p.fastidi, dati: p.dati, _pending: true }));
    const svolte = _dedupSvolte((svolteDb || []).concat(pend.filter(p => !(svolteDb || []).some(x => x.atleta_id === p.atleta_id && x.data === p.data && x.tipo === p.tipo && (x.giorno == null || x.giorno === p.giorno)))));
    DEMO.pistaLog = []; DEMO.vbtLog = []; DEMO.lanciLog = []; DEMO.segLog = []; DEMO.fkLog = []; DEMO.seduteSvolte = {}; DEMO.fcSedute = {};
    (svolte || []).forEach(sv => {
      if (sv.rpe != null) sv.rpe = Number(sv.rpe);              // numeric dal DB torna come stringa → riporto a numero
      if (sv.durata_min != null) sv.durata_min = Number(sv.durata_min);
      if (sv.tipo === "gara" || (sv.dati && sv.dati.gara)) return;   // RISULTATO DI GARA (letto a parte): non è una seduta svolta
      if (sv.dati && sv.dati.fc) {   // riga FREQUENZA CARDIACA importata: NON è una seduta svolta (non conta per presenza/aderenza)
        (DEMO.fcSedute[sv.atleta_id] = DEMO.fcSedute[sv.atleta_id] || {})[sv.data] = sv.dati.fc;
        return;
      }
      (DEMO.seduteSvolte[sv.atleta_id] = DEMO.seduteSvolte[sv.atleta_id] || []).push(sv);
      const d = sv.dati || {};
      if (sv.tipo === "extra") _pistaLogDaExtra(sv);   // ripetute degli allenamenti in più → Andamento pista (segnate «in più»)
      if (sv.tipo === "pista") {
        (d.elementi || []).forEach(e => {
          if (Array.isArray(e.misure)) {   // elemento LANCI: ricostruisco lanciLog (niente doppioni alla ri-chiusura)
            const f = e.misure.filter(v => v != null);
            DEMO.lanciLog.push({ data: sv.data, atletaId: sv.atleta_id, mezzo: e.mezzo || "", kg: e.kg != null ? e.kg : null, tipo: e.tipo || null, lanci: e.lanci != null ? Number(e.lanci) : null, misura: f.length ? Math.round(Math.max.apply(null, f) * 100) / 100 : null });
            return;
          }
          if (e.seg) {   // SEGMENT RUN: log dei metri per intervallo (per l'andamento)
            const mis = (e.misureSeg || []).filter(v => v != null);
            if (mis.length) { DEMO.segLog = DEMO.segLog || []; DEMO.segLog.push({ data: sv.data, atletaId: sv.atleta_id, contenuto: e.contenuto || "", segSec: Number(e.segSec) || 0, intervalli: Number(e.intervalli) || mis.length, misure: mis.map(Number), totale: mis.reduce((a, b) => a + Number(b), 0) }); }
            return;
          }
          if (e.fk) {   // FARTLEK: log dei metri per blocco (per l'andamento)
            const bl = (e.fkBlocchi || []).filter(b => b && b.metri != null);
            if (bl.length) {
              const tot = bl.reduce((a, b) => a + Number(b.metri), 0);
              const totVel = bl.filter(b => b.tipo === "veloce").reduce((a, b) => a + Number(b.metri), 0);
              DEMO.fkLog = DEMO.fkLog || [];
              DEMO.fkLog.push({ data: sv.data, atletaId: sv.atleta_id, contenuto: e.contenuto || "", nBlocchi: (e.fkBlocchi || []).length, totale: tot, veloce: totVel });
            }
            return;
          }
          if (e.scala && Array.isArray(e.distanze)) {   // SCALA di distanze: un log per OGNI distanza (così l'andamento per distanza funziona)
            const perDist = {};
            (e.tempi || []).forEach((t, i) => { if (t == null) return; const d = Number(e.distanze[i]); (perDist[d] = perDist[d] || []).push(Number(t)); });
            Object.keys(perDist).forEach(d => {
              const ft = perDist[d], somma = ft.reduce((a, b) => a + b, 0), tmed = somma / ft.length, tbest = Math.min.apply(null, ft);
              DEMO.pistaLog.push({ data: sv.data, atletaId: sv.atleta_id, distanza: Number(d), tempo: Math.round(tmed * 100) / 100, best: Math.round(tbest * 100) / 100, somma: Math.round(somma * 100) / 100, tempi: ft.map(t => Math.round(t * 100) / 100), volume: Number(d) * ft.length, velocita: tmed ? Math.round(Number(d) / tmed * 100) / 100 : null });
            });
            return;
          }
          const fatti = (e.tempi || []).filter(v => v != null);
          if (!fatti.length) return;
          const somma = fatti.reduce((a, b) => a + b, 0), tmed = somma / fatti.length, tbest = Math.min.apply(null, fatti);
          DEMO.pistaLog.push({ data: sv.data, atletaId: sv.atleta_id, distanza: Number(e.distanza), tempo: Math.round(tmed * 100) / 100, best: Math.round(tbest * 100) / 100, somma: Math.round(somma * 100) / 100, tempi: fatti.map(t => Math.round(t * 100) / 100), volume: (e.ripetute || 0) * (e.distanza || 0), velocita: tmed ? Math.round(e.distanza / tmed * 100) / 100 : null });
        });
      } else {
        (d.esercizi || []).forEach(x => {
          const fatte = (x.vbt || []).filter(v => v != null);
          const vmed = fatte.length ? fatte.reduce((a, b) => a + b, 0) / fatte.length : null;
          const pw = (x.pesoFatto != null ? x.pesoFatto : x.peso);   // peso reale usato dall'atleta, se segnato
          DEMO.vbtLog.push({ data: sv.data, atletaId: sv.atleta_id, esercizio: x.nome, peso: pw != null ? pw : null, carico: pw != null ? pw : null, serie: x.serie, rep: x.rep, volume: (pw && x.serie && x.rep) ? x.serie * x.rep * pw : null, rpe: sv.rpe, vbtEseguita: vmed != null ? Math.round(vmed * 100) / 100 : null, vbtTarget: x.vbtTarget != null ? x.vbtTarget : null });
        });
      }
    });
    // sedute "DA CONFERMARE": tempi presi dall'allenatore col cronometro (seduta_svolta chiusa=false),
    // l'atleta li controlla, mette l'RPE e conferma. Si ignorano se quella giornata è già stata chiusa.
    DEMO.cronoDaConfermare = {};
    try {
      const { data: crDb } = await sb.from("seduta_svolta").select("atleta_id,data,tipo,giorno,dati").eq("chiusa", false).gte("data", isoL(sv0));
      (crDb || []).forEach(r => {
        const dd = r.dati || {};
        if (!dd.daConfermare || !(dd.cronoTempi || []).length) return;
        const giaFatta = (DEMO.seduteSvolte[r.atleta_id] || []).some(x => x.data === r.data && x.tipo === r.tipo && (x.giorno == null || r.giorno == null || x.giorno === r.giorno));
        if (giaFatta) return;
        (DEMO.cronoDaConfermare[r.atleta_id] = DEMO.cronoDaConfermare[r.atleta_id] || []).push({ data: r.data, giorno: r.giorno, tipo: r.tipo, contenuto: dd.cronoContenuto || "", distanza: Number(dd.cronoDist) || 0, tempi: dd.cronoTempi });
      });
    } catch (e) { /* offline o colonna assente */ }
    if (typeof ricalcolaCarico === "function") ricalcolaCarico(svolte || []);

    // presenze / aderenza reali: fatte = seduta_svolta, programmate = dal programma (con override)
    const oggiStr = (typeof oggiISO === "function") ? oggiISO() : isoL(new Date());
    const meseStart = oggiStr.slice(0, 8) + "01";
    const _n = new Date();
    const stagStart = isoL(_n.getMonth() >= 8 ? new Date(_n.getFullYear(), 8, 1) : new Date(_n.getFullYear() - 1, 8, 1));
    let stagRows = [];
    // le corse EXTRA non sono presenze programmate: le escludo dal conteggio (contano solo come km)
    // (anche le righe "fc" = file dell'orologio importato NON sono presenze: prima ogni file contava come allenamento in più)
    try { const { data } = await sb.from("seduta_svolta").select("atleta_id,data").eq("chiusa", true).not("tipo", "in", "(extra,fc,gara)").gte("data", stagStart); stagRows = data || []; } catch (e) { /* ignora */ }
    (DEMO.atleti || []).forEach(a => {
      // ADERENZA sul MESOCICLO attuale (dall'inizio del blocco che ha un programma): evita di conteggiare
      // periodi senza programma (es. blocco passato sovrascritto) che gonfiavano l'aderenza a ~100%.
      const mesoStart = (typeof _mesoInizioAtleta === "function" && _mesoInizioAtleta(a)) || meseStart;
      const doneMeso = (svolte || []).filter(s => s.atleta_id === a.id && s.tipo !== "extra" && s.tipo !== "fc" && s.tipo !== "gara" && !(s.dati && (s.dati.fc || s.dati.gara)) && s.data >= mesoStart && s.data <= oggiStr).length;
      const progMeso = (typeof contaProgrammate === "function") ? contaProgrammate(a, mesoStart, oggiStr) : 0;
      // "stagione" = conteggio svolti DAL PRIMO MESOCICLO (non da date orfane precedenti, es. blocco sovrascritto per errore)
      const stagFloor = (typeof _primoMesoInizio === "function" && _primoMesoInizio(a)) || stagStart;
      const doneS = stagRows.filter(s => s.atleta_id === a.id && s.data >= stagFloor && s.data <= oggiStr).length;
      a.presenzeMese = [doneMeso, Math.max(progMeso, doneMeso)];   // ora = "questo mesociclo" (blocco attuale)
      a.presenzeStagione = [doneS, doneS];                          // stagione = solo CONTEGGIO svolti (dal primo mesociclo)
      if (DEMO.mon[a.id]) DEMO.mon[a.id].aderenza = progMeso > 0 ? Math.min(100, Math.round(doneMeso / progMeso * 100)) : (doneMeso > 0 ? 100 : 0);
      // barra "ultima settimana" (scheda atleta) + calendario squadra: dai dati REALI (programma + svolte)
      if (DEMO.mon[a.id]) { const wk = _settimanaMonReale(a); DEMO.mon[a.id].settimana = wk.settimana; DEMO.mon[a.id].done = wk.done; DEMO.mon[a.id].extra = wk.extra; DEMO.mon[a.id].extraKm = wk.extraKm; }
    });
    if (typeof _alertAsimmetriaAtleti === "function") _alertAsimmetriaAtleti();   // reminder asimmetrie nello stato atleta
  } catch (e) { /* tabella seduta_svolta assente o offline */ }

  // super-admin (Alessandro): carica l'elenco società e i messaggi "Scrivi a Metis"
  if (S.utente.superAdmin && typeof caricaExtraAdmin === "function") { try { await caricaExtraAdmin(); } catch (e) { /* ignora */ } }

  // riallinea in sordina l'iscrizione alle notifiche push (fix "non arriva a tutti il promemoria diario")
  if (typeof _syncPushSilenzioso === "function") { _syncPushSilenzioso(); }
}
// settimana corrente (lun→dom) di un atleta: per ogni giorno il tipo di seduta programmata (o gara) + se è stata svolta.
function _settimanaMonReale(a, off) {
  off = off || 0;
  const sett = ["", "", "", "", "", "", ""], done = [0, 0, 0, 0, 0, 0, 0], extra = [0, 0, 0, 0, 0, 0, 0], extraKm = [0, 0, 0, 0, 0, 0, 0], doppio = [false, false, false, false, false, false, false], nSed = [0, 0, 0, 0, 0, 0, 0];
  const isoL = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + off * 7);
  const svolte = (DEMO.seduteSvolte && DEMO.seduteSvolte[a.id]) || [];
  const gare = (typeof gareGruppo === "function" && typeof gruppoDi === "function") ? gareGruppo(gruppoDi(a)) : (DEMO.gareRaw || []);
  for (let i = 0; i < 7; i++) {
    const iso = isoL(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
    const svGiorno = svolte.filter(sv => sv.data === iso);
    const reali = svGiorno.filter(sv => sv.tipo !== "extra");     // le extra non contano come "seduta fatta"
    done[i] = reali.length ? 1 : 0;
    const exGiorno = svGiorno.filter(sv => sv.tipo === "extra");
    extra[i] = exGiorno.length;                                                                   // n° allenamenti in più (corsa mezzofondo O pista/palestra extra)
    extraKm[i] = exGiorno.reduce((s, sv) => s + (Number(sv.dati && sv.dati.km) || 0), 0);         // km (solo le corse extra del mezzofondo)
    // tipi presenti quel giorno: dal programma E dalle sedute svolte (anche se non programmate)
    const tipi = new Set();
    let prog = [];
    if (typeof seduteDelGiorno === "function") {
      try { prog = seduteDelGiorno(iso, false, a) || []; } catch (e) { prog = []; }
    }
    prog.forEach(x => { if (x.tipo === "pista") tipi.add(x.bici ? "bici" : "pista"); else if (x.tipo === "palestra") tipi.add("palestra"); });
    reali.forEach(x => { if (x.tipo === "pista") tipi.add((x.dati && x.dati.bici) ? "bici" : "pista"); else if (x.tipo === "palestra") tipi.add("palestra"); });
    doppio[i] = (tipi.has("pista") || tipi.has("bici")) && tipi.has("palestra");   // doppio allenamento: corsa/bici + palestra lo stesso giorno
    // n° sedute del giorno (programmate, o svolte se di più): mostra i giorni con 2+ sedute (anche 2 piste dopo uno spostamento)
    const nProg = prog.filter(x => x.tipo === "pista" || x.tipo === "palestra").length;
    nSed[i] = Math.max(nProg, reali.length);
    const tipo = tipi.has("pista") ? "pista" : (tipi.has("bici") ? "bici" : (tipi.has("palestra") ? "palestra" : ""));
    sett[i] = (gare || []).some(g => g.data === iso) ? "gara" : tipo;
  }
  return { settimana: sett, done, extra, extraKm, doppio, nSed };
}

// ---------- scrittura: nuovo atleta ----------
function haDB() { return !!(sb && S.utente && S.utente.societaId); }

// profilo da completare al primo accesso: manca specialità, nascita, altezza o peso
function profiloIncompleto(a) {
  const an = (a && a.scheda && a.scheda.anagrafica) || {};
  return !a || !a.specialita || !a.dataNascita || !an.altezza || !an.peso;
}

// ---------- programmi & dati custom nel DB (JSON per società) ----------
// PROTEZIONE DATI (v3.40). Prima, ogni volta che l'app andava in background, il coach RISCRIVEVA tutto il
// bundle anche senza aver toccato nulla: un telefono con dati vecchi in memoria cancellava il lavoro fatto
// dal PC (o da un altro allenatore). Ora:
//  1) si scrive SOLO se c'è una modifica vera (_bundleSporco, acceso da salvaCustom → salvaDatiDB);
//  2) la scrittura è CONDIZIONATA alla versione letta (updated_at): se nel frattempo qualcun altro ha salvato,
//     si UNISCONO le modifiche (le parti cambiate da me + quelle cambiate dall'altro) invece di sovrascrivere;
//  3) tornando sull'app si ricarica il bundle se sul server ce n'è uno più nuovo (aggiornaBundleSeCambiato).
let _datiDBTimer = null;
let _bundleSporco = false;     // modifiche del coach non ancora scritte sul DB
let _bundleVer = null;         // updated_at della versione del server da cui parto (null = ignota)
let _bundleBase = null;        // istantanea per chiave dell'ultima versione allineata col server
let _bundleSoc = null;         // società a cui si riferiscono versione/istantanea
let _bundleExtra = {};         // chiavi del bundle che questa versione dell'app non conosce: si conservano
let _bundleScrittura = null, _bundleRiprova = false;   // una scrittura alla volta

function _bundleSnap(b) {
  const o = {};
  Object.keys(b || {}).forEach(K => {
    const v = b[K];
    if (v && typeof v === "object" && !Array.isArray(v)) { const m = {}; Object.keys(v).forEach(k => { m[k] = JSON.stringify(v[k]); }); o[K] = { obj: m }; }
    else o[K] = { s: JSON.stringify(v) };
  });
  return o;
}
// unione a 2 livelli (chiave → sotto-chiave, es. pista → gruppo, pistaAtleta → atleta):
// ciò che ho cambiato io rispetto alla base vince, il resto lo prendo dal server (modifiche dell'altro).
function _bundleMerge(mio, base, srv) {
  srv = srv || {};
  const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
  const out = {};
  new Set([...Object.keys(srv), ...Object.keys(mio)]).forEach(K => {
    const m = mio[K], s = srv[K], b = base && base[K];
    if (isObj(m) && (s == null || isObj(s))) {
      const r = {};
      new Set([...Object.keys(s || {}), ...Object.keys(m)]).forEach(k => {
        const cambiato = JSON.stringify(m[k]) !== (b && b.obj ? b.obj[k] : undefined);
        if (cambiato) { if (m[k] !== undefined) r[k] = m[k]; }
        else if (s && s[k] !== undefined) r[k] = s[k];
      });
      out[K] = r;
    } else {
      const cambiato = JSON.stringify(m) !== (b ? b.s : undefined);
      out[K] = cambiato ? m : (s !== undefined ? s : m);
    }
  });
  return out;
}
function _bundleExtraDa(d) {
  _bundleExtra = {};
  const noti = (typeof bundleCustom === "function") ? bundleCustom() : {};
  Object.keys(d || {}).forEach(K => { if (!(K in noti)) _bundleExtra[K] = d[K]; });
}
function _bundleLocale() { if (S.curiosando) return; try { localStorage.setItem(CHIAVE_SALVATAGGIO, JSON.stringify(bundleCustom())); if (S.utente && S.utente.societaId) localStorage.setItem("metis_custom_soc", S.utente.societaId); } catch (e) { } }

async function _scriviBundle() {
  if (!_bundleSporco) return true;
  if (typeof S === "undefined" || S.curiosando || !S.utente || S.utente.ruolo !== "coach" || !S.utente.societaId) return false;
  if (!sb || typeof bundleCustom !== "function") return false;
  const soc = S.utente.societaId;
  if (_bundleSoc && _bundleSoc !== soc) return false;   // stato di un'altra società in memoria: non scrivere mai
  for (let tent = 0; tent < 4; tent++) {
    _bundleSporco = false;   // se il coach modifica DURANTE la scrittura torna true e si riscrive dopo
    const mio = Object.assign({}, _bundleExtra || {}, bundleCustom());
    const ora = new Date().toISOString();
    let scritto = null;
    try {
      if (_bundleVer) {
        const { data, error } = await sb.from("societa_dati").update({ dati: mio, updated_at: ora }).eq("societa_id", soc).eq("updated_at", _bundleVer).select("updated_at");
        if (error) throw error;
        if (data && data.length) scritto = data[0].updated_at;
      } else {
        const { data: ex, error: e1 } = await sb.from("societa_dati").select("updated_at").eq("societa_id", soc).maybeSingle();
        if (e1) throw e1;
        if (!ex) {   // società nuova: prima riga
          const { data, error } = await sb.from("societa_dati").insert({ societa_id: soc, dati: mio, updated_at: ora }).select("updated_at");
          if (error && error.code !== "23505") throw error;
          if (data && data.length) scritto = data[0].updated_at;
        }
      }
    } catch (e) { _bundleSporco = true; throw e; }
    if (scritto) { _bundleVer = scritto; _bundleBase = _bundleSnap(mio); _bundleSoc = soc; return true; }
    // CONFLITTO: un altro dispositivo/allenatore ha salvato nel frattempo → unisco invece di sovrascrivere
    const { data: srv, error: e2 } = await sb.from("societa_dati").select("dati,updated_at").eq("societa_id", soc).maybeSingle();
    if (e2) { _bundleSporco = true; throw e2; }
    _bundleSporco = true;
    if (!srv) { _bundleVer = null; continue; }
    const unito = _bundleMerge(mio, _bundleBase, srv.dati || {});
    applicaBundle(unito); _bundleExtraDa(unito);
    if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen();
    _bundleBase = _bundleSnap(srv.dati || {}); _bundleVer = srv.updated_at; _bundleSoc = soc;
    _bundleLocale();
    if (typeof avvisoBreve === "function") avvisoBreve("🔄 Unite le modifiche salvate da un altro dispositivo o allenatore");
  }
  return false;
}
function _scriviBundleSerie() {
  if (_bundleScrittura) { _bundleRiprova = true; return _bundleScrittura; }
  _bundleScrittura = (async () => {
    try { do { _bundleRiprova = false; await _scriviBundle(); } while (_bundleRiprova && _bundleSporco); }
    catch (e) { /* offline: resta "sporco" in locale, si riscrive al prossimo salvataggio / ritorno online */ }
    finally { _bundleScrittura = null; }
  })();
  return _bundleScrittura;
}
function salvaDatiDB() {
  if (S.curiosando) return;   // super-admin in sola lettura su un'altra società: non salvare mai
  if (!haDB() || typeof bundleCustom !== "function") return;
  _bundleSporco = true;
  clearTimeout(_datiDBTimer);
  _datiDBTimer = setTimeout(() => { _datiDBTimer = null; _scriviBundleSerie(); }, 1500);
}
// scrive SUBITO le modifiche in sospeso (prima di ricaricare, quando l'app va in background, all'uscita).
// Se NON c'è nessuna modifica non scrive niente: era questo che sovrascriveva i dati più nuovi.
async function flushDatiDB() {
  if (typeof S === "undefined" || S.curiosando) return;
  if (!_bundleSporco && !_bundleScrittura) return;
  if (!haDB() || !(S.utente && S.utente.ruolo === "coach" && S.utente.societaId)) return;   // solo il coach scrive il bundle
  clearTimeout(_datiDBTimer); _datiDBTimer = null;
  await _scriviBundleSerie();
}
async function caricaDatiDB() {
  if (!haDB() || typeof applicaBundle !== "function") return;
  _bundleSoc = S.utente.societaId;
  try {
    const { data, error } = await sb.from("societa_dati").select("dati,updated_at").eq("societa_id", S.utente.societaId).maybeSingle();
    if (error) throw error;
    if (data && data.dati) { applicaBundle(data.dati); _bundleExtraDa(data.dati); _bundleVer = data.updated_at; _bundleBase = _bundleSnap(data.dati); }
    else { _bundleVer = null; _bundleExtra = {}; _bundleBase = _bundleSnap(bundleCustom()); }   // società nuova: ancora nessuna riga
    _bundleSporco = false;
    _bundleLocale();
  } catch (e) {
    // offline/errore: parto da ciò che ho; versione del server ignota → alla prima scrittura si UNISCE (non sovrascrive)
    _bundleVer = null; _bundleBase = _bundleSnap(bundleCustom());
  }
}
// tornando sull'app (o col pulsante 🔄): se sul server c'è un bundle più nuovo lo prendo.
// Le mie modifiche in sospeso vengono scritte prima (e unite). Ritorna true se ha caricato dati nuovi.
async function aggiornaBundleSeCambiato() {
  if (!haDB() || S.curiosando || !_bundleSoc || _bundleSoc !== S.utente.societaId) return false;
  if (_bundleSporco || _bundleScrittura) { if (S.utente.ruolo === "coach") await flushDatiDB(); return false; }
  try {
    const { data: v, error } = await sb.from("societa_dati").select("updated_at").eq("societa_id", _bundleSoc).maybeSingle();
    if (error || !v || !v.updated_at || v.updated_at === _bundleVer) return false;
    const { data } = await sb.from("societa_dati").select("dati,updated_at").eq("societa_id", _bundleSoc).maybeSingle();
    if (!data || !data.dati || _bundleSporco || _bundleScrittura) return false;
    applicaBundle(data.dati); _bundleExtraDa(data.dati); _bundleVer = data.updated_at; _bundleBase = _bundleSnap(data.dati);
    if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen();
    _bundleLocale();
    return true;
  } catch (e) { return false; }
}

// ---------- auto-adattamenti del programma fatti dall'ATLETA pro (tabella atleta_adatta) ----------
// L'atleta legge/scrive SOLO la propria riga (RLS); il coach legge quelle di tutti i suoi atleti.
async function caricaAdattaDB() {
  DEMO.adattaSelf = DEMO.adattaSelf || {};
  if (!haDB()) return;
  try {
    const { data } = await sb.from("atleta_adatta").select("atleta_id,dati");
    (data || []).forEach(r => { if (r && r.atleta_id && r.dati) DEMO.adattaSelf[r.atleta_id] = r.dati; });
  } catch (e) { /* tabella assente o offline: niente adattamenti atleta */ }
}
// upsert della riga adatta di un atleta (lo chiama l'atleta per sé; il coach quando "prende" uno slot).
// Debounce 1.2s per atleta: l'editor salva a ogni tasto, ma sul DB scrive una volta sola.
const _adattaTimers = {};
function salvaAdattaAtletaDB(aid) {
  if (!aid || !haDB()) return;
  clearTimeout(_adattaTimers[aid]);
  _adattaTimers[aid] = setTimeout(() => { _adattaTimers[aid] = null; _scriviAdatta(aid); }, 1200);
}
async function _scriviAdatta(aid) {
  const dati = (DEMO.adattaSelf && DEMO.adattaSelf[aid]) || {};
  try {
    if (!dati || !Object.keys(dati).length) { await sb.from("atleta_adatta").delete().eq("atleta_id", aid); return; }
    await sb.from("atleta_adatta").upsert({ atleta_id: aid, dati: dati, updated_at: new Date().toISOString() }, { onConflict: "atleta_id" });
  } catch (e) { /* offline: resta in locale, si risincronizza al prossimo salvataggio */ }
}
// scrive SUBITO gli adattamenti in attesa (prima di un ricaricamento / quando l'app va in background)
async function flushAdattaDB() {
  const ids = Object.keys(_adattaTimers).filter(k => _adattaTimers[k]);
  ids.forEach(k => { clearTimeout(_adattaTimers[k]); _adattaTimers[k] = null; });
  await Promise.all(ids.map(_scriviAdatta));
}
// il coach azzera TUTTI gli adattamenti di un atleta (torna al programma del coach/madre)
async function azzeraAdattaAtletaDB(aid) {
  if (!aid) return;
  if (DEMO.adattaSelf) delete DEMO.adattaSelf[aid];
  if (!haDB()) return;
  try { await sb.from("atleta_adatta").delete().eq("atleta_id", aid); } catch (e) { }
}

// carica TUTTA la cronologia diario di UN atleta (ultimi ~400 giorni) su richiesta — per "vedi tutta la cronologia".
// Il caricamento normale (caricaDati) prende solo ~60 giorni, per restare leggero ed evitare il limite di righe;
// qui si approfondisce un singolo atleta (max ~1 anno di righe, ben sotto il limite).
async function caricaDiarioCompleto(atletaId) {
  if (!atletaId || !haDB()) return false;
  DEMO._diarioFull = DEMO._diarioFull || {};
  if (DEMO._diarioFull[atletaId]) return true;   // già caricato in questa sessione
  const dd = new Date(Date.now() - 400 * 86400000);
  const dalISO = dd.getFullYear() + "-" + String(dd.getMonth() + 1).padStart(2, "0") + "-" + String(dd.getDate()).padStart(2, "0");
  try {
    const { data: diari, error } = await sb.from("diario")
      .select("atleta_id,data,ore_sonno,sonno_qualita,stress,dolori,energia,peso,ciclo,fastidi,dove_fastidi,note")
      .eq("atleta_id", atletaId).gte("data", dalISO).order("data", { ascending: false });
    if (error) return false;
    const arr = (diari || []).map(r => {
      const vc = { data: r.data, sonno_qualita: r.sonno_qualita, stress: r.stress, dolori: r.dolori, energia: r.energia, oreSonno: r.ore_sonno, peso: r.peso, ciclo: r.ciclo, fastidi: r.fastidi, doveFastidi: r.dove_fastidi || "", note: r.note || "" };
      const p = (typeof prontezza === "function") ? prontezza(vc) : null;
      vc.prontezza = p == null ? null : Math.round(p * 100) / 100;
      return vc;
    });
    DEMO.diariStorico = DEMO.diariStorico || {};
    DEMO.diariStorico[atletaId] = arr;   // sostituisce il sottoinsieme a 60 giorni con la cronologia più lunga
    DEMO._diarioFull[atletaId] = true;
    return true;
  } catch (e) { return false; }
}

// diario di oggi dell'atleta → DB (upsert per atleta+data). Solo l'atleta scrive il proprio (RLS).
async function salvaDiarioDB(dataISO, d) {
  const aid = S.utente && S.utente.atletaId;
  if (!aid) return;
  if (atletaBloccato(aid)) return;
  const payload = {
    atleta_id: aid, data: dataISO,
    ore_sonno: d.oreSonno, sonno_qualita: d.sonno_qualita, stress: d.stress, dolori: d.dolori, energia: d.energia,
    peso: d.peso, ciclo: !!d.ciclo, fastidi: !!d.fastidi, dove_fastidi: d.doveFastidi || null, note: d.note || null
  };
  if (!haDB()) { _codaDiarioAggiungi(payload); return; }   // niente rete: metti in coda, si reinvia da sola
  try {
    const { error } = await sb.from("diario").upsert(payload, { onConflict: "atleta_id,data" });
    if (error) { _codaDiarioAggiungi(payload); return; }
    _codaDiarioFlush();   // salvataggio ok → tento di svuotare eventuale arretrato
  } catch (e) { _codaDiarioAggiungi(payload); }   // offline / errore rete: resta in coda
}

// ---------- CODA OFFLINE delle sedute svolte (localStorage): se il salvataggio nel DB fallisce
// (niente rete), la seduta resta in coda e viene reinviata da sola alla riconnessione / al prossimo login. ----------
const _CODA_KEY = "metis_coda_svolte";
function _codaLeggi() { try { return JSON.parse(localStorage.getItem(_CODA_KEY) || "[]"); } catch (e) { return []; } }
function _codaScrivi(arr) { try { localStorage.setItem(_CODA_KEY, JSON.stringify(arr)); } catch (e) { /* storage pieno */ } }
function _codaAggiungi(p) {
  const arr = _codaLeggi();
  const i = arr.findIndex(x => x.atleta_id === p.atleta_id && x.chiave === p.chiave);
  if (i >= 0) arr[i] = p; else arr.push(p);   // dedup: una sola voce per atleta+seduta (l'ultima vince)
  _codaScrivi(arr);
}
function codaSvoltePendenti() { return _codaLeggi().length; }

// ---------- CODA OFFLINE del DIARIO: un diario compilato senza rete non va perso, resta sul telefono
// e si reinvia da solo alla riconnessione / al prossimo accesso (stesso principio delle sedute). ----------
const _CODA_DIARIO_KEY = "metis_coda_diario";
function _codaDiarioLeggi() { try { return JSON.parse(localStorage.getItem(_CODA_DIARIO_KEY) || "[]"); } catch (e) { return []; } }
function _codaDiarioScrivi(arr) { try { localStorage.setItem(_CODA_DIARIO_KEY, JSON.stringify(arr)); } catch (e) { /* storage pieno */ } }
function _codaDiarioAggiungi(p) {
  const arr = _codaDiarioLeggi();
  const i = arr.findIndex(x => x.atleta_id === p.atleta_id && x.data === p.data);
  if (i >= 0) arr[i] = p; else arr.push(p);   // una sola voce per atleta+giorno (l'ultima vince)
  _codaDiarioScrivi(arr);
}
function codaDiarioPendenti() { return _codaDiarioLeggi().length; }
// Invio della coda: UN invio alla volta, e dalla coda tolgo SOLO la voce appena inviata (riletta al momento).
// Prima si riscriveva la coda intera alla fine → una voce aggiunta DURANTE l'invio veniva cancellata (persa).
let _codaDiarioInCorso = null;
function _codaDiarioFlush() {
  if (_codaDiarioInCorso) return _codaDiarioInCorso;
  _codaDiarioInCorso = (async () => {
    if (!haDB()) return { rimasti: codaDiarioPendenti(), errore: null };
    const arr = _codaDiarioLeggi();
    let ultimo = null;
    for (const p of arr) {
      try {
        const { error } = await sb.from("diario").upsert(p, { onConflict: "atleta_id,data" });
        if (error) { ultimo = error.message || String(error); continue; }
        const cur = _codaDiarioLeggi(), js = JSON.stringify(p);
        const i = cur.findIndex(x => x.atleta_id === p.atleta_id && x.data === p.data && JSON.stringify(x) === js);   // se nel frattempo è stata aggiornata, resta la nuova
        if (i >= 0) { cur.splice(i, 1); _codaDiarioScrivi(cur); }
      } catch (e) { ultimo = (e && e.message) || String(e); }
    }
    return { rimasti: codaDiarioPendenti(), errore: ultimo };
  })().finally(() => { _codaDiarioInCorso = null; });
  return _codaDiarioInCorso;
}
// totale voci in attesa (sedute + diario): per il banner "da inviare"
function codaTotalePendenti() { return codaSvoltePendenti() + codaDiarioPendenti(); }

// alla riconnessione, reinvia da soli sedute + diario in coda e aggiorna la schermata
if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("online", function () {
    if (typeof flushDatiDB === "function") { try { flushDatiDB(); } catch (e) { } }   // modifiche coach fatte offline
    Promise.all([_codaFlush(), _codaDiarioFlush()]).then(function () { if (typeof disegna === "function") disegna(); });
  });
}
// prova a reinviare tutte le sedute in coda; toglie dalla coda solo quelle andate a buon fine
let _codaInCorso = null;
function _codaFlush() {
  if (_codaInCorso) return _codaInCorso;
  _codaInCorso = (async () => {
    if (!haDB()) return { rimasti: codaSvoltePendenti(), errore: null };
    const arr = _codaLeggi();
    let ultimo = null;
    for (const p of arr) {
      try {
        const { error } = await sb.from("seduta_svolta").upsert(p, { onConflict: "atleta_id,chiave" });
        if (error) { ultimo = error.message || String(error); continue; }
        const cur = _codaLeggi(), js = JSON.stringify(p);
        const i = cur.findIndex(x => x.atleta_id === p.atleta_id && x.chiave === p.chiave && JSON.stringify(x) === js);
        if (i >= 0) { cur.splice(i, 1); _codaScrivi(cur); }
      } catch (e) { ultimo = (e && e.message) || String(e); }
    }
    return { rimasti: codaSvoltePendenti(), errore: ultimo };
  })().finally(() => { _codaInCorso = null; });
  return _codaInCorso;
}
// invio MANUALE della coda (pulsante "Invia ora"): forza la sincronizzazione delle sedute rimaste sul telefono
async function inviaCodaOra() {
  const prima = codaTotalePendenti();
  if (!prima) { alert("Non c'è nulla in attesa: è tutto già inviato. ✓"); return; }
  if (!haDB()) { alert("Sembra che tu sia offline: appena torni online si inviano da soli. Riprova con una connessione attiva."); return; }
  const btn = document.querySelector('button[onclick="inviaCodaOra()"]'); if (btn) { btn.textContent = "Invio in corso…"; btn.disabled = true; }
  const r1 = await _codaFlush();
  const r2 = await _codaDiarioFlush();
  await caricaDati();   // ricarica dal DB così compaiono in calendario/andamento/allenatore
  const dopo = codaTotalePendenti(), inviati = prima - dopo;
  if (dopo === 0) alert("✓ Inviati " + inviati + " element" + (inviati === 1 ? "o" : "i") + " (allenamenti/diario). Ora si vedono e l'allenatore li riceve.");
  else alert("Inviati " + inviati + ", " + dopo + " non riuscit" + (dopo === 1 ? "o" : "i") + ".\nMotivo: " + ((r1 && r1.errore) || (r2 && r2.errore) || "connessione") + "\nRiprova con una buona connessione o avvisa l'allenatore.");
  disegna();
}

// Doppioni di seduta_svolta: la STESSA seduta salvata con una CHIAVE diversa (es. "Modifica allenamento"
// cambia l'id del giorno g_n → g_900n, oppure un ri-salvataggio) crea due righe per lo stesso
// (atleta, data, tipo, giorno) → in lettura venivano SOMMATE entrambe (volume/presenze/km RADDOPPIATI).
// Qui ne tengo UNA sola per (atleta,data,tipo,giorno): la più "completa" (più tempi/pesi/misure segnati).
// Due sedute dello stesso giorno ma con GIORNO diverso (seconda seduta legittima) restano distinte.
function _dedupSvolte(list) {
  const _compl = sv => {
    const d = sv.dati || {}; let n = 0;
    (d.elementi || []).forEach(e => {
      (e.tempi || []).forEach(v => { if (v != null) n++; });
      (e.misure || []).forEach(v => { if (v != null) n++; });
      (e.misureSeg || []).forEach(v => { if (v != null) n++; });
    });
    (d.esercizi || []).forEach(x => { (x.vbt || []).forEach(v => { if (v != null) n++; }); if (x.pesoFatto != null && x.pesoFatto !== "") n++; });
    return n + (sv.rpe != null ? 1 : 0) + (sv.durata_min != null ? 1 : 0);
  };
  const by = {}, extra = [];
  (list || []).forEach(sv => {
    if (sv.tipo === "extra") { extra.push(sv); return; }   // gli allenamenti in più sono sempre distinti
    const k = sv.atleta_id + "|" + sv.data + "|" + sv.tipo + "|" + (sv.giorno == null ? "_" : sv.giorno);
    if (!by[k] || _compl(sv) > _compl(by[k])) by[k] = sv;
  });
  return Object.keys(by).map(k => by[k]).concat(extra);
}

// TAPPA 4 — seduta svolta dall'atleta → DB (upsert per atleta+chiave). Solo l'atleta scrive la propria (RLS).
async function salvaSedutaSvoltaDB(s) {
  if (!s) return;
  const aid = s.atletaId || (S.utente && S.utente.atletaId);   // l'atleta della seduta (coach corregge quella dell'atleta)
  if (!aid) return;
  if (atletaBloccato(aid)) return;
  const dati = s.tipo === "pista"
    ? { notaSessione: s.notaSessione || "", bici: !!s.bici, fcReale: s.fcReale || "", superficie: s.superficie || "", dPos: s.dPos ?? null, dNeg: s.dNeg ?? null, notaPercorso: s.notaPercorso || "", elementi: (s.elementi || []).map(e => ({ contenuto: e.contenuto || "", bici: !!e.bici, fc: e.fc, distanza: e.distanza, ripetute: e.ripetute, percentuale: e.percentuale, target: e.target, tempi: e.tempi, misure: e.misure, salti: !!e.salti, rincorsa: e.rincorsa, misureSalti: e.misureSalti, corsa: !!e.corsa, min: e.min, minFatti: e.minFatti, volFatto: e.volFatto, mezzo: e.mezzo, lanci: e.lanci, kg: e.kg, tipo: e.tipo, perc: e.perc, seg: !!e.seg, segSec: e.segSec, intervalli: e.intervalli, misureSeg: e.misureSeg, fk: !!e.fk, fkBlocchi: e.fkBlocchi, scala: e.scala, blocchi: e.blocchi, distanze: e.distanze, targets: e.targets, set: e.set, recuperoSerie: e.recuperoSerie, rpe: e.rpe, nonCompletato: !!e.nonCompletato, notaAtleta: e.notaAtleta || "" })) }
    : { notaSessione: s.notaSessione || "", esercizi: (s.esercizi || []).map(x => ({ nome: x.nome, serie: x.serie, rep: x.rep, percentuale: x.percentuale, peso: x.peso, pesoFatto: x.pesoFatto != null ? x.pesoFatto : null, vbtTarget: x.vbtTarget, vbt: x.vbt, fatte: x.fatte || null, ss: x.ss || "", rpe: x.rpe, nonCompletato: !!x.nonCompletato, serieFatte: x.serieFatte, repFatte: x.repFatte, notaAtleta: x.notaAtleta || "" })) };
  const payload = {
    atleta_id: aid, chiave: s.id, tipo: s.tipo,
    data: s.dataISO || (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10)),
    durata_min: s.durata, rpe: s.rpe, fastidi: !!s.fastidi, giorno: s.giorno || null, chiusa: true, dati
  };
  // allinea SUBITO lo storico in memoria (senza aspettare il reload): così il carry-forward dei carichi,
  // la lista "svolti", lo screening e le presenze riflettono la modifica appena fatta.
  DEMO.seduteSvolte = DEMO.seduteSvolte || {};
  const _lst = DEMO.seduteSvolte[aid] = DEMO.seduteSvolte[aid] || [];
  const _sv = { atleta_id: aid, data: payload.data, tipo: payload.tipo, giorno: payload.giorno, durata_min: payload.durata_min, rpe: payload.rpe, fastidi: payload.fastidi, dati: payload.dati };
  // togli TUTTE le versioni vecchie della stessa seduta (anche se salvate con una chiave diversa, es. "Modifica
  // allenamento"): stesso (data, tipo, giorno) → una sola, così il volume non si raddoppia.
  const _same = x => x.data === payload.data && x.tipo === payload.tipo && (x.giorno == null || payload.giorno == null || x.giorno === payload.giorno);
  for (let k = _lst.length - 1; k >= 0; k--) if (_same(_lst[k])) _lst.splice(k, 1);
  _lst.push(_sv);
  if (typeof _invalidaSeduteGen === "function") _invalidaSeduteGen();   // settimane future non ancora fatte → si rigenerano col nuovo carico
  if (!haDB()) { _codaAggiungi(payload); return; }   // nessun DB al momento: metti in coda
  try {
    const { error } = await sb.from("seduta_svolta").upsert(payload, { onConflict: "atleta_id,chiave" });
    if (error) { _codaAggiungi(payload); return; }
    // elimina gli eventuali DOPPIONI nel DB: stessa seduta (atleta/data/tipo/giorno) salvata con un'altra chiave.
    try {
      let dq = sb.from("seduta_svolta").delete().eq("atleta_id", aid).eq("data", payload.data).eq("tipo", payload.tipo).neq("chiave", payload.chiave);
      dq = (payload.giorno == null) ? dq.is("giorno", null) : dq.eq("giorno", payload.giorno);
      await dq;
    } catch (e2) { /* pulizia non critica: se fallisce, ci pensa il dedup in lettura */ }
    _codaFlush();   // salvataggio ok → tento di svuotare eventuale arretrato
  } catch (e) { _codaAggiungi(payload); }   // offline / errore rete: resta in coda, si reinvia da sola
}
// RISULTATO DI GARA: il registro gare sta nel bundle del coach, che l'atleta NON può scrivere → quelli segnati
// dall'atleta restavano solo sul suo telefono (persi al logout, il coach non li vedeva). Li salvo anche come riga
// seduta_svolta tipo "gara" (l'atleta può scrivere le sue), e al caricamento li riunisco al registro.
async function salvaRisultatoGaraDB(r) {
  if (!r || !r.atletaId || !haDB() || String(r.atletaId).startsWith("loc")) return true;
  const payload = { atleta_id: r.atletaId, chiave: "gara-" + r.id, tipo: "gara", data: r.data || oggiISO(), durata_min: null, rpe: null, fastidi: false, giorno: null, chiusa: true, dati: { gara: r } };
  try { const { error } = await sb.from("seduta_svolta").upsert(payload, { onConflict: "atleta_id,chiave" }); if (error) { alert("Errore nel salvataggio del risultato: " + error.message); return false; } } catch (e) { alert("Salvataggio del risultato non riuscito (connessione?)."); return false; }
  return true;
}
async function eliminaRisultatoGaraDB(r) {
  if (!r || !r.atletaId || !haDB()) return;
  try { await sb.from("seduta_svolta").delete().eq("atleta_id", r.atletaId).eq("chiave", "gara-" + r.id); } catch (e) { }
}
// FREQUENZA CARDIACA importata dall'orologio: la lego alla GIORNATA (una riga seduta_svolta
// a parte, tipo "fc", che NON conta come seduta svolta). Coach e atleta la rivedono nella seduta.
async function salvaFcDB(aid, data, fcData) {
  if (!aid || !data) return false;
  DEMO.fcSedute = DEMO.fcSedute || {};
  (DEMO.fcSedute[aid] = DEMO.fcSedute[aid] || {})[data] = fcData;
  if (!haDB() || String(aid).startsWith("loc")) return true;
  const payload = { atleta_id: aid, chiave: "fc-" + data, tipo: "fc", data: data, durata_min: null, rpe: null, fastidi: false, giorno: null, chiusa: true, dati: { fc: fcData } };
  try { const { error } = await sb.from("seduta_svolta").upsert(payload, { onConflict: "atleta_id,chiave" }); if (error) { alert("Errore nel salvataggio FC: " + error.message); return false; } } catch (e) { alert("Salvataggio FC non riuscito (connessione?)."); return false; }
  return true;
}
async function eliminaFcDB(aid, data) {
  if (DEMO.fcSedute && DEMO.fcSedute[aid]) delete DEMO.fcSedute[aid][data];
  if (haDB() && aid && !String(aid).startsWith("loc")) { try { await sb.from("seduta_svolta").delete().eq("atleta_id", aid).eq("chiave", "fc-" + data); } catch (e) { } }
  return true;
}
// CRONOMETRO allenatore: salva i tempi sulla giornata dell'atleta come seduta_svolta "DA CONFERMARE"
// (chiusa=false, dati.daConfermare). L'atleta la ritrova sul suo giorno, controlla i tempi, mette l'RPE e conferma.
async function salvaCronoDaConfermareDB(aid, data, giorno, dati) {
  if (!aid || !data) return;
  if (typeof atletaBloccato === "function" && atletaBloccato(aid)) return;
  DEMO.cronoDaConfermare = DEMO.cronoDaConfermare || {};
  DEMO.cronoDaConfermare[aid] = (DEMO.cronoDaConfermare[aid] || []).filter(c => !(c.data === data && (c.giorno == null || giorno == null || c.giorno === giorno)));
  DEMO.cronoDaConfermare[aid].push({ data: data, giorno: giorno, tipo: "pista", contenuto: dati.cronoContenuto || "", distanza: Number(dati.cronoDist) || 0, tempi: (dati.cronoTempi || []).slice() });
  if (!haDB()) return;
  const payload = { atleta_id: aid, chiave: "crono-" + data + (giorno != null ? "-g" + giorno : ""), tipo: "pista", data: data, durata_min: null, rpe: null, fastidi: false, giorno: giorno != null ? giorno : null, chiusa: false, dati: dati };
  try { await sb.from("seduta_svolta").upsert(payload, { onConflict: "atleta_id,chiave" }); } catch (e) { /* offline: resta in memoria */ }
}
// ripetute di un allenamento IN PIÙ (corsa / pista) → DEMO.pistaLog con extra:true (la corsa continua no: non è una ripetuta)
function _pistaLogDaExtra(sv) {
  const d = (sv && sv.dati) || {};
  if (d.ambito === "palestra" || !Array.isArray(d.elementi)) return;
  DEMO.pistaLog = DEMO.pistaLog || [];
  d.elementi.forEach(e => {
    if (!e || !(Number(e.distanza) > 0) || /continu/i.test(e.contenuto || "")) return;
    const fatti = (e.tempi || []).map(Number).filter(v => v > 0);
    if (!fatti.length) return;
    const somma = fatti.reduce((a, b) => a + b, 0), tmed = somma / fatti.length, tbest = Math.min.apply(null, fatti), dist = Number(e.distanza);
    DEMO.pistaLog.push({ data: sv.data, atletaId: sv.atleta_id, distanza: dist, tempo: Math.round(tmed * 100) / 100, best: Math.round(tbest * 100) / 100, somma: Math.round(somma * 100) / 100, tempi: fatti.map(t => Math.round(t * 100) / 100), volume: (Number(e.ripetute) || fatti.length) * dist, velocita: tmed ? Math.round(dist / tmed * 100) / 100 : null, extra: true });
  });
}
// ALLENAMENTO EXTRA (corsa in più, solo mezzofondo): salvato come seduta_svolta tipo "extra" con km/passo/rpe.
// Riusa la coda offline. In memoria subito (compare e conta i km all'istante).
async function salvaExtraDB(atletaId, ex) {
  if (!atletaId || !ex) return;
  if (atletaBloccato(atletaId)) return;
  const data = ex.data || (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10));
  const payload = {
    atleta_id: atletaId, chiave: "extra-" + Date.now(), tipo: "extra",
    data: data, durata_min: ex.durata != null ? ex.durata : null, rpe: ex.rpe != null ? ex.rpe : null,
    fastidi: false, giorno: null, chiusa: true,
    dati: { extra: true, km: ex.km != null ? ex.km : null, passoSec: ex.passoSec != null ? ex.passoSec : null, dislivello: ex.dislivello != null ? ex.dislivello : null, ambito: ex.ambito || null, cosa: ex.cosa || null, note: ex.note || "", elementi: (ex.elementi && ex.elementi.length) ? ex.elementi : null, esercizi: (ex.esercizi && ex.esercizi.length) ? ex.esercizi : null, orologio: ex.orologio || null }
  };
  DEMO.seduteSvolte = DEMO.seduteSvolte || {};
  (DEMO.seduteSvolte[atletaId] = DEMO.seduteSvolte[atletaId] || []).push({ atleta_id: atletaId, data: data, tipo: "extra", giorno: null, durata_min: payload.durata_min, rpe: payload.rpe, fastidi: false, dati: payload.dati });
  _pistaLogDaExtra({ atleta_id: atletaId, data: data, dati: payload.dati });   // subito nell'Andamento pista
  if (!haDB()) { _codaAggiungi(payload); return; }
  try { const { error } = await sb.from("seduta_svolta").upsert(payload, { onConflict: "atleta_id,chiave" }); if (error) _codaAggiungi(payload); else _codaFlush(); }
  catch (e) { _codaAggiungi(payload); }
}

// ---------- CARICO (sRPE = RPE × minuti) → ACWR + forma (TSB) per atleta ----------
// Durata massima credibile di una seduta: sopra è quasi sempre un errore di battitura (nel DB c'erano sedute da
// 1008′, 5455′, 255833′…) che gonfiava il carico "abituale" per settimane → poi tutti risultavano "rossi".
const DURATA_MAX_CARICO = 300;
// carico di UNA seduta, o null se il dato non è credibile (RPE fuori 1-10, durata mancante o > 5 ore).
// Non si inventa niente: niente "60′ × RPE 5" di riserva.
function caricoSeduta(sv) {
  if (!sv) return null;
  const rpe = Number(sv.rpe), dur = Number(sv.durata_min);
  if (!(rpe > 0 && rpe <= 10) || !(dur > 0 && dur <= DURATA_MAX_CARICO)) return null;
  return rpe * dur;
}
// ACWR "a medie mobili" (Gabbett): carico degli ULTIMI 7 GIORNI ÷ media settimanale degli ultimi 28.
// Prima si usava l'EWMA calcolata fino a oggi: ogni giorno di riposo la faceva crollare (la domenica fino a
// 39 atleti su 50 "rossi") e un ACWR BASSO (< 0.8: scarico, pausa, sedute non segnate) veniva colorato come
// "rischio alto". Ora: rosso SOLO per il picco (> 1.5), giallo 1.3–1.5, il carico basso è un'informazione.
// L'EWMA resta solo per la FORMA (TSB = fitness − fatica), che per natura sale nei giorni di riposo.
function ricalcolaCarico(svolte) {
  const dayMs = 86400000, perA = {}, dubbi = {};
  (svolte || []).forEach(sv => {
    if (!sv || !sv.atleta_id || !sv.data) return;
    if (sv.tipo === "gara" || sv.tipo === "fc" || (sv.dati && (sv.dati.gara || sv.dati.fc))) return;   // non sono allenamenti
    const load = caricoSeduta(sv);
    if (load == null) { if (Number(sv.durata_min) > DURATA_MAX_CARICO) dubbi[sv.atleta_id] = (dubbi[sv.atleta_id] || 0) + 1; return; }
    (perA[sv.atleta_id] = perA[sv.atleta_id] || []).push({ t: new Date(sv.data + "T00:00:00").getTime(), load });
  });
  const oggiMid = new Date(oggiISO() + "T00:00:00").getTime();
  const r2 = x => Math.round(x * 100) / 100;
  Object.keys(perA).forEach(aid => {
    const arr = perA[aid].filter(x => !isNaN(x.t) && x.t <= oggiMid);   // sedute datate nel futuro: non contano
    const m = DEMO.mon[aid] = DEMO.mon[aid] || monDefault();
    m.acwrOk = false; m.caricoBasso = false; m.caricoFermo = null; m.caricoDubbi = dubbi[aid] || 0;
    const nD = m.caricoDubbi;
    const nota = () => nD ? ` ${nD} sedut${nD === 1 ? "a" : "e"} con durata oltre 5 ore ${nD === 1 ? "esclusa" : "escluse"} dal calcolo (probabile errore di battitura).` : "";
    if (!arr.length) { m.acwr = "—"; m.forma = "—"; m.stato = "v"; m.caricoInfo = "In raccolta dati." + nota(); return; }
    const firstT = Math.min.apply(null, arr.map(x => x.t)), lastT = Math.max.apply(null, arr.map(x => x.t));
    const spanGiorni = Math.round((oggiMid - firstT) / dayMs), nSess = arr.length;
    const fermo = Math.round((oggiMid - lastT) / dayMs);
    // servono almeno ~2 settimane e 3 sedute per dare anche solo un numero sensato
    if (spanGiorni < 14 || nSess < 3) {
      m.acwr = "—"; m.forma = "—"; m.stato = "v";
      m.caricoInfo = "In raccolta dati: ACWR e forma diventano affidabili dopo ~4 settimane di allenamenti." + nota();
      return;
    }
    // FORMA (TSB): EWMA acuta (7 g) e cronica (28 g) fino a oggi
    const perDay = {};
    arr.forEach(x => { const d = Math.round((x.t - firstT) / dayMs); perDay[d] = (perDay[d] || 0) + x.load; });
    const la = 2 / (7 + 1), lc = 2 / (28 + 1);
    let ewA = 0, ewC = 0;
    for (let d = 0; d <= spanGiorni; d++) {
      const L = perDay[d] || 0;
      if (d === 0) { ewA = ewC = L; } else { ewA = L * la + ewA * (1 - la); ewC = L * lc + ewC * (1 - lc); }
    }
    const tsb = Math.round((ewC - ewA) * 10) / 10;
    m.forma = (tsb >= 0 ? "+" : "") + tsb;
    // nessuna seduta da più di una settimana: il carico non si può valutare (non è "rischio")
    if (fermo > 7) {
      m.acwr = "—"; m.stato = "v"; m.caricoFermo = fermo;
      m.caricoInfo = `Nessuna seduta con RPE segnata da ${fermo} giorni: carico non valutabile (pausa, infortunio o sedute non chiuse).` + nota();
      return;
    }
    // ACWR a medie mobili: ultimi 7 giorni (oggi compreso) ÷ (ultimi 28 giorni / 4)
    const somma = n => arr.filter(x => x.t > oggiMid - n * dayMs).reduce((s, x) => s + x.load, 0);
    const acuto = somma(7), cronico = somma(28) / 4;
    const n28 = arr.filter(x => x.t > oggiMid - 28 * dayMs).length;
    if (!(cronico > 0)) { m.acwr = "—"; m.stato = "v"; m.caricoInfo = "In raccolta dati." + nota(); return; }
    const acwr = r2(acuto / cronico);
    m.acwr = String(acwr);
    if (spanGiorni < 28 || nSess < 6 || n28 < 4) {
      // numero mostrato ma NON affidabile (poca storia o poche sedute nell'ultimo mese): niente colori
      m.stato = "v";
      m.caricoInfo = "ACWR indicativo: diventa affidabile dopo ~4 settimane e almeno 4 sedute nell'ultimo mese." + nota();
      return;
    }
    m.acwrOk = true;
    if (acwr > 1.5) { m.stato = "r"; m.caricoInfo = `Picco di carico: negli ultimi 7 giorni ${acwr.toFixed(2)} volte la media delle ultime 4 settimane. Rischio più alto: alleggerisci o aumenta più gradualmente.`; }
    else if (acwr > 1.3) { m.stato = "w"; m.caricoInfo = `Carico in salita (ACWR ${acwr.toFixed(2)}): va bene, ma non aumentare ancora questa settimana.`; }
    else if (acwr < 0.8) { m.stato = "v"; m.caricoBasso = true; m.caricoInfo = `Carico più basso del solito (ACWR ${acwr.toFixed(2)}): scarico, pausa o sedute non segnate. Non è un rischio; al rientro aumenta gradualmente.`; }
    else { m.stato = "v"; m.caricoInfo = ""; }
    m.caricoInfo = (m.caricoInfo + nota()).trim();
  });
}

function aggiungiAtletaLocale(a) {
  const anag = {
    categoria: a.categoria, anno: a.data_nascita ? new Date(a.data_nascita).getFullYear() : "",
    nascita: a.data_nascita ? new Date(a.data_nascita).toLocaleDateString("it-IT") : "",
    gambaStacco: a.gamba_stacco, altezza: a.altezza_cm, peso: a.peso_kg
  };
  DEMO.atleti.push({
    id: a.id, nome: a.nome, disciplina: a.disciplina, specialita: a.specialita || "",   /* null dal DB → "" (prima si leggeva "null") */
    email: a.email || "", haAccesso: !!a.profilo_id, dataNascita: a.data_nascita || "",
    presenzeMese: [0, 0], presenzeStagione: [0, 0], test: [], pb: [], massimali: [],
    scheda: { anagrafica: anag, pb: [], massimali: [], salti: [] }
  });
  DEMO.mon[a.id] = monDefault();
  DEMO.diariCoach[a.id] = diarioDefault();
  DEMO.atleti.sort((x, y) => String(x.nome || "").localeCompare(String(y.nome || ""), "it", { sensitivity: "base" }));
}

async function creaAtleta(d) {
  if (haDB()) {
    const { data, error } = await sb.from("atleta").insert({
      societa_id: S.utente.societaId, nome: d.nome, disciplina: d.disciplina, specialita: d.specialita || null,
      email: (d.email || "").trim().toLowerCase() || null,
      categoria: d.categoria || null, data_nascita: d.data_nascita || null, gamba_stacco: d.gamba_stacco || null,
      altezza_cm: d.altezza_cm || null, peso_kg: d.peso_kg || null
    }).select().single();
    if (error) { alert("Errore nel salvataggio: " + error.message); return false; }
    aggiungiAtletaLocale(data);
    return data.id || true;   // id del nuovo atleta (serve per il flag «online»)
  }
  const id = "loc" + Date.now();
  aggiungiAtletaLocale({ id, ...d });
  return id;
}
// imposta/aggiorna l'email di accesso di un atleta esistente (il coach la dà all'atleta per registrarsi)
async function impostaEmailAtleta(atletaId, email) {
  if (_bloccatoStop(atletaId)) return false;
  const em = (email || "").trim().toLowerCase();
  if (haDB() && atletaId && !String(atletaId).startsWith("loc")) {
    const { error } = await sb.from("atleta").update({ email: em || null }).eq("id", atletaId);
    if (error) { alert("Errore: " + error.message); return false; }
  }
  const a = _atl(atletaId); if (a) a.email = em;
  return true;
}
// SOSPENDI / RIATTIVA l'accesso di un atleta: blocca (o sblocca) il login tenendo scheda e dati.
async function sospendiAccessoAtleta(atletaId, sospeso) {
  if (_bloccatoStop(atletaId)) return false;
  if (haDB() && atletaId && !String(atletaId).startsWith("loc")) {
    const { error } = await sb.from("atleta").update({ sospeso: !!sospeso }).eq("id", atletaId);
    if (error) { alert("Errore: " + error.message); return false; }
  }
  const a = _atl(atletaId); if (a) a.sospeso = !!sospeso;
  return true;
}
// scheda bloccata (esempio dimostrativo, sola lettura): non modificabile né cancellabile
function atletaBloccato(id) { const a = (DEMO.atleti || []).find(x => x.id === id); return !!(a && a.bloccato); }
function _bloccatoStop(id) { if (atletaBloccato(id)) { alert("🔒 Scheda bloccata (esempio dimostrativo): è in sola lettura e non può essere modificata."); return true; } return false; }

// elimina un atleta e tutti i suoi dati collegati (solo coach)
async function eliminaAtleta(atletaId) {
  if (_bloccatoStop(atletaId)) return false;
  if (haDB() && atletaId && !String(atletaId).startsWith("loc")) {
    let profId = null;
    try { const { data: row } = await sb.from("atleta").select("profilo_id").eq("id", atletaId).single(); profId = row && row.profilo_id; } catch (e) { }
    const { error } = await sb.from("atleta").delete().eq("id", atletaId);
    if (error) { alert("Errore nell'eliminazione: " + error.message); return false; }
    // revoca anche l'ACCESSO: elimina il profilo collegato (l'account non entra più; se lo riaggiungi, al login si ri-collega da solo)
    if (profId) { try { await sb.from("profilo").delete().eq("id", profId); } catch (e) { } }
  }
  DEMO.atleti = (DEMO.atleti || []).filter(a => a.id !== atletaId);
  if (DEMO.mon) delete DEMO.mon[atletaId];
  if (DEMO.diariCoach) delete DEMO.diariCoach[atletaId];
  if (DEMO.report && DEMO.report.daFare) delete DEMO.report.daFare[atletaId];
  return true;
}
// ---------- calendario gare (per gruppo: velocisti / mezzofondo / lanci) ----------
function _applicaGare(gare) {
  DEMO.gareRaw = (gare || []).map(g => ({ id: g.id, data: g.data, luogo: g.luogo, gara: g.gara, obiettivo: g.obiettivo, gruppo: g.gruppo || null }));
  // prossima/gareProssime "società" (retro-compat, usate come fallback): tutte, ordinate per data
  if (DEMO.gareRaw.length) {
    const g0 = DEMO.gareRaw[0];
    DEMO.prossimaGara = { id: g0.id, luogo: g0.luogo, gara: g0.gara, obiettivo: g0.obiettivo, gruppo: g0.gruppo, data: g0.data, traSettimane: (typeof settimaneA === "function" ? settimaneA(g0.data) : 0) };
    DEMO.gareProssime = DEMO.gareRaw.slice(1).map(g => ({ id: g.id, data: (typeof fmtData === "function" ? fmtData(g.data) : g.data), dataISO: g.data, luogo: g.luogo, gara: g.gara, obiettivo: g.obiettivo, gruppo: g.gruppo }));
  } else { DEMO.prossimaGara = null; DEMO.gareProssime = []; }
}
// gare di un gruppo (una gara senza gruppo vale per tutti — retro-compat)
function gareGruppo(g) { return (DEMO.gareRaw || []).filter(x => !x.gruppo || x.gruppo === g); }
// prossima gara futura di un gruppo (per la home atleta e il dettaglio coach)
function prossimaGaraGruppo(g) {
  const nd = new Date(); nd.setHours(0, 0, 0, 0); const now = nd.getTime();
  const arr = gareGruppo(g).map(x => ({ x, t: x.data ? new Date(x.data + "T00:00:00").getTime() : null }))
    .filter(o => o.t != null && o.t >= now).sort((a, b) => a.t - b.t);
  if (!arr.length) return null;
  const g0 = arr[0].x;
  return { id: g0.id, luogo: g0.luogo, gara: g0.gara, obiettivo: g0.obiettivo, data: g0.data, gruppo: g0.gruppo, traSettimane: (typeof settimaneA === "function" ? settimaneA(g0.data) : 0) };
}
async function caricaGare() {
  if (!haDB()) return;
  const { data: gare } = await sb.from("gara").select("id,data,luogo,gara,obiettivo,gruppo").order("data");
  _applicaGare(gare || []);
}
async function creaGara(d) {
  if (haDB()) {
    const { error } = await sb.from("gara").insert({ societa_id: S.utente.societaId, data: d.data || null, luogo: d.luogo || null, gara: d.gara || null, obiettivo: d.obiettivo || null, gruppo: d.gruppo || null });
    if (error) { alert("Errore nel salvataggio della gara: " + error.message); return false; }
    await caricaGare();
  }
  return true;
}
async function eliminaGara(id) {
  if (haDB() && id) {
    const { error } = await sb.from("gara").delete().eq("id", id);
    if (error) { alert("Errore: " + error.message); return false; }
    await caricaGare();
  }
  return true;
}

// aggiorna l'anagrafica dell'atleta (può farlo l'atleta stesso dal suo profilo, o il coach)
async function aggiornaAnagrafica(atletaId, d) {
  if (_bloccatoStop(atletaId)) return false;
  const patch = {
    disciplina: d.disciplina || "velocita", specialita: d.specialita || null, categoria: d.categoria || null,
    data_nascita: d.data_nascita || null, gamba_stacco: d.gamba_stacco || null,
    altezza_cm: d.altezza_cm != null ? d.altezza_cm : null, peso_kg: d.peso_kg != null ? d.peso_kg : null
  };
  if (d.nome != null && d.nome.trim()) patch.nome = d.nome.trim();
  if (haDB() && atletaId && !String(atletaId).startsWith("loc")) {
    const { error } = await sb.from("atleta").update(patch).eq("id", atletaId);
    if (error) { alert("Errore nel salvataggio: " + error.message); return false; }
  }
  const a = _atl(atletaId);
  if (a) {
    if (patch.nome) { a.nome = patch.nome; if (S.utente && S.utente.atletaId === atletaId) S.utente.nome = patch.nome; }
    a.disciplina = d.disciplina || "velocita"; a.specialita = d.specialita || ""; a.dataNascita = d.data_nascita || "";
    a.scheda = a.scheda || {}; a.scheda.anagrafica = a.scheda.anagrafica || {};
    const an = a.scheda.anagrafica;
    an.categoria = d.categoria || "";
    an.anno = d.data_nascita ? new Date(d.data_nascita).getFullYear() : "";
    an.nascita = d.data_nascita ? new Date(d.data_nascita).toLocaleDateString("it-IT") : "";
    an.gambaStacco = d.gamba_stacco || ""; an.altezza = d.altezza_cm; an.peso = d.peso_kg;
  }
  return true;
}

// ---------- scrittura: voci della scheda (PB, massimali, test) ----------
function _atl(id) { return DEMO.atleti.find(a => a.id === id); }

// "" o NaN → null (le colonne numeriche del DB non accettano stringa vuota)
function _numOrNull(x) { if (x === "" || x == null) return null; const n = Number(x); return isNaN(n) ? null : n; }
async function creaPB(atletaId, d) {
  if (_bloccatoStop(atletaId)) return false;
  let id = "loc" + Date.now();
  const origine = d.origine || "gara";
  const tempo = _numOrNull(d.tempo), stagione = _numOrNull(d.stagione), obiettivo = _numOrNull(d.obiettivo), vento = _numOrNull(d.vento);
  if (haDB()) {
    const rec = { atleta_id: atletaId, distanza: d.distanza, tempo, data: d.data || null, stagione, obiettivo, origine };
    if (vento != null) rec.vento = vento;   // colonna opzionale: inviata solo se valorizzata
    const { data, error } = await sb.from("pb").insert(rec).select("id").single();
    if (error) { alert("Errore nel salvataggio: " + error.message); return false; }
    id = data.id;
  }
  const a = _atl(atletaId);
  if (a) {
    a.scheda.pb.push([d.distanza, tempo, fmtDataAnno(d.data), stagione, obiettivo, id, d.data || "", origine, vento]);
    a.scheda.pb.sort((x, y) => rankDist(x[0]) - rankDist(y[0]));
    a.pb.push([d.distanza, tempo]);
  }
  return true;
}
// aggiorna il PB in allenamento per una distanza solo se il tempo è un nuovo migliore (meno = meglio)
async function aggiornaPbAllenamento(atletaId, distanza, tempo, dataISO) {
  if (atletaBloccato(atletaId)) return false; // silenzioso: aggiornamento PB automatico
  if (!atletaId || !distanza || !(tempo > 0)) return false;
  if (!(parseFloat(distanza) > 0) || /NaN|undefined|-/.test(String(distanza))) return false;   // niente PB su "NaN m" / scale "40-50-60 m"
  const a = _atl(atletaId);
  if (a) {
    const attuale = (a.scheda.pb || []).filter(p => p[0] === distanza && (p[7] || "gara") === "allenamento").map(p => Number(p[1]));
    if (attuale.length && Math.min(...attuale) <= tempo) return false; // non è un nuovo PB
  }
  // data = giorno dell'ALLENAMENTO (locale), non "oggi in UTC"
  return creaPB(atletaId, { distanza, tempo: Math.round(tempo * 100) / 100, data: dataISO || (typeof oggiISO === "function" ? oggiISO() : new Date().toISOString().slice(0, 10)), stagione: null, obiettivo: null, origine: "allenamento" });
}

async function creaMassimale(atletaId, d) {
  if (_bloccatoStop(atletaId)) return false;
  let id = "loc" + Date.now();
  if (haDB()) {
    const { data, error } = await sb.from("massimale").insert({ atleta_id: atletaId, esercizio: d.esercizio, kg: d.kg, data: d.data || null, note: d.note || null }).select("id").single();
    if (error) { alert("Errore nel salvataggio: " + error.message); return false; }
    id = data.id;
  }
  const a = _atl(atletaId);
  if (a) { a.scheda.massimali.push([d.esercizio, d.kg, fmtDataAnno(d.data), d.note || "", id, d.data || ""]); a.massimali.push([d.esercizio, d.kg]); }
  return true;
}

async function creaTest(atletaId, d) {
  if (_bloccatoStop(atletaId)) return false;
  let id = "loc" + Date.now();
  if (haDB()) {
    const { data, error } = await sb.from("test").insert({ atleta_id: atletaId, nome: d.nome, valore: d.valore, unita: d.unita || null, data: d.data || null }).select("id").single();
    if (error) { alert("Errore nel salvataggio: " + error.message); return false; }
    id = data.id;
  }
  const a = _atl(atletaId);
  if (a) a.scheda.salti.push([d.nome, d.valore, d.unita || "", fmtDataAnno(d.data), id, d.data || ""]);
  return true;
}

// ---------- MODIFICA di una voce di scheda già esistente (correzione: valore / data / note) ----------
async function aggiornaPB(atletaId, id, d) {
  if (_bloccatoStop(atletaId)) return false;
  const tempo = _numOrNull(d.tempo), stagione = _numOrNull(d.stagione), obiettivo = _numOrNull(d.obiettivo), vento = _numOrNull(d.vento);
  const origine = d.origine || "gara";
  if (haDB() && id && !String(id).startsWith("loc")) {
    const rec = { distanza: d.distanza, tempo, data: d.data || null, stagione, obiettivo, origine, vento: vento != null ? vento : null };
    const { error } = await sb.from("pb").update(rec).eq("id", id);
    if (error) { alert("Errore nel salvataggio: " + error.message); return false; }
  }
  const a = _atl(atletaId);
  if (a && a.scheda.pb) {
    const row = a.scheda.pb.find(r => String(r[5]) === String(id));
    if (row) { row[0] = d.distanza; row[1] = tempo; row[2] = fmtDataAnno(d.data); row[3] = stagione; row[4] = obiettivo; row[6] = d.data || ""; row[7] = origine; row[8] = vento; }
    a.scheda.pb.sort((x, y) => rankDist(x[0]) - rankDist(y[0]));
    a.pb = a.scheda.pb.map(r => [r[0], r[1]]);
  }
  return true;
}
async function aggiornaMassimale(atletaId, id, d) {
  if (_bloccatoStop(atletaId)) return false;
  if (haDB() && id && !String(id).startsWith("loc")) {
    const { error } = await sb.from("massimale").update({ esercizio: d.esercizio, kg: d.kg, data: d.data || null, note: d.note || null }).eq("id", id);
    if (error) { alert("Errore nel salvataggio: " + error.message); return false; }
  }
  const a = _atl(atletaId);
  if (a && a.scheda.massimali) {
    const row = a.scheda.massimali.find(r => String(r[4]) === String(id));
    if (row) { row[0] = d.esercizio; row[1] = d.kg; row[2] = fmtDataAnno(d.data); row[3] = d.note || ""; row[5] = d.data || ""; }
    a.massimali = a.scheda.massimali.map(r => [r[0], r[1]]);
  }
  return true;
}
async function aggiornaTest(atletaId, id, d) {
  if (_bloccatoStop(atletaId)) return false;
  if (haDB() && id && !String(id).startsWith("loc")) {
    const { error } = await sb.from("test").update({ nome: d.nome, valore: d.valore, unita: d.unita || null, data: d.data || null }).eq("id", id);
    if (error) { alert("Errore nel salvataggio: " + error.message); return false; }
  }
  const a = _atl(atletaId);
  if (a && a.scheda.salti) {
    const row = a.scheda.salti.find(r => String(r[4]) === String(id));
    if (row) { row[0] = d.nome; row[1] = d.valore; row[2] = d.unita || ""; row[3] = fmtDataAnno(d.data); row[5] = d.data || ""; }
  }
  return true;
}

async function creaInfortunio(atletaId, d) {
  if (_bloccatoStop(atletaId)) return false;
  let id = "loc" + Date.now();
  if (haDB()) {
    const { data, error } = await sb.from("infortunio").insert({
      atleta_id: atletaId, zona: d.zona, lato: d.lato || null, tipo: d.tipo || null, gravita: d.gravita || null,
      stato: d.stato || "Attivo", dal: d.dataInizio || null, data_inizio: d.dataInizio || null,
      data_rientro: d.dataRientro || null, nota: d.nota || null, aperto: d.stato !== "Risolto"
    }).select("id").single();
    if (error) { alert("Errore nel salvataggio: " + error.message); return false; }
    id = data.id;
  }
  DEMO.infortuni = DEMO.infortuni || [];
  DEMO.infortuni.unshift({ id, atleta: atletaId, zona: d.zona, lato: d.lato, tipo: d.tipo, gravita: d.gravita,
    stato: d.stato || "Attivo", dal: d.dataInizio, dataInizio: d.dataInizio, dataRientro: d.dataRientro, nota: d.nota });
  return true;
}
async function aggiornaInfortunio(id, patch) {
  if (haDB() && id && !String(id).startsWith("loc")) {
    const { error } = await sb.from("infortunio").update(patch).eq("id", id);
    if (error) { alert("Errore: " + error.message); return false; }
  }
  return true;
}
async function eliminaInfortunio(id) {
  if (haDB() && id && !String(id).startsWith("loc")) {
    const { error } = await sb.from("infortunio").delete().eq("id", id);
    if (error) { alert("Errore: " + error.message); return false; }
  }
  return true;
}

async function eliminaVoce(tabella, atletaId, id, arrKey, idx) {
  if (_bloccatoStop(atletaId)) return;
  if (haDB() && id && !String(id).startsWith("loc")) {
    const { error } = await sb.from(tabella).delete().eq("id", id);
    if (error) { alert("Errore: " + error.message); return; }
  }
  const a = _atl(atletaId);
  if (a && a.scheda[arrKey]) a.scheda[arrKey].splice(idx, 1);
  disegna();
}

// ---------- avvio: riprende la sessione se già loggato ----------
async function avvioApp() {
  try {
    // link di reset password (#...type=recovery): mostra il form "nuova password", niente auto-login
    if (typeof location !== "undefined" && /type=recovery/.test((location.hash || "") + (location.search || ""))) {
      S.recupero = true; disegna(); return;
    }
    if (sb) {
      const { data } = await sb.auth.getSession();
      if (data && data.session) { await caricaDati(); }
      else if (typeof ripristina === "function") ripristina();
    } else if (typeof ripristina === "function") ripristina();
  } catch (e) { console.warn("avvio:", e); if (typeof ripristina === "function") ripristina(); }
  if (!S.recupero) disegna();
}
