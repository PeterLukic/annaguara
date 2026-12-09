import type {AppLocale} from "@/i18n/routing";

type LocalizedText = Record<AppLocale, string>;

export const meditationAudioKinds = ["full", "preview"] as const;
export type MeditationAudioKind = (typeof meditationAudioKinds)[number];

export type MeditationRecording = {
  file: File;
  durationSeconds: number | null;
};

export type MeditationAudio = Partial<Record<MeditationAudioKind, MeditationRecording>>;

export type Meditation = {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  category: LocalizedText;
  cover: {src: string; alt: LocalizedText};
  durationMinutes: number;
  priceCents: number;
  active: boolean;
  displayOrder: number;
  audio?: MeditationAudio;
};

export type MeditationDraft = Omit<Meditation, "id" | "cover"> & {cover?: Meditation["cover"]};

export type PublicMeditation = Pick<Meditation, "id" | "durationMinutes" | "priceCents"> & {
  title: string;
  description: string;
  category: string;
  cover: {src: string; alt: string};
  recording?: MeditationRecording;
  purchased: boolean;
};
