"use client";

import {AudioLines, Trash2} from "lucide-react";
import {useFormatter, useTranslations} from "next-intl";
import {useEffect, useRef, useState} from "react";

import {MeditationAudioPlayer} from "@/components/meditations/meditation-audio-player";
import {buttonStyles} from "@/components/ui/button-styles";
import {formatAudioTime, inspectMeditationAudio, type MeditationAudioError} from "@/lib/demo/meditation-audio";
import {meditationAudioKinds, type MeditationAudio, type MeditationAudioKind, type MeditationRecording} from "@/lib/meditations";

type AudioField = {
  recording?: MeditationRecording;
  error?: MeditationAudioError;
  checking?: boolean;
};

export function useMeditationAudioDraft(initial?: MeditationAudio) {
  const [fields, setFields] = useState<Record<MeditationAudioKind, AudioField>>(() => ({
    full: {recording: initial?.full}, preview: {recording: initial?.preview},
  }));
  const pending = useRef(new Map<MeditationAudioKind, AbortController>());

  useEffect(() => {
    const checks = pending.current;
    return () => {
      for (const controller of checks.values()) controller.abort();
      checks.clear();
    };
  }, []);

  async function select(kind: MeditationAudioKind, file: File) {
    pending.current.get(kind)?.abort();
    const controller = new AbortController();
    pending.current.set(kind, controller);
    setFields((current) => ({...current, [kind]: {recording: current[kind].recording, checking: true}}));

    const result = await inspectMeditationAudio(file, controller.signal).catch(() => ({error: "audioRead" as const}));
    if (controller.signal.aborted) return;
    pending.current.delete(kind);
    setFields((current) => ({
      ...current,
      [kind]: "recording" in result ? {recording: result.recording} : {recording: current[kind].recording, error: result.error},
    }));
  }

  function remove(kind: MeditationAudioKind) {
    pending.current.get(kind)?.abort();
    pending.current.delete(kind);
    setFields((current) => ({...current, [kind]: {}}));
  }

  function discardError(kind: MeditationAudioKind) {
    setFields((current) => ({...current, [kind]: {...current[kind], error: undefined}}));
  }

  return {fields, select, remove, discardError};
}

type AudioDraft = ReturnType<typeof useMeditationAudioDraft>;

export function MeditationAudioFields({draft, title}: {draft: AudioDraft; title: string}) {
  const t = useTranslations("MeditationAudio");
  const format = useFormatter();

  return (
    <section aria-labelledby="meditation-audio-heading" className="space-y-4">
      <div>
        <h3 className="font-serif text-xl" id="meditation-audio-heading">{t("heading")}</h3>
        <p className="mt-1 text-sm leading-6 text-[#68584d]" id="meditation-audio-info">{t("localNotice")}</p>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {meditationAudioKinds.map((kind) => {
          const {recording, error, checking} = draft.fields[kind];
          const fieldLabel = t(kind === "full" ? "fullAudio" : "previewAudio");
          const errorId = `meditation-${kind}-audio-error`;
          const hintId = `meditation-${kind}-audio-hint`;
          const unit = recording && recording.file.size >= 1024 * 1024 ? "megabyte" : "kilobyte";
          const size = recording && format.number(recording.file.size / (unit === "megabyte" ? 1024 * 1024 : 1024), {style: "unit", unit, maximumFractionDigits: 1});

          return (
            <fieldset className="min-w-0 space-y-3 rounded-xl border border-[#493426]/12 p-4" key={kind}>
              <legend className="px-2 font-semibold">{fieldLabel}</legend>
              <p className="text-sm leading-6 text-[#68584d]" id={hintId}>{t(kind === "full" ? "fullHint" : "previewHint")}</p>
              {recording ? (
                <>
                  <p className="break-all text-sm font-medium">{recording.file.name}</p>
                  <p className="text-sm text-[#68584d]">
                    {size}{recording.durationSeconds !== null && ` · ${t("detectedDuration", {time: formatAudioTime(recording.durationSeconds)})}`}
                  </p>
                  <MeditationAudioPlayer listenLabel={t("listenFile")} recording={recording} title={`${fieldLabel} — ${title}`} />
                </>
              ) : <p className="text-sm text-[#68584d]">{t("noFile")}</p>}
              <div className="flex flex-wrap gap-2">
                <label className="relative inline-flex cursor-pointer">
                  <input
                    accept=".mp3,audio/mpeg"
                    aria-label={`${t(recording ? "replace" : "upload")} — ${fieldLabel}`}
                    aria-describedby={`meditation-audio-info ${hintId}${error ? ` ${errorId}` : ""}`}
                    aria-invalid={!!error}
                    className="peer sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void draft.select(kind, file);
                    }}
                    type="file"
                  />
                  <span className={`${buttonStyles("secondary")} gap-2 peer-aria-invalid:border-[#9c3d2c] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2`}>
                    <AudioLines aria-hidden="true" className="shrink-0" size={17} />{t(recording ? "replace" : "upload")}
                  </span>
                </label>
                {(recording || checking) && (
                  <button className={`${buttonStyles("secondary")} gap-2`} onClick={() => draft.remove(kind)} type="button">
                    <Trash2 aria-hidden="true" className="shrink-0" size={16} />{t("remove")}
                  </button>
                )}
              </div>
              {checking && <p className="text-sm text-[#68584d]" role="status">{t("checking")}</p>}
              {error && (
                <>
                  <p className="field-error" id={errorId} role="alert">{t(error)}</p>
                  <button className={buttonStyles("text")} onClick={() => draft.discardError(kind)} type="button">{t("discard")}</button>
                </>
              )}
            </fieldset>
          );
        })}
      </div>
    </section>
  );
}
