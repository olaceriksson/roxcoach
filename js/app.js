// Gränssnitt: onboarding, flikar, passvy, loggning och belöningar.
(function () {
  const D = window.RoxData, E = window.RoxEngine;
  const KEY = "roxcoach-v1"; // äldre format med en användare
  const USERS_KEY = "roxcoach-users";
  const $app = document.getElementById("app");
  const WD = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];

  const blank = () => ({
    step: 0, ready: false,
    profile: { name: "", age: "", sex: "m", background: "some", hyroxBefore: false, health: false },
    injuries: {}, equipment: ["gym"], tests: {},
    goal: { division: "open", raceDate: "", goalId: "finish", days: [0, 2, 4, 5], minutes: 60 },
    plan: null, log: {}, adjust: {}, xpBonus: 0, challengesDone: {}, maxStreak: 0, seenBadges: [],
  });

  // Alla användare sparas i ett objekt: { current, users: { id: state } }
  const newId = () => "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let db = loadDb();
  let state = Object.assign(blank(), db.users[db.current]);
  let ui = freshUi();
  fixPlanWeeks();

  // Planer skapade före sommartidsrättningen kan ha en vecka för mycket
  function fixPlanWeeks() {
    let changed = false;
    for (const u of Object.values(db.users)) {
      if (!u.plan || !u.goal || !u.goal.raceDate) continue;
      const w = E.createPlan(u, u.plan.start).weeks;
      if (w !== u.plan.weeks) { u.plan.weeks = w; changed = true; }
    }
    if (changed) { state = Object.assign(blank(), db.users[db.current]); localStorage.setItem(USERS_KEY, JSON.stringify(db)); }
  }

  function freshUi() { return { tab: "today", view: null, date: null, completing: false, testMode: null, testDraft: {} }; }
  function loadDb() {
    try {
      const d = JSON.parse(localStorage.getItem(USERS_KEY));
      if (d && d.users && d.users[d.current]) return d;
    } catch {}
    // Flytta över data från den gamla enanvändarversionen
    const id = newId();
    let old = null;
    try { old = JSON.parse(localStorage.getItem(KEY)); } catch {}
    const d = { current: id, users: { [id]: old || blank() } };
    localStorage.setItem(USERS_KEY, JSON.stringify(d));
    localStorage.removeItem(KEY);
    return d;
  }
  function save() { db.users[db.current] = state; localStorage.setItem(USERS_KEY, JSON.stringify(db)); }
  const isEmptyUser = (u) => !u.ready && !(u.profile && u.profile.name) && !(u.step > 0);
  function otherUsers() {
    return Object.entries(db.users).filter(([id, u]) => id !== db.current && !isEmptyUser(u));
  }
  function switchTo(id) {
    // Släng en tom, oanvänd profil när man lämnar den
    if (isEmptyUser(state) && id !== db.current) delete db.users[db.current];
    db.current = id;
    state = Object.assign(blank(), db.users[id]);
    ui = freshUi();
    save(); render(); scrollTo(0, 0);
  }
  function startNewUser() {
    const id = newId();
    db.users[id] = blank();
    switchTo(id);
  }
  const userLabel = (u) => `${esc((u.profile && u.profile.name) || "Namnlös")}${u.ready ? "" : " <small class='muted'>(ej klar)</small>"}`;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtDate = (s) => E.parseISO(s).toLocaleDateString("sv-SE", { weekday: "short", day: "numeric", month: "short" });

  // ---------- Onboarding ----------
  const STEPS = ["Välkommen", "Om dig", "Hälsa & skador", "Utrustning", "Tester", "Mål", "Din plan"];

  function progressDots() {
    return `<div class="onbtop"><button class="link" data-a="restartOnb">↺ Börja om</button>${otherUsers().length ? `<button class="link" data-a="tab" data-v="users">👥 Byt användare</button>` : ""}</div><div class="steps">${STEPS.map((s, i) => `<span class="${i < state.step ? "done" : i === state.step ? "cur" : ""}" title="${s}"></span>`).join("")}</div>`;
  }

  function vWelcome() {
    return `<div class="hero">
      <div class="logo">ROX<span>COACH</span></div>
      <h1>Från soffan till startlinjen 🏁</h1>
      <p>Jag är din Hyrox-coach. Först tar vi reda på var du står idag – med frågor och några enkla tester. Sen bygger vi en plan som passar din kropp, dina mål och din kalender.</p>
      <ul class="feat"><li>🧪 Fysiska tester för att mäta din nivå</li><li>🩹 Hänsyn till skador och utrustning</li><li>📅 Plan fram till din tävling</li><li>🔥 XP, nivåer, streaks och märken</li></ul>
      ${installCard()}
      <button class="btn big" data-a="next">Kom igång${otherUsers().length ? " som ny användare" : ""}</button>
      ${otherUsers().length ? `<div class="card"><h3>Eller fortsätt som</h3><div class="list">${otherUsers().map(([id, u]) => `<button class="btn ghost" data-a="switchUser" data-id="${id}">👤 ${userLabel(u)}</button>`).join("")}</div></div>` : ""}
    </div>`;
  }

  function vProfile() {
    const p = state.profile;
    const bg = [["new", "Ny på träning", "Tränar sällan eller inte alls"], ["some", "Lite vana", "1–2 pass/vecka"], ["regular", "Regelbunden", "3–4 pass/vecka"], ["athlete", "Erfaren", "5+ pass/vecka, tävlat"]];
    return `<h2>Berätta om dig</h2>
      <label>Förnamn<input data-f="profile.name" value="${esc(p.name)}" placeholder="Vad ska jag kalla dig?"></label>
      <label>Ålder<input type="number" data-f="profile.age" value="${esc(p.age)}" min="14" max="90" inputmode="numeric"></label>
      <label>Klass (styr vikter i Hyrox)</label>
      <div class="chips">${[["m", "Man"], ["f", "Kvinna"]].map(([v, l]) => `<button class="chip ${p.sex === v ? "on" : ""}" data-a="set" data-k="profile.sex" data-v="${v}">${l}</button>`).join("")}</div>
      <label>Träningsbakgrund</label>
      <div class="cards">${bg.map(([v, l, d]) => `<button class="opt ${p.background === v ? "on" : ""}" data-a="set" data-k="profile.background" data-v="${v}"><b>${l}</b><small>${d}</small></button>`).join("")}</div>
      <label class="check"><input type="checkbox" data-f="profile.hyroxBefore" ${p.hyroxBefore ? "checked" : ""}> Jag har gjort Hyrox förut</label>
      ${nav()}`;
  }

  function vInjuries() {
    const inj = state.injuries;
    return `<h2>Hälsa & skador</h2>
      <div class="card warn-card">
        <label class="check"><input type="checkbox" data-f="profile.health" ${state.profile.health ? "checked" : ""}> Jag har hjärt-/kärlproblem, bröstsmärta vid ansträngning, yrsel/svimning eller annan sjukdom som kan påverka träning</label>
        ${state.profile.health ? `<p class="warn">👩‍⚕️ Prata med läkare innan du börjar med hård träning eller gör maxtesterna. Appen ersätter inte medicinsk rådgivning.</p>` : ""}
      </div>
      <p class="muted">Har du ont någonstans eller en skada? Markera området och hur mycket det gör ont vid belastning. Övningar som belastar området byts ut automatiskt.</p>
      ${D.INJURIES.map((x) => {
        const on = !!inj[x.id];
        const pain = on ? inj[x.id].pain : 3;
        return `<div class="inj ${on ? "on" : ""}">
          <label class="check"><input type="checkbox" data-a="toggleInj" data-id="${x.id}" ${on ? "checked" : ""}> ${x.label}</label>
          ${on ? `<div class="pain"><span>Smärta vid belastning: <b>${pain}/10</b> – ${painText(pain)}</span>
            <input type="range" min="0" max="10" value="${pain}" data-f="injuries.${x.id}.pain">
            <input placeholder="Kort beskrivning (valfritt), t.ex. löparknä" data-f="injuries.${x.id}.note" value="${esc(inj[x.id].note || "")}"></div>` : ""}
        </div>`;
      }).join("")}
      ${Object.values(inj).some((i) => i.pain >= 7) ? `<p class="warn">🩺 Hög smärta – låt en fysioterapeut bedöma skadan. Planen undviker området helt tills vidare.</p>` : ""}
      ${nav()}`;
  }
  const painText = (p) => (p <= 2 ? "lätt känning, anpassa" : p <= 3 ? "märkbar – försiktig belastning" : p <= 6 ? "byts ut i planen" : "undviks helt");

  function vEquipment() {
    return `<h2>Vad har du tillgång till?</h2>
      <p class="muted">Saknas något byter planen till smarta alternativ. "Gym" räknas som kettlebells, wall ball, roddmaskin och löpband.</p>
      <div class="cards two">${D.EQUIPMENT.map((x) => `<button class="opt ${state.equipment.includes(x.id) ? "on" : ""}" data-a="toggleEq" data-id="${x.id}"><b>${x.label}</b></button>`).join("")}</div>
      ${nav()}`;
  }

  function vTests(isRetest) {
    const sex = state.profile.sex;
    return `<h2>${isRetest ? "Gör om testerna 🧪" : "Dags att testa dig! 🧪"}</h2>
      <p class="muted">${isRetest ? "Jämför med förra gången. Gör de du kan – resten kan du hoppa över." : "Gör testerna under 1–2 dagar, fräsch och uppvärmd. Hoppa över de som inte passar – då uppskattar jag nivån utifrån din bakgrund. Du kan fylla i senare också."}</p>
      ${D.TESTS.map((t) => {
        const st = testAdvice(t);
        const last = E.latestTest(state, t.id);
        const cur = ui.testDraft[t.id] != null ? ui.testDraft[t.id] : "";
        const tv = E.testValue(t, cur);
        const lvl = tv.value != null ? E.testLevel(t, tv.value, sex) : null;
        const hint = tv.error ? `<p class="warn">⚠️ ${tv.error}</p>` : tv.value != null && t.unit === "tid" ? `<p class="muted tiny">Tolkas som <b>${E.fmtTime(tv.value)}</b> min</p>` : "";
        return `<div class="test ${st ? "dim" : ""}">
          <div class="th"><b>${D.CATEGORIES[t.category].icon} ${t.name}</b>${lvl ? `<span class="lvl l${lvl}">Nivå ${lvl}</span>` : ""}</div>
          <p>${t.how}</p>
          ${st ? `<p class="warn">${st}</p>` : ""}
          ${last ? `<p class="muted">Senast: <b>${fmtVal(t, last.value)}</b> (${fmtDate(last.date)})</p>` : ""}
          <input data-test="${t.id}" value="${esc(cur)}" placeholder="${t.unit === "tid" ? "min:sek, t.ex. 4:35" : t.unit === "sek" ? "sekunder" : "antal reps"}" inputmode="${t.unit === "tid" ? "decimal" : "numeric"}">
          ${hint}
        </div>`;
      }).join("")}
      ${isRetest ? `<div class="navb"><button class="btn ghost" data-a="closeTests">Avbryt</button><button class="btn" data-a="saveTests">Spara resultat</button></div>` : nav("Spara & fortsätt")}`;
  }
  function testAdvice(t) {
    if (t.needs && !E.hasEquip(state, t.needs)) return "Saknar utrustning – hoppa över.";
    const sev = Math.max(...t.avoid.map((a) => E.injurySeverity(state, a)));
    if (sev >= 4) return "⚠️ Hoppa över p.g.a. din skada.";
    if (sev >= 0) return "⚠️ Var försiktig – avbryt vid smärta över 3/10.";
    if (state.profile.health) return "Rådgör med läkare innan maxtester.";
    return "";
  }
  const fmtVal = (t, v) => (t.unit === "tid" ? E.fmtTime(v) : `${v} ${t.unit}`);

  // Stoppa sparning om något fält är felaktigt ifyllt, så att inget orimligt sparas.
  function testInputErrors() {
    return D.TESTS.filter((t) => E.testValue(t, ui.testDraft[t.id]).error);
  }
  function blockOnTestErrors() {
    const bad = testInputErrors();
    if (!bad.length) return false;
    render();
    toast(`Kolla ${bad.map((t) => t.name.split(" –")[0]).join(", ")} – värdet verkar fel.`);
    return true;
  }

  function commitTests() {
    let n = 0;
    for (const t of D.TESTS) {
      const raw = ui.testDraft[t.id];
      if (raw == null || raw === "") continue;
      const tv = E.testValue(t, raw);
      if (tv.value == null) continue;
      const v = tv.value;
      state.tests[t.id] = state.tests[t.id] || [];
      state.tests[t.id].push({ date: E.today(), value: v });
      n++;
    }
    ui.testDraft = {};
    return n;
  }

  function vGoal() {
    const g = state.goal;
    return `<h2>Ditt mål 🎯</h2>
      <label>Klass</label>
      <div class="chips">${D.DIVISIONS.map((d) => `<button class="chip ${g.division === d.id ? "on" : ""}" data-a="set" data-k="goal.division" data-v="${d.id}">${d.label}</button>`).join("")}</div>
      <label>Tävlingsdatum (lämna tomt om du inte bestämt)<input type="date" data-f="goal.raceDate" value="${esc(g.raceDate)}" min="${E.iso(E.addDays(new Date(), 14))}"></label>
      <label>Målsättning</label>
      <div class="chips">${D.GOALS.map((x) => `<button class="chip ${g.goalId === x.id ? "on" : ""}" data-a="set" data-k="goal.goalId" data-v="${x.id}">${x.label}</button>`).join("")}</div>
      <label>Vilka dagar kan du träna? <span class="muted">(${g.days.length} pass/vecka – välj 2–6)</span></label>
      <div class="chips days">${WD.map((d, i) => `<button class="chip ${g.days.includes(i) ? "on" : ""}" data-a="toggleDay" data-i="${i}">${d}</button>`).join("")}</div>
      <label>Tid per pass</label>
      <div class="chips">${[30, 45, 60, 75, 90].map((m) => `<button class="chip ${g.minutes === m ? "on" : ""}" data-a="set" data-k="goal.minutes" data-v="${m}" data-num="1">${m} min</button>`).join("")}</div>
      ${nav("Skapa min plan ✨", g.days.length < 2 || g.days.length > 6)}`;
  }

  function realism() {
    const pred = E.predictFinish(state);
    const goal = D.GOALS.find((x) => x.id === state.goal.goalId);
    const weeks = state.plan ? state.plan.weeks : 12;
    // Antag ~1–1,5 % förbättring per vecka, beroende på volym och nivå
    const perWeek = 0.004 + 0.0015 * state.goal.days.length - 0.0008 * E.overallLevel(state);
    const projected = pred * Math.max(0.88, Math.pow(1 - Math.max(0.002, perWeek), Math.max(0, weeks - 1)));
    let verdict, cls;
    if (!goal.seconds) { verdict = "Att ta sig i mål är ett grymt mål – planen fokuserar på att du ska må bra hela vägen."; cls = "ok"; }
    else if (projected <= goal.seconds) { verdict = "Realistiskt! Kör planen så ska det gå. 💪"; cls = "ok"; }
    else if (projected <= goal.seconds * 1.08) { verdict = "Utmanande men möjligt – kräver att du genomför nästan alla pass."; cls = "mid"; }
    else { verdict = "Väldigt tufft på den här tiden. Fundera på ett senare lopp, fler pass/vecka eller ett delmål – du kan ändra under Profil."; cls = "hard"; }
    return { pred, projected, verdict, cls, goal };
  }

  function vPlanProposal() {
    if (!state.plan) state.plan = E.createPlan(state);
    const r = realism();
    const cats = E.categoryLevels(state);
    const W = state.plan.weeks;
    const phases = [];
    for (let w = 0; w < W; w++) {
      const ph = E.phaseOf(state, w);
      if (phases.length && phases[phases.length - 1].ph === ph) phases[phases.length - 1].n++;
      else phases.push({ ph, n: 1 });
    }
    const wk = E.weekSessions(state, 1 < W ? 1 : 0);
    const weakest = Object.entries(cats).sort((a, b) => a[1] - b[1])[0];
    return `<h2>Ditt förslag, ${esc(state.profile.name || "atlet")} 🗺️</h2>
      <div class="card">
        <h3>Din profil idag</h3>
        ${catBars(cats)}
        <p class="muted">Största utvecklingspotential: <b>${D.CATEGORIES[weakest[0]].label}</b> – planen lägger extra fokus där.</p>
      </div>
      <div class="card">
        <h3>Prognos</h3>
        <div class="kpis"><div><small>Idag</small><b>${E.fmtTime(r.pred)}</b></div><div><small>Vid tävling</small><b>${E.fmtTime(r.projected)}</b></div><div><small>Mål</small><b>${r.goal.seconds ? E.fmtTime(r.goal.seconds) : "Mål!"}</b></div></div>
        <p class="verdict ${r.cls}">${r.verdict}</p>
        <p class="muted tiny">Prognosen är en grov uppskattning utifrån testerna. Den blir bättre när du gör om testerna.</p>
      </div>
      <div class="card">
        <h3>${W} veckor i ${phases.length} faser</h3>
        <div class="phasebar">${phases.map((p) => `<div style="flex:${p.n};background:${E.PHASES[p.ph].color}"><span>${E.PHASES[p.ph].name}</span></div>`).join("")}</div>
        ${phases.map((p) => `<p class="tiny"><b style="color:${E.PHASES[p.ph].color}">${E.PHASES[p.ph].name} (${p.n} v)</b> – ${E.PHASES[p.ph].desc}</p>`).join("")}
        <p class="tiny muted">Var 4:e vecka är en lättare vecka med nya tester – en "bossfight" där du ser dina framsteg. Belastningen ökar gradvis vecka för vecka.</p>
        ${E.simWeeks(state).length ? `<p class="tiny">🏟️ Simuleringar: ${E.simWeeks(state).map((x) => `vecka ${x.week + 1} (${x.kind === "full" ? "hel" : "halv"})`).join(", ")} – den sista ca 3 veckor före start.</p>` : ""}
      </div>
      <div class="card">
        <h3>En typisk vecka</h3>
        ${wk.map((s) => { const w = E.buildWorkout(state, s); return `<div class="wkrow"><span class="day">${WD[E.weekdayIdx(E.parseISO(s.date))]}</span><span>${w.emoji} ${w.title}</span><small>${w.minutes} min</small></div>`; }).join("")}
      </div>
      <div class="navb"><button class="btn ghost" data-a="back">Justera</button><button class="btn" data-a="accept">Kör! 🚀</button></div>`;
  }

  function catBars(cats, first) {
    return `<div class="bars">${Object.entries(D.CATEGORIES).map(([k, c]) => {
      const v = cats[k], f = first ? first[k] : null;
      return `<div class="bar"><span>${c.icon} ${c.label}</span><div class="track">${f != null && f < v ? `<i class="ghost" style="width:${(f / 5) * 100}%"></i>` : ""}<i style="width:${(v / 5) * 100}%"></i></div><b>${v.toFixed(1)}</b></div>`;
    }).join("")}</div>`;
  }

  const nav = (label, disabled) => `<div class="navb">${state.step > 0 ? `<button class="btn ghost" data-a="back">Tillbaka</button>` : ""}<button class="btn" data-a="next" ${disabled ? "disabled" : ""}>${label || "Nästa"}</button></div>`;

  // ---------- Huvudapp ----------
  function header() {
    const xp = E.totalXp(state), L = E.levelInfo(xp), streak = E.weekStreak(state);
    return `<header class="top">
      <div class="lvlbadge" title="Nivå ${L.idx}">${L.icon}<small>${L.idx}</small></div>
      <div class="xp"><div class="xpl"><b>${L.name}</b><span>${xp} XP${L.next ? ` / ${L.next.xp}` : ""}</span></div><div class="xpbar"><i style="width:${L.pct * 100}%"></i></div></div>
      <div class="streak ${streak ? "hot" : ""}" title="Veckor i rad med uppnått veckomål">🔥<b>${streak}</b></div>
    </header>`;
  }

  const GAUGE_LEVELS = [[0, "Uppvärmning 🐢"], [20, "På gång 🚶"], [40, "I farten 🏃"], [60, "Släd-redo 🛷"], [80, "RACE READY 🔥"]];
  function gauge(rd, big) {
    const score = rd.score;
    const a = (score / 100) * 180, r = 80;
    const rad = ((180 - a) * Math.PI) / 180;
    const x = 100 + r * Math.cos(rad), y = 100 - r * Math.sin(rad);
    const label = score < 20 ? "Uppvärmning 🐢" : score < 40 ? "På gång 🚶" : score < 60 ? "I farten 🏃" : score < 80 ? "Släd-redo 🛷" : "RACE READY 🔥";
    return `<div class="gauge ${big ? "big" : ""}"><svg viewBox="0 0 200 115">
      <defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset=".5" stop-color="#a78bfa"/><stop offset="1" stop-color="#f97316"/></linearGradient></defs>
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#1f2937" stroke-width="16" stroke-linecap="round"/>
      <path d="M20 100 A80 80 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="url(#gg)" stroke-width="16" stroke-linecap="round"/>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="#fde047"/>
      <text x="100" y="88" text-anchor="middle" class="gnum">${score}</text>
    </svg><div class="glabel">Race Ready-mätare · <b>${label}</b></div>
      <button class="link ginfo" data-a="gaugeInfo">${ui.gaugeInfo ? "✕ Stäng förklaringen" : "ⓘ Vad betyder mätaren?"}</button></div>
      ${ui.gaugeInfo ? gaugeExplain(rd) : ""}`;
  }

  // Förklaring av Race Ready-mätaren med användarens egna siffror.
  function gaugeExplain(rd) {
    const pct = (v) => `${Math.round(v * 100)} %`;
    const pts = (v) => (Math.round(v * 10) / 10).toLocaleString("sv-SE");
    const parts = [
      ["Följsamhet", 35, rd.consistency * rd.progress, `Andel planerade pass du gjort (${pct(rd.consistency)}), räknat på hur långt in i planen du är – så ett enda pass i vecka 1 ger inte full pott.`],
      ["Planens gång", 25, rd.progress, `Hur långt in i planen du är (${pct(rd.progress)}).`],
      ["Fysisk nivå", 20, rd.fitness, `Snittnivån från dina tester: nivå 1 = 0 %, nivå 5 = 100 % (du: ${pct(rd.fitness)}).`],
      ["Nära målet", 20, rd.goalFit, `Hur nära prognosen ligger din måltid – 100 % betyder att prognosen klarar målet (du: ${pct(rd.goalFit)}).`],
    ];
    const cur = GAUGE_LEVELS.filter(([min]) => rd.score >= min).pop();
    return `<div class="card gexplain">
      <h3>Så räknas din mätare</h3>
      <p class="tiny muted">Mätaren väger ihop fyra delar till ett värde 0–100. 100 = helt tävlingsredo.</p>
      ${parts.map(([name, w, v, desc]) => `<div class="gpart"><div class="th"><b>${name}</b><span>${pts(w * v)} / ${w} p</span></div><div class="track"><i style="width:${Math.min(100, v * 100)}%"></i></div><p class="tiny muted">${desc}</p></div>`).join("")}
      <div class="wkrow"><b>Totalt</b><b>${rd.score} / 100</b></div>
      <div class="glevels">${GAUGE_LEVELS.map(([min, l], i) => `<span class="${cur && cur[0] === min ? "on" : ""}">${min}${i < GAUGE_LEVELS.length - 1 ? `–${GAUGE_LEVELS[i + 1][0] - 1}` : "+"} ${l}</span>`).join("")}</div>
      <p class="tiny"><b>Så höjer du den:</b> gör passen i planen (följsamhet + planens gång = 60 % av mätaren) och gör om testerna var 4:e vecka så att fysisk nivå och prognos uppdateras.</p>
      <p class="tiny muted">Mätaren är tänkt som motivation och visar mest hur väl du följer planen – inte exakt hur snabb du är.</p>
    </div>`;
  }

  function vToday() {
    const t = E.today();
    const w = Math.max(0, E.weekIndexOf(state, t));
    const sess = E.sessionOn(state, t);
    const week = E.weekSessions(state, Math.min(w, E.planWeeks(state) - 1));
    const done = E.weekDone(state, w), target = E.weekTarget(state);
    const next = findNext(t);
    const rd = E.readiness(state);
    const ch = D.CHALLENGES[w % D.CHALLENGES.length];
    const chDone = state.challengesDone[w];
    const daysLeft = state.goal.raceDate ? Math.ceil((E.parseISO(state.goal.raceDate) - E.parseISO(t)) / 864e5) : null;
    const phase = E.phaseOf(state, w);
    return `${header()}
      <section class="pad">
        <p class="hello">Hej ${esc(state.profile.name || "atlet")}! ${daysLeft != null && daysLeft >= 0 ? `<b>${daysLeft}</b> dagar kvar till start.` : ""}</p>
        <div class="phasepill" style="--c:${E.PHASES[phase].color}">Vecka ${w + 1}/${E.planWeeks(state)} · ${E.PHASES[phase].name}${E.isDeload(state, w) ? " · Lätt vecka" : ""}</div>
        ${gauge(rd)}
        ${sess ? sessionCard(sess, "Dagens pass") : `<div class="card rest"><h3>Vilodag 😴</h3><p>Återhämtning är träning också. ${next ? `Nästa pass: <b>${fmtDate(next.date)}</b>.` : ""}</p></div>${next ? sessionCard(next, "Nästa pass") : ""}`}
        <div class="card">
          <div class="th"><h3>Veckan</h3><span class="muted">${done}/${target} för veckomål</span></div>
          <div class="weekstrip">${WD.map((d, i) => {
            const date = E.iso(E.addDays(E.parseISO(state.plan.start), w * 7 + i));
            const s = week.find((x) => x.date === date);
            const lg = state.log[date];
            const cls = !s ? "off" : lg && lg.status === "done" ? "done" : lg && lg.status === "skipped" ? "skip" : date < t && date >= (state.plan.created || "") ? "miss" : "plan";
            return `<button class="wd ${cls} ${date === t ? "today" : ""}" ${s ? `data-a="open" data-date="${date}"` : ""}><small>${d}</small><span>${s ? (cls === "done" ? "✅" : cls === "skip" ? "⏭️" : E.buildWorkout(state, s).emoji) : "·"}</span></button>`;
          }).join("")}</div>
          <div class="xpbar wk"><i style="width:${Math.min(1, done / target) * 100}%"></i></div>
        </div>
        <div class="card challenge ${chDone ? "done" : ""}">
          <h3>🎯 Veckans utmaning</h3><p>${ch.text}</p>
          ${chDone ? `<p class="ok">Klarad! +${ch.xp} XP</p>` : `<button class="btn small" data-a="challenge" data-w="${w}">Klarade den! +${ch.xp} XP</button>`}
        </div>
      </section>`;
  }

  function findNext(after) {
    const w0 = Math.max(0, E.weekIndexOf(state, after));
    for (let w = w0; w < E.planWeeks(state); w++) {
      const s = E.weekSessions(state, w).find((x) => x.date > after && !state.log[x.date]);
      if (s) return s;
    }
    return null;
  }

  function sessionCard(s, label) {
    const w = E.buildWorkout(state, s, state.adjust[s.date]);
    const lg = state.log[s.date];
    return `<div class="card session" data-a="open" data-date="${s.date}">
      <small class="muted">${label} · ${fmtDate(s.date)}</small>
      <div class="sh"><span class="emo">${w.emoji}</span><div><h3>${w.title}</h3><p>${w.focus}</p></div></div>
      <div class="meta"><span>⏱ ${w.minutes} min</span><span>${w.blocks.reduce((a, b) => a + b.items.length, 0)} moment</span>${lg ? `<span class="ok">${lg.status === "done" ? `✅ Klart +${lg.xp} XP` : "⏭️ Överhoppat"}</span>` : ""}</div>
      ${!lg ? `<button class="btn">Visa passet →</button>` : ""}
    </div>`;
  }

  function vPlan() {
    const W = E.planWeeks(state), t = E.today(), cw = E.weekIndexOf(state, t);
    let html = `${header()}<section class="pad"><h2>Din plan</h2>`;
    for (let w = 0; w < W; w++) {
      const ph = E.phaseOf(state, w);
      const sess = E.weekSessions(state, w);
      html += `<div class="weekcard ${w === cw ? "cur" : ""} ${w < cw ? "past" : ""}" style="--c:${E.PHASES[ph].color}">
        <div class="th"><b>Vecka ${w + 1}</b><span>${E.PHASES[ph].name}${E.isDeload(state, w) ? " · lätt + test" : ""}${w <= cw ? ` · ${E.weekDone(state, w)}/${sess.length}` : ""}</span></div>
        ${sess.map((s) => { const wo = E.buildWorkout(state, s, state.adjust[s.date]); const lg = state.log[s.date];
          return `<button class="prow" data-a="open" data-date="${s.date}"><span class="day">${fmtDate(s.date)}</span><span>${wo.emoji} ${wo.title}</span><span>${lg ? (lg.status === "done" ? "✅" : "⏭️") : s.date < t && s.date >= (state.plan.created || "") ? "⭕" : ""}</span></button>`; }).join("")}
      </div>`;
    }
    return html + "</section>";
  }

  function vProgress() {
    const s = E.stats(state), rd = E.readiness(state), xp = E.totalXp(state), L = E.levelInfo(xp);
    const badges = E.earnedBadges(state);
    const imp = E.improvements(state);
    const r = realism();
    return `${header()}<section class="pad">
      <h2>Framsteg</h2>
      ${gauge(rd, true)}
      <div class="kpis four">
        <div><small>Pass</small><b>${s.count}</b></div>
        <div><small>Genomfört</small><b>${Math.round(s.adherence * 100)}%</b></div>
        <div><small>Löp-km</small><b>${Math.round(s.km)}</b></div>
        <div><small>Streak</small><b>${E.weekStreak(state)} v</b></div>
      </div>
      <div class="card"><h3>Mätarens delar</h3>
        ${[["Följsamhet", rd.consistency], ["Planens gång", rd.progress], ["Fysisk nivå", rd.fitness], ["Nära målet", rd.goalFit]].map(([l, v]) => `<div class="bar"><span>${l}</span><div class="track"><i style="width:${v * 100}%"></i></div><b>${Math.round(v * 100)}%</b></div>`).join("")}
      </div>
      <div class="card"><h3>Fysisk profil</h3>${catBars(E.categoryLevels(state), E.categoryLevels(state, "first"))}
        <p class="tiny muted">Ljus del = där du började. Prognos idag: <b>${E.fmtTime(r.pred)}</b></p>
        <button class="btn small" data-a="retest">Gör om tester 🧪</button>
      </div>
      ${imp.length ? `<div class="card"><h3>Testresultat</h3>${imp.map((i) => `<div class="wkrow"><span>${i.test.name}</span><small>${fmtVal(i.test, i.first)} → <b class="${i.better ? "ok" : ""}">${fmtVal(i.test, i.last)}</b> ${i.better ? "📈" : ""}</small></div>`).join("")}</div>` : ""}
      <div class="card"><h3>Nivå ${L.idx}: ${L.icon} ${L.name}</h3>
        <div class="levels">${D.LEVELS.map((l, i) => `<span class="${i < L.idx ? "on" : ""}" title="${l.name} – ${l.xp} XP">${l.icon}</span>`).join("")}</div>
        ${L.next ? `<p class="tiny muted">${L.next.xp - xp} XP kvar till ${L.next.icon} ${L.next.name}</p>` : ""}
      </div>
      <div class="card"><h3>Märken ${badges.size}/${D.BADGES.length}</h3>
        <div class="badges">${D.BADGES.map((b) => `<div class="badge ${badges.has(b.id) ? "on" : ""}"><span>${b.icon}</span><b>${b.name}</b><small>${b.desc}</small></div>`).join("")}</div>
      </div>
    </section>`;
  }

  function vProfileTab() {
    const inj = Object.entries(state.injuries);
    const goal = D.GOALS.find((g) => g.id === state.goal.goalId);
    return `${header()}<section class="pad">
      <h2>Profil</h2>
      <div class="card"><h3>${esc(state.profile.name || "Atlet")}</h3>
        <p>${D.DIVISIONS.find((d) => d.id === state.goal.division).label} · ${goal.label}${state.goal.raceDate ? ` · ${fmtDate(state.goal.raceDate)}` : ""}</p>
        <p>${state.goal.days.length} pass/vecka (${state.goal.days.map((d) => WD[d]).join(", ")}) · ${state.goal.minutes} min</p>
      </div>
      <div class="card"><h3>Skador</h3>${inj.length ? inj.map(([k, v]) => `<p>🩹 ${D.INJURIES.find((x) => x.id === k).label}: ${v.pain}/10 ${v.note ? `– ${esc(v.note)}` : ""}</p>`).join("") : "<p class='muted'>Inga registrerade skador 🙌</p>"}</div>
      <div class="list">
        <button class="btn ghost" data-a="edit" data-step="2">🩹 Uppdatera skador</button>
        <button class="btn ghost" data-a="edit" data-step="3">🏋️ Ändra utrustning</button>
        <button class="btn ghost" data-a="edit" data-step="5">🎯 Ändra mål & schema</button>
        <button class="btn ghost" data-a="export">💾 Exportera data</button>
      </div>
      <div class="card"><h3>👥 Användare</h3>
        <p class="muted tiny">Inloggad som <b>${esc(state.profile.name || "Atlet")}</b>. Varje användare har egen plan, egna tester och egen XP.</p>
        <div class="list">
          ${otherUsers().map(([id, u]) => `<button class="btn ghost" data-a="switchUser" data-id="${id}">Byt till ${userLabel(u)}</button>`).join("")}
          <button class="btn" data-a="newUser">➕ Ny användare – börja från början</button>
        </div>
      </div>
      <div class="list">
        <button class="btn danger" data-a="reset">↺ Börja om från noll (den här användaren)</button>
        <button class="btn danger" data-a="deleteUser">🗑 Radera den här användaren</button>
      </div>
      ${installCard()}
      <p class="tiny muted">All data sparas lokalt i din webbläsare. Råden är generella och ersätter inte vård eller personlig tränare.</p>
    </section>`;
  }

  function vUsers() {
    return `<section class="pad"><h2>👥 Välj användare</h2>
      <div class="list">
        <button class="btn ghost" data-a="tab" data-v="today">← Fortsätt som ${userLabel(state)}</button>
        ${otherUsers().map(([id, u]) => `<button class="btn ghost" data-a="switchUser" data-id="${id}">👤 ${userLabel(u)}</button>`).join("")}
        <button class="btn" data-a="newUser">➕ Ny användare</button>
      </div></section>`;
  }

  function installCard() {
    if (isStandalone()) return "";
    if (installPrompt) return `<div class="card install"><h3>📲 Installera appen</h3><p>Lägg RoxCoach på hemskärmen – den startar i helskärm och fungerar utan nät.</p><button class="btn" data-a="install">Installera</button></div>`;
    if (isIOS()) return `<div class="card install"><h3>📲 Lägg till på hemskärmen</h3><ol><li>Öppna sidan i <b>Safari</b></li><li>Tryck på <b>Dela</b> (rutan med pil uppåt)</li><li>Välj <b>Lägg till på hemskärmen</b></li></ol></div>`;
    return `<div class="card install"><h3>📲 Installera appen</h3><p>Öppna webbläsarens meny (⋮) och välj <b>Installera app</b> eller <b>Lägg till på startskärmen</b>.</p></div>`;
  }

  function vWorkout() {
    const date = ui.date, s = E.sessionOn(state, date);
    if (!s) { ui.view = null; return render(); }
    const adj = state.adjust[date] || {};
    const w = E.buildWorkout(state, s, adj);
    const lg = state.log[date];
    const ph = E.PHASES[w.phase];
    return `<div class="wo">
      <div class="wohead" style="--c:${ph.color}">
        <button class="x" data-a="close">←</button>
        <small>${fmtDate(date)} · ${ph.name}${w.deload ? " · lätt vecka" : ""}</small>
        <h2>${w.emoji} ${w.title}</h2><p>${w.focus}</p>
        <div class="meta"><span>⏱ ~${w.minutes} min</span><span>+${E.calcXp(state, s, adj)} XP</span></div>
      </div>
      ${!lg ? `<div class="card adjust">
        <h3>Justera passet</h3>
        <div class="seg">${[[-1, "🙂 Lättare"], [0, "Normal"], [1, "🔥 Tuffare"]].map(([v, l]) => `<button class="${(adj.intensity || 0) === v ? "on" : ""}" data-a="intensity" data-v="${v}">${l}</button>`).join("")}</div>
        <label class="check"><input type="checkbox" data-a="short" ${adj.short ? "checked" : ""}> ⏱ Ont om tid – kort version (~${Math.round(state.goal.minutes * 0.6)} min)</label>
        <p class="tiny muted">Tryck 🔄 på en övning för att byta den. Lättare/kortare när kroppen säger ifrån ger bonus-XP – smart träning lönar sig!</p>
      </div>` : ""}
      ${w.blocks.map((b) => `<div class="card block"><h3>${b.name}</h3>${b.items.map((i) => {
        const open = ui.explain && ui.explain[i.id];
        const help = itemHelp(i);
        return `<div class="item ${help ? "has-help" : ""} ${open ? "open" : ""}">
          <div class="itxt" ${help ? `data-a="explain" data-id="${i.id}"` : ""}>
            <b>${i.name}</b>${i.substituted ? `<span class="tag">ersatt</span>` : ""}${help ? `<span class="qmark">${open ? "▲" : "ⓘ"}</span>` : ""}
            <p>${i.dose}</p>${i.note ? `<p class="note">${i.note}</p>` : ""}
            ${open ? help : ""}
          </div>
          ${!lg && i.options.length > 1 ? `<button class="swap" data-a="swap" data-id="${i.id}" title="Byt övning">🔄</button>` : ""}
        </div>`;
      }).join("")}</div>`).join("")}
      <p class="tiny muted center">Tryck på ett moment för att se hur det görs.</p>
      ${w.retest && !lg ? `<button class="btn" data-a="retest">Öppna testerna 🧪</button>` : ""}
      ${lg ? `<div class="card done"><h3>${lg.status === "done" ? `✅ Genomfört! +${lg.xp} XP` : "⏭️ Överhoppat"}</h3>${lg.rpe ? `<p>Ansträngning ${lg.rpe}/10 · ${lg.feel || ""}</p>` : ""}${lg.note ? `<p>${esc(lg.note)}</p>` : ""}<button class="btn ghost small" data-a="undo">Ångra</button></div>`
        : ui.completing ? completeForm() : `<div class="navb sticky"><button class="btn ghost" data-a="skip">Hoppa över</button><button class="btn" data-a="complete">Klar! 💪</button></div>`}
    </div>`;
  }

  // Förklaring för ett moment: hur övningen görs + begrepp som förekommer i texten.
  function itemHelp(i) {
    const how = D.HOW[i.ex] || "";
    const terms = D.GLOSSARY.filter((g) => g.re.test(i.dose) || (i.note && g.re.test(i.note)));
    if (!how && !terms.length) return "";
    return `<div class="help">
      ${how ? `<p><b>Så gör du:</b> ${how}</p>` : ""}
      ${terms.map((g) => `<p><b>${g.term}:</b> ${g.text}</p>`).join("")}
    </div>`;
  }

  function completeForm() {
    const f = ui.form;
    return `<div class="card complete">
      <h3>Hur gick det?</h3>
      <label>Ansträngning (RPE): <b>${f.rpe}/10</b><input type="range" min="1" max="10" value="${f.rpe}" data-form="rpe"></label>
      <div class="chips">${["😫", "😐", "🙂", "😄", "🤩"].map((e) => `<button class="chip ${f.feel === e ? "on" : ""}" data-a="feel" data-v="${e}">${e}</button>`).join("")}</div>
      <label class="check"><input type="checkbox" data-form="pain" ${f.pain ? "checked" : ""}> Jag fick ont under passet</label>
      ${f.pain ? `<div class="row"><select data-form="painArea">${D.INJURIES.map((x) => `<option value="${x.id}" ${f.painArea === x.id ? "selected" : ""}>${x.label}</option>`).join("")}</select>
        <label>Smärta: <b>${f.painLevel}/10</b><input type="range" min="1" max="10" value="${f.painLevel}" data-form="painLevel"></label></div>` : ""}
      <label>Anteckning<textarea data-form="note" placeholder="Hur kändes det? Vikter, tider...">${esc(f.note)}</textarea></label>
      <div class="navb"><button class="btn ghost" data-a="cancelComplete">Avbryt</button><button class="btn" data-a="saveComplete">Spara & ta XP ⚡</button></div>
    </div>`;
  }

  function tabs() {
    const t = [["today", "🏠", "Idag"], ["plan", "📅", "Plan"], ["progress", "📈", "Framsteg"], ["profile", "👤", "Profil"]];
    return `<nav class="tabs">${t.map(([id, i, l]) => `<button class="${ui.tab === id ? "on" : ""}" data-a="tab" data-v="${id}"><span>${i}</span>${l}</button>`).join("")}</nav>`;
  }

  // ---------- Rendering ----------
  function render() {
    if (!ui.testDraft) ui.testDraft = {};
    let html;
    if (ui.testMode) html = `<section class="pad">${vTests(true)}</section>`;
    else if (ui.tab === "users") html = vUsers();
    else if (!state.ready) {
      const views = [vWelcome, vProfile, vInjuries, vEquipment, () => vTests(false), vGoal, vPlanProposal];
      html = `<section class="pad onb">${state.step > 0 ? progressDots() : ""}${views[state.step]()}</section>`;
    } else if (ui.view === "workout") html = vWorkout();
    else html = ({ today: vToday, plan: vPlan, progress: vProgress, profile: vProfileTab }[ui.tab])() + tabs();
    $app.innerHTML = html;
  }

  function setPath(path, value) {
    const parts = path.split(".");
    let o = state;
    for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]] = o[parts[i]] || {};
    o[parts[parts.length - 1]] = value;
  }

  // ---------- Belöningar ----------
  function celebrate(xp, prevXp, newBadges) {
    const before = E.levelInfo(prevXp), after = E.levelInfo(prevXp + xp);
    const lvlUp = after.idx > before.idx;
    const el = document.createElement("div");
    el.className = "celebrate";
    el.innerHTML = `<div class="cbox">
      <div class="big">${lvlUp ? after.icon : "💥"}</div>
      <h2>${lvlUp ? `Ny nivå: ${after.name}!` : "Snyggt jobbat!"}</h2>
      <p class="xpgain">+${xp} XP</p>
      ${newBadges.map((b) => `<div class="newbadge">${b.icon} <b>${b.name}</b><small>${b.desc}</small></div>`).join("")}
      <button class="btn">Fortsätt</button></div>`;
    for (let i = 0; i < 40; i++) {
      const c = document.createElement("i");
      c.className = "conf";
      c.textContent = ["🎉", "⭐", "🔥", "💪", "✨"][i % 5];
      c.style.left = Math.random() * 100 + "%";
      c.style.animationDelay = Math.random() * 0.8 + "s";
      c.style.fontSize = 14 + Math.random() * 18 + "px";
      el.appendChild(c);
    }
    el.addEventListener("click", (e) => { if (e.target.closest("button")) el.remove(); });
    document.body.appendChild(el);
  }

  function checkBadges() {
    const earned = E.earnedBadges(state);
    const fresh = D.BADGES.filter((b) => earned.has(b.id) && !state.seenBadges.includes(b.id));
    fresh.forEach((b) => state.seenBadges.push(b.id));
    state.maxStreak = Math.max(state.maxStreak || 0, E.weekStreak(state));
    return fresh;
  }

  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast"; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  // ---------- Händelser ----------
  const actions = {
    gaugeInfo() { ui.gaugeInfo = !ui.gaugeInfo; render(); },
    explain(el) { ui.explain = ui.explain || {}; ui.explain[el.dataset.id] = !ui.explain[el.dataset.id]; render(); },
    next() {
      if (state.step === 4) { if (blockOnTestErrors()) return; commitTests(); }
      if (state.step === 5) state.plan = E.createPlan(state, state.plan && state.plan.start);
      state.step = ui.editing && (state.step === 2 || state.step === 3) ? 6 : state.step + 1; save(); render(); scrollTo(0, 0);
    },
    back() { state.step--; save(); render(); scrollTo(0, 0); },
    set(el) { setPath(el.dataset.k, el.dataset.num ? Number(el.dataset.v) : el.dataset.v); save(); render(); },
    toggleInj(el) {
      const id = el.dataset.id;
      if (state.injuries[id]) delete state.injuries[id]; else state.injuries[id] = { pain: 3, note: "" };
      save(); render();
    },
    toggleEq(el) {
      const id = el.dataset.id, eq = state.equipment;
      const i = eq.indexOf(id); if (i >= 0) eq.splice(i, 1); else eq.push(id);
      save(); render();
    },
    toggleDay(el) {
      const i = Number(el.dataset.i), d = state.goal.days;
      const j = d.indexOf(i); if (j >= 0) d.splice(j, 1); else if (d.length < 6) d.push(i);
      d.sort((a, b) => a - b); save(); render();
    },
    accept() {
      state.ready = true; state.plan = state.plan || E.createPlan(state);
      if (ui.editing) { ui.editing = false; toast("Planen är uppdaterad ✅"); }
      ui.tab = "today"; save(); render(); scrollTo(0, 0);
    },
    tab(el) { ui.tab = el.dataset.v; ui.view = null; render(); scrollTo(0, 0); },
    open(el) { ui.view = "workout"; ui.date = el.dataset.date; ui.completing = false; ui.explain = {}; render(); scrollTo(0, 0); },
    close() { ui.view = null; render(); },
    intensity(el) { const a = (state.adjust[ui.date] = state.adjust[ui.date] || {}); a.intensity = Number(el.dataset.v); save(); render(); },
    short(el) { const a = (state.adjust[ui.date] = state.adjust[ui.date] || {}); a.short = el.checked; save(); render(); },
    swap(el) {
      const s = E.sessionOn(state, ui.date), a = (state.adjust[ui.date] = state.adjust[ui.date] || {});
      const w = E.buildWorkout(state, s, a);
      const item = w.blocks.flatMap((b) => b.items).find((i) => i.id === el.dataset.id);
      const idx = item.options.indexOf(item.ex);
      a.swaps = a.swaps || {};
      a.swaps[item.id] = item.options[(idx + 1) % item.options.length];
      save(); render();
    },
    complete() { ui.completing = true; ui.form = { rpe: 6, feel: "🙂", pain: false, painArea: Object.keys(state.injuries)[0] || "knee", painLevel: 3, note: "" }; render(); window.scrollTo(0, document.body.scrollHeight); },
    cancelComplete() { ui.completing = false; render(); },
    feel(el) { ui.form.feel = el.dataset.v; render(); },
    saveComplete() {
      const s = E.sessionOn(state, ui.date), adj = state.adjust[ui.date] || {};
      const w = E.buildWorkout(state, s, adj);
      const prev = E.totalXp(state);
      const f = ui.form;
      const entry = { status: "done", rpe: f.rpe, feel: f.feel, note: f.note, type: s.type, intensity: adj.intensity || 0, short: !!adj.short, km: E.estimateKm(w), at: new Date().toISOString() };
      entry.xp = E.calcXp(state, s, entry);
      state.log[ui.date] = entry;
      if (f.pain) {
        const cur = state.injuries[f.painArea];
        state.injuries[f.painArea] = { pain: Math.max(f.painLevel, cur ? cur.pain : 0), note: cur ? cur.note : "Rapporterad efter pass" };
      }
      const fresh = checkBadges();
      ui.completing = false; save(); render();
      celebrate(entry.xp, prev, fresh);
      if (f.pain) toast(f.painLevel >= 4 ? "Kommande pass anpassas för att skona området 🩹" : "Noterat – håll koll på känningen 🩹");
    },
    skip() {
      if (!confirm("Hoppa över passet? Inga XP, men ingen fara – livet händer!")) return;
      state.log[ui.date] = { status: "skipped", type: E.sessionOn(state, ui.date).type, xp: 0 };
      save(); render();
    },
    undo() { delete state.log[ui.date]; save(); render(); },
    challenge(el) {
      const w = Number(el.dataset.w), ch = D.CHALLENGES[w % D.CHALLENGES.length];
      const prev = E.totalXp(state);
      state.challengesDone[w] = true; state.xpBonus += ch.xp;
      const fresh = checkBadges(); save(); render(); celebrate(ch.xp, prev, fresh);
    },
    retest() { ui.testMode = true; ui.testDraft = {}; render(); scrollTo(0, 0); },
    closeTests() { ui.testMode = false; render(); },
    saveTests() {
      if (blockOnTestErrors()) return;
      const prev = E.totalXp(state);
      const n = commitTests();
      ui.testMode = false;
      if (n) {
        const bonus = 20 * n; state.xpBonus += bonus;
        const fresh = checkBadges(); save(); render(); celebrate(bonus, prev, fresh);
      } else render();
    },
    edit(el) { state.ready = false; state.step = Number(el.dataset.step); ui.editing = true; save(); render(); scrollTo(0, 0); },
    export() {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "roxcoach-data.json"; a.click();
    },
    reset() {
      if (!confirm(`Radera all data för ${state.profile.name || "den här användaren"} och börja om från början?`)) return;
      state = blank(); ui = freshUi(); save(); render(); scrollTo(0, 0);
    },
    restartOnb() {
      if (!confirm("Börja om från första steget? Det du fyllt i hittills raderas.")) return;
      state = blank(); ui = freshUi(); save(); render(); scrollTo(0, 0);
    },
    newUser() { startNewUser(); },
    switchUser(el) { switchTo(el.dataset.id); },
    deleteUser() {
      if (!confirm(`Radera ${state.profile.name || "den här användaren"} permanent? Det går inte att ångra.`)) return;
      delete db.users[db.current];
      const rest = Object.keys(db.users).filter((id) => !isEmptyUser(db.users[id]));
      if (rest.length) { db.current = rest[0]; state = Object.assign(blank(), db.users[rest[0]]); ui = freshUi(); save(); render(); }
      else startNewUser();
    },
  };

  $app.addEventListener("click", (e) => {
    const el = e.target.closest("[data-a]");
    if (!el || (el.tagName === "INPUT" && el.type === "checkbox" && el.dataset.a !== "toggleInj")) return;
    if (el.tagName === "INPUT" && el.dataset.a === "toggleInj") { e.preventDefault(); }
    const fn = actions[el.dataset.a];
    if (fn) fn(el);
  });
  function liveRange(el) {
    const b = el.parentElement.querySelector("b");
    if (b) b.textContent = `${el.value}/10`;
  }
  $app.addEventListener("change", (e) => {
    const el = e.target;
    if (el.type === "range" && el.dataset.f) return render();
    if (el.dataset.a === "short") return actions.short(el);
  });
  $app.addEventListener("input", (e) => {
    const el = e.target;
    if (el.dataset.f) {
      const v = el.type === "checkbox" ? el.checked : el.type === "range" ? Number(el.value) : el.value;
      setPath(el.dataset.f, v); save();
      if (el.type === "checkbox") render();
      if (el.type === "range") liveRange(el);
    } else if (el.dataset.test) {
      ui.testDraft[el.dataset.test] = el.value;
    } else if (el.dataset.form) {
      ui.form[el.dataset.form] = el.type === "checkbox" ? el.checked : el.type === "range" ? Number(el.value) : el.value;
      if (el.type === "range") liveRange(el);
      else if (el.tagName !== "TEXTAREA") render();
    }
  });
  // Visa nivå för test när man lämnar fältet
  $app.addEventListener("focusout", (e) => { if (e.target.dataset && e.target.dataset.test) render(); });

  // ---------- Installera som app ----------
  let installPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; render(); });
  window.addEventListener("appinstalled", () => { installPrompt = null; toast("RoxCoach är installerad 🎉"); render(); });
  const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  actions.install = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null; render();
  };

  window.RoxApp = { get state() { return state; } };
  render();
})();
