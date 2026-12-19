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

  // Kort instruktion för varje övning: hur den görs och vad man ska tänka på.
  const HOW = {
    skierg: "Stå nära maskinen, dra handtagen nedåt med raka armar medan du fäller i höften och böjer lätt i knäna – som att staka på längdskidor. Kraften kommer från bål och ben, inte bara armarna.",
    row: "Sekvens: ben → bål → armar på väg bak, armar → bål → ben på väg fram. Tryck med benen först. Damper 5–6 räcker.",
    bike: "Jämn kadens och lätt motstånd när det är lugnt, mer motstånd vid intervaller. Sitthöjden ska ge nästan rakt ben i nedersta läget.",
    bandpull: "Fäst ett gummiband högt. Dra ned med raka armar och fäll i höften som på en SkiErg. Ett bra alternativ om maskinen saknas.",
    sledpush: "Händerna på stolparna, armarna raka eller lätt böjda, kroppen i ca 45° vinkel. Korta, snabba steg och tryck genom framfoten. Titta ned, inte upp.",
    treadpush: "Stäng av löpbandet, håll i handtagen och skjut bandet framåt med benen i lutad position – liknar sled push.",
    wallsit: "Rygg mot vägg, knän i 90° i 30–45 s, följt av lätt benpress. Skonsammare alternativ till sled push.",
    sledpull: "Gå bakåt eller stå still och dra repet hand över hand. Använd benen och luta dig bakåt – låt inte bara armarna jobba. Lägg repet åt sidan så du inte trasslar.",
    ropepull: "Fäst ett rep eller band och dra hand över hand med benen i halvsittande läge. Ersätter sled pull.",
    kbrow: "Stöd en hand på en bänk, rak rygg, dra hanteln mot höften och sänk kontrollerat.",
    bbj: "Gör en burpee (bröstet i golvet), hoppa sedan framåt med båda fötterna så långt du kan kontrollerat. Landa mjukt och fortsätt direkt.",
    burpee: "Ned på golvet med bröstet i marken, upp igen och hoppa med armarna över huvudet. Hitta ett tempo du kan hålla.",
    stepback: "Som en burpee men kliv bakåt och framåt med ett ben i taget och utan hopp – skonsammare för knän och leder.",
    squatthrust: "Plankposition, dra knäna växelvis mot bröstet i högt tempo. Håll höften låg.",
    farmers: "En kettlebell/hantel i varje hand, rak rygg, axlarna bakåt. Gå med korta, snabba steg. Greppet tröttnar först – öva att inte släppa.",
    suitcase: "En vikt i ena handen. Gå rakt utan att luta dig åt sidan – tränar bål och grepp. Byt hand halvvägs.",
    hang: "Häng i en räckstång med raka armar och aktiva axlar. Bygger grepputhållighet för farmers carry och sled pull.",
    towelgrip: "Häng en handduk över stången eller runt en vikt och håll fast. Tuffare för greppet än vanligt grepp.",
    lunges: "Sandsäcken på axlarna bakom nacken. Ta ett steg framåt, bakre knät nuddar golvet lätt, res dig och fortsätt med andra benet. Rak överkropp.",
    bwlunges: "Gående utfall med kroppsvikt eller hantlar i händerna. Bakre knät nära golvet, främre knät över foten.",
    stepup: "Kliv upp på en låg låda med hela foten, res dig helt och kliv ned kontrollerat. Skonsamt för knän.",
    glutebridge: "Ligg på rygg med böjda knän, pressa upp höften genom hälarna och spänn rumpan i toppen. Sänk långsamt.",
    wallballs: "Bollen vid bröstet, knäböj till under parallellt, res dig explosivt och kasta bollen mot målet. Fånga och gå direkt ned i nästa knäböj. Dela gärna upp i set.",
    thrusterdb: "Hantlarna vid axlarna, knäböj, res dig och pressa hantlarna över huvudet i en rörelse.",
    boxsquat: "Sätt dig kontrollerat ned på en bänk/låda och res dig igen. Skonsam variant av knäböj.",
    squat: "Fötterna axelbrett, bröstet upp, sitt ned mellan hälarna till minst parallellt och res dig. Knäna följer tårna.",
    deadlift: "Rak rygg, vikten nära kroppen. Fäll i höften (RDL) eller lyft från golvet (marklyft) och res dig genom att pressa höften framåt.",
    kbswing: "Fäll i höften, låt kettlebellen svinga mellan benen och slå fram höften så den flyger till brösthöjd. Rörelsen kommer från höften, inte armarna.",
    press: "Stående, hantlarna vid axlarna. Pressa rakt upp utan att svanka. Spänn magen.",
    pushup: "Rak kropp från huvud till häl, bröstet nästan i golvet. Gör på knä eller mot en bänk om det behövs.",
    pullup: "Chins: dra dig upp tills hakan är över stången. Inverterad rodd: ligg under en stång/ringar och dra bröstet mot den med rak kropp.",
    plank: "Underarmarna i golvet, rak kropp, spänn mage och rumpa. Avbryt när höften sjunker.",
    deadbug: "Ligg på rygg med armar och ben i luften. Sträck ut motsatt arm och ben långsamt med ländryggen tryckt mot golvet.",
    run: "Följ angivet tempo eller känsla. Tempot anges i minuter per kilometer (t.ex. 6:00/km). Har du ingen klocka – gå på känslan som beskrivs.",
    mobility: "Lugna rörelser för höfter, fotleder och bröstrygg, t.ex. benpendlingar, djupa knäböj med paus och rotationer. Ska väcka kroppen, inte trötta ut den.",
    mob90: "Sitt med båda benen böjda 90° åt samma håll. Vrid knäna över till andra sidan utan händerna om du kan. Öppnar höfterna.",
    tspine: "På alla fyra, en hand bakom huvudet. Vrid armbågen upp mot taket och sedan ned mot motsatt arm.",
    hipflex: "Knäståendes utfall, skjut fram höften tills du känner stretch framtill på bakre benets höft. Spänn rumpan.",
    calf: "Vadstretch mot vägg med rakt och böjt knä, samt knä-mot-vägg för fotleden.",
    stretch: "Håll varje stretch lugnt utan att studsa och andas lugnt.",
    walk: "Lugn promenad eller lätt cykling för att få igång blodcirkulationen.",
    rest: "Vila aktivt: gå runt, andas lugnt och drick vatten. Klockan startar när du är klar med momentet innan.",
    info: "",
  };

  // Begrepp som förekommer i passen. Visas när texten innehåller ordet.
  const GLOSSARY = [
    { re: /stegring/i, term: "Stegringar", text: "Korta, avslappnade ruscher (ca 15–20 s) där du successivt ökar farten till nästan max och sedan saktar in. Gå tillbaka lugnt mellan dem. Väcker benen och förbättrar löpsteget utan att trötta ut." },
    { re: /\/km/, term: "Tempo (min/km)", text: "Hur lång tid en kilometer tar. 6:00/km betyder 6 minuter per kilometer. Tempot är räknat från ditt 1 km-test – eller uppskattat från din träningsbakgrund om du inte gjort testet." },
    { re: /prata|zon 2|lugnt/i, term: "Lugnt tempo (zon 2)", text: "Så lugnt att du kan prata i hela meningar. Det känns nästan för lätt – och det är meningen. Bygger konditionen utan att slita. Gå hellre i uppförsbackar än att öka." },
    { re: /tröskel/i, term: "Tröskel", text: "Ansträngt men kontrollerat, ungefär det tempo du skulle kunna hålla i en timme. Du kan säga korta meningar men inte prata. Ca 7–8 av 10 i ansträngning." },
    { re: /racefart/i, term: "Racefart", text: "Det tempo du planerar att springa 1 km-sträckorna i på tävlingen. Ska kännas jämnt och hållbart, inte max." },
    { re: /gångvila/i, term: "Gångvila", text: "Gå lugnt under vilan i stället för att stå still." },
    { re: /× \d+ ?m|× 1 km|× 400 m|× 500 m|× 800 m/, term: "Intervaller", text: "\"5 × 1 km\" betyder fem gånger en kilometer med vila emellan. Försök hålla samma tempo på alla – den sista ska vara lika snabb som den första." },
    { re: /reps kvar i tanken/i, term: "Reps kvar i tanken", text: "Avsluta setet när du hade orkat ytterligare så många reps med bra teknik. Välj en vikt som gör att det stämmer." },
    { re: /max−2/i, term: "Max − 2", text: "Gör så många du orkar minus två, så att du inte kör till total utmattning." },
    { re: /totalt/i, term: "Vikt totalt", text: "Vikten inklusive släden själv. Saknar du exakt vikt – välj en belastning där du kan hålla jämna, korta steg." },
    { re: /EMOM/i, term: "EMOM", text: "Every Minute On the Minute: starta momentet varje ny minut. Tiden som blir över av minuten är vila." },
    { re: /varv/i, term: "Varv", text: "Gör alla moment i blocket i ordning, det är ett varv. Upprepa så många varv som anges." },
    { re: /Ansträngning|%/, term: "Ansträngning i %", text: "Hur hårt du ska ta i jämfört med tävling (100 %). 80–90 % betyder kontrollerat hårt – du ska kunna öka lite på slutet." },
  ];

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

  return { INJURIES, EQUIPMENT, TESTS, CATEGORIES, EX, HOW, GLOSSARY, LEVELS, GOALS, DIVISIONS, CHALLENGES, BADGES };
})();
