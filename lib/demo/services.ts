import type {AppLocale} from "@/i18n/routing";

export type ServiceText = Record<AppLocale, string>;
export type ServiceType = "individual" | "group";
export type PricingMode = "perParticipant" | "perBooking";
export type ParticipantTerm = "participants" | "children";

export type ServiceDraft = {
  serviceType: ServiceType;
  defaultCapacity: number;
  pricingMode: PricingMode;
  participantTerm: ParticipantTerm;
  name: ServiceText;
  shortDescription: ServiceText;
  fullDescription: ServiceText;
  priceCents: number;
  duration: number;
  image?: string;
  active?: boolean;
  order?: number;
};

export type DemoService = Required<ServiceDraft> & {
  id: string;
  version?: string;
  databaseId?: string;
};

export const seedServices: DemoService[] = [
  {
    id: "individual", order: 1, image: "/images/individual-session.png", duration: 60, priceCents: 6000, active: true,
    serviceType: "individual", defaultCapacity: 1, pricingMode: "perBooking", participantTerm: "participants",
    name: {sl: "Individualni tretma", en: "Individual session"},
    shortDescription: {
      sl: "Miren individualni prostor, zasnovan okoli vašega trenutnega ritma in dogovorjenih ciljev.",
      en: "A calm one-to-one space shaped around your present rhythm and agreed intentions.",
    },
    fullDescription: {
      sl: "Individualno srečanje je namenjeno mirnemu pogovoru in razmisleku. Na začetku skupaj določimo, čemu želite nameniti čas, in srečanje prilagodimo vašemu ritmu.",
      en: "This one-to-one session offers time for quiet conversation and reflection. At the start, we agree on what you would like to focus on and shape the session around your pace.",
    },
  },
  {
    id: "children", order: 2, image: "/images/creative-children.png", duration: 75, priceCents: 2000, active: true,
    serviceType: "group", defaultCapacity: 10, pricingMode: "perParticipant", participantTerm: "children",
    name: {sl: "Ustvarjalne delavnice za otroke", en: "Creative workshops for children"},
    shortDescription: {
      sl: "Igrivo raziskovanje barv, oblik in materialov v varnem, spodbudnem okolju.",
      en: "Playful exploration of colour, shape, and materials in a safe and encouraging environment.",
    },
    fullDescription: {
      sl: "Otroci v majhni skupini raziskujejo barve, oblike in materiale. Vsak ima čas, da v svojem ritmu preizkusi zamisel in ji da svojo obliko.",
      en: "Children explore colour, shape, and materials in a small group. Each child has time to try out an idea and develop it at their own pace.",
    },
  },
  {
    id: "growth", order: 3, image: "/images/personal-growth.png", duration: 90, priceCents: 5000, active: true,
    serviceType: "group", defaultCapacity: 15, pricingMode: "perBooking", participantTerm: "participants",
    name: {sl: "Delavnice za osebno rast", en: "Personal development workshops"},
    shortDescription: {
      sl: "Vodena skupinska srečanja za razmislek, ustvarjalnost in podporno povezovanje.",
      en: "Guided group gatherings for reflection, creativity, and supportive connection.",
    },
    fullDescription: {
      sl: "Vodeno srečanje v majhni skupini združuje razmislek in ustvarjalno delo. Dovolj časa je za lastne zamisli in pogovor z drugimi udeleženci.",
      en: "A guided small-group gathering combines reflection with creative work. There is time to develop your own ideas and talk with other participants.",
    },
  },
  {
    id: "harmony", order: 4, image: "/images/relaxation-harmony.png", duration: 45, priceCents: 4500, active: true,
    serviceType: "individual", defaultCapacity: 1, pricingMode: "perBooking", participantTerm: "participants",
    name: {sl: "Sprostitev in harmonija", en: "Relaxation and harmony"},
    shortDescription: {
      sl: "Nežen odmik od vsakdanjega tempa in povabilo k umiritvi v prijetnem okolju.",
      en: "A gentle pause from the pace of everyday life and an invitation to settle in a welcoming setting.",
    },
    fullDescription: {
      sl: "Srečanje vam ponuja čas in miren prostor za odmik od vsakdanjega tempa. Namenjeno je počitku in umiritvi v prijetnem okolju.",
      en: "This session gives you time and a quiet space to step away from your everyday pace. It offers an opportunity to rest and settle in a welcoming setting.",
    },
  },
];

// Keep the four original studio images used by the gallery separate from the extra booking example.
export const initialServices: DemoService[] = [...seedServices, {
  id: "group-meditation", order: 5, image: "/images/relaxation-harmony.png", duration: 45, priceCents: 0, active: true,
  serviceType: "group", defaultCapacity: 12, pricingMode: "perParticipant", participantTerm: "participants",
  name: {sl: "Skupinska meditacija", en: "Group meditation"},
  shortDescription: {sl: "Brezplačna vodena meditacija v skupini.", en: "A free guided meditation in a group."},
  fullDescription: {
    sl: "Na skupinskem srečanju bomo z dihalnimi vajami in vodeno meditacijo poiskali trenutek miru.",
    en: "Take a quiet moment together with breathing exercises and a guided meditation.",
  },
}];

export function placeService(services: DemoService[], service: DemoService) {
  const ordered = services.filter((item) => item.id !== service.id);
  ordered.splice(service.order - 1, 0, service);
  return ordered.map((item, index) => item.order === index + 1 ? item : {...item, order: index + 1});
}
