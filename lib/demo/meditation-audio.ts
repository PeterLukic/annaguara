import type {MeditationRecording} from "@/lib/meditations";

export const maxMeditationAudioBytes = 100 * 1024 * 1024;
export type MeditationAudioError = "audioFormat" | "audioSize" | "audioRead";
const mp3Types = ["audio/mpeg", "audio/mp3", "audio/x-mp3", "audio/mpeg3", "audio/x-mpeg-3", "application/octet-stream", ""];

export function meditationAudioFileError(file: File): MeditationAudioError | undefined {
  if (!/\.mp3$/i.test(file.name) || !mp3Types.includes(file.type.toLowerCase())) return "audioFormat";
  if (file.size > maxMeditationAudioBytes) return "audioSize";
  if (file.size === 0) return "audioRead";
}

export function audioDuration(seconds: number) {
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

export function formatAudioTime(seconds: number) {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const remainder = String(total % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${remainder}` : `${minutes}:${remainder}`;
}

async function hasMp3Frame(file: File) {
  const header = new Uint8Array(await file.slice(0, 10).arrayBuffer());
  let start = 0;
  // Skip ID3v2 metadata so large embedded cover art does not need to be read.
  if (header.length === 10 && header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33) {
    const tagSize = ((header[6] & 127) << 21) | ((header[7] & 127) << 14) | ((header[8] & 127) << 7) | (header[9] & 127);
    const footerSize = header[3] === 4 && (header[5] & 0x10) ? 10 : 0;
    start = 10 + tagSize + footerSize;
  }

  const bytes = new Uint8Array(await file.slice(start, start + 8192).arrayBuffer());
  const firstFrame = bytes.findIndex((byte) => byte !== 0);
  if (firstFrame < 0 || firstFrame + 3 >= bytes.length || bytes[firstFrame] !== 0xff) return false;

  const flags = bytes[firstFrame + 1];
  const rate = bytes[firstFrame + 2];
  const layerIII = (flags & 0x06) === 0x02;
  const validVersion = (flags & 0x18) !== 0x08;
  const validRate = (rate & 0xf0) !== 0xf0 && (rate & 0x0c) !== 0x0c;
  return (flags & 0xe0) === 0xe0 && layerIII && validVersion && validRate;
}

export async function inspectMeditationAudio(file: File, signal: AbortSignal): Promise<{recording: MeditationRecording} | {error: MeditationAudioError}> {
  const error = meditationAudioFileError(file);
  if (error) return {error};

  try {
    if (!await hasMp3Frame(file) || signal.aborted) return {error: "audioRead"};
  } catch {
    return {error: "audioRead"};
  }

  const audio = new Audio();
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((resolve) => {
      const finish = (result: {recording: MeditationRecording} | {error: MeditationAudioError}) => {
        window.clearTimeout(timeout);
        signal.removeEventListener("abort", fail);
        audio.removeEventListener("canplay", ready);
        audio.removeEventListener("error", fail);
        resolve(result);
      };
      const ready = () => finish({recording: {file, durationSeconds: audioDuration(audio.duration)}});
      const fail = () => finish({error: "audioRead"});
      const timeout = window.setTimeout(fail, 15000);
      signal.addEventListener("abort", fail, {once: true});
      audio.addEventListener("canplay", ready, {once: true});
      audio.addEventListener("error", fail, {once: true});
      audio.preload = "auto";
      audio.src = url;
      audio.load();
    });
  } finally {
    audio.removeAttribute("src");
    audio.load();
    URL.revokeObjectURL(url);
  }
}
