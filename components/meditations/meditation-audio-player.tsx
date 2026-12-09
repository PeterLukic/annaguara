"use client";

import {Download, Pause, Play, Volume2} from "lucide-react";
import {useFormatter, useTranslations} from "next-intl";
import {useEffect, useRef, useState} from "react";

import {buttonStyles} from "@/components/ui/button-styles";
import {audioDuration, formatAudioTime} from "@/lib/demo/meditation-audio";
import type {MeditationRecording} from "@/lib/meditations";

let activeAudio: HTMLAudioElement | null = null;

function activate(audio: HTMLAudioElement) {
  if (activeAudio === audio) return;
  const previous = activeAudio;
  activeAudio = audio;
  previous?.pause();
}

function release(audio: HTMLAudioElement) {
  if (activeAudio === audio) activeAudio = null;
}

export function MeditationAudioPlayer({recording, title, listenLabel, allowDownload = false}: {
  recording: MeditationRecording;
  title: string;
  listenLabel: string;
  allowDownload?: boolean;
}) {
  const t = useTranslations("MeditationAudio");
  const format = useFormatter();
  const audioRef = useRef<HTMLAudioElement>(null);
  const downloadRef = useRef<HTMLAnchorElement>(null);
  const playRequest = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [duration, setDuration] = useState(recording.durationSeconds);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(1);

  useEffect(() => {
    const audio = audioRef.current;
    const download = downloadRef.current;
    if (!audio) return;

    const url = URL.createObjectURL(recording.file);
    audio.src = url;
    if (download) download.href = url;

    return () => {
      release(audio);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      download?.removeAttribute("href");
      URL.revokeObjectURL(url);
    };
  }, [recording.file, allowDownload]);

  function reportFailure(audio: HTMLAudioElement) {
    release(audio);
    setPlaying(false);
    setLoading(false);
    setFailed(true);
  }

  function toggle() {
    const audio = audioRef.current;
    if (!audio?.getAttribute("src")) return;
    const request = ++playRequest.current;
    if (!audio.paused) {
      audio.pause();
      return;
    }

    setFailed(false);
    setLoading(true);
    activate(audio);
    void audio.play().catch(() => {
      // Another player can interrupt this request while it is buffering.
      if (activeAudio === audio && playRequest.current === request) reportFailure(audio);
    });
  }

  const label = playing ? t("pause") : listenLabel;
  const Icon = playing ? Pause : Play;
  const currentLabel = formatAudioTime(currentTime);
  const durationLabel = duration === null ? "—" : formatAudioTime(duration);

  return (
    <div className="space-y-3 rounded-2xl border border-[#c9a96e]/45 bg-[#fffaf3] p-3.5 text-[#493426] sm:p-4">
      <audio
        onCanPlay={() => setLoading(false)}
        onDurationChange={(event) => setDuration(audioDuration(event.currentTarget.duration) ?? recording.durationSeconds)}
        onEnded={(event) => {
          release(event.currentTarget);
          setPlaying(false);
          setLoading(false);
        }}
        onError={(event) => reportFailure(event.currentTarget)}
        onLoadedMetadata={(event) => {
          setDuration(audioDuration(event.currentTarget.duration) ?? recording.durationSeconds);
          setReady(true);
          if (event.currentTarget.paused) setLoading(false);
        }}
        onLoadStart={() => {
          setPlaying(false);
          setCurrentTime(0);
          setDuration(recording.durationSeconds);
          setReady(false);
          setFailed(false);
          setLoading(true);
        }}
        onPause={(event) => {
          if (!event.currentTarget.paused) return;
          release(event.currentTarget);
          setPlaying(false);
          setLoading(false);
        }}
        onPlay={(event) => {
          if (event.currentTarget.paused) return;
          activate(event.currentTarget);
          setPlaying(true);
        }}
        onPlaying={() => {
          setPlaying(true);
          setLoading(false);
        }}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onVolumeChange={(event) => setVolume(event.currentTarget.volume)}
        onWaiting={(event) => {if (!event.currentTarget.paused) setLoading(true);}}
        preload="metadata"
        ref={audioRef}
      />
      <div className="flex flex-wrap gap-2">
        <button aria-label={`${label} — ${title}`} className={`${buttonStyles("secondary")} gap-2`} onClick={toggle} type="button">
          <Icon aria-hidden="true" className="shrink-0" size={16} />{label}
        </button>
        {allowDownload && (
          <a aria-label={`${t("download")} — ${title}`} className={`${buttonStyles("secondary")} gap-2`} download={recording.file.name} ref={downloadRef}>
            <Download aria-hidden="true" className="shrink-0" size={16} />{t("download")}
          </a>
        )}
      </div>
      <div>
        <label className="block">
          <span className="sr-only">{t("seek")} — {title}</span>
          <input
            aria-valuetext={`${currentLabel} / ${durationLabel}`}
            className="block min-h-8 w-full accent-[#9d6047] disabled:opacity-45"
            disabled={!ready || duration === null || failed}
            max={duration ?? 1}
            min={0}
            onChange={(event) => {
              const audio = audioRef.current;
              if (!audio) return;
              const time = Number(event.target.value);
              audio.currentTime = time;
              setCurrentTime(time);
            }}
            step="0.1"
            type="range"
            value={Math.min(currentTime, duration ?? 0)}
          />
        </label>
        <div className="flex justify-between gap-2 text-xs tabular-nums text-[#68584d]">
          <span><span className="sr-only">{t("currentTime")} </span>{currentLabel}</span>
          <span><span className="sr-only">{t("totalTime")} </span>{durationLabel}</span>
        </div>
      </div>
      <label className="flex max-w-56 items-center gap-2 text-sm text-[#68584d]">
        <Volume2 aria-hidden="true" className="shrink-0 text-[#9d6047]" size={17} />
        <span className="sr-only">{t("volume")} — {title}</span>
        <input
          aria-valuetext={format.number(volume, {style: "percent"})}
          className="min-h-8 w-full min-w-0 accent-[#9d6047]"
          max={1}
          min={0}
          onChange={(event) => {
            const audio = audioRef.current;
            if (!audio) return;
            audio.volume = Number(event.target.value);
            setVolume(audio.volume);
          }}
          step="0.05"
          type="range"
          value={volume}
        />
      </label>
      <p className="text-sm text-[#68584d]" role="status">{loading && !failed ? t("loading") : ""}</p>
      {failed && <p className="text-sm text-[#842f22]" role="alert">{t("playbackError")}</p>}
    </div>
  );
}
