// Logik: nivåbedömning, prognos, planering, passbyggare och gamification.
window.RoxEngine = (function () {
  const D = window.RoxData;

  // ---------- Hjälpfunktioner för datum och tid ----------
  const iso = (d) => {
    const x = new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  };
  const parseISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const mondayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); const wd = (x.getDay() + 6) % 7; return addDays(x, -wd); };
  const weekdayIdx = (d) => (new Date(d).getDay() + 6) % 7; // Mån = 0
  const today = () => iso(new Date());

  const fmtTime = (sec) => {
    sec = Math.round(sec);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
  };
  const fmtPace = (secPerKm) => `${fmtTime(secPerKm)}/km`;
  // Tolkar en tid som sekunder. "4:35", "4.35", "4,35" och "4 35" = 4 min 35 s.
  // En ensam siffra upp till 30 tolkas som minuter ("3" = 3:00), större som sekunder ("275" = 4:35).
  const parseTime = (str) => {
    if (str == null) return null;
    const t = String(str).trim().replace(/[.,\s]+/g, ":");
    if (!/^\d+(:\d{1,2}){0,2}$/.test(t)) return null;
    const parts = t.split(":").map(Number);
    if (parts.length === 1) return parts[0] <= 30 ? parts[0] * 60 : parts[0];
    if (parts.slice(1).some((p) => p >= 60)) return null;
    return parts.reduce((acc, p) => acc * 60 + p, 0);
  };

  // ---------- Nivåbedömning ----------
  function testLevel(test, value, sex) {
    if (value == null || isNaN(value)) return null;
    const adj = sex === "f" ? test.womenAdj : 0;
    const t = test.thresholds.map((x) => x + adj);
    for (let i = 0; i < t.length; i++) {
      if (test.better === "lower" ? value <= t[i] : value >= t[i]) return 5 - i;
    }
    return 1;
  }

  const BACKGROUND_LEVEL = { new: 1.5, some: 2.3, regular: 3, athlete: 3.8 };

  // Tolka och kontrollera ett inmatat testresultat. Returnerar {value} eller {error}.
  function testValue(test, raw) {
    if (raw == null || String(raw).trim() === "") return { empty: true };
    const v = test.unit === "tid" ? parseTime(raw) : Number(String(raw).trim().replace(",", "."));
    if (v == null || isNaN(v) || v < 0) return { error: test.unit === "tid" ? "Skriv tiden som mm:ss, t.ex. 4:35" : "Skriv ett tal" };
    if (test.range && (v < test.range[0] || v > test.range[1])) {
      const f = (x) => (test.unit === "tid" ? fmtTime(x) : x);
      return { error: `Verkar orimligt – förväntat ${f(test.range[0])}–${f(test.range[1])}${test.unit === "tid" ? " min" : ` ${test.unit}`}` };
    }
    return { value: test.unit === "tid" ? v : Math.round(v) };
  }
  // Orimliga värden (t.ex. sparade före rättningen av tidstolkningen) ignoreras.
  function validTests(state, id) {
    const t = D.TESTS.find((x) => x.id === id);
    const arr = (state.tests && state.tests[id]) || [];
    return t && t.range ? arr.filter((r) => r.value >= t.range[0] && r.value <= t.range[1]) : arr;
  }
  function latestTest(state, id) {
    const arr = validTests(state, id);
    return arr.length ? arr[arr.length - 1] : null;
  }
  function firstTest(state, id) {
    const arr = validTests(state, id);
    return arr.length ? arr[0] : null;
  }

  function categoryLevels(state, which = "latest") {
    const sex = state.profile.sex;
    const fallback = BACKGROUND_LEVEL[state.profile.background] || 2;
    const out = {};
    for (const cat of Object.keys(D.CATEGORIES)) {
      const lv = D.TESTS.filter((t) => t.category === cat)
        .map((t) => {
          const r = which === "first" ? firstTest(state, t.id) : latestTest(state, t.id);
          return r ? testLevel(t, r.value, sex) : null;
        })
        .filter((x) => x != null);
      out[cat] = lv.length ? lv.reduce((a, b) => a + b, 0) / lv.length : fallback;
    }
    return out;
  }
  function overallLevel(state, which) {
    const c = categoryLevels(state, which);
    const v = Object.values(c);
    return v.reduce((a, b) => a + b, 0) / v.length;
  }

  // Uppskattad maxtid på 1 km om testet saknas.
  function run1kSeconds(state) {
    const r = latestTest(state, "run1k");
    if (r) return r.value;
    const lvl = categoryLevels(state).run;
    const base = 400 - lvl * 38; // nivå 1 ≈ 6:02, nivå 5 ≈ 3:30
    return base + (state.profile.sex === "f" ? 30 : 0);
  }

  function paces(state) {
    const p = run1kSeconds(state);
    return { max: p, interval: p * 1.06, threshold: p * 1.15, race: p * 1.22, easy: p * 1.45 };
  }

  // Grov prognos för Hyrox-sluttid.
  function predictFinish(state) {
    const c = categoryLevels(state);
    const runs = 8 * paces(state).race * 1.05;
    const stationLvl = (c.strength + c.engine + c.grip + c.core) / 4;
    const stationMin = 58 - stationLvl * 7; // nivå 1 ≈ 51 min, nivå 5 ≈ 23 min
    let total = runs + stationMin * 60 + 7 * 60; // + roxzone
    if (state.goal && state.goal.division === "pro") total *= 1.1;
    if (state.goal && state.goal.division === "doubles") total *= 0.85;
    if (state.goal && state.goal.division === "relay") total *= 0.3;
    return total;
  }

  // ---------- Skador & utrustning ----------
  function injurySeverity(state, id) {
    const inj = state.injuries && state.injuries[id];
    return inj ? Number(inj.pain || 0) : -1; // -1 = ingen skada
  }
  function hasEquip(state, need) {
    if (!need) return true;
    const eq = state.equipment || [];
    if (eq.includes(need)) return true;
    if (eq.includes("gym") && ["kb", "wallball", "row", "treadmill"].includes(need)) return true;
    return false;
  }
  // Är övningen ok? Returnerar {ok, caution}
  function exerciseStatus(state, key) {
    const ex = D.EX[key];
    if (!ex) return { ok: false };
    if (!hasEquip(state, ex.needs)) return { ok: false, reason: "utrustning" };
    let caution = false;
    for (const inj of ex.avoid) {
      const sev = injurySeverity(state, inj);
      if (sev >= 4 || (key === "run" && sev >= 5)) return { ok: false, reason: "skada" };
      if (sev >= 0) caution = true;
    }
    return { ok: true, caution };
  }
  // Alla möjliga ersättningar i bredden-först-ordning.
  function options(state, key) {
    const seen = new Set(), queue = [key], out = [];
    while (queue.length) {
      const k = queue.shift();
      if (seen.has(k)) continue;
      seen.add(k);
      if (exerciseStatus(state, k).ok) out.push(k);
      (D.EX[k] ? D.EX[k].alts : []).forEach((a) => queue.push(a));
    }
    if (!out.length) out.push(key === "run" ? "bike" : "plank");
    return out;
  }

  // ---------- Planering ----------
  const SPLITS = {
    2: ["hybrid", "intervals"],
    3: ["intervals", "strength", "compromised"],
    4: ["intervals", "strength", "easy", "compromised"],
    5: ["intervals", "strength", "easy", "engine", "compromised"],
    6: ["intervals", "strength", "easy", "engine", "compromised", "mobility"],
  };

  const PHASES = {
    base: { name: "Bas", color: "#38bdf8", desc: "Bygg motor, teknik och tålighet. Mycket lugn löpning och grundstyrka." },
    build: { name: "Bygg", color: "#a78bfa", desc: "Mer intensitet, fler stationer och compromised running." },
    peak: { name: "Topp", color: "#f97316", desc: "Racespecifikt: simuleringar, racefart och tunga stationer." },
    taper: { name: "Nedtrappning", color: "#22c55e", desc: "Mindre volym, behåll skärpan. Kom pigg till start!" },
  };

  function planWeeks(state) {
    return state.plan ? state.plan.weeks : 12;
  }
  // Antal nedtrappningsveckor: 2 för planer på 12+ veckor, annars 1 (källor: 1–2 veckor)
  const taperLen = (W) => (W >= 12 ? 2 : W >= 4 ? 1 : 0);
  function phaseOf(state, w) {
    const W = planWeeks(state), T = taperLen(W);
    if (w >= W - T) return "taper";
    const peakLen = W >= 10 ? 3 : W >= 6 ? 2 : 1;
    if (w >= W - T - peakLen) return "peak";
    if (w < Math.round((W - T) * 0.4)) return "base";
    return "build";
  }
  function isDeload(state, w) {
    const W = planWeeks(state);
    if (w % 4 !== 3 || w >= W - taperLen(W) - 1) return false;
    return !simWeeks(state).some((x) => x.week === w);
  }

  // Simuleringar enligt coachråd: 2–4 st de sista 8–12 veckorna, 2–3 veckor isär,
  // den sista ca 3 veckor före tävling, inga de två sista veckorna.
  // Förstagångsdeltagare/nybörjare: en hel (på 80–90 %) och i övrigt halva.
  function simWeeks(state) {
    const W = planWeeks(state);
    const race = W - 1; // tävlingsveckan (eller planens sista vecka)
    const beginner = overallLevel(state) < 2.2 || state.profile.background === "new";
    const out = [];
    const add = (w, kind, effort) => {
      if (w < 2) return;
      if (w % 4 === 3) w -= 1; // undvik lätta testveckor
      if (phaseOf(state, w) === "base") return; // inte i basfasen
      if (!out.some((x) => x.week === w)) out.push({ week: w, kind, effort });
    };
    if (W >= 6) add(race - 3, beginner ? "half" : "full", beginner ? "85–90 %" : "90–95 % – generalrepetition");
    if (W >= 9) add(race - 6, "full", "80–90 % – lär dig tempot");
    if (W >= 12) add(race - 9, "half", "80–85 %");
    return out.sort((a, b) => a.week - b.week);
  }

  // Progression: antal "riktiga" (ej lätta) veckor som passerat, och 0–1 över hela planen.
  function progressionOf(state, w) {
    const W = planWeeks(state);
    let done = 0, phaseStep = 0;
    const ph = phaseOf(state, w);
    for (let i = 0; i < w; i++) {
      if (isDeload(state, i)) continue;
      done++;
      if (phaseOf(state, i) === ph) phaseStep++;
    }
    const total = Math.max(1, W - taperLen(W) - 1);
    return { g: Math.min(1, done / total), phaseStep };
  }

  function createPlan(state, keepStart) {
    const start = keepStart ? parseISO(keepStart) : mondayOf(new Date());
    let weeks = 12;
    if (state.goal.raceDate) {
      const race = parseISO(state.goal.raceDate);
      // Math.round: sommartid gör att en vecka kan vara en timme kortare/längre
      weeks = Math.round((mondayOf(race) - start) / (7 * 864e5)) + 1;
      weeks = Math.max(2, Math.min(weeks, 40));
    }
    return { start: iso(start), weeks, created: today() };
  }

  function weekIndexOf(state, date) {
    if (!state.plan) return -1;
    // Båda är måndagar kl 00:00 lokal tid; avrunda för att tåla sommartidsbyte
    return Math.round((mondayOf(parseISO(date)) - mondayOf(parseISO(state.plan.start))) / (7 * 864e5));
  }

  // Vilka pass finns en viss vecka? Returnerar [{date, type, slot}]
  function weekSessions(state, w) {
    const days = [...(state.goal.days || [])].sort((a, b) => a - b);
    const n = Math.min(days.length, 6);
    let split = [...(SPLITS[Math.max(2, n)] || SPLITS[3])].slice(0, n);
    const phase = phaseOf(state, w);
    // Med få pass/vecka: lugn distans i basfasen så att mest löpning är lätt (~80/20)
    if (n <= 3 && phase === "base") split = split.map((t) => (t === "intervals" ? "easy" : t));
    if (isDeload(state, w)) {
      split = split.map((t) => (t === "compromised" ? "hybrid" : t));
      const ti = split.indexOf("intervals") >= 0 ? split.indexOf("intervals") : split.indexOf("easy");
      split[ti >= 0 ? ti : split.length - 1] = "retest";
    }
    const sim = simWeeks(state).find((x) => x.week === w);
    if (sim) {
      const slot = split.indexOf("compromised") >= 0 ? split.indexOf("compromised") : split.indexOf("hybrid") >= 0 ? split.indexOf("hybrid") : split.length - 1;
      split[slot] = "simulation";
    }
    if (phase === "taper") split = split.map((t) => (t === "engine" ? "mobility" : t));
    const monday = addDays(parseISO(state.plan.start), w * 7);
    let out = days.slice(0, n).map((d, i) => ({ date: iso(addDays(monday, d)), type: split[i], slot: i, week: w, sim: split[i] === "simulation" ? sim : null }));
    // Tävlingsvecka: vila dagen före, högst två lätta pass (lugn löpning + "openers")
    if (state.goal.raceDate && weekIndexOf(state, state.goal.raceDate) === w) {
      const dayBefore = iso(addDays(parseISO(state.goal.raceDate), -1));
      out = out.filter((s) => s.date < dayBefore).slice(-2);
      const types = out.length === 2 ? ["easy", "openers"] : ["openers"];
      out.forEach((s, i) => { s.type = types[i]; s.sim = null; });
      out.push({ date: state.goal.raceDate, type: "race", slot: 9, week: w });
      return out;
    }
    return out;
  }

  function sessionOn(state, date) {
    const w = weekIndexOf(state, date);
    if (w < 0 || w >= planWeeks(state)) return null;
    return weekSessions(state, w).find((s) => s.date === date) || null;
  }

  // ---------- Passbyggare ----------
  const R = (n) => Math.max(1, Math.round(n));
  const loads = (state) => {
    const f = state.profile.sex === "f";
    const pro = state.goal && state.goal.division === "pro";
    return {
      wb: pro ? (f ? 6 : 9) : f ? 4 : 6,
      sandbag: pro ? (f ? 20 : 30) : f ? 10 : 20,
      farmers: pro ? (f ? 24 : 32) : f ? 16 : 24,
      push: pro ? (f ? 152 : 202) : f ? 102 : 152,
      pull: pro ? (f ? 103 : 153) : f ? 78 : 103,
    };
  };

  function context(state, session, adj) {
    adj = adj || {};
    const lvl = overallLevel(state);
    const phase = phaseOf(state, session.week);
    const W = planWeeks(state);
    const lastWeek = session.week === W - 1;
    const phaseVol = { base: 0.85, build: 1, peak: 1.1, taper: lastWeek ? 0.5 : 0.75 }[phase];
    const deload = isDeload(state, session.week) ? 0.7 : 1;
    const { g, phaseStep } = progressionOf(state, session.week);
    const ramp = phase === "taper" ? 1 : 0.9 + 0.3 * g; // ca +30 % volym över planen
    const intensity = adj.intensity || 0;
    const timeF = (state.goal.minutes || 60) / 60;
    const k = (0.45 + 0.15 * lvl) * phaseVol * deload * ramp * (1 + 0.2 * intensity) * (adj.short ? 0.6 : 1) * Math.min(1.4, Math.max(0.6, timeF));
    return { W, g, phaseStep, sim: session.sim, fewDays: (state.goal.days || []).length <= 3, deload: deload < 1, lvl, phase, k, intensity, short: !!adj.short, p: paces(state), L: loads(state), week: session.week, minutes: adj.short ? Math.round((state.goal.minutes || 60) * 0.6) : state.goal.minutes || 60 };
  }

  // Andel av tävlingsvikt: utgår från nivå och ökar successivt genom planen, max 100 %
  const loadPct = (c) => Math.min(1, (c.lvl < 2 ? 0.5 : c.lvl < 3 ? 0.65 : c.lvl < 4 ? 0.8 : 0.9) * (0.9 + 0.2 * c.g) * (c.phase === "taper" || c.deload ? 0.9 : 1) * (1 + 0.08 * c.intensity));

  const it = (ex, dose, altDose, note) => ({ ex, dose, altDose: altDose || null, note: note || null });
  const warmup = (c) => ({
    name: "Uppvärmning",
    items: [it("row", "5–8 min lätt, gradvis ökning", "5–8 min lätt valfri kondition"), it("mobility", "Höfter, fotleder, bröstrygg – 2 varv × 10 reps")],
  });
  const cooldown = () => ({ name: "Nedvarvning", items: [it("bike", "5 min mycket lätt", "5 min promenad"), it("stretch", "Höftböjare, vader, bröst – 30 s/övning")] });

  const BUILDERS = {
    intervals(c) {
      const p = c.p;
      let main;
      if (c.phase === "base") {
        const n = R(3 * c.k + 1), len = Math.min(8, 4 + c.phaseStep); // 4 → 8 min per intervall
        main = [it("run", `${n} × ${len} min @ ${fmtPace(p.threshold)} (tröskel), 90 s gångvila`, `${n} × ${len} min hårt men kontrollerat, 90 s vila`)];
      } else if (c.phase === "taper") {
        main = [it("run", `4 × 500 m @ ${fmtPace(p.race * 0.97)}, 2 min vila – kort och vass`, "4 × 2 min snabbt, 2 min vila")];
      } else {
        const n = R(4 * c.k + 0.5);
        main = c.week % 2
          ? [it("run", `${n} × 1 km @ ${fmtPace(p.interval)}, 90 s vila`, `${n} × 4 min hårt, 90 s vila`)]
          : [it("run", `${n + 2} × 400 m @ ${fmtPace(p.max * 0.98)}, 75 s vila`, `${n + 2} × 90 s mycket hårt, 75 s vila`)];
      }
      return {
        title: "Löpintervaller", emoji: "⚡", focus: "Fart & syreupptag",
        blocks: [{ name: "Uppvärmning", items: [it("run", `10 min lugnt @ ${fmtPace(p.easy)} + 4 stegringar`, "10 min lätt + 4 korta ruscher")] }, { name: "Huvuddel", items: main }, { name: "Nedvarvning", items: [it("run", "5–10 min jogg", "5 min lätt")] }],
      };
    },
    strength(c) {
      const L = c.L, pct = loadPct(c), sets = R(3 * Math.min(c.k, 1.3) + 0.5);
      // Bas: teknik/volym, Bygg: tyngre, Topp: tungt och få reps; +1 rep i bas per vecka upp till 12
      const reps = c.phase === "base" ? Math.min(12, 8 + c.phaseStep) : c.phase === "build" ? Math.max(5, 8 - c.phaseStep) : 5;
      const rir = c.phase === "taper" || c.deload ? 3 : 2;
      const extra = c.fewDays && c.phase !== "taper" ? [{ name: "Avslutning – lugn löpning", items: [it("run", `${R(10 + 10 * c.g)} min @ ${fmtPace(c.p.easy)} – helt lugnt`, `${R(10 + 10 * c.g)} min lätt cykel`)] }] : [];
      return {
        title: "Styrka & stationer", emoji: "🏋️", focus: "Ben, drag och grepp",
        blocks: [
          warmup(c),
          { name: "Styrka", items: [
            it("squat", `${sets} × ${reps} reps, ${rir} reps kvar i tanken`),
            it("deadlift", `${sets} × ${Math.max(5, reps - 2)} reps, kontrollerat`),
            it("pullup", `${sets} × max−2 reps`),
          ] },
          { name: "Stationer", items: [
            it("sledpush", `${sets + 1} × 20 m @ ~${Math.round(L.push * pct)} kg totalt`, `${sets + 1} × 45 s hårt`),
            it("sledpull", `${sets + 1} × 15 m @ ~${Math.round(L.pull * pct)} kg totalt`, `${sets + 1} × 12 reps`),
            it("farmers", `${sets} × 50 m @ 2 × ${Math.round(L.farmers * pct)} kg`, `${sets} × 40 s`),
          ] },
          { name: "Bål", items: [it("plank", `3 × ${R(30 + 10 * c.lvl + 15 * c.g)} s`)] },
          ...extra,
        ],
      };
    },
    compromised(c) {
      const L = c.L, rounds = R(3 * c.k + 0.5);
      const sets = [
        [it("skierg", "500 m @ racefart", "2 min hårt"), it("sledpush", `25 m @ ~${Math.round(L.push * loadPct(c))} kg`, "45 s hårt")],
        [it("bbj", `${R(15 * c.k)} reps`), it("row", "500 m @ racefart", "2 min hårt")],
        [it("farmers", `100 m @ 2 × ${Math.round(L.farmers * loadPct(c))} kg`, "60 s"), it("lunges", `25 m @ ${Math.round(L.sandbag * loadPct(c))} kg`, `${R(20 * c.k)} reps`)],
        [it("wallballs", `${R(25 * c.k)} reps @ ${L.wb} kg`, `${R(25 * c.k)} reps`), it("sledpull", `15 m @ ~${Math.round(L.pull * loadPct(c))} kg`, "12 reps")],
      ][c.week % 4];
      return {
        title: "Compromised running", emoji: "🔁", focus: "Spring på trötta ben – kärnan i Hyrox",
        blocks: [
          warmup(c),
          { name: `Huvuddel – ${rounds} varv`, items: [it("run", `1 km @ ${fmtPace(c.p.race)} (racefart)`, "4 min jämnt hårt"), ...sets, it("rest", "2 min mellan varven – fokus: hitta löprytmen direkt efter stationen")] },
          cooldown(),
        ],
      };
    },
    easy(c) {
      // Växer från ~70 % till 100 % av passtiden över planen (max 90 min), kortare vid nedtrappning
      const min = R(Math.min(90, c.minutes * (c.phase === "taper" ? (c.week === c.W - 1 ? 0.5 : 0.7) : c.deload ? 0.7 : 0.7 + 0.3 * c.g)));
      return {
        title: "Lugn distans", emoji: "🌿", focus: "Aerob bas – ska kännas lätt!",
        blocks: [{ name: "Huvuddel", items: [
          it("run", `${min} min @ ${fmtPace(c.p.easy)} – du ska kunna prata`, `${min} min lugnt (zon 2)`),
          it("run", "6 × 15 s stegringar på slutet", "6 × 15 s snabbare tramp"),
        ] }],
      };
    },
    engine(c) {
      const n = R(4 * c.k + 0.5);
      return {
        title: "Motor & maskiner", emoji: "🫀", focus: "SkiErg, rodd och burpees",
        blocks: [
          warmup(c),
          { name: `Intervaller – ${n} varv`, items: [it("skierg", "500 m hårt", "2 min hårt"), it("row", "500 m hårt", "2 min hårt"), it("burpee", `${R(10 * c.k)} reps`), it("rest", "90 s mellan varven")] },
          { name: "Bonus", items: [it("wallballs", `EMOM 6 min: ${R(10 * c.k)} wall balls @ ${c.L.wb} kg`, `EMOM 6 min: ${R(10 * c.k)} reps`)] },
          cooldown(),
        ],
      };
    },
    hybrid(c) {
      const rounds = R(3 * c.k + 0.5);
      return {
        title: "Hybridpass", emoji: "🧬", focus: "Löpning + stationer + styrka i ett",
        blocks: [
          warmup(c),
          { name: "Styrka", items: [it("squat", "3 × 8"), it("deadlift", "3 × 8"), it("press", "3 × 10")] },
          { name: `Hyrox-varv – ${rounds} varv`, items: [it("run", `800 m @ ${fmtPace(c.p.race)}`, "3 min jämnt hårt"), it("wallballs", `${R(20 * c.k)} reps @ ${c.L.wb} kg`), it("bwlunges", `${R(20 * c.k)} steg`), it("skierg", "300 m", "90 s")] },
          cooldown(),
        ],
      };
    },
    simulation(c) {
      const L = c.L, full = !c.sim || c.sim.kind === "full";
      const effort = c.sim ? c.sim.effort : "85–90 %";
      const st = [
        it("skierg", "1000 m", "4 min hårt"),
        it("sledpush", `50 m @ ${L.push} kg`, "2 min hårt"),
        it("sledpull", `50 m @ ${L.pull} kg`, "40 reps"),
        it("bbj", "80 m"),
        it("row", "1000 m", "4 min hårt"),
        it("farmers", `200 m @ 2 × ${L.farmers} kg`, "2 min"),
        it("lunges", `100 m @ ${L.sandbag} kg`, "60 reps"),
        it("wallballs", `100 reps @ ${L.wb} kg`, "100 reps"),
      ];
      const items = [];
      const take = full ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 1, 6, 7];
      take.forEach((i) => { items.push(it("run", `1 km @ ${fmtPace(c.p.race)}`, "4 min hårt")); items.push(st[i]); });
      return {
        title: full ? "Hyrox-simulering (hel)" : "Hyrox-simulering (halv)", emoji: "🏟️", focus: `Ansträngning ${effort}. Öva tempo, nutrition och transitioner – vila dagen efter.`,
        blocks: [warmup(c), { name: full ? "8 × (1 km + station)" : "4 × (1 km + station)", items }, cooldown()],
      };
    },
    mobility() {
      return {
        title: "Rörlighet & återhämtning", emoji: "🧘", focus: "Ladda batterierna",
        blocks: [{ name: "Flöde 25–30 min", items: [
          it("mob90", "2 × 8/sida"),
          it("tspine", "2 × 10/sida"),
          it("hipflex", "2 × 45 s/sida"),
          it("calf", "2 × 45 s/sida"),
          it("deadbug", "3 × 10"),
          it("walk", "10 min promenad eller lätt cykel"),
        ] }],
      };
    },
    retest() {
      return {
        title: "Testvecka – bossfight!", emoji: "🧪", focus: "Mät dina framsteg – samma tester som i starten",
        retest: true,
        blocks: [warmup(), { name: "Tester", items: [it("info", "Tryck på knappen nedan (eller Framsteg → Gör om tester). Vila 5–10 min mellan testerna. Hoppa över tester som inte passar din skada.")] }, cooldown()],
      };
    },
    openers(c) {
      return {
        title: "Openers", emoji: "🔑", focus: "Väck benen inför tävlingen – ska kännas lätt och piggt",
        blocks: [
          { name: "Uppvärmning", items: [it("run", `10 min lugnt @ ${fmtPace(c.p.easy)}`, "10 min lätt")] },
          { name: "Huvuddel", items: [it("run", `4 × 400 m @ ${fmtPace(c.p.race)} (racefart), 90 s vila`, "4 × 90 s i racefart"), it("wallballs", `2 × 10 lätta reps @ ${c.L.wb} kg – bara känna rörelsen`, "2 × 10 lätta reps")] },
          { name: "Nedvarvning", items: [it("run", "5 min jogg", "5 min lätt"), it("info", "Vila helt dagen före tävlingen")] },
        ],
      };
    },
    race() {
      return {
        title: "TÄVLINGSDAG!", emoji: "🏁", focus: "Allt du tränat för. Njut!",
        blocks: [{ name: "Checklista", items: [
          it("info", "Frukost 3 h innan, något lätt 1 h innan"),
          it("mobility", "Uppvärmning 15 min: jogg, rörlighet, 2–3 stegringar"),
          it("info", "Starta lugnt – första km ska kännas för lätt!"),
          it("info", "Dela upp wall balls i set redan från början"),
        ] }],
      };
    },
  };

  // Lös upp övningar mot skador, utrustning och manuella byten.
  function buildWorkout(state, session, adj) {
    adj = adj || {};
    const c = context(state, session, adj);
    const w = BUILDERS[session.type](c);
    const swaps = adj.swaps || {};
    w.blocks.forEach((b, bi) => b.items.forEach((item, ii) => {
      const id = `${bi}-${ii}`;
      const opts = options(state, item.ex);
      const chosen = swaps[id] && opts.includes(swaps[id]) ? swaps[id] : opts[0];
      item.id = id;
      item.options = opts;
      item.original = item.ex;
      item.ex = chosen;
      item.name = D.EX[chosen].name;
      item.substituted = chosen !== item.original;
      if (item.substituted && item.altDose) item.dose = item.altDose;
      const st = exerciseStatus(state, chosen);
      if (st.caution) item.note = "⚠️ Anpassa efter skadan – smärta max 3/10 under och efter.";
    }));
    w.type = session.type;
    w.phase = c.phase;
    w.minutes = c.minutes;
    w.deload = isDeload(state, session.week);
    return w;
  }

  // ---------- Gamification ----------
  const XP_BASE = { openers: 60, intervals: 100, strength: 100, compromised: 120, easy: 80, engine: 100, hybrid: 110, simulation: 200, mobility: 60, retest: 150, race: 500 };

  function calcXp(state, session, entry) {
    let xp = XP_BASE[session.type] || 100;
    if (entry.intensity > 0) xp += 25;
    if (entry.intensity < 0 || entry.short) xp += 10; // belöna att lyssna på kroppen
    const streak = weekStreak(state);
    xp = Math.round(xp * (1 + Math.min(0.5, streak * 0.1)));
    return xp;
  }

  function totalXp(state) {
    const fromLog = Object.values(state.log || {}).reduce((a, e) => a + (e.xp || 0), 0);
    return fromLog + (state.xpBonus || 0);
  }
  function levelInfo(xp) {
    let i = 0;
    while (i + 1 < D.LEVELS.length && xp >= D.LEVELS[i + 1].xp) i++;
    const cur = D.LEVELS[i], next = D.LEVELS[i + 1];
    const pct = next ? (xp - cur.xp) / (next.xp - cur.xp) : 1;
    return { idx: i + 1, ...cur, next, pct };
  }

  const weekTarget = (state) => Math.max(1, Math.ceil((state.goal.days || []).length * 0.75));
  function weekDone(state, w) {
    return weekSessions(state, w).filter((s) => state.log[s.date] && state.log[s.date].status === "done").length;
  }
  function weekStreak(state) {
    if (!state.plan) return 0;
    const cw = weekIndexOf(state, today());
    let streak = 0;
    if (cw >= 0 && weekDone(state, cw) >= weekTarget(state)) streak++;
    for (let w = cw - 1; w >= 0; w--) {
      if (weekDone(state, w) >= weekTarget(state)) streak++;
      else break;
    }
    return streak;
  }

  function stats(state) {
    const done = Object.entries(state.log || {}).filter(([, e]) => e.status === "done");
    let scheduledPast = 0, donePast = 0;
    if (state.plan) {
      const t = today();
      const cw = Math.min(weekIndexOf(state, t), planWeeks(state) - 1);
      for (let w = 0; w <= cw; w++) {
        weekSessions(state, w).forEach((s) => {
          const lg = state.log[s.date], isDone = lg && lg.status === "done";
          const counts = isDone || (s.date < t && s.date >= (state.plan.created || state.plan.start));
          if (counts) { scheduledPast++; if (isDone) donePast++; }
        });
      }
    }
    const km = done.reduce((a, [, e]) => a + (e.km || 0), 0);
    return { count: done.length, scheduledPast, donePast, adherence: scheduledPast ? donePast / scheduledPast : 1, km };
  }

  // Race Ready-mätaren: 0–100
  function readiness(state) {
    const s = stats(state);
    const consistency = s.scheduledPast ? s.adherence : 0.5;
    const W = planWeeks(state);
    const cw = Math.max(0, Math.min(weekIndexOf(state, today()) + 1, W));
    const progress = state.plan ? cw / W : 0;
    const fitness = (overallLevel(state) - 1) / 4;
    let goalFit = 1;
    const goal = D.GOALS.find((g) => g.id === state.goal.goalId);
    if (goal && goal.seconds) goalFit = Math.min(1, goal.seconds / predictFinish(state));
    const score = 100 * (0.35 * consistency * progress + 0.25 * progress + 0.2 * fitness + 0.2 * goalFit);
    return { score: Math.round(Math.max(0, Math.min(100, score))), consistency, progress, fitness, goalFit };
  }

  function improvements(state) {
    const out = [];
    for (const t of D.TESTS) {
      const arr = validTests(state, t.id);
      if (arr.length < 2) continue;
      const first = arr[0].value, last = arr[arr.length - 1].value;
      const better = t.better === "lower" ? last < first : last > first;
      out.push({ test: t, first, last, better, diff: last - first });
    }
    return out;
  }

  function earnedBadges(state) {
    const s = stats(state);
    const has = new Set();
    const logs = Object.values(state.log || {});
    if (s.count >= 1) has.add("first");
    if (s.count >= 5) has.add("five");
    if (s.count >= 20) has.add("twenty");
    if (s.count >= 50) has.add("fifty");
    const st = weekStreak(state);
    if (st >= 3 || (state.maxStreak || 0) >= 3) has.add("streak3");
    if (st >= 8 || (state.maxStreak || 0) >= 8) has.add("streak8");
    const testsDone = D.TESTS.filter((t) => validTests(state, t.id).length).length;
    if (testsDone >= 5) has.add("tested");
    if (improvements(state).some((i) => i.better)) has.add("pr");
    if (logs.some((e) => e.status === "done" && e.type === "simulation")) has.add("sim");
    if (logs.some((e) => e.status === "done" && e.intensity > 0)) has.add("beast");
    if (logs.some((e) => e.status === "done" && (e.intensity < 0 || e.short))) has.add("smart");
    if (Object.keys(state.challengesDone || {}).length) has.add("challenge");
    if (s.km >= 50) has.add("km50");
    return has;
  }

  // Ungefärliga löp-km i ett pass (för statistik).
  function estimateKm(w) {
    let km = 0;
    w.blocks.forEach((b) => b.items.forEach((i) => {
      if (i.ex !== "run") return;
      const m = i.dose.match(/^(\d+) × 1 km/); if (m) km += +m[1];
      const m2 = i.dose.match(/^(\d+) × 400 m/); if (m2) km += +m2[1] * 0.4;
      const m3 = i.dose.match(/^(\d+) min @/); if (m3) km += +m3[1] / 6;
      if (/^1 km @/.test(i.dose)) km += 1;
      if (/^800 m/.test(i.dose)) km += 0.8;
    }));
    const r = w.blocks.find((b) => /varv/.test(b.name));
    if (r) { const n = +(r.name.match(/(\d+) varv/) || [0, 1])[1]; km *= n; }
    return Math.round(km * 10) / 10;
  }

  return {
    iso, parseISO, addDays, mondayOf, weekdayIdx, today, fmtTime, fmtPace, parseTime, testValue, validTests,
    testLevel, categoryLevels, overallLevel, latestTest, paces, predictFinish,
    injurySeverity, options, exerciseStatus, hasEquip,
    PHASES, phaseOf, isDeload, simWeeks, createPlan, planWeeks, weekIndexOf, weekSessions, sessionOn,
    buildWorkout, calcXp, totalXp, levelInfo, weekTarget, weekDone, weekStreak, stats, readiness,
    improvements, earnedBadges, estimateKm,
  };
})();
