"use client";
import Link from "next/link";
import { ArrowRight, Check, Send, Sparkles, Mic, Volume2, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { cityBySlug, type AskKey, type Recommendation, type RecommendResponse } from "@rentsathi/shared";
import { api } from "@/lib/api";
import { fmt, mediaUrl, money, pkDateTime, span, titleOf } from "@/lib/format";
import { useI18n } from "@/components/i18n-provider";
import { usePlace } from "@/components/place-provider";
import { EquipmentImage } from "@/components/equipment-image";
import { ResultReveal } from "@/components/result-reveal";
import { methodKey } from "@/components/availability";
import { Alert, Button, Card } from "@/components/ui";
import type { MessageKey } from "@/i18n/messages";

type Answers = { depositIncluded?: boolean; skip: AskKey[] };
type Bubble = {
  from: "me" | "bot";
  text: string;
  response?: RecommendResponse;
};

type SpeechRecognitionResult = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionResult) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export default function AssistantPage() {
  const { t } = useI18n();
  const [messages, setMessages] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Answers>({ skip: [] });
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [text, setText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [waveformLevels, setWaveformLevels] = useState<number[]>(
    Array(48).fill(3)
  );

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const { place } = usePlace();
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startWaveform = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaStreamRef.current = stream;

    const audioContext = new AudioContext();
    audioContextRef.current = audioContext;

    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 2048;
    analyserRef.current = analyser;

    const source = audioContext.createMediaStreamSource(stream);
    source.connect(analyser);

    const data = new Uint8Array(analyser.fftSize);

    const updateWaveform = () => {
      analyser.getByteTimeDomainData(data);

      const levels = Array.from({ length: 48 }, (_, i) => {
        const start = Math.floor((i * data.length) / 48);
        const end = Math.floor(((i + 1) * data.length) / 48);
      
        let sum = 0;
      
        for (let j = start; j < end; j++) {
          const normalized = (data[j] - 128) / 128;
          sum += normalized * normalized;
        }
      
        const rms = Math.sqrt(sum / Math.max(1, end - start));
      
        return Math.min(28, 2 + rms * 150);
      });

      setWaveformLevels(levels);
      animationFrameRef.current = requestAnimationFrame(updateWaveform);
    };

    updateWaveform();
  };

  const stopWaveform = () => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  
    if (audioContextRef.current) {
      void audioContextRef.current.close();
      audioContextRef.current = null;
    }
  
    analyserRef.current = null;
    setWaveformLevels(Array(32).fill(3));
  };


  const startListening = async () => {
    const SpeechRecognitionAPI =
      (window as Window & {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      }).SpeechRecognition ||
      (window as Window & {
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      }).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      alert("Voice recognition is not supported in this browser.");
      return;
    }

    let recorder: MediaRecorder | null = null;
    let chunks: Blob[] = [];
    let finished = false;
    const originalText = text.trim();
    const recognition = new SpeechRecognitionAPI();

    const finishRecording = () => {
      if (finished) return;
      finished = true;

      setIsListening(false);
      setIsTranscribing(true);

      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }

      recognitionRef.current = null;

      if (recorder?.state === "recording") {
        recorder.stop();
      }
    };

    try {
      await startWaveform();

      const stream = mediaStreamRef.current;
      if (!stream) throw new Error("Microphone unavailable");

      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

      recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      );

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };

      recorder.onstop = async () => {
        try {
          const blob = new Blob(chunks, {
            type: recorder?.mimeType || "audio/webm",
          });

          if (!blob.size) return;

          const reader = new FileReader();

          const audioBase64 = await new Promise<string>((resolve, reject) => {
            reader.onloadend = () => {
              const result = String(reader.result || "");
              resolve(result.split(",")[1] || "");
            };
            reader.onerror = () => reject(new Error("Audio reading failed"));
            reader.readAsDataURL(blob);
          });

          const response = await api<{ transcript: string }>("/transcribe", {
            method: "POST",
            body: JSON.stringify({
              audioBase64,
              mimeType: blob.type || "audio/webm",
            }),
          });

          if (response.transcript?.trim()) {
            const combinedText = [
              originalText,
              response.transcript.trim(),
            ].filter(Boolean).join(" ");
          
            setText("");
            send(combinedText);
          }
        } catch (error) {
          console.error("Audio transcription error:", error);
          alert("Audio transcription failed. Please try again.");
        } finally {
          stopWaveform();
          setIsTranscribing(false);
        }
      };

      recognition.lang = navigator.language || "en-US";
      recognition.interimResults = true;
      recognition.continuous = true;

      recognition.onresult = () => {
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
        }

        silenceTimerRef.current = setTimeout(() => {
          recognition.stop();
        }, 2500);
      };

      recognition.onerror = finishRecording;
      recognition.onend = finishRecording;

      recognitionRef.current = recognition;
      recorder.start();
      setIsListening(true);
      recognition.start();
    } catch (error) {
      console.error("Microphone error:", error);
      setIsListening(false);
      recognitionRef.current = null;
      stopWaveform();
      alert("Could not start microphone.");
    }
  };

const speakText = (value: string) => {
  if (!("speechSynthesis" in window)) {
    alert("Voice output is not supported in this browser.");
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(value);
  utterance.lang = navigator.language || "en-US";
  utterance.onstart = () => setIsSpeaking(true);
  utterance.onend = () => setIsSpeaking(false);
  utterance.onerror = () => setIsSpeaking(false);

  window.speechSynthesis.speak(utterance);
};

  const ask = useMutation({
    mutationFn: (body: { messages: string[]; answers: Answers }) =>
      api<RecommendResponse>("/recommendations", { method: "POST", body: JSON.stringify({ ...body, ...place }) }),
    onSuccess: (r) => {
      const clarificationText = r.clarification;
    
      if (typeof clarificationText === "string" && clarificationText.trim().length > 0) {
        setBubbles((b) => [...b, { from: "bot", text: clarificationText }]);
      }
    
      if (r.ask) {
        setBubbles((b) => [...b, { from: "bot", text: t(`asst.ask.${r.ask}` as MessageKey) }]);
      } else {
        setBubbles((b) => [...b, { from: "bot", text: "", response: r }]);
      }
    
      feedback.reset();
    },
  });
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [bubbles, ask.data]);

  const send = (msg: string, shown = msg, nextAnswers = answers) => {
    const next = msg ? [...messages, msg].slice(-8) : messages;
    setMessages(next);
    setAnswers(nextAnswers);
    setBubbles((b) => [...b, { from: "me", text: shown }]);
    ask.mutate({ messages: next, answers: nextAnswers });
  };
  const reset = () => {
    setMessages([]); setAnswers({ skip: [] }); setBubbles([]); setText(""); ask.reset();
  };
  const r = ask.data;
  const pending = r?.ask ?? null;

  const feedback = useMutation({
    mutationFn: (helpful: boolean) => api(`/recommendations/${r!.eventId}/feedback`, { method: "POST", body: JSON.stringify({ helpful }) }),
  });
  const clicked = (id: string) => {
    if (r?.eventId) api(`/recommendations/${r.eventId}/feedback`, { method: "POST", body: JSON.stringify({ clickedId: id }), keepalive: true, toast: false }).catch(() => {});
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className={messages.length ? "flex flex-wrap items-center justify-between gap-4" : "pt-6 text-center sm:pt-14"}>
        <div className={messages.length ? "flex min-w-0 items-center gap-4" : "grid justify-items-center gap-5"}>
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-fg"><Sparkles size={23} aria-hidden /></span>
          <div className="min-w-0"><h1 className="rs-title">{t("asst.title")}</h1>{!messages.length && <p className="mx-auto mt-2 max-w-[46ch] text-lg text-muted">{t("asst.intro")}</p>}</div>
        </div>
        {messages.length > 0 && <Button variant="ghost" disabled={ask.isPending} onClick={reset}>{t("asst.startOver")}</Button>}
      </header>

      <div className="space-y-4">
      {messages.length === 0 && (
        <button type="button" onClick={() => send(t("asst.example"))} className="w-full rounded-2xl bg-accent p-5 text-start font-medium hover:ring-1 hover:ring-primary">
          <span className="mb-1 block text-sm font-semibold text-primary">{t("asst.tryExample")}</span>
          {t("asst.example")}
        </button>
      )}

      <ol className="space-y-2" aria-live="polite">
        {bubbles.map((b, i) => (
          <li
            key={i}
            className={
              b.response
                ? "w-full"
                : `flex ${b.from === "me" ? "justify-end" : "justify-start"}`
            }
          >
            {b.response ? (
              <div className="w-full">
                <Results
                  r={b.response}
                  onClick={(id) => {
                    if (b.response?.eventId) {
                      api(`/recommendations/${b.response.eventId}/feedback`, {
                        method: "POST",
                        body: JSON.stringify({ clickedId: id }),
                        keepalive: true,
                      }).catch(() => {});
                    }
                  }}
                />
                <p className="mt-2 text-xs text-muted">
                  {t("asst.matcher")}
                </p>
              </div>
            ) : (
              <div
                className={`flex max-w-[85%] items-center gap-2 rounded-3xl px-4 py-2.5 ${
                  b.from === "me"
                    ? "rounded-ee-md bg-primary text-primary-fg"
                    : "rounded-es-md border border-line bg-surface"
                }`}
              >
                <p>{b.text}</p>
                {b.from === "bot" && (
                  <button
                    type="button"
                    onClick={() => speakText(b.text)}
                    aria-label="Listen to response"
                    className={`shrink-0 ${isSpeaking ? "text-primary" : "text-muted"}`}
                  >
                    <Volume2 size={18} />
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>

      {ask.isPending && <p role="status" className="text-sm text-muted">{t("common.loading")}</p>}
      {ask.isError && <Alert tone="error">{t("asst.error")} <Button variant="ghost" onClick={() => ask.mutate({ messages, answers })}>{t("common.retry")}</Button></Alert>}

      {pending && !ask.isPending && pending !== "item" && (
        <Button
          variant="link"
          className="px-2"
          onClick={() => send("", t("asst.skip"), { ...answers, skip: [...answers.skip, pending] })}
        >
          {t("asst.skip")}
        </Button>
      )}

      {r && !r.ask && !ask.isPending && r.eventId && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {feedback.isSuccess ? <p className="text-muted">{t("asst.thanks")}</p> : (
            <>
              <span>{t("asst.helpful")}</span>
              <Button variant="ghost" disabled={feedback.isPending} loading={feedback.isPending && feedback.variables === true} onClick={() => feedback.mutate(true)}>{t("asst.yes")}</Button>
              <Button variant="ghost" disabled={feedback.isPending} loading={feedback.isPending && feedback.variables === false} onClick={() => feedback.mutate(false)}>{t("asst.no")}</Button>
            </>
          )}
        </div>
      )}
      {feedback.isError && <Alert tone="error">{t("asst.error")}</Alert>}

      <form
        className="sticky bottom-[calc(4.6rem+env(safe-area-inset-bottom))] flex gap-2 rounded-full border border-line bg-surface p-2 shadow-lift has-[input:focus-visible]:border-primary md:bottom-4"
        onSubmit={(e) => {
          e.preventDefault();
          const v = text.trim();
          if (!v || ask.isPending) return;
          setText("");
          send(v);
        }}
      >
        <label htmlFor="asst-input" className="sr-only">{t("asst.placeholder")}</label>
        <div className="min-w-0 flex-1">
          <input
            id="asst-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder={t("asst.placeholder")}
            className="min-h-11 w-full rounded-full bg-transparent px-4"
            dir="auto"
          />

          {isListening && (
            <div className="flex h-8 w-full items-center justify-center gap-[2px] px-3" aria-label="Audio waveform">
              {waveformLevels.map((height, i) => (
                <span
                  key={i}
                  className="w-[3px] shrink-0 rounded-full bg-primary transition-[height] duration-75"
                  style={{ height: `${height}px` }}
                />
              ))}
            </div>
          )}
          {isTranscribing && (
            <div className="flex h-8 items-center justify-center gap-2 text-sm text-primary">
              <LoaderCircle size={17} className="animate-spin" />
              <span>Converting your voice to text...</span>
            </div>
          )}          
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            if (isListening) {
              recognitionRef.current?.stop();
              setIsListening(false);
            } else {
              startListening();
            }
          }}
          disabled={ask.isPending}
          aria-label="Voice input"
        >
          <Mic
            size={18}
            className={isListening ? "text-red-500" : ""}
            aria-label={isListening ? "Stop recording" : "Start recording"}
          />
        </Button>
        <Button type="submit" disabled={!text.trim()} loading={ask.isPending}><Send size={16} className="rtl:-scale-x-100" aria-hidden />{t("asst.send")}</Button>
      </form>
      <div ref={endRef} />
      <Link href="/search" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline">
        {t("saved.browse")}<ArrowRight size={16} className="rtl:-scale-x-100" aria-hidden />
      </Link>
      </div>
    </div>
  );
}

function Results({ r, onClick }: { r: RecommendResponse; onClick: (id: string) => void }) {
  const { t, locale } = useI18n();
  const f = r.filters;
  const city = f.city ? cityBySlug(f.city) : undefined;
  return (
    <div className="space-y-4">
      <Card className="space-y-3 text-sm">
        <h2 className="font-bold">{t("asst.understood")}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt className="text-muted">{t("asst.f.what")}</dt><dd>{f.terms.join(", ")}</dd>
          {city && <><dt className="text-muted">{t("asst.f.city")}</dt><dd>{locale === "ur" ? city.nameUr : city.nameEn}</dd></>}
          {f.start && <><dt className="text-muted">{t("asst.f.start")}</dt><dd>{pkDateTime(f.start, locale)}</dd></>}
          {f.durationMinutes && <><dt className="text-muted">{t("asst.f.duration")}</dt><dd>{span(f.durationMinutes, t)}</dd></>}
          {f.budget !== null && (
            <><dt className="text-muted">{t("asst.f.budget")}</dt>
              <dd><span dir="ltr">{money(f.budget)}</span> ({f.depositIncluded ? t("asst.f.depositIn") : t("asst.f.depositOut")})</dd></>
          )}
          {f.delivery && <><dt className="text-muted">{t("asst.f.delivery")}</dt><dd>✓</dd></>}
        </dl>
        {f.assumedDuration && <p className="text-xs text-muted">{t("asst.assumedDay")}</p>}
      </Card>

      {r.locationFallback && (
        <Alert tone="pending">
          <p className="font-medium">
            No matching listings found in your selected city.
          </p>
          <p className="mt-1 text-sm">
            Here are some available alternatives from other cities.
          </p>
        </Alert>
      )}

      {r.results.length === 0 && r.packages.length === 0 && (
        <Alert tone="pending">
          <p className="font-medium">{t("unmet.title")}</p>
          <ul className="mt-1 list-inside list-disc">{r.unmet.map((u) => <li key={u}>{t(`unmet.${u}` as MessageKey)}</li>)}</ul>
        </Alert>
      )}
      {r.results.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">{t("asst.results")}</h2>
          {r.results.map((x, index) => <ResultReveal key={x.id} index={index} requested><Match x={x} onClick={onClick} /></ResultReveal>)}
        </section>
      )}
      {r.packages.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">{t("asst.packages")}</h2>
          {r.packages.map((x, index) => <ResultReveal key={x.id} index={index} requested><Match x={x} onClick={onClick} /></ResultReveal>)}
        </section>
      )}
    </div>
  );
}

/** One match with reasons built only from catalog facts the server returned. */
function Match({ x, onClick }: { x: Recommendation; onClick: (id: string) => void }) {
  const { t, locale } = useI18n();
  const f = x.facts;
  const m = (v: number) => money(v);
  const reasons = [
    f.matchedTerms.length ? fmt(t("why.matches"), { terms: f.matchedTerms.join(", ") }) : null,
    x.kind === "package" && f.itemCount ? fmt(t("why.kit"), { n: f.itemCount, p: (f.discountBps ?? 0) / 100 }) : null,
    fmt(t("why.price"), { rent: m(f.rent), method: f.method ? t(methodKey(f.method)) : fmt(t("pkg.off"), { p: (f.discountBps ?? 0) / 100 }) }),
    f.budget !== null ? fmt(t(f.depositInBudget ? "why.budgetDeposit" : "why.budget"), { budget: m(f.budget) }) : null,
    fmt(t("why.deposit"), { deposit: m(f.deposit) }),
    f.freeUnits === null ? t("why.notChecked") : fmt(t("why.free"), { n: f.freeUnits }),
    f.distanceKm !== null ? fmt(t("why.away"), { km: f.distanceKm }) : `${f.area}, ${f.city}`,
    f.deliveryFee !== null ? fmt(t("why.delivery"), { fee: m(f.deliveryFee) }) : null,
  ].filter((s): s is string => !!s);
  const href = x.kind === "package" ? `/packages/${x.slug}` : `/equipment/${x.slug}`;
  const photo = mediaUrl(x.photo, x.slug);
  return (
    <Link href={href} onClick={() => onClick(x.id)} className="flex gap-4 rounded-2xl border border-line bg-surface p-3 shadow-card transition-shadow hover:shadow-lift">
      <div className="relative size-24 shrink-0 self-start overflow-hidden rounded-xl bg-canvas sm:size-32">
        <EquipmentImage src={photo} sizes="128px" />
      </div>
      <div className="min-w-0 flex-1 text-sm">
        <h3 className="text-base font-bold">{titleOf(x, locale)}</h3>
        <ul className="mt-1.5 space-y-1 text-muted">{reasons.map((s) => <li key={s} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-primary" aria-hidden />{s}</li>)}</ul>
      </div>
    </Link>
  );
}
