// Statisk data: tester, skador, övningar, nivåer och märken.
window.RoxData = (function () {
  const INJURIES = [
    { id: "knee", label: "Knä" },
    { id: "back", label: "Rygg (ländrygg)" },
    { id: "shoulder", label: "Axel" },
    { id: "hip", label: "Höft / ljumske" },
    { id: "foot", label: "Fot / vad / hälsena" },
    { id: "wrist", label: "Handled / armbåge" },
  ];

  const EQUIPMENT = [
    { id: "gym", label: "Tillgång till gym" },
    { id: "sled", label: "Släde (sled)" },
    { id: "ski", label: "SkiErg" },
    { id: "row", label: "Roddmaskin" },
    { id: "wallball", label: "Wall ball / medicinboll" },
    { id: "kb", label: "Kettlebells / hantlar" },
    { id: "sandbag", label: "Sandsäck" },
    { id: "treadmill", label: "Löpband" },
  ];

  // Testbatteri. "better" anger om högre eller lägre värde är bättre.
  // Gränser för nivå 5,4,3,2 (annars nivå 1). womenAdj justerar gränser för kvinnor.
  const TESTS = [
    {
      id: "run1k", range: [150, 1200], name: "1 km löpning på tid", category: "run", unit: "tid", better: "lower",
      how: "Värm upp 10 min. Spring 1 km så fort du kan i jämn fart (bana, löpband 1% lutning eller plan väg). Ange tiden.",
      thresholds: [210, 240, 275, 320], womenAdj: 30, avoid: ["foot", "knee"],
    },
    {
      id: "row1k", range: [160, 900], name: "1000 m rodd", category: "engine", unit: "tid", better: "lower",
      how: "Damper 5–6. Ro 1000 m maximalt men jämnt. Ange tiden från skärmen.",
      thresholds: [210, 225, 245, 270], womenAdj: 25, needs: "row", avoid: ["back"],
    },
    {
      id: "wallballs", range: [0, 150], name: "Wall balls – max reps på 2 min", category: "strength", unit: "reps", better: "higher",
      how: "6 kg (män) / 4 kg (kvinnor) mot mål på 3 m / 2,7 m. Full knäböj under parallellt. Räkna godkända reps på 2 minuter.",
      thresholds: [50, 40, 30, 20], womenAdj: -4, needs: "wallball", avoid: ["knee", "shoulder"],
    },
    {
      id: "burpees", range: [0, 150], name: "Burpees – max reps på 3 min", category: "engine", unit: "reps", better: "higher",
      how: "Bröstet i golvet, hoppa upp med armarna över huvudet. Räkna reps på 3 minuter.",
      thresholds: [55, 45, 35, 25], womenAdj: -5, avoid: ["wrist", "shoulder"],
    },
    {
      id: "lunges", range: [0, 150], name: "Utfallssteg – max reps på 1 min", category: "strength", unit: "reps", better: "higher",
      how: "Gående utfall med kroppsvikt, bakre knät nuddar golvet lätt. Varje ben räknas som en rep.",
      thresholds: [40, 32, 25, 18], womenAdj: -3, avoid: ["knee", "hip"],
    },
    {
      id: "hang", range: [0, 600], name: "Häng i stång – max tid", category: "grip", unit: "sek", better: "higher",
      how: "Häng med raka armar i en räckstång. Mät tiden tills du släpper. (Simulerar greppet i farmers carry och sled pull.)",
      thresholds: [90, 70, 50, 30], womenAdj: -15, avoid: ["shoulder", "wrist"],
    },
    {
      id: "plank", range: [0, 1800], name: "Planka – max tid", category: "core", unit: "sek", better: "higher",
      how: "Underarmsplanka med rak kropp. Avbryt när höften sjunker.",
      thresholds: [180, 120, 90, 60], womenAdj: 0, avoid: ["back", "shoulder"],
    },
  ];

  const CATEGORIES = {
    run: { label: "Löpning", icon: "🏃" },
    engine: { label: "Motor", icon: "🫀" },
    strength: { label: "Styrkeuthållighet", icon: "💪" },
    grip: { label: "Grepp", icon: "✊" },
    core: { label: "Bål", icon: "🧱" },
  };

  // Övningsbibliotek. avoid = skador där övningen bör bytas. alts = alternativ.
  const EX = {
    skierg: { name: "SkiErg", needs: "ski", avoid: ["shoulder"], alts: ["row", "bike", "bandpull"] },
    row: { name: "Rodd", needs: "row", avoid: ["back"], alts: ["skierg", "bike"] },
    bike: { name: "Airbike / cykel", avoid: [], alts: ["row", "skierg"] },
    bandpull: { name: "Gummibandsdrag stående (Ski-imitation)", avoid: [], alts: ["bike"] },
    sledpush: { name: "Sled push", needs: "sled", avoid: ["knee", "back"], alts: ["treadpush", "wallsit", "bike"] },
    treadpush: { name: "Löpbandsskjut (motor av)", needs: "treadmill", avoid: ["knee"], alts: ["wallsit", "bike"] },
    wallsit: { name: "Wall sit + benpress lätt", avoid: ["knee"], alts: ["bike"] },
    sledpull: { name: "Sled pull", needs: "sled", avoid: ["back", "shoulder"], alts: ["ropepull", "kbrow"] },
    ropepull: { name: "Repdrag / rodd med band", avoid: ["shoulder"], alts: ["kbrow"] },
    kbrow: { name: "Hantelrodd", needs: "kb", avoid: [], alts: ["ropepull"] },
    bbj: { name: "Burpee broad jumps", avoid: ["knee", "wrist", "shoulder"], alts: ["burpee", "stepback"] },
    burpee: { name: "Burpees", avoid: ["wrist", "shoulder"], alts: ["stepback", "squatthrust"] },
    stepback: { name: "Step-back burpees (utan hopp)", avoid: ["wrist"], alts: ["squatthrust"] },
    squatthrust: { name: "Mountain climbers", avoid: ["wrist"], alts: ["bike"] },
    farmers: { name: "Farmers carry", needs: "kb", avoid: ["back"], alts: ["suitcase", "hang"] },
    suitcase: { name: "Suitcase carry (en sida)", needs: "kb", avoid: [], alts: ["hang"] },
    hang: { name: "Häng i stång", avoid: ["shoulder"], alts: ["towelgrip"] },
    towelgrip: { name: "Handduksgrepp-statisk", avoid: [], alts: [] },
    lunges: { name: "Sandbag lunges", needs: "sandbag", avoid: ["knee", "hip"], alts: ["bwlunges", "stepup", "glutebridge"] },
    bwlunges: { name: "Gående utfall (kroppsvikt/hantlar)", avoid: ["knee", "hip"], alts: ["stepup", "glutebridge"] },
    stepup: { name: "Step-ups låg låda", avoid: ["knee"], alts: ["glutebridge"] },
    glutebridge: { name: "Höftlyft (glute bridge)", avoid: [], alts: [] },
    wallballs: { name: "Wall balls", needs: "wallball", avoid: ["knee", "shoulder"], alts: ["thrusterdb", "boxsquat"] },
    thrusterdb: { name: "Hantel-thrusters", needs: "kb", avoid: ["shoulder", "knee"], alts: ["boxsquat"] },
    boxsquat: { name: "Boxknäböj (till bänk)", avoid: [], alts: ["glutebridge"] },
    squat: { name: "Knäböj (skivstång/goblet)", avoid: ["knee", "back"], alts: ["boxsquat", "glutebridge"] },
    deadlift: { name: "Marklyft / RDL", avoid: ["back"], alts: ["glutebridge", "kbswing"] },
    kbswing: { name: "Kettlebell swings", needs: "kb", avoid: ["back"], alts: ["glutebridge"] },
    press: { name: "Axelpress (hantlar)", needs: "kb", avoid: ["shoulder"], alts: ["pushup"] },
    pushup: { name: "Armhävningar", avoid: ["wrist", "shoulder"], alts: ["plank"] },
    pullup: { name: "Chins / inverterad rodd", avoid: ["shoulder"], alts: ["kbrow"] },
    plank: { name: "Planka", avoid: [], alts: ["deadbug"] },
    deadbug: { name: "Dead bugs", avoid: [], alts: [] },
    run: { name: "Löpning", avoid: ["foot", "knee"], alts: ["bike", "row", "skierg"] },
    mobility: { name: "Rörlighet", avoid: [], alts: [] },
    mob90: { name: "90/90 höftrotationer", avoid: [], alts: [] },
    tspine: { name: "Bröstryggsrotation", avoid: [], alts: [] },
    hipflex: { name: "Höftböjarstretch", avoid: [], alts: [] },
    calf: { name: "Vad- och fotledsrörlighet", avoid: [], alts: [] },
    stretch: { name: "Stretch", avoid: [], alts: [] },
    walk: { name: "Promenad", avoid: [], alts: [] },
    rest: { name: "Vila", avoid: [], alts: [] },
    info: { name: "Tips", avoid: [], alts: [] },
  };

  const LEVELS = [
    { xp: 0, name: "Rookie", icon: "🐣" },
    { xp: 400, name: "Roxer", icon: "🏃" },
    { xp: 1000, name: "Stationsjägare", icon: "🎯" },
    { xp: 2000, name: "Wall Ball-krigare", icon: "⚔️" },
    { xp: 3500, name: "Släd-boss", icon: "🛷" },
    { xp: 5500, name: "Roxzone-räv", icon: "🦊" },
    { xp: 8000, name: "Hybridmaskin", icon: "🤖" },
    { xp: 11000, name: "Race Ready", icon: "🔥" },
    { xp: 15000, name: "Hyrox-legend", icon: "👑" },
  ];

  const GOALS = [
    { id: "finish", label: "Ta mig i mål", seconds: null },
    { id: "sub120", label: "Under 2:00", seconds: 7200 },
    { id: "sub105", label: "Under 1:45", seconds: 6300 },
    { id: "sub90", label: "Under 1:30", seconds: 5400 },
    { id: "sub75", label: "Under 1:15", seconds: 4500 },
    { id: "sub65", label: "Under 1:05", seconds: 3900 },
  ];

  const DIVISIONS = [
    { id: "open", label: "Open" },
    { id: "pro", label: "Pro" },
    { id: "doubles", label: "Doubles" },
    { id: "relay", label: "Relay (4 pers)" },
  ];

  const CHALLENGES = [
    { text: "Gör 100 wall balls (eller boxknäböj) utöver planen", xp: 60 },
    { text: "Ta en promenad på minst 45 min", xp: 40 },
    { text: "10 min rörlighet tre dagar i veckan", xp: 50 },
    { text: "Sov minst 7 h fem nätter", xp: 50 },
    { text: "Spring 1 km i målfart efter ett styrkepass", xp: 60 },
    { text: "Häng i stång totalt 5 min under veckan", xp: 50 },
    { text: "Drick 2 liter vatten varje dag i 5 dagar", xp: 40 },
    { text: "Gör 50 burpees på så kort tid som möjligt", xp: 60 },
  ];

  const BADGES = [
    { id: "first", icon: "🎉", name: "Första passet", desc: "Genomför ditt första pass" },
    { id: "five", icon: "🖐️", name: "High five", desc: "5 genomförda pass" },
    { id: "twenty", icon: "🏅", name: "Tjugo i topp", desc: "20 genomförda pass" },
    { id: "fifty", icon: "🏆", name: "Halvsekel", desc: "50 genomförda pass" },
    { id: "streak3", icon: "🔥", name: "Het vecka x3", desc: "Nå veckomålet 3 veckor i rad" },
    { id: "streak8", icon: "☄️", name: "Ostoppbar", desc: "Nå veckomålet 8 veckor i rad" },
    { id: "tested", icon: "🧪", name: "Labbråtta", desc: "Gör alla tester du kan" },
    { id: "pr", icon: "📈", name: "Nytt rekord", desc: "Förbättra ett testresultat" },
    { id: "sim", icon: "🏟️", name: "Generalrepetition", desc: "Genomför en Hyrox-simulering" },
    { id: "beast", icon: "🦍", name: "Odjuret", desc: "Kör ett pass på \"Tuffare\"" },
    { id: "smart", icon: "🧠", name: "Smart atlet", desc: "Justera ett pass för att lyssna på kroppen" },
    { id: "challenge", icon: "🎯", name: "Utmanaren", desc: "Klara en veckoutmaning" },
    { id: "km50", icon: "🛣️", name: "50 km", desc: "Spring 50 km totalt enligt planen" },
  ];

  return { INJURIES, EQUIPMENT, TESTS, CATEGORIES, EX, LEVELS, GOALS, DIVISIONS, CHALLENGES, BADGES };
})();
