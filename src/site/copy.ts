// The words of the page, in both languages. site/render.ts turns them into HTML at build time.

export type Lang = "fr" | "en";
export type ProjectId = "track" | "letec" | "voxline" | "octet";

interface ProjectCopy {
  /** Under its picture, among the four apps. */
  tag: string;
  lead: string;
  about: string[];
  runsOn: string;
  writtenIn: string;
  license: string | null;
  /** Said in place of the latest version while there is none. */
  unreleased: string;
}

export interface Copy {
  lang: Lang;
  title: string;
  description: string;
  skip: string;
  me: { hello: string; /** Each project's name goes where its id is written between braces. */ line: string; how: string; go: string; commits: (n: string, since: string) => string; activity: string; now: string };
  news: { title: string; changed: string; since: string; one: string; many: string; close: string };
  apps: { title: string; text: string; picture: string };
  github: string;
  otherLang: { label: string; href: string; lang: Lang };
  back: string;
  backShort: string;
  minimap: string;
  facts: { version: string; runsOn: string; writtenIn: string; tests: string; testsCount: (n: string) => string; license: string };
  code: string;
  projects: Record<ProjectId, ProjectCopy>;
  track: { apk: string; web: string; film: string; close: string; first: string; second: string; hint: string; /** {} stands for the value. */ estimated: string; side: string; record: string; dayLabel: string; stills: [string, string]; showsLabel: string; shows: [word: string, text: string, alt: string][]; note: string };
  letec: { logo: string; apk: string; web: string; mapLabel: string; running: string; time: string; play: string; pause: string; region: string; places: string; loading: string; failed: string; day: string; credit: string; unofficial: string; screens: [string, string][]; screensLabel: string; screensNote: string };
  voxline: { soon: string; released: string; play: string; pause: string; timeline: string; language: string; original: string; english: string; both: string; speakers: [string, string]; hint: string; shot: string; shotAlt: string };
  octet: { demo: string; back: string; map: string; list: string; files: string; root: string; other: string; items: [string, string]; name: string; size: string; share: string; copy: string; copied: string; select: string };
  shared: { title: string; text: string;  stations: { name: string; text: string; lines: ProjectId[] }[] };
  end: { title: string; text: string; profile: string; source: string; credits: string; legal: string };
}

export const fr: Copy = {
  lang: "fr",
  title: "vidgame, des apps pour Android, Windows et le web",
  description: "Le portfolio de vidgame : Track, Halte, Voxline et Octet, quatre apps pour Android, Windows et le web.",
  skip: "Aller aux projets",
  me: {
    hello: "Salut, moi c’est vidgame.",
    line: "Je fais des apps : {track} pour la salle, {letec} pour le bus, {voxline} pour les vidéos, {octet} pour le disque plein.",
    how: "Sur Android, Windows et le web, en Kotlin, Rust, TypeScript, C# ou Python. Toutes marchent hors ligne et sans compte.",
    go: "Voir les projets",
    commits: (n, since) => `${n} commits depuis le ${since}`, activity: "Commits par jour, un bloc de couleur par projet",
    now: "Dernière modification :",
  },
  news: { title: "Dernières modifications", changed: "Modifié #", since: "Depuis votre dernière visite", one: "1 modification", many: "# modifications", close: "Fermer" },
  apps: {
    title: "Mes projets", text: "Quatre apps. <span class=\"nb\">Choisissez-en</span> une pour la voir de près.",
    picture: "Track sur un écran et un téléphone, Halte sur deux téléphones, Voxline sur un ordinateur portable et Octet sur un écran.",
  },
  github: "GitHub",
  otherLang: { label: "English", href: "en/", lang: "en" },
  back: "Retour aux projets", backShort: "Projets",
  minimap: "Projets",
  facts: { version: "Dernière version", runsOn: "Tourne sur", writtenIn: "Écrit en", tests: "Vérifié par", testsCount: n => `${n} tests automatiques`, license: "Licence" },
  code: "Voir le code",
  projects: {
    track: {
      tag: "Carnet de musculation",
      lead: "Un carnet de musculation qui note vos séances et vous montre vos progrès. Gratuit, open source et sans publicité.",
      about: [
        "Track est né sur Android : records, objectifs, minuteur de repos, podomètre, sauvegarde dans le cloud. Il a maintenant une version dans le navigateur et un compagnon sur PC, en version candidate.",
        "Les trois sont écrits dans des langages différents, alors les mêmes cas de test vérifient partout que les calculs donnent le même résultat.",
      ],
      runsOn: "Android, navigateur, PC", writtenIn: "Kotlin et Jetpack Compose, Rust, TypeScript", license: "GPL-3.0", unreleased: "",
    },
    letec: {
      tag: "Bus et métros de Wallonie",
      lead: "Les bus et métros de Wallonie sur une carte, en direct, et même sans réseau.",
      about: [
        "Prochains départs avec leurs retards, itinéraires avec correspondances, suivi pas à pas et alerte avant votre arrêt. Les horaires de tout le réseau tiennent dans l’appareil : environ 2 Mo pour le site.",
        "L’itinéraire est calculé chez vous, et votre position ne quitte jamais le téléphone.",
      ],
      runsOn: "Android, navigateur", writtenIn: "Kotlin, TypeScript, Python", license: "GPL-3.0", unreleased: "",
    },
    voxline: {
      tag: "Qui parle, et quand",
      lead: "Qui parle, quand, et que <span class=\"nb\">dit-il ?</span> Voxline répond, au mot près.",
      about: [
        "Donnez-lui une vidéo : il la transcrit, reconnaît chaque voix, dessine la conversation et la traduit en anglais. Tout se passe sur votre ordinateur, sans compte et sans envoi.",
        "Le moteur est en Rust, autour de whisper.cpp et de sherpa-onnx.",
      ],
      runsOn: "Windows, macOS, Linux", writtenIn: "Rust et Tauri, JavaScript", license: "MIT", unreleased: "Alpha, bientôt la bêta",
    },
    octet: {
      tag: "Ce qui remplit le disque",
      lead: "Voyez d’un coup d’œil ce qui remplit votre disque.",
      about: [
        "Octet analyse un lecteur ou un dossier et donne à chaque élément une surface égale à son poids. Rien ne quitte le PC.",
        "C’est le plus petit projet de la page. Sa carte, elle, se parcourt ici même, avec le même algorithme.",
      ],
      runsOn: "Windows", writtenIn: "C#, WPF et .NET 8", license: null, unreleased: "À compiler depuis le code",
    },
  },
  track: {
    apk: "Télécharger l’APK", web: "Ouvrir la version web", film: "Voir le film, 30 secondes", close: "Fermer",
    first: "Chaque série compte.", second: "Track les retient toutes.",
    hint: "La courbe : le maximum que Track estime sur une répétition. Glissez dessus, et la barre se charge comme ce jour-là.",
    estimated: "{} estimés", side: "Barre de 20 kg, {} par côté", record: "Record", dayLabel: "Séance",
    stills: ["Un disque noir de 25 kg avec le logo de Track en acier et deux éclairs cyan", "La barre entière, chargée, sur un sol de salle de sport"],
    showsLabel: "Écrans de Track",
    shows: [
      ["Progression", "Séance après séance, la courbe et le 1RM estimé de chaque exercice.", "Le développé couché dans Track : courbe sur trois mois, 97,5 kg, et historique"],
      ["Bilan du mois", "Au début de chaque mois, Track vous raconte le précédent, en images.", "Le bilan de novembre dans Track : un disque de 40 kg, +6,7 % au développé militaire, et deux autres records"],
      ["Records", "Votre meilleure série à chaque exercice, et vos objectifs juste à côté.", "Les records dans Track : 75 kg × 9 au développé couché, tractions lestées à 15 kg × 10"],
      ["Repos", "Un minuteur prêt entre deux séries.", "Le minuteur de Track, en marche"],
      ["Exercices", "Tous au même endroit, avec les progrès de chaque groupe musculaire sur 30 jours.", "L’accueil de Track : progression par groupe musculaire et liste d’exercices"],
      ["Grand écran", "La même app dans le navigateur, même hors ligne.", "Le tableau de bord de Track sur ordinateur : volume par semaine et derniers exercices"],
    ],
    note: "Track 1.4 sur Android, et dans le navigateur pour le grand écran, avec des données de démonstration.",
  },
  letec: {
    logo: "Le logo de Halte : un h dessiné comme une ligne de bus", apk: "Télécharger l’APK", web: "Ouvrir le site",
    mapLabel: "Carte animée du réseau TEC", running: "véhicules en route en Wallonie", time: "Heure", play: "Lancer", pause: "Arrêter",
    region: "Wallonie", places: "Cadrer la carte sur", loading: "Chargement du réseau…",
    failed: "Le réseau n’a pas pu être chargé. Rechargez la page pour réessayer.",
    day: "Positions selon les horaires du", credit: "Horaires : LETEC – Open Data via Belgian Mobility, CC BY 4.0, simplifiés pour cette carte.",
    unofficial: "Halte est une app indépendante et non officielle, sans lien avec LETEC (TEC), l’OTW ou Belgian Mobility.",
    screens: [
      ["Les arrêts autour de vous", "Liste des arrêts proches du centre de Liège, avec leur distance."],
      ["Les prochains départs", "Départs de la place Saint-Lambert, quai A : ligne, destination et heure."],
      ["Les itinéraires comparés", "Quatre itinéraires trouvés de Gosselies à Marcinelle, avec leur durée, leurs lignes et la marche. Le premier est recommandé."],
      ["Le trajet, de porte à porte", "Le premier itinéraire sur la carte, une couleur par étape : le bus 86, le bus 3, puis la marche."],
    ],
    screensLabel: "Écrans de Halte",
    screensNote: "Halte sur Android, avec les horaires du 23 décembre 2026. Fond de carte : OpenFreeMap © OpenMapTiles, données © OpenStreetMap.",
  },
  voxline: {
    soon: "Bientôt en bêta. Le code et les installeurs seront publics à ce moment-là.", released: "Télécharger Voxline",
    play: "Écouter la démo", pause: "Pause", timeline: "Position dans la conversation", language: "Langue des sous-titres",
    original: "Français", english: "Anglais", both: "Les deux", speakers: ["Présentateur", "Invitée"],
    hint: "Transcription et traduction brutes de Voxline, sur des voix de synthèse. Les mots soulignés sont ceux dont il doute : dans l’app, un double-clic les corrige.",
    shot: "Voxline sur la même vidéo.", shotAlt: "Fenêtre de Voxline : vidéo sous-titrée, transcription et timeline des locuteurs",
  },
  octet: {
    demo: "Essayez la carte d’Octet sur mes dépôts publics : cliquez sur un dossier pour l’ouvrir.",
    back: "Retour", map: "Carte", list: "Liste", files: "Gros fichiers", root: "Dépôts",
    other: "Autres (# éléments)", items: ["# fichier", "# fichiers"],
    name: "Nom", size: "Taille", share: "Part", copy: "Copier le chemin", copied: "Chemin copié", select: "Cliquez sur un élément pour voir son chemin.",
  },
  shared: {
    title: "Correspondances",
    text: "Quatre lignes, et les arrêts qu’elles ont en commun : des langages, des plateformes et quelques règles que je garde d’un projet à l’autre.",
    stations: [
      { name: "Android", text: "Les deux apps se mettent à jour depuis GitHub, après avoir vérifié la signature.", lines: ["letec", "track"] },
      { name: "Kotlin", text: "Vues Android pour l’une, Jetpack Compose pour l’autre.", lines: ["letec", "track"] },
      { name: "TypeScript, sans framework", text: "Des sites statiques qui s’installent comme une app.", lines: ["letec", "track"] },
      { name: "Rust", text: "L’app PC de Track et le moteur de Voxline.", lines: ["track", "voxline"] },
      { name: "Windows", text: "Trois façons d’y arriver : Rust natif, Tauri et WPF.", lines: ["track", "voxline", "octet"] },
      { name: "macOS et Linux", text: "Voxline a aussi ses paquets pour ces deux systèmes.", lines: ["voxline"] },
      { name: "C# et .NET", text: "Pour parcourir vite un disque Windows.", lines: ["octet"] },
      { name: "Licence libre", text: "GPL-3.0 pour Halte et Track, MIT pour Voxline.", lines: ["letec", "track", "voxline"] },
      { name: "Utilisable sans compte", text: "Se connecter reste un choix, quand c’est possible.", lines: ["letec", "track", "voxline", "octet"] },
      { name: "Marche hors ligne", text: "Dans le bus, à la salle ou en avion.", lines: ["letec", "track", "voxline", "octet"] },
      { name: "Testé à chaque envoi", text: "GitHub relance les tests à chaque modification.", lines: ["letec", "track", "voxline", "octet"] },
    ],
  },
  end: {
    title: "La suite est sur GitHub.",
    text: "Une idée, un bug, une question sur l’un des projets ? Ouvrez une issue sur son dépôt.",
    profile: "Voir mon profil GitHub", source: "Voir le code de cette page",
    credits: "Police des titres : Anybody. Police du texte : Hanken Grotesk.",
    legal: "Mentions légales et confidentialité",
  },
};

export const en: Copy = {
  lang: "en",
  title: "vidgame, apps for Android, Windows and the web",
  description: "The portfolio of vidgame: Track, Halte, Voxline and Octet, four apps for Android, Windows and the web.",
  skip: "Skip to the projects",
  me: {
    hello: "Hi, I’m vidgame.",
    line: "I make apps: {track} for the gym, {letec} for the bus, {voxline} for videos, {octet} for the full disk.",
    how: "For Android, Windows and the web, in Kotlin, Rust, TypeScript, C# or Python. All of them work offline and without an account.",
    go: "See the projects",
    commits: (n, since) => `${n} commits since ${since}`, activity: "Commits per day, one block of colour per project",
    now: "Latest change:",
  },
  news: { title: "Latest changes", changed: "Changed #", since: "Since your last visit", one: "1 change", many: "# changes", close: "Close" },
  apps: {
    title: "My projects", text: "Four apps. Pick one to see it up close.",
    picture: "Track on a monitor and a phone, Halte on two phones, Voxline on a laptop and Octet on a monitor.",
  },
  github: "GitHub",
  otherLang: { label: "Français", href: "../", lang: "fr" },
  back: "Back to the projects", backShort: "Projects",
  minimap: "Projects",
  facts: { version: "Latest version", runsOn: "Runs on", writtenIn: "Written in", tests: "Checked by", testsCount: n => `${n} automated tests`, license: "License" },
  code: "See the code",
  projects: {
    track: {
      tag: "Workout log",
      lead: "A workout log that keeps your sessions and shows you how far you have come. Free, open source and without ads.",
      about: [
        "Track started on Android: records, goals, rest timer, step counter, cloud backup. It now has a version in the browser and a companion on PC, as a release candidate.",
        "Each one is written in a different language, so the same test cases check everywhere that the maths gives the same result.",
      ],
      runsOn: "Android, browser, PC", writtenIn: "Kotlin and Jetpack Compose, Rust, TypeScript", license: "GPL-3.0", unreleased: "",
    },
    letec: {
      tag: "Buses and metros of Wallonia",
      lead: "The buses and metros of Wallonia on a map, live, even without a connection.",
      about: [
        "Next departures with their delays, journeys with changes, step-by-step tracking and an alert before your stop. The timetable of the whole network fits on the device: about 2 MB for the website.",
        "Journeys are worked out on your side, and your position never leaves the phone.",
      ],
      runsOn: "Android, browser", writtenIn: "Kotlin, TypeScript, Python", license: "GPL-3.0", unreleased: "",
    },
    voxline: {
      tag: "Who speaks, and when",
      lead: "Who is speaking, when, and what are they saying? Voxline answers, to the word.",
      about: [
        "Give it a video: it transcribes it, recognises each voice, draws the conversation and translates it into English. Everything happens on your computer, with no account and nothing sent.",
        "The engine is written in Rust, around whisper.cpp and sherpa-onnx.",
      ],
      runsOn: "Windows, macOS, Linux", writtenIn: "Rust and Tauri, JavaScript", license: "MIT", unreleased: "Alpha, beta coming soon",
    },
    octet: {
      tag: "What fills the drive",
      lead: "See at a glance what is filling up your drive.",
      about: [
        "Octet scans a drive or a folder and gives each item an area equal to its weight. Nothing leaves the PC.",
        "It is the smallest project here. Its map can be explored on this page, with the same algorithm.",
      ],
      runsOn: "Windows", writtenIn: "C#, WPF and .NET 8", license: null, unreleased: "Build it from the code",
    },
  },
  track: {
    apk: "Download the APK", web: "Open the web version", film: "Watch the film, 30 seconds", close: "Close",
    first: "Every set counts.", second: "Track remembers them all.",
    hint: "The curve: the one-rep maximum estimated by Track. Slide along it, and the bar is loaded as it was that day.",
    estimated: "{} estimated", side: "20 kg bar, {} a side", record: "Record", dayLabel: "Workout",
    stills: ["A black 25 kg plate with the logo of Track in steel and two cyan lightning bolts", "The whole bar, loaded, on the floor of a gym"],
    showsLabel: "Screens of Track",
    shows: [
      ["Progress", "Workout after workout, the curve and the estimated 1RM of each exercise.", "The bench press in Track: curve over three months, 97.5 kg, and history"],
      ["Monthly recap", "At the start of each month, Track tells you about the last one, in pictures.", "The recap of November in Track: a 40 kg plate, +6.7% on the overhead press, and two other records"],
      ["Records", "Your best set on every exercise, with your goals right next to them.", "Records in Track: 75 kg × 9 on the bench press, weighted pull-ups at 15 kg × 10"],
      ["Rest", "A timer ready between two sets.", "The rest timer of Track, running"],
      ["Exercises", "All in one place, with the progress of each muscle group over 30 days.", "Track’s home screen: progress per muscle group and list of exercises"],
      ["Big screen", "The same app in the browser, even offline.", "Track’s dashboard on a computer: volume per week and latest exercises"],
    ],
    note: "Track 1.4 on Android, and in the browser for the big screen, with English in beta on both. Demo data.",
  },
  letec: {
    logo: "The logo of Halte: an h drawn like a bus line", apk: "Download the APK", web: "Open the website",
    mapLabel: "Moving map of the TEC network", running: "vehicles on the road in Wallonia", time: "Time", play: "Play", pause: "Pause",
    region: "Wallonia", places: "Frame the map on", loading: "Loading the network…",
    failed: "The network could not be loaded. Reload the page to try again.",
    day: "Positions from the timetable of", credit: "Timetables: LETEC – Open Data via Belgian Mobility, CC BY 4.0, simplified for this map.",
    unofficial: "Halte is an independent, unofficial app, with no link to LETEC (TEC), the OTW or Belgian Mobility.",
    screens: [
      ["The stops around you", "List of the stops near the centre of Liège, with their distance."],
      ["The next departures", "Departures from Place Saint-Lambert in Liège, platform A: line, destination and time."],
      ["The journeys compared", "Four journeys found from Gosselies to Marcinelle, with their length, lines and walks. The first one is recommended."],
      ["The journey, door to door", "The first journey on the map, one colour per step: bus 86, bus 3, then a walk."],
    ],
    screensLabel: "Screens of Halte",
    screensNote: "Halte on Android, with the timetable of 23 December 2026. The app is in French. Base map: OpenFreeMap © OpenMapTiles, data © OpenStreetMap.",
  },
  voxline: {
    soon: "Beta coming soon. The code and the installers will be public then.", released: "Download Voxline",
    play: "Play the demo", pause: "Pause", timeline: "Position in the conversation", language: "Subtitle language",
    original: "French", english: "English", both: "Both", speakers: ["Host", "Guest"],
    hint: "Raw transcription and translation from Voxline, on synthetic voices. Underlined words are the ones it doubts: in the app, a double-click corrects them.",
    shot: "Voxline on the same video.", shotAlt: "Voxline window: subtitled video, transcript and speaker timeline",
  },
  octet: {
    demo: "Try Octet’s map on my public repositories: click a folder to open it.",
    back: "Back", map: "Map", list: "List", files: "Large files", root: "Repositories",
    other: "Others (# items)", items: ["# file", "# files"],
    name: "Name", size: "Size", share: "Share", copy: "Copy the path", copied: "Path copied", select: "Click an item to see its path.",
  },
  shared: {
    title: "Connections",
    text: "Four lines, and the stops they have in common: languages, platforms, and a few rules I keep from one project to the next.",
    stations: [
      { name: "Android", text: "Both apps update from GitHub, after checking the signature.", lines: ["letec", "track"] },
      { name: "Kotlin", text: "Android views for one, Jetpack Compose for the other.", lines: ["letec", "track"] },
      { name: "TypeScript, no framework", text: "Static sites that install like an app.", lines: ["letec", "track"] },
      { name: "Rust", text: "Track’s PC app and Voxline’s engine.", lines: ["track", "voxline"] },
      { name: "Windows", text: "Three ways to get there: native Rust, Tauri and WPF.", lines: ["track", "voxline", "octet"] },
      { name: "macOS and Linux", text: "Voxline has packages for both.", lines: ["voxline"] },
      { name: "C# and .NET", text: "To go through a Windows drive quickly.", lines: ["octet"] },
      { name: "Free software license", text: "GPL-3.0 for Halte and Track, MIT for Voxline.", lines: ["letec", "track", "voxline"] },
      { name: "No account needed", text: "Signing in stays a choice, where it exists.", lines: ["letec", "track", "voxline", "octet"] },
      { name: "Works offline", text: "On the bus, at the gym or on a plane.", lines: ["letec", "track", "voxline", "octet"] },
      { name: "Tested on every push", text: "GitHub runs the tests again on every change.", lines: ["letec", "track", "voxline", "octet"] },
    ],
  },
  end: {
    title: "The rest is on GitHub.",
    text: "An idea, a bug, a question about one of the projects? Open an issue on its repository.",
    profile: "See my GitHub profile", source: "See the code of this page",
    credits: "Headings in Anybody, text in Hanken Grotesk.",
    legal: "Legal notice and privacy",
  },
};
