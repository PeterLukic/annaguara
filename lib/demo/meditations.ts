import type {Meditation} from "@/lib/meditations";

export const defaultMeditationCover: Meditation["cover"] = {
  src: "/images/annaguara-hero.png",
  alt: {sl: "S soncem osijan studio s keramiko in travniškim cvetjem", en: "A sunlit studio with ceramics and meadow flowers"},
};

export const demoMeditations = [
  {
    id: "morning-peace",
    title: {sl: "Jutranji mir", en: "Morning Peace"},
    description: {
      sl: "Kratka jutranja meditacija, pri kateri pozornost namenite dihu in si vzamete trenutek pred začetkom dneva.",
      en: "A short morning meditation to notice your breath and take a quiet moment before the day begins.",
    },
    category: {sl: "Jutranja praksa", en: "Morning practice"},
    cover: defaultMeditationCover,
    durationMinutes: 15,
    priceCents: 0,
    active: true,
    displayOrder: 1,
  },
  {
    id: "inner-harmony",
    title: {sl: "Notranja harmonija", en: "Inner Harmony"},
    description: {
      sl: "Vodena meditacija za opazovanje diha, telesnih občutkov in misli, ki se pojavijo med prakso.",
      en: "A guided meditation for noticing your breath, the sensations in your body, and the thoughts that come and go.",
    },
    category: {sl: "Čuječnost", en: "Mindfulness"},
    cover: {
      src: "/images/individual-session.png",
      alt: {sl: "Miren kotiček z dvema svetlima naslanjačema in čajem", en: "A quiet corner with two light armchairs and tea"},
    },
    durationMinutes: 30,
    priceCents: 990,
    active: true,
    displayOrder: 2,
  },
  {
    id: "evening-relaxation",
    title: {sl: "Večerna sprostitev", en: "Evening Relaxation"},
    description: {
      sl: "Mirna večerna praksa za prehod iz dnevnih opravkov v večer, s poudarkom na dihu in sproščanju ramen.",
      en: "A quiet transition from the day’s activities into the evening, with attention to the breath and the shoulders.",
    },
    category: {sl: "Večerna praksa", en: "Evening practice"},
    cover: {
      src: "/images/relaxation-harmony.png",
      alt: {sl: "Lanena zavesa ob odprtem oknu s pogledom na travnik", en: "A linen curtain beside an open window overlooking a meadow"},
    },
    durationMinutes: 20,
    priceCents: 0,
    active: true,
    displayOrder: 3,
  },
  {
    id: "deep-relaxation",
    title: {sl: "Globoka sprostitev", en: "Deep Relaxation"},
    description: {
      sl: "Daljša vodena praksa, v kateri postopoma usmerjate pozornost od stopal do glave in si vzamete čas za počitek.",
      en: "A longer guided practice that moves attention gradually from your feet to the top of your head, with time to rest.",
    },
    category: {sl: "Sprostitev", en: "Relaxation"},
    cover: {
      src: "/images/personal-growth.png",
      alt: {sl: "Miza z odprtimi zvezki in skodelicami", en: "A table with open journals and cups"},
    },
    durationMinutes: 45,
    priceCents: 1490,
    active: true,
    displayOrder: 4,
  },
] satisfies readonly Meditation[];
